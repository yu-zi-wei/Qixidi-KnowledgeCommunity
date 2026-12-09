import { defineEventHandler } from 'h3'
import { fetchBackend, unwrapData } from '../../utils/backend'

/**
 * 站点信息（版权、备案、建站时间等；路由规则 swr 缓存 5 分钟）
 * GET /data/site-info → SiteInfo | null
 */
export default defineEventHandler(async () => {
  const res = await fetchBackend<{ data: unknown }>('/white/site/info')
  return unwrapData(res)
})
