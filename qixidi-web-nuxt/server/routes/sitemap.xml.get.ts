import { defineEventHandler, setResponseHeader } from 'h3'
import type { TableDataInfo } from '../../types'
import { fetchBackend } from '../utils/backend'

/**
 * 站点地图：GET /sitemap.xml
 * 固定页面 + 已发布的文章、时光小记、随笔详情页。地址取后端的归档 / 列表接口（都只返回对外可见的内容）。
 * 绝对地址用 runtimeConfig.public.siteUrl 拼（不取请求头里的 Host）；路由规则 swr 缓存 1 小时，后端不可达时回缓存
 */

interface ArchiveItem {
  id: number | string
  createTime?: string
}

interface ArchiveGroup {
  list?: ArchiveItem[]
}

interface EssayRow extends ArchiveItem {}

const SITE_PATHS = [
  '/', '/latest', '/featured', '/time-notes', '/reading-essays', '/archive', '/album',
  '/label', '/tool', '/friend-link', '/users', '/changelog', '/regarding/about-author', '/regarding/introduce'
]
/** 随笔最多收录多少条（按发布时间倒序取前几页，每页 100） */
const ESSAY_PAGE_SIZE = 100
const ESSAY_MAX_PAGES = 5

const siteUrlOf = () => String(useRuntimeConfig().public.siteUrl).replace(/\/+$/, '')

/** '2026-03-26 10:00:00' → '2026-03-26'（sitemap 的 lastmod 认到日期即可） */
const toDay = (value?: string) => (/^\d{4}-\d{2}-\d{2}/.test(value || '') ? value!.slice(0, 10) : undefined)

const escapeXml = (str: string) =>
  str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'content-type', 'application/xml; charset=utf-8')
  const siteUrl = siteUrlOf()

  const [articles, notes, essays] = await Promise.all([
    fetchBackend<TableDataInfo<ArchiveGroup>>('/white/article/archive', { method: 'POST', body: { pageNum: 1, pageSize: -1 } }),
    fetchBackend<TableDataInfo<ArchiveGroup>>('/white/time/notes/archive', { method: 'POST', body: { pageNum: 1, pageSize: -1 } }),
    fetchBackend<TableDataInfo<EssayRow>>('/white/dictum/info/list', { method: 'POST', body: { pageNum: 1, pageSize: ESSAY_PAGE_SIZE } })
  ])

  // 随笔按页取（第一页已到，后面几页串行取，数量封顶）
  const essayRows: EssayRow[] = [...(essays.rows || [])]
  const essayPages = Math.min(ESSAY_MAX_PAGES, Math.ceil((essays.total || 0) / ESSAY_PAGE_SIZE))
  for (let page = 2; page <= essayPages; page++) {
    const more = await fetchBackend<TableDataInfo<EssayRow>>('/white/dictum/info/list', {
      method: 'POST',
      body: { pageNum: page, pageSize: ESSAY_PAGE_SIZE }
    })
    essayRows.push(...(more.rows || []))
  }

  const urls: { loc: string; lastmod?: string }[] = SITE_PATHS.map(path => ({ loc: `${siteUrl}${path}` }))
  for (const group of articles.rows || []) {
    for (const item of group.list || []) {
      urls.push({ loc: `${siteUrl}/articles/${item.id}`, lastmod: toDay(item.createTime) })
    }
  }
  for (const group of notes.rows || []) {
    for (const item of group.list || []) {
      urls.push({ loc: `${siteUrl}/time-notes/${item.id}`, lastmod: toDay(item.createTime) })
    }
  }
  for (const essay of essayRows) {
    urls.push({ loc: `${siteUrl}/reading-essays/${essay.id}`, lastmod: toDay(essay.createTime) })
  }

  const body = urls
    .map(({ loc, lastmod }) => `  <url>\n    <loc>${escapeXml(loc)}</loc>${lastmod ? `\n    <lastmod>${lastmod}</lastmod>` : ''}\n  </url>`)
    .join('\n')

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${body}
</urlset>
`
})
