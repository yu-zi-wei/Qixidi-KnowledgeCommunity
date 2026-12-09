<template>
  <div class="article-detail-page">
    <!-- 加载状态 -->
    <div v-if="pending" class="loading-state">
      <p>加载中...</p>
    </div>

    <!-- 错误状态 -->
    <div v-else-if="error" class="error-state">
      <p>{{ error.message }}</p>
    </div>

    <!-- 文章内容 -->
    <template v-else-if="article">
      <ArticleDetail
        :article="article"
        @collect="handleCollect"
        @like="handleLike"
        @comment="scrollToComments"
        @edit="handleEdit"
      />

      <!-- 收藏夹弹窗 -->
      <ArticleCollectionDialog
        v-model:show="showCollectionDialog"
        :article-id="article.id"
        :article-label-ids="article.labelNameList?.join(',') || ''"
        @success="onCollectionSuccess"
      />

      <!-- 评论区 -->
      <ArticleCommentSection :article-id="article.id" :article-user-id="article.userId" />
    </template>
  </div>
</template>

<script setup lang="ts">
import { ArticleAuditState } from '~/types'

// 配置页面 meta
definePageMeta({
  showTabBar: false,
  sidebar: 'article'
})

const route = useRoute()
const articleApi = useArticleApi()
const fabulousApi = useFabulousApi()
const browsingHistoryApi = useBrowsingHistoryApi()
const collectionApi = useCollectionApi()
const authStore = useAuthStore()
const authDialogStore = useAuthDialogStore()
const message = useMessage()

// 使用独立的 state 存储侧边栏数据，避免与 pageMeta 冲突
const sidebarData = useState('article-sidebar-data', () => ({
  author: null,
  articleContent: '',
  showToc: true
}))

const articleId = computed(() => route.params.id as string)
// 评论默认显示
const showComments = ref(true)
// 收藏弹窗显示
const showCollectionDialog = ref(false)

// 获取文章详情
const { data: article, pending, error, refresh } = await useAsyncData(
  `article-${articleId.value}`,
  () => articleApi.getArticleDetail(articleId.value),
  // deep：登录后要直接改它里面的点赞 / 收藏状态（isFabulous、isCollection）；Nuxt 4 起 data 默认是 shallowRef，深层写入不触发更新
  { deep: true }
)

// 详情不存在：服务端渲染时直接回真实的 404（后端连不上回 503），搜索引擎不会把「加载失败」页当成有效页面收录。
// 浏览器里站内跳转进来时仍走页面内的错误态
if (import.meta.server && !article.value) {
  throw createError({ statusCode: resolveDetailStatus(error.value), statusMessage: '文章不存在' })
}

// 登录后刷新文章详情（isFollow/isCollection/isFabulous 等字段依赖登录态）
watch(() => authStore.isLoggedIn, (val) => {
  if (val) refresh()
})

// 记录浏览足迹（登录用户；未登录后端也会静默跳过，双保险）
watch(() => article.value, (newArticle) => {
  if (!newArticle || !import.meta.client || !authStore.isLoggedIn) return
  browsingHistoryApi.addBrowsing({
    targetId: newArticle.id,
    targetTitle: newArticle.articleTitle || '',
    targetUid: newArticle.userId,
    targetType: 1
  }).catch(() => { /* 足迹记录失败不影响阅读 */ })
}, { immediate: true })

// 设置侧边栏数据（使用 watch 而不是 watchEffect，避免循环）
watch(() => article.value, (newArticle) => {
  if (newArticle) {
    sidebarData.value = {
      author: {
        userId: newArticle.userId,
        nickname: newArticle.nickname,
        avatar: newArticle.avatar,
        occupation: newArticle.occupation,
        roleId: newArticle.roleId,
        isFollow: newArticle.isFollow,
        // 统计数据
        articleCount: newArticle.articleCount,
        timeNotesCount: newArticle.timeNotesCount,
        dictumCount: newArticle.dictumCount,
        fansFollowCount: newArticle.fansFollowCount,
        fabulousCount: newArticle.fabulousCount
      },
      articleContent: newArticle.articleContent,
      showToc: true
    }
  }
}, { immediate: true })

// 滚动到评论区
const scrollToComments = () => {
  showComments.value = true
  nextTick(() => {
    const commentsSection = document.querySelector('.comment-section')
    if (commentsSection) {
      commentsSection.scrollIntoView({ behavior: 'smooth' })
    }
  })
}

// 收藏文章
const handleCollect = async () => {
  if (!authStore.isLoggedIn) {
    authDialogStore.showLoginDialog(route.fullPath)
    return
  }

  if (!article.value) return

  // 已收藏状态：取消收藏
  if (article.value.isCollection) {
    try {
      await collectionApi.removeArticleFromCollection(article.value.id)
      // 取消成功，更新状态
      article.value.isCollection = false
      article.value.collectionRecordId = undefined
      article.value.collectionTimes = (article.value.collectionTimes || 0) - 1

      // 提示用户
      message.success('已取消收藏')
    } catch (err) {
      console.error('取消收藏失败:', err)
    }
    return
  }

  // 未收藏状态：显示收藏夹弹窗
  showCollectionDialog.value = true
}

// 收藏成功回调
const onCollectionSuccess = () => {
  if (!article.value) return

  article.value.isCollection = true
  article.value.collectionTimes = (article.value.collectionTimes || 0) + 1
}

// 点赞文章
const handleLike = async () => {
  if (!authStore.isLoggedIn) {
    authDialogStore.showLoginDialog(route.fullPath)
    return
  }

  if (!article.value) return

  const hasLiked = !!article.value.isFabulous
  const newState = !hasLiked
  const oldLikeTimes = article.value.likeTimes || 0

  try {
    const requestData = {
      typeId: article.value.id,
      targetId: article.value.id,
      targetUid: article.value.userId,
      type: 1,
      targetTitle: article.value.articleTitle || '',
      labelId: article.value.labelNameList?.join(',') || ''
    }

    if (newState) {
      await fabulousApi.likeArticle(requestData)
    } else {
      await fabulousApi.cancelLikeArticle(requestData)
    }

    // 接口成功后更新 UI
    article.value.isFabulous = newState
    article.value.likeTimes = oldLikeTimes + (newState ? 1 : -1)
  } catch (err) {
    console.error('点赞操作失败:', err)
  }
}

// 编辑文章
const handleEdit = () => {
  if (!article.value) return
  navigateTo(`/write/article/${article.value.id}`)
}

// SEO：标题 / 描述 / 分享卡片（封面做分享图）/ 文章元信息 / BlogPosting 结构化数据。
// 详情接口返回的是 any，这里把用得到的字段收成一个有类型的视图
const seoArticle = computed(() => article.value as {
  id?: number | string
  userId?: string
  nickname?: string
  articleTitle?: string
  articleAbstract?: string
  articleCover?: string
  createTime?: string
  updateTime?: string
  auditState?: number
  labelNameList?: string[]
} | null)

useHead({ bodyAttrs: { class: 'page-article-detail' } })
// 站点地址直接取导出的工具，不从 useSeo 的返回值解构：入参里的取值函数会在 useSeo 调用当场被执行，
// 那时解构出来的变量还没初始化（服务端只压入不求值所以没事，浏览器里是 ReferenceError）
const siteUrl = getSiteUrl()
const articlePath = computed(() => `/articles/${articleId.value}`)
useSeo({
  title: () => seoArticle.value?.articleTitle || '文章详情',
  description: () => seoArticle.value?.articleAbstract || undefined,
  path: articlePath,
  type: 'article',
  image: () => seoArticle.value?.articleCover || undefined,
  // 未发布的文章（草稿 / 审核中 / 驳回）不给搜索引擎看
  noindex: () => !!seoArticle.value && seoArticle.value.auditState !== ArticleAuditState.PUBLISHED,
  article: () => {
    const a = seoArticle.value
    return a
      ? {
          publishedTime: a.createTime,
          modifiedTime: a.updateTime || a.createTime,
          author: a.nickname,
          tags: a.labelNameList
        }
      : undefined
  },
  jsonLd: () => {
    const a = seoArticle.value
    if (!a) return null
    return {
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: a.articleTitle,
      description: a.articleAbstract,
      image: a.articleCover ? [a.articleCover] : undefined,
      datePublished: a.createTime,
      dateModified: a.updateTime || a.createTime,
      keywords: a.labelNameList?.join(','),
      author: { '@type': 'Person', name: a.nickname, url: a.userId ? `${siteUrl}/user-home/article/${a.userId}` : undefined },
      mainEntityOfPage: `${siteUrl}${normalizeSitePath(articlePath.value, route.query)}`
    }
  }
})

// 页面挂载时立即滚动到顶部（避免从首页滚动的位置过渡）
onMounted(() => {
  window.scrollTo({ top: 0, behavior: 'instant' })

  // 文章浏览数 +1（仅已发布文章才计数，草稿/审核中/审核不通过不调用）
  if (article.value && article.value.auditState === ArticleAuditState.PUBLISHED) {
    const label = article.value.labelList?.map((l: any) => l.id).join(',') || ''
    articleApi.addBrowseCount(article.value.id, label).catch(() => {})
  }
})
</script>

<style scoped>
.article-detail-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding-top: 24px;
}

.article-detail-page :deep(.article-main-content) {
  padding-top: 28px;
}

.loading-state,
.error-state {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 400px;
  color: var(--color-ink-muted);
}
</style>

<style>
@media (max-width: 768px) {
  body.page-article-detail .home-main {
    padding-top: 70px !important;
  }
}
</style>
