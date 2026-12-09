import { defineEventHandler, getQuery } from 'h3'
import type { TableDataInfo } from '../../../types'
import { fetchBackend } from '../../utils/backend'

/**
 * 热门文章榜（首页侧边栏「换一批」；每页 10 篇，按页码分别缓存 5 分钟）
 * GET /data/hot-articles?page=1 → { total, rows }
 */
const PAGE_SIZE = 10

export default defineEventHandler((event) => {
  const page = Math.max(1, Number(getQuery(event).page) || 1)
  return fetchBackend<TableDataInfo<unknown>>('/white/article/hot/list', {
    method: 'POST',
    body: { pageNum: page, pageSize: PAGE_SIZE }
  })
})
