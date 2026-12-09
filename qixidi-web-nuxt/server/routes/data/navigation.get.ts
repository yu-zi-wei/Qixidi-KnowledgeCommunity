import { defineEventHandler } from 'h3'
import type { TableDataInfo } from '../../../types'
import { fetchBackend } from '../../utils/backend'

/**
 * 导航栏数据（SSR 走这里拿，路由规则 swr 缓存 5 分钟，不必每次渲染都打后端）
 * GET /data/navigation → { total, rows }
 */
export default defineEventHandler(() =>
  fetchBackend<TableDataInfo<unknown>>('/white/configure/navigation/list', {
    method: 'POST',
    body: { type: 1, status: 0 }
  })
)
