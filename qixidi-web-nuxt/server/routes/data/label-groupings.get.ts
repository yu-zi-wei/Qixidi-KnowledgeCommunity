import { defineEventHandler } from 'h3'
import type { TableDataInfo } from '../../../types'
import { fetchBackend } from '../../utils/backend'

/**
 * 标签分组（二级导航栏用；SSR 走这里拿，路由规则 swr 缓存 5 分钟）
 * GET /data/label-groupings → { total, rows }
 */
export default defineEventHandler(() =>
  fetchBackend<TableDataInfo<unknown>>('/white/label/grouping/list', {
    method: 'POST',
    body: { pageNum: 1, pageSize: 9 }
  })
)
