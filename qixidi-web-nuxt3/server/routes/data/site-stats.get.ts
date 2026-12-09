import { defineEventHandler } from 'h3'
import { fetchBackend, unwrapData } from '../../utils/backend'

/**
 * 站点统计数据（首页侧边栏的站点数据卡片；路由规则 swr 缓存 5 分钟）
 * GET /data/site-stats → SiteStats | null
 */
export default defineEventHandler(async () => {
  const res = await fetchBackend<{ data: unknown }>('/white/site/total-data')
  return unwrapData(res)
})
