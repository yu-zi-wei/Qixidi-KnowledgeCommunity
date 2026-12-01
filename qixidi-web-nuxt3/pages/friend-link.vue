<template>
  <div class="friend-link-page">
    <!-- 简单 tab 切换 -->
    <div class="fl-tabs">
      <button
        class="bm-tab"
        :class="{ active: activeTab === 'list' }"
        @click="activeTab = 'list'"
      >
        友链列表
      </button>
      <button
        class="bm-tab"
        :class="{ active: activeTab === 'apply' }"
        @click="activeTab = 'apply'"
      >
        友链申请
      </button>
    </div>

    <!-- 友链申请：复用文章详情 + 评论区 -->
    <div v-if="activeTab === 'apply'">
      <div v-if="pendingArticle" class="fl-loading">
        <n-spin size="large" />
      </div>
      <template v-else-if="articleData">
        <ArticleDetail
          :article="articleData"
          :show-edit="true"
          :show-collect="false"
          :show-abstract="false"
          @comment="scrollToComments"
          @like="handleLike"
          @edit="handleEdit"
        />
        <ArticleCommentSection :article-id="articleData.id" :article-user-id="articleData.userId" />
      </template>
    </div>

    <!-- 友链列表 -->
    <div v-else>
      <div v-if="loadingList" class="fl-loading">
        <n-spin size="large" />
      </div>
      <div v-else-if="!friendLinks.length" class="fl-empty">
        <CommonEmptyState description="暂无友链" />
      </div>
      <div v-else class="fl-grid">
        <a
          v-for="link in friendLinks"
          :key="link.id"
          :href="link.linkUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="fl-card"
        >
          <div class="fl-card-avatar">
            <img v-if="link.linkAvatar" :src="link.linkAvatar" :alt="link.linkName" />
            <span v-else class="fl-card-avatar-placeholder">{{ link.linkName?.charAt(0) }}</span>
          </div>
          <div class="fl-card-body">
            <h3 class="fl-card-name">{{ link.linkName }}</h3>
            <p class="fl-card-desc" v-if="link.linkIntro">{{ link.linkIntro }}</p>
          </div>
          <!-- 外链角标：悬停时浮现 -->
          <n-icon class="fl-card-arrow" size="16"><ArrowUpRight /></n-icon>
        </a>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import ArticleDetail from '~/components/article/ArticleDetail.vue'
import ArticleCommentSection from '~/components/article/CommentSection.vue'
import { ArrowUpRight } from '@vicons/tabler'

definePageMeta({ showTabBar: false })

useHead({
  title: '友链',
  bodyAttrs: {
    class: 'page-friend-link'
  }
})

const activeTab = ref('list')

// 友链申请：文章详情改为点击时懒加载（默认 tab 不再无条件请求）
const articleApi = useArticleApi()
const fabulousApi = useFabulousApi()
const authStore = useAuthStore()
const authDialogStore = useAuthDialogStore()

const { data: articleData, pending: pendingArticle, execute: loadArticle } = await useAsyncData(
  'friend-link-article',
  () => articleApi.getArticleDetail(-12),
  { immediate: false }
)

// 编辑文章
const handleEdit = () => {
  if (!articleData.value) return
  navigateTo(`/write/article/${articleData.value.id}`)
}

// 滚动到评论区
const scrollToComments = () => {
  nextTick(() => {
    const el = document.querySelector('.comment-section')
    if (el) el.scrollIntoView({ behavior: 'smooth' })
  })
}

// 点赞
const handleLike = async () => {
  if (!authStore.isLoggedIn) {
    authDialogStore.showLoginDialog('/friend-link')
    return
  }
  if (!articleData.value) return

  // 已赞判断与 ArticleDetail 高亮同源（isFabulous：后端 Redis 点赞时间戳）。
  // 不用 fabulousUserSet——SSR 注水后客户端拿到的不是真 Set，has() 恒 false 会让点赞永远走"新赞"分支
  const hasLiked = !!articleData.value.isFabulous
  const newState = !hasLiked
  const oldLikeTimes = articleData.value.likeTimes || 0

  try {
    const requestData = {
      typeId: articleData.value.id,
      targetId: articleData.value.id,
      targetUid: articleData.value.userId,
      type: 1,
      targetTitle: articleData.value.articleTitle || '',
      labelId: articleData.value.labelNameList?.join(',') || ''
    }

    if (newState) {
      await fabulousApi.likeArticle(requestData)
      articleData.value.isFabulous = true
    } else {
      await fabulousApi.cancelLikeArticle(requestData)
      articleData.value.isFabulous = false
    }
    articleData.value.likeTimes = oldLikeTimes + (newState ? 1 : -1)
  } catch (err) {
    console.error('点赞操作失败:', err)
  }
}

// 友链列表：默认 tab，useAsyncData 失败返回 null（水合自动重取，SSR 失败不会水合错乱）
const friendLinkApi = useFriendLinkApi()
const { data: friendLinkData, pending: loadingList } = await useAsyncData(
  'friend-link-list',
  async () => {
    try {
      const res = await friendLinkApi.getFriendLinkList()
      return res?.rows || null
    } catch {
      return null
    }
  }
)
const friendLinks = computed(() => friendLinkData.value || [])

// 切到友链申请时才拉取文章详情（数据已存在则跳过）
watch(activeTab, (tab) => {
  if (tab === 'apply' && !articleData.value) loadArticle()
})
</script>

<style>
.friend-link-page {
  display: flex;
  flex-direction: column;
  padding-top: 10px;
}

/* 简单 tab 切换（tab 样式走全局 .bm-tab 书签语言） */
.fl-tabs {
  display: flex;
  gap: var(--space-2);
  padding-top: 16px;
  /* 方块与底部 hairline 拉开距离，不贴线（用户三轮校距定值 6px） */
  padding-bottom: 6px;
  margin-bottom: 15px;
  border-bottom: 1px solid var(--color-border-light);
}

/* 加载/空状态 */
.fl-loading,
.fl-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 80px 0;
}

/* 友链条目：绿色胶囊卡——淡绿底 + 绿色边框线，左右两端纯圆角（半圆），不用投影。
   配色与形状均为用户指定：绿 #4ad4a4、底色 #f8fdfc、两端半圆。
   半圆端要求卡片不能太宽：列宽按 280px 起自动排布（宽屏三列、中等宽度两列、手机一列）。
   边框 / 文字由绿色基色 color-mix 派生：边框 45%、文字压到与墨色各半（基色在白底上对比度只有 1.9:1，不能直接作文字色） */
.fl-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 14px 16px;
}

.fl-card {
  --fl-green: #4ad4a4;
  --fl-card-bg: #f8fdfc;
  --fl-green-ink: color-mix(in srgb, var(--fl-green) 50%, var(--color-ink));
  position: relative;
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 18px 22px;
  background: var(--fl-card-bg);
  border: 1px solid color-mix(in srgb, var(--fl-green) 45%, transparent);
  border-radius: var(--radius-full);
  text-decoration: none;
  transition: background-color var(--transition-base), border-color var(--transition-base);
}

/* 深色下底色换成绿色基色混入墨黑页底 */
:root.dark .fl-card {
  --fl-card-bg: color-mix(in srgb, var(--fl-green) 7%, var(--color-page-bg));
}

/* hover：绿意加深一档 */
.fl-card:hover {
  background: color-mix(in srgb, var(--fl-green) 14%, var(--color-page-bg));
  border-color: color-mix(in srgb, var(--fl-green) 85%, transparent);
}

/* 外链角标贴在右端半圆的中轴上，悬停时浮现 */
.fl-card-arrow {
  position: absolute;
  top: 50%;
  right: 18px;
  color: var(--fl-green-ink);
  opacity: 0;
  transform: translate(-4px, calc(-50% + 4px));
  transition: opacity var(--transition-base), transform var(--transition-base);
}

.fl-card:hover .fl-card-arrow {
  opacity: 1;
  transform: translateY(-50%);
}

.fl-card-avatar {
  width: 52px;
  height: 52px;
  border-radius: var(--radius-full);
  overflow: hidden;
  flex-shrink: 0;
  /* 头像描一圈同色系的绿线：浅色头像在浅绿卡面上不糊边 */
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--fl-green) 40%, transparent);
}

.fl-card-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.fl-card-avatar-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  background: color-mix(in srgb, var(--fl-green) 20%, var(--color-page-bg));
  color: var(--fl-green-ink);
  font-size: var(--text-lg);
  font-weight: 600;
}

.fl-card-body {
  flex: 1;
  min-width: 0;
  /* 给右端的外链角标让位，标题省略号不压在角标下 */
  padding-right: 28px;
}

.fl-card-name {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--color-ink);
  margin: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  transition: color var(--transition-fast);
}

.fl-card:hover .fl-card-name {
  color: var(--fl-green-ink);
}

.fl-card-desc {
  font-size: var(--text-xs);
  color: var(--color-ink-muted);
  margin: 6px 0 0;
  line-height: var(--leading-normal);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

@media (max-width: 768px) {
  body.page-friend-link .home-main {
    padding-top: 60px !important;
  }
}
</style>
