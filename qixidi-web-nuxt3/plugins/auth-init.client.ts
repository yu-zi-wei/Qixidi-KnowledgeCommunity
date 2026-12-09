/**
 * 浏览器端补全登录态。
 * SSR 页面：服务端插件（auth-init.server）已经取过用户信息，随 payload 过来，这里直接跳过；
 * 纯客户端渲染的页面（/admin、/write 等 ssr:false）没有经过服务端渲染，仍然在这里等用户信息回来——
 * 路由中间件判断登录态要用到它
 */
export default defineNuxtPlugin(async () => {
  const authStore = useAuthStore()
  if (authStore.token && !authStore.user) {
    await authStore.fetchUser()
  }
})
