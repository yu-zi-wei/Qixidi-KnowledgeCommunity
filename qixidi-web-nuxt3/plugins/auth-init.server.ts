/**
 * 服务端补全登录态：带着 token 的请求在 SSR 阶段就取到用户信息，
 * 页面直出登录后的样子（导航头像、已赞 / 已收藏态），pinia 状态随 payload 下发，
 * 浏览器不必再等 /oauth/getInfo 回来才开始水合。没登录的请求零开销
 */
export default defineNuxtPlugin(async () => {
  const authStore = useAuthStore()
  if (authStore.token && !authStore.user) {
    await authStore.fetchUser()
  }
})
