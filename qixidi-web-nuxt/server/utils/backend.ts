import { createError } from 'h3'

interface BackendInit {
  method?: 'GET' | 'POST'
  body?: Record<string, unknown>
  query?: Record<string, unknown>
}

/**
 * Nitro 服务端调用后端公开接口（RSS、站点地图、/data/* 公共数据聚合都用它）。
 *
 * 后端的业务码在响应体里（{ code, msg, data | rows/total }），HTTP 状态恒为 200：
 * 业务码不是 200 时抛 502，由各接口决定是回缓存还是返回空数据
 *
 * @param path 以 / 开头的后端路径
 * @param init 请求方法与参数
 * @param fallbackUrl 后端不可达（超时 / 连接失败）时抛出的错误里附带的路径，便于日志定位
 */
export const fetchBackend = async <T>(path: string, init: BackendInit = {}): Promise<T> => {
  const apiBase = useRuntimeConfig().apiBase as string
  let res: unknown
  try {
    res = await $fetch<unknown>(`${apiBase}${path}`, {
      method: init.method ?? 'GET',
      body: init.body,
      query: init.query,
      timeout: 8000
    })
  } catch (err) {
    throw createError({
      statusCode: 502,
      statusMessage: `后端接口不可达：${init.method ?? 'GET'} ${path}`,
      cause: err
    })
  }

  const code = (res as { code?: number } | null)?.code
  if (code !== undefined && code !== 200) {
    throw createError({
      statusCode: 502,
      statusMessage: `后端接口返回业务错误 ${code}：${init.method ?? 'GET'} ${path}`
    })
  }
  return res as T
}

/** 从 { code, msg, data } 里取出 data；没有 data 时返回 null */
export const unwrapData = <T>(res: { data?: T | null } | null | undefined): T | null => res?.data ?? null
