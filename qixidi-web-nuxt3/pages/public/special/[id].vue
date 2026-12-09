<template>
  <PublicDetailPage
    kind="专栏"
    :name="specialData?.specialName"
    :description="specialData?.specialIntroduce"
    :cover="specialData?.cover"
    :owner="owner"
    section-title="专栏文章"
    v-model:search="searchKeyword"
    :meta-items="metaItems"
    :article-total="articleTotal"
    :page-size="pageSize"
    :current-page="currentPage"
    :error="!specialData"
    @page-change="handlePageChange"
  >
    <!-- 没有封面时：合集类的叠层图标方块 -->
    <template #cover-icon>
      <CommonGroupCoverIcon :size="36" />
    </template>

    <!-- 专栏拥有者：管理专栏内容 -->
    <template v-if="showOwnerActions" #actions>
      <n-button size="small" @click="navigateTo(`/admin/column-content/${specialData.id}?name=${encodeURIComponent(specialData.specialName)}`)">
        内容管理
      </n-button>
    </template>

    <CommonArticleList
      ref="articleListRef"
      :article-list="articleList"
      :empty-text="apiKeyword ? '没有找到相关文章' : '暂无文章'"
      @save-state="handleSaveState"
    />
  </PublicDetailPage>
</template>

<script setup lang="ts">
import { formatTime, getFullDateTime } from '~/utils/formatTime'

definePageMeta({ layout: 'blank' })

const route = useRoute()
const specialId = computed(() => Number(route.params.id))
const specialDetailApi = useSpecialDetailApi()

const authStore = useAuthStore()
const articleListRef = ref<InstanceType<typeof CommonArticleList> | null>(null)
const pageSize = 20

// --- 专栏详情 ---
const { data: specialData, error: specialError } = await useAsyncData(
  `special-detail-${specialId.value}`,
  () => specialDetailApi.getSpecialDetail(specialId.value),
  { server: true }
)

// 详情不存在：服务端渲染时直接回真实的 404（后端连不上回 503），搜索引擎不会把「加载失败」页当成有效页面收录。
// 浏览器里站内跳转进来时仍走页面内的错误态
if (import.meta.server && !specialData.value) {
  throw createError({ statusCode: resolveDetailStatus(specialError.value), statusMessage: '专栏不存在' })
}

// 是否是专栏拥有者
const isOwner = computed(() => authStore.user?.uuid && authStore.user.uuid === specialData.value?.uid)

// 登录态要到客户端才有：服务端渲染时一律不输出「内容管理」，挂载后再按归属显示，避免水合不一致
const showOwnerActions = ref(false)
onMounted(() => {
  showOwnerActions.value = !!isOwner.value
})

// --- 用户信息 ---
const { data: userInfo } = await useAsyncData(
  `special-user-${specialId.value}`,
  () => {
    if (!specialData.value?.uid) return null
    return specialDetailApi.getUserInfo(specialData.value.uid)
  },
  { server: true, watch: [() => specialData.value?.uid] }
)

// 头部作者
const owner = computed(() => {
  const user = userInfo.value
  const uid = specialData.value?.uid
  if (!user || !uid) return undefined
  return { name: user.nickname || user.username || '', avatar: user.avatar, link: `/user-home/article/${uid}` }
})

// 头部元信息
const metaItems = computed(() => {
  const data = specialData.value
  if (!data) return []
  return [
    { text: `${data.includedCount || 0} 篇文章` },
    ...(data.createTime ? [{ text: formatTime(data.createTime), title: getFullDateTime(data.createTime) }] : [])
  ]
})

// --- 文章列表 ---
const currentPage = computed(() => Number(route.query.page) || 1)
const searchKeyword = ref((route.query.search as string) || '')
const apiKeyword = ref(searchKeyword.value)
const articleList = ref<any[]>([])
const articleTotal = ref(0)

// 防抖：输入停止 400ms 后触发搜索
let debounceTimer: ReturnType<typeof setTimeout> | null = null
watch(searchKeyword, (val) => {
  if (debounceTimer) clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => {
    apiKeyword.value = val
  }, 400)
})

const cacheKey = computed(() => `special-articles-${specialId.value}-${currentPage.value}-${apiKeyword.value}`)

const { data: articleData } = await useAsyncData(
  cacheKey,
  () => {
    if (!specialData.value?.uid) return null
    return specialDetailApi.getSpecialArticles({
      userId: specialData.value.uid,
      specialId: specialId.value,
      pageNum: currentPage.value,
      pageSize,
      articleTitle: apiKeyword.value || undefined,
      auditState: 2
    })
  },
  { watch: [() => specialData.value?.uid] }
)

watch(() => articleData.value, (data) => {
  if (data) {
    articleList.value = data.rows || []
    articleTotal.value = data.total || 0
  }
}, { immediate: true })

const handlePageChange = (page: number) => {
  navigateTo({ query: { ...route.query, page } })
}

// 同步 URL search 参数
watch(() => route.query.search, (val) => {
  const keyword = (val as string) || ''
  searchKeyword.value = keyword
  apiKeyword.value = keyword
})

const handleSaveState = (scrollTop: number) => {
  if (import.meta.client) {
    history.replaceState({
      ...(window.history.state || {}),
      specialArticleScroll: scrollTop
    }, '')
  }
}

// 恢复滚动位置
onMounted(() => {
  if (import.meta.client && window.history.state?.specialArticleScroll) {
    nextTick(() => {
      articleListRef.value?.restoreScroll(window.history.state.specialArticleScroll)
    })
  }
})

// SEO
useSeo({
  title: () => (specialData.value?.specialName ? `专栏详情-${specialData.value.specialName}` : '专栏'),
  description: () => specialData.value?.specialIntroduce || specialData.value?.specialName || undefined,
  noindex: () => !specialData.value
})
</script>
