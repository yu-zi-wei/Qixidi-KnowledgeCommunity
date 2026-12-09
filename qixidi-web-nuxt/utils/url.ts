/**
 * 把用户填写的地址解析为可信的 http(s) 链接
 *
 * 缺协议头的裸域名按 https 补齐；非 http(s) 协议（javascript: / data: 等）、
 * 无法解析或解析不出域名的自由文本一律返回 null——调用方必须降级为纯文本展示，
 * 禁止把原始值直接写进 href
 * @param raw - 用户输入的地址（可空）
 * @returns 可安全写入 href 的 URL；不可信时为 null
 */
export const toSafeHttpUrl = (raw?: string | null): URL | null => {
  const value = (raw || '').trim()
  if (!value) return null

  const normalized = /^[a-z][a-z\d+.-]*:/i.test(value) ? value : `https://${value}`
  try {
    const url = new URL(normalized)
    const isHttp = url.protocol === 'http:' || url.protocol === 'https:'
    return isHttp && url.hostname.includes('.') ? url : null
  } catch {
    return null
  }
}

/**
 * 从路由 query 里恢复「时间范围」筛选（?begin=yyyy-MM-dd&end=yyyy-MM-dd）
 *
 * 两个值必须都是合法日期且开始不晚于结束，否则一律按未筛选处理——
 * 分享出去或被手改过的链接不能带着非法条件去请求接口
 * @param query - 路由 query（route.query）
 * @returns [开始日, 结束日]；没有或非法时为 null
 */
export const toQueryDateRange = (query: Record<string, any>): [string, string] | null => {
  const begin = String(query.begin || '')
  const end = String(query.end || '')
  const isDay = /^\d{4}-\d{2}-\d{2}$/.test(begin) && /^\d{4}-\d{2}-\d{2}$/.test(end)
  return isDay && begin <= end ? [begin, end] : null
}
