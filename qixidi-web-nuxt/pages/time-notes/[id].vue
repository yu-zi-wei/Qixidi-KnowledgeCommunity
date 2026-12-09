<template>
  <div class="time-notes-detail-page">
    <!-- 没写标题的小记：正文里的标题才是可见的主标题，这里补一个给屏幕阅读器和搜索引擎 -->
    <h1 v-if="note && !note.title" class="sr-only">时光小记</h1>
    <!-- 内容区域 -->
    <main class="detail-main">
      <div class="detail-column">
        <!-- 加载状态 -->
        <div v-if="pending" class="loading-state">
          <n-spin size="large" />
        </div>

        <!-- 错误状态 -->
        <div v-else-if="noteError" class="error-state">
          <p>加载失败</p>
          <n-button @click="handleRefresh">重试</n-button>
        </div>

        <!-- 时光小记详情 -->
        <article v-else-if="note" class="detail-card">
          <div class="detail-actions">
            <n-button v-if="isOwner" quaternary size="small" @click="handleEdit" title="编辑">
              <template #icon>
                <n-icon><Edit /></n-icon>
              </template>
            </n-button>
            <n-button quaternary size="small" @click="copyShareLink" title="分享">
              <template #icon>
                <n-icon><Share /></n-icon>
              </template>
            </n-button>
          </div>
          <TimeNotesDetailContent :note="note" />
          <!-- 底部操作行：点赞（评论区上方，与正文同轴线） -->
          <div class="detail-footer-actions">
            <TimeNotesLikeButton :note="note" />
          </div>
        </article>

        <!-- 评论区 -->
        <ThreadedCommentSection
          v-if="note"
          class="detail-comment"
          :biz-id="noteId"
          :biz-uid="note.uid"
          :fetch-list="fetchCommentList"
          :submit="submitComment"
          :remove="removeComment"
        />
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
import { Share, Edit } from '@vicons/tabler'
import type { CommentSubmitPayload, PageQuery, TimeNotesInfo } from '~/types'

definePageMeta({
  layout: false,
  showTabBar: false
})

const route = useRoute()
const router = useRouter()
const timeNotesApi = useTimeNotesApi()
const timeNotesCommentApi = useTimeNotesCommentApi()
const authStore = useAuthStore()

const noteId = computed(() => route.params.id as string)

const isOwner = computed(() => {
  if (!note.value || !authStore.user?.uuid) return false
  return note.value.uid === authStore.user.uuid
})

const { data: note, pending, error: noteError, refresh } = await useAsyncData(
  () => `time-notes-detail-${noteId.value}`,
  () => timeNotesApi.getTimeNotesDetail(Number(noteId.value)),
  // deep：点赞按钮（TimeNotesLikeButton）直接改它里面的 isLiked / likeTimes；Nuxt 4 起 data 默认是 shallowRef，深层写入不触发更新
  { deep: true }
)

// 详情不存在：服务端渲染时直接回真实的 404（后端连不上回 503），搜索引擎不会把「加载失败」页当成有效页面收录。
// 浏览器里站内跳转进来时仍走页面内的错误态
if (import.meta.server && !note.value) {
  throw createError({ statusCode: resolveDetailStatus(noteError.value), statusMessage: '时光小记不存在' })
}

useSeo({
  title: () => note.value?.title || note.value?.content?.substring(0, 50) || '时光小记详情',
  // 描述：正文去掉代码块、图片和 Markdown 符号后的前 160 字
  description: () =>
    (note.value?.content || '')
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
      .replace(/#>*`~_\[\]()!|-]/g, '')
      .replace(/\s+/g, ' ')
      .trim() || undefined,
  type: 'article',
  article: () => (note.value ? { publishedTime: note.value.recordTime } : undefined),
  noindex: () => !note.value
})

// 分享小记（标题可为空 → 截取正文兜底，与 useHead 的标题语义一致）
const { shareLink } = useShareLink()
const copyShareLink = () => {
  if (!note.value) return
  const title = note.value.title || note.value.content?.substring(0, 50) || '时光小记'
  shareLink(title, `/time-notes/${note.value.id}`, note.value.createBy)
}

const handleEdit = () => {
  if (!note.value) return
  router.push(`/write/note/${note.value.id}`)
}

const handleRefresh = () => {
  refresh()
}

// 评论区数据注入（业务 id 通过闭包组装，组件本身业务无关）
const fetchCommentList = (pageQuery: PageQuery) =>
  timeNotesCommentApi.getCommentList(noteId.value, pageQuery)

const submitComment = (payload: CommentSubmitPayload) =>
  timeNotesCommentApi.addComment({ timeNotesId: noteId.value, ...payload })

const removeComment = (id: string | number) =>
  timeNotesCommentApi.deleteComment(id)

watch(() => route.params.id, async (newId, oldId) => {
  if (newId !== oldId) {
    await refresh()
    window.scrollTo({ top: 0, behavior: 'instant' })
  }
})
</script>

<style scoped>
.time-notes-detail-page {
  min-height: 100vh;
  /* 整页一张纸：交给全局 page-bg，页面自身不铺底 */
  background: var(--color-page-bg);
}

/* 主内容区域 */
.detail-main {
  display: flex;
  justify-content: center;
  padding: 32px 24px;
}

.detail-column {
  width: 100%;
  max-width: 800px;
}

.detail-comment {
  margin-top: var(--space-4);
}

.detail-card {
  max-width: 800px;
  width: 100%;
  /* 正文纸片：无投影（白页下纸片与页底同色，靠 hairline 描边浮起） */
  background: var(--color-paper);
  border: 1px solid var(--color-border-light);
  border-radius: var(--radius-md);
  overflow: hidden;
  position: relative;
}

.detail-actions {
  position: absolute;
  top: 16px;
  right: 16px;
  display: flex;
  gap: 4px;
  z-index: 10;
}

/* 底部点赞行：与正文 padding 同轴线（32px，移动端 16px），hairline 出形，点赞靠右 */
.detail-footer-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  padding: 10px 32px;
  border-top: 1px solid var(--color-border-light);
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

  .detail-footer-actions {
    padding: 8px 16px;
  }
}
</style>
