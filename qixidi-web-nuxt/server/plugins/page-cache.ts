import { storePage } from '../utils/page-cache'

/**
 * SSR 页面缓存 —— 写。
 * 响应即将发出时（beforeResponse，body 已经是最终 HTML）把页面存起来；只存 200、且没有要下发 cookie 的响应。
 * 哪些请求可以缓存由 server/middleware/page-cache.ts 判断（匿名访客 + 公共页面），它把缓存键放在 event.context.pageCache
 *
 * 不用 render:response：这个版本 Nuxt 的渲染器（@nuxt/nitro-server）不触发它，钩子挂上去永远不会执行
 */
export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('beforeResponse', (event, response) => {
    try {
      const key = event.context.pageCache?.key
      if (!key) return
      // 本身就是从缓存里拿出来的页面：不重复写（否则刷新时间会被不断续上，永远不过期）
      if (event.node.res.getHeader('x-page-cache')) return
      const html = response?.body
      if (typeof html !== 'string' || event.node.res.statusCode !== 200) return
      if (event.node.res.getHeader('set-cookie')) return
      storePage(key, html)
    } catch {
      // 存不进去只是没缓存，不影响响应
    }
  })
})
