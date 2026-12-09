<template>
  <PublicDetailPage
    kind="标签"
    :name="labelData?.labelName"
    :description="labelData?.labelDescribe"
    section-title="相关文章"
    v-model:search="searchKeyword"
    :meta-items="metaItems"
    :article-total="articleTotal"
    :page-size="pageSize"
    :current-page="currentPage"
    :error="!labelData"
    @page-change="handlePageChange"
  >
    <!-- 标签图标是后台配置的一段 SVG：铺满方块；没有配置时用标签图标占位 -->
    <template #cover-icon>
      <div v-if="labelData?.labelCover" class="label-cover" v-html="labelData.labelCover" />
      <n-icon v-else :size="36"><Tag /></n-icon>
    </template>

    <!-- 加载状态 -->
    <div v-if="articlePending" class="label-loading">
      <n-spin size="large" />
    </div>

    <!-- 文章列表 -->
    <CommonArticleList
      v-else
      ref="articleListRef"
      :article-list="articleList"
      :empty-text="apiKeyword ? '没有找到相关文章' : '暂无文章'"
      @save-state="handleSaveState"
    />
  </PublicDetailPage>
</template>

<script setup lang="ts">
import { Tag } from '@vicons/tabler'
import { formatTime, getFullDateTime } from '~/utils/formatTime'

definePageMeta({ layout: 'blank' })

const route = useRoute()
const api = useApi()
const labelApi = useLabelApi()

const labelId = computed(() => Number(route.params.id))
const articleListRef = ref<InstanceType<typeof CommonArticleList> | null>(null)
const pageSize = 20

// --- 标签详情 ---
const { data: labelData, error: labelError } = await useAsyncData(
  `label-detail-${labelId.value}`,
  () => labelApi.getLabelInfo(labelId.value),
  { server: true }
)

// 详情不存在：服务端渲染时直接回真实的 404（后端连不上回 503），搜索引擎不会把「加载失败」页当成有效页面收录。
// 浏览器里站内跳转进来时仍走页面内的错误态
if (import.meta.server && !labelData.value) {
  throw createError({ statusCode: resolveDetailStatus(labelError.value), statusMessage: '标签不存在' })
}

// 头部元信息
const metaItems = computed(() => {
  const data = labelData.value
  if (!data) return []
  return [
    { text: `${data.articleNumber || 0} 篇文章` },
    { text: `${data.followNumber || 0} 关注` },
    ...(data.createTime ? [{ text: formatTime(data.createTime), title: getFullDateTime(data.createTime) }] : [])
  ]
})

// --- 文章列表 ---
const currentPage = computed(() => Number(route.query.page) || 1)
const searchKeyword = ref((route.query.search as string) || '')
const apiKeyword = ref(searchKeyword.value)

// 防抖：输入停止 400ms 后触发搜索
let debounceTimer: ReturnType<typeof setTimeout> | null = null
watch(searchKeyword, (val) => {
  if (debounceTimer) clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => {
    apiKeyword.value = val
  }, 400)
})

const cacheKey = computed(() => `label-articles-${labelId.value}-${currentPage.value}-${apiKeyword.value}`)

const { data: articleData, pending: articlePending } = await useAsyncData(
  cacheKey,
  () => api.postPage<any>('/white/article/list', {
    pageNum: currentPage.value,
    pageSize,
    labelId: String(labelId.value),
    auditState: 2,
    articleTitle: apiKeyword.value || undefined
  })
)

const articleList = computed(() => articleData.value?.rows || [])
const articleTotal = computed(() => articleData.value?.total || 0)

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
      labelArticleScroll: scrollTop
    }, '')
  }
}

// 恢复滚动位置
onMounted(() => {
  if (import.meta.client && window.history.state?.labelArticleScroll) {
    nextTick(() => {
      articleListRef.value?.restoreScroll(window.history.state.labelArticleScroll)
    })
  }
})

// SEO
useSeo({
  title: () => (labelData.value?.labelName ? `标签详情-${labelData.value.labelName}` : '标签'),
  description: () => labelData.value?.labelDescribe || labelData.value?.labelName || undefined,
  noindex: () => !labelData.value
})
</script>

<style scoped>
/* 标签图标 SVG：撑满头部方块（源文件自带固定宽高，不覆盖会露出被裁掉的一角） */
.label-cover {
  width: 100%;
  height: 100%;
}

.label-cover :deep(svg) {
  display: block;
  width: 100%;
  height: 100%;
}

.label-loading {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
