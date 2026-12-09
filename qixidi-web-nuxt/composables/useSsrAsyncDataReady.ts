/**
 * 只在服务端生效：等这次渲染里已经在途的 useAsyncData 全部结束，再渲染当前组件。
 * 做法是放进 onServerPrefetch —— Vue 的 SSR 渲染器会先等这个钩子，再渲染组件子树。
 *
 * 用在「由布局渲染、数据却来自页面」的组件上（右侧侧边栏）。服务端渲染不会等异步的兄弟组件：
 * 布局渲染侧边栏时，await useAsyncData 的页面组件还没恢复执行，页面写进共享状态的数据侧边栏拿不到，
 * 服务端只能渲染出空节点 / 骨架屏，浏览器水合时才补成真实内容，控制台报 Hydration node mismatch。
 *
 * 等待顺序是有保证的：页面比侧边栏更早 await 同一个请求 promise，所以页面一定先恢复执行、先把数据写进状态。
 */
export const useSsrAsyncDataReady = () => {
  if (!import.meta.server) return

  onServerPrefetch(async () => {
    const pending = Object.values(useNuxtApp()._asyncDataPromises)
      .filter((promise): promise is Promise<unknown> => !!promise)
    await Promise.all(pending)
  })
}
