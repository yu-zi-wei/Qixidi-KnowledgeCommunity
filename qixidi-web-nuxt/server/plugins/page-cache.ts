import { storePage } from '../utils/page-cache'

/**
 * SSR 页面缓存 —— 写。
 * 页面渲染完成后把 HTML 存起来；只存 200、且没有要下发 cookie 的响应。
 * 哪些请求可以缓存由 server/middleware/page-cache.ts 判断（匿名访客 + 公共页面），它把缓存键放在 event.context.pageCache
 *
 * 两个钩子都挂，兼容两个 Nuxt 版本的渲染器：
 * - Nuxt 4.7：渲染走 Nitro 的 defineRenderHandler，触发 render:response（参数是 (response, { event })），
 *   响应由渲染器自己写出，不经过 beforeResponse
 * - Nuxt 3.21：渲染器在 @nuxt/nitro-server，不触发 render:response；HTML 作为路由返回值经过 beforeResponse（参数是 (event, { body })）
 */
export default defineNitroPlugin((nitroApp) => {
  const save = (event: H3Event, status: number | undefined, headers: Record<string, unknown> | undefined, body: unknown) => {
    try {
      const key = event.context.pageCache?.key
      if (!key) return
      // 本身就是从缓存里拿出来的页面：不重复写（否则刷新时间会被不断续上，永远不过期）
      if (event.node.res.getHeader('x-page-cache')) return
      if (status !== 200 || typeof body !== 'string') return
      if (headers?.['set-cookie'] || headers?.['Set-Cookie'] || event.node.res.getHeader('set-cookie')) return
      storePage(key, body)
    } catch {
      // 存不进去只是没缓存，不影响响应
    }
  }

  nitroApp.hooks.hook('render:response', (response, ctx) => save(ctx.event, response?.statusCode, response?.headers as Record<string, unknown> | undefined, response?.body))
  nitroApp.hooks.hook('beforeResponse', (event, response) => save(event, event.node.res.statusCode, undefined, response?.body))
})
