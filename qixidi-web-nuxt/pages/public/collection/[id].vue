<template>
  <PublicDetailPage
    kind="收藏夹"
    :name="collectionData?.collectionName"
    :description="collectionData?.collectionIntroduce"
    :owner="owner"
    section-title="收藏文章"
    v-model:search="searchKeyword"
    :meta-items="metaItems"
    :article-total="articleTotal"
    :page-size="pageSize"
    :current-page="currentPage"
    :error="!collectionData"
    @page-change="handlePageChange"
  >
    <!-- 收藏夹没有封面：用一个书签图标方块 -->
    <template #cover-icon>
      <n-icon :size="36"><Bookmark /></n-icon>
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
import { Bookmark } from '@vicons/tabler'
import { formatTime, getFullDateTime } from '~/utils/formatTime'
import type { UserInfoVo } from '~/composables/useSpecialDetailApi'

definePageMeta({ layout: 'blank' })

const route = useRoute()
const collectionId = computed(() => Number(route.params.id))
const collectionApi = useCollectionApi()
const specialDetailApi = useSpecialDetailApi()

const articleListRef = ref<InstanceType<typeof CommonArticleList> | null>(null)
const pageSize = 20

// --- 收藏夹详情 ---
const { data: collectionData, error: collectionError } = await useAsyncData(
  `collection-detail-${collectionId.value}`,
  () => collectionApi.getCollectionDetail(collectionId.value),
  { server: true }
)

// 详情不存在：服务端渲染时直接回真实的 404（后端连不上回 503），搜索引擎不会把「加载失败」页当成有效页面收录。
// 浏览器里站内跳转进来时仍走页面内的错误态
if (import.meta.server && !collectionData.value) {
  throw createError({ statusCode: resolveDetailStatus(collectionError.value), statusMessage: '收藏夹不存在' })
}

// --- 用户信息 ---
const { data: userInfo } = await useAsyncData(
  `collection-user-${collectionId.value}`,
  () => {
    if (!collectionData.value?.uid) return null
    return specialDetailApi.getUserInfo(collectionData.value.uid) as Promise<UserInfoVo>
  },
  { server: true, watch: [() => collectionData.value?.uid] }
)

// 头部作者
const owner = computed(() => {
  const user = userInfo.value
  const uid = collectionData.value?.uid
  if (!user || !uid) return undefined
  return { name: user.nickname || user.username || '', avatar: user.avatar, link: `/user-home/article/${uid}` }
})

// 头部元信息
const metaItems = computed(() => {
  const data = collectionData.value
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

const cacheKey = computed(() => `collection-articles-${collectionId.value}-${currentPage.value}-${apiKeyword.value}`)

const { data: articleData } = await useAsyncData(
  cacheKey,
  () => collectionApi.getCollectionArticles({
    collectionId: collectionId.value,
    pageNum: currentPage.value,
    pageSize,
    articleTitle: apiKeyword.value || undefined
  })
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
      collectionArticleScroll: scrollTop
    }, '')
  }
}

// 恢复滚动位置
onMounted(() => {
  if (import.meta.client && window.history.state?.collectionArticleScroll) {
    nextTick(() => {
      articleListRef.value?.restoreScroll(window.history.state.collectionArticleScroll)
    })
  }
})

// SEO
useSeo({
  title: () => (collectionData.value?.collectionName ? `收藏夹详情-${collectionData.value.collectionName}` : '收藏夹'),
  description: () => collectionData.value?.collectionIntroduce || collectionData.value?.collectionName || undefined,
  noindex: () => !collectionData.value
})
</script>
