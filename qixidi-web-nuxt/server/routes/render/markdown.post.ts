import { createHash } from 'node:crypto'
import { createError, defineEventHandler, getRequestHeader, getRequestIP, readBody, setResponseHeader } from 'h3'
import { renderMarkdownToHtml } from '../../../utils/markdown'

/**
 * Markdown 渲染接口：POST /render/markdown  { markdown } → { html }
 *
 * 渲染链只在服务端跑，浏览器不打包 unified / KaTeX / highlight（见 composables/useMarkdown.ts）。
 * 接口对匿名开放，所以加了几道闸：
 * - 同源校验：只响应本站页面发起的请求（浏览器对 POST 一定带 Origin）
 * - 体积上限：超出直接拒绝，客户端会回退本地渲染
 * - 频率限制：渲染吃 CPU，按 IP 限次，另设全局总量兜底（伪造 X-Forwarded-For 也绕不过）
 * - 结果缓存：按源文哈希存，内容一改哈希就变，不存在缓存失效问题；条目数封顶
 */
const MAX_MARKDOWN_LENGTH = 300 * 1024
const MAX_CACHE_ENTRIES = 500
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000
const RATE_WINDOW_MS = 60 * 1000
const RATE_MAX_PER_IP = 60
const RATE_MAX_GLOBAL = 600
const RATE_IP_TABLE_LIMIT = 5000

interface CacheEntry {
  html: string
  expiresAt: number
}

// 进程内缓存与计数（单进程一份；多实例部署时各算各的）
const htmlCache = new Map<string, CacheEntry>()
const hitsByIp = new Map<string, number[]>()
let globalHits: number[] = []

const pruneHits = (stamps: number[], now: number) => {
  while (stamps.length && stamps[0] <= now - RATE_WINDOW_MS) stamps.shift()
  return stamps
}

/** 记一次请求；超限返回 true */
const isOverLimit = (ip: string) => {
  const now = Date.now()
  const stamps = pruneHits(hitsByIp.get(ip) || [], now)
  if (stamps.length >= RATE_MAX_PER_IP || pruneHits(globalHits, now).length >= RATE_MAX_GLOBAL) {
    hitsByIp.set(ip, stamps)
    return true
  }
  stamps.push(now)
  globalHits.push(now)
  if (hitsByIp.size > RATE_IP_TABLE_LIMIT) hitsByIp.clear()
  hitsByIp.set(ip, stamps)
  return false
}

/** nginx 的 X-Forwarded-For 是「客户端伪造的, 真实 IP」，取最后一个才可信 */
const clientIpOf = (event: Parameters<typeof getRequestIP>[0]) => {
  const forwarded = getRequestHeader(event, 'x-forwarded-for')
  if (forwarded) return forwarded.split(',').pop()?.trim() || 'unknown'
  return getRequestIP(event, { xForwardedFor: false }) || 'unknown'
}

const assertSameOrigin = (event: Parameters<typeof getRequestHeader>[0]) => {
  const origin = getRequestHeader(event, 'origin')
  const host = (getRequestHeader(event, 'x-forwarded-host') || getRequestHeader(event, 'host') || '')
    .split(',')[0]
    .trim()
  let sameOrigin = false
  try {
    sameOrigin = !!origin && !!host && new URL(origin).host === host
  } catch {
    sameOrigin = false
  }
  if (!sameOrigin) {
    throw createError({ statusCode: 403, statusMessage: 'Forbidden' })
  }
}

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'cache-control', 'no-store')
  assertSameOrigin(event)
  if (isOverLimit(clientIpOf(event))) {
    throw createError({ statusCode: 429, statusMessage: 'Too Many Requests' })
  }

  let markdown: unknown
  try {
    const body = await readBody<{ markdown?: unknown }>(event)
    markdown = body?.markdown
  } catch {
    throw createError({ statusCode: 400, statusMessage: 'Bad Request' })
  }
  if (typeof markdown !== 'string') {
    throw createError({ statusCode: 400, statusMessage: 'Bad Request' })
  }
  if (markdown.length > MAX_MARKDOWN_LENGTH) {
    throw createError({ statusCode: 413, statusMessage: 'Payload Too Large' })
  }

  const now = Date.now()
  const key = createHash('sha1').update(markdown).digest('base64')
  const hit = htmlCache.get(key)
  if (hit && hit.expiresAt > now) {
    // 重新放到队尾：最近用过的最后淘汰
    htmlCache.delete(key)
    htmlCache.set(key, hit)
    return { html: hit.html }
  }

  const html = await renderMarkdownToHtml(markdown)
  htmlCache.set(key, { html, expiresAt: now + CACHE_TTL_MS })
  if (htmlCache.size > MAX_CACHE_ENTRIES) {
    const oldest = htmlCache.keys().next().value
    if (oldest !== undefined) htmlCache.delete(oldest)
  }
  return { html }
})
