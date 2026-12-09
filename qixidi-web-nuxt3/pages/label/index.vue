<template>
  <div class="label-page">
    <!-- 页头：标题 + 标签数（样式走全局 .bm-page-header，与工具箱页共用） -->
    <header class="bm-page-header">
      <h1 class="bm-page-title">标签</h1>
      <span v-if="labels.length" class="bm-page-count">共 {{ labels.length }} 个</span>
    </header>

    <div v-if="pending" class="label-loading">
      <n-spin size="large" />
    </div>
    <div v-else-if="!labels?.length" class="label-empty">
      <CommonEmptyState description="暂无标签" />
    </div>
    <LabelCardList v-else :list="labels" />
  </div>
</template>

<script setup lang="ts">
definePageMeta({ showTabBar: false })

useHead({
  bodyAttrs: {
    class: 'page-label'
  }
})
useSeo({ title: '标签', description: '栖息地的标签与分类，按主题浏览文章。' })

const labelApi = useLabelApi()
const authStore = useAuthStore()

interface LabelItem {
  id: number
  labelName: string
  labelDescribe?: string
  labelCover?: string
  followNumber?: number
  articleNumber?: number
  isFollow?: boolean
}

// 列表里的关注状态随登录用户变化：游客态拿到的数据在登录后必须重取，否则会对已关注的标签再发关注请求。
// 「服务端是否带着登录 token 取的数」要随载荷传到浏览器端：登录初始化是异步插件，页面挂载时登录态往往已就绪，
// 只靠监听登录态变化会漏掉「服务端按游客渲染、浏览器端却已登录」的情况
const fetchedWithToken = useState('label-list-fetched-with-token', () => false)

const { data: rawData, pending, refresh } = await useAsyncData(
  'system-labels',
  () => {
    fetchedWithToken.value = !!authStore.token
    return labelApi.getSystemLabels()
  }
)

const labels = ref<LabelItem[]>([])

watch(() => rawData.value, (data) => {
  if (data) {
    labels.value = [...data]
  }
}, { immediate: true })

// 登录态与取数时的状态不一致就重取。不能在 setup 里立即调 refresh：水合尚未结束时它会直接复用服务端的缓存数据、不发请求，
// 所以除了监听后续的登录态变化，还要等水合完成（onNuxtReady 仅浏览器端）再核对一次
const syncListWithLogin = () => {
  if (authStore.isLoggedIn !== fetchedWithToken.value) refresh()
}

watch(() => authStore.isLoggedIn, syncListWithLogin)
onNuxtReady(syncListWithLogin)
</script>

<style scoped>
.label-page {
  display: flex;
  flex-direction: column;
  /* 与工具箱页的页头起始位置一致 */
  padding-top: 24px;
}

.label-loading,
.label-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 80px 0;
}
</style>

<!-- 非 scoped：给父布局打补丁的规则（body.page-xxx），必须保持全局 -->
<style>
/* 只在窄屏生效：桌面端给内容区加这段上内边距，会把导航栏整体往下顶 */
@media (max-width: 768px) {
  body.page-label .home-main {
    padding-top: 70px !important;
  }
}
</style>
