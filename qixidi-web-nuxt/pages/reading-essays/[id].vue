<template>
  <div class="reading-essays-detail-page">
    <h1 v-if="essay" class="sr-only">{{ essay.content.substring(0, 50) }}</h1>
    <!-- 内容区域 -->
    <main class="detail-main">
      <!-- 加载状态 -->
      <div v-if="pending" class="loading-state">
        <n-spin size="large" />
      </div>

      <!-- 错误状态 -->
      <div v-else-if="essayError" class="error-state">
        <p>加载失败</p>
        <n-button @click="refresh">重试</n-button>
      </div>

      <!-- 随笔详情 -->
      <article v-else-if="essay" class="detail-card">
        <ReadingEssaysDetailContent :essay="essay">
          <template #actions>
            <n-button v-if="isOwner && !isMobile" quaternary size="small" @click="handleEdit" title="编辑">
              <template #icon>
                <n-icon><Edit /></n-icon>
              </template>
            </n-button>
            <n-button quaternary size="small" @click="copyShareLink" title="复制链接">
              <template #icon>
                <n-icon><Share /></n-icon>
              </template>
            </n-button>
          </template>
        </ReadingEssaysDetailContent>
      </article>
    </main>
  </div>
</template>

<script setup lang="ts">
import { Share, Edit } from '@vicons/tabler'
import type { ReadingEssaysInfo } from '~/types'
import { useEssayDrawerStore } from '~/stores/essayDrawer'

definePageMeta({
  layout: false,
  showTabBar: false
})

const route = useRoute()
const readingEssaysApi = useReadingEssaysApi()
const authStore = useAuthStore()
const essayDrawerStore = useEssayDrawerStore()
const message = useMessage()

const essayId = computed(() => route.params.id as string)

const isMobile = ref(false)
onMounted(() => {
  isMobile.value = window.innerWidth < 768
})

const isOwner = computed(() => {
  if (!essay.value || !authStore.user?.uuid) return false
  return essay.value.uid === authStore.user.uuid
})

const { data: essay, pending, error: essayError, refresh } = await useAsyncData(
  () => `reading-essays-detail-${essayId.value}`,
  () => readingEssaysApi.getReadingEssaysDetail(essayId.value),
  // deep：点赞按钮（ReadingEssaysLikeButton）直接改它里面的 isFabulous / likeTimes；Nuxt 4 起 data 默认是 shallowRef，深层写入不触发更新
  { deep: true }
)

// 详情不存在：服务端渲染时直接回真实的 404（后端连不上回 503），搜索引擎不会把「加载失败」页当成有效页面收录。
// 浏览器里站内跳转进来时仍走页面内的错误态
if (import.meta.server && !essay.value) {
  throw createError({ statusCode: resolveDetailStatus(essayError.value), statusMessage: '随笔不存在' })
}

useSeo({
  title: () => essay.value?.content?.substring(0, 50) || '随笔详情',
  description: () => essay.value?.content?.replace(/\s+/g, ' ').trim() || undefined,
  type: 'article',
  article: () => (essay.value
    ? {
        publishedTime: essay.value.createTime,
        modifiedTime: essay.value.updateTime || essay.value.createTime,
        author: essay.value.author || essay.value.nickname
      }
    : undefined),
  // 不公开的随笔（私有 / 仅关注可看）不给搜索引擎看
  noindex: () => !essay.value || essay.value.dictumState !== 1
})

const copyShareLink = async () => {
  if (!essay.value) return
  const url = `${window.location.origin}/reading-essays/${essay.value.id}`
  try {
    await navigator.clipboard.writeText(url)
    message.success('链接已复制')
  } catch {
    message.error('复制失败')
  }
}

const handleEdit = () => {
  if (!essay.value) return
  essayDrawerStore.openEdit(essay.value.id)
}

watch(() => route.params.id, async (newId, oldId) => {
  if (newId !== oldId) {
    await refresh()
    window.scrollTo({ top: 0, behavior: 'instant' })
  }
})
</script>

<style scoped>
.reading-essays-detail-page {
  min-height: 100vh;
  background: var(--color-surface-warm);
}

/* 主内容区域 */
.detail-main {
  display: flex;
  justify-content: center;
  padding: 32px 24px;
}

/* 正文：不出卡片，直接落在白纸上（与列表页引语栏同语言），顶部短横线作引语锚点 */
.detail-card {
  position: relative;
  max-width: 800px;
  width: 100%;
  padding-top: 28px;
}

.detail-card::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  width: 36px;
  height: 2px;
  background: color-mix(in srgb, var(--color-primary) 40%, transparent);
}

/* 加载/错误状态 */
.loading-state,
.error-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 400px;
  gap: 16px;
  color: var(--color-ink-muted);
}

/* 响应式 */
@media (max-width: 768px) {
  .detail-main {
    padding: 16px;
  }
}
</style>
