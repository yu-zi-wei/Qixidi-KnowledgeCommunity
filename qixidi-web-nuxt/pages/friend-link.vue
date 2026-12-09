<template>
  <div class="friend-link-page">
    <h1 class="sr-only">友情链接</h1>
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
            <img v-if="link.linkAvatar" :src="link.linkAvatar" :alt="link.linkName" loading="lazy" decoding="async" />
            <span v-else class="fl-card-avatar-placeholder">{{ link.linkName?.charAt(0) }}</span>
          </div>
          <div class="fl-card-body">
            <h3 class="fl-card-name">{{ link.linkName }}</h3>
            <!-- 描述只展示一行，超出省略；完整内容放在 title 里悬停可见 -->
            <p class="fl-card-desc text-ellipsis" v-if="link.linkIntro" :title="introText(link.linkIntro)">{{ introText(link.linkIntro) }}</p>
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
  bodyAttrs: {
    class: 'page-friend-link'
  }
})
useSeo({ title: '友链', description: '栖息地的友情链接，欢迎交换友链。' })

const activeTab = ref('list')

// 友链申请：文章详情改为点击时懒加载（默认 tab 不再无条件请求）
const articleApi = useArticleApi()
const fabulousApi = useFabulousApi()
const authStore = useAuthStore()
const authDialogStore = useAuthDialogStore()

const { data: articleData, pending: pendingArticle, execute: loadArticle } = await useAsyncData(
  'friend-link-article',
  () => articleApi.getArticleDetail(-12),
  // deep：点赞后要直接改它里面的 isFabulous / likeTimes；Nuxt 4 起 data 默认是 shallowRef，深层写入不触发更新
  { immediate: false, deep: true }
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
// 简介是后台粘贴进来的，可能带换行。换行写进 title 属性后，浏览器解析 HTML 时会把 \r\n 规范成 \n，
// 和客户端手里的原串对不上（水合告警），所以统一压成空格
const introText = (intro: string) => intro.replace(/[\r\n\t]+/g, ' ').trim()

// 切到友链申请时才拉取文章详情（数据已存在则跳过）
watch(activeTab, (tab) => {
  if (tab === 'apply' && !articleData.value) loadArticle()
})
</script>

<style scoped>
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

/* 页签的底色块用胶囊大圆角（与二级导航同款），不用全局书签的小方角 */
.fl-tabs .bm-tab {
  border-radius: var(--radius-full);
}

/* 加载/空状态 */
.fl-loading,
.fl-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 80px 0;
}

/* 友链条目：墨蓝胶囊——品牌墨蓝淡染的底 + 墨蓝虚线边框，左右两端纯圆角（半圆），不出投影。 */
.fl-grid {
  display: grid;
  /* 两列等宽靠左排，每列最长 420px（胶囊卡不宜太长），列间隔比行间隔宽一档，两列读起来是分开的两组。
     minmax(0, …) 让长标题在列内省略，不撑开挤压相邻列 */
  grid-template-columns: repeat(2, minmax(0, 420px));
  gap: 14px var(--space-8);
}

.fl-card {
  /* 墨蓝的染度：深色底上要比浅色多染几档才显色，深色主题只覆盖这组数值 */
  --fl-tint: 7%;
  --fl-line: 28%;
  --fl-tint-hover: 14%;
  --fl-line-hover: 55%;
  --fl-ring: 28%;

  position: relative;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px 18px;
  background: color-mix(in srgb, var(--color-primary) var(--fl-tint), var(--color-page-bg));
  border: 1px dashed color-mix(in srgb, var(--color-primary) var(--fl-line), transparent);
  border-radius: var(--radius-full);
  text-decoration: none;
  transition: background-color var(--transition-base), border-color var(--transition-base);
}

:root.dark .fl-card {
  --fl-tint: 9%;
  --fl-line: 40%;
  --fl-tint-hover: 18%;
  --fl-line-hover: 75%;
  --fl-ring: 45%;
}

/* hover：墨蓝多染一档（卡底与边线同步加深） */
.fl-card:hover {
  background: color-mix(in srgb, var(--color-primary) var(--fl-tint-hover), var(--color-page-bg));
  border-color: color-mix(in srgb, var(--color-primary) var(--fl-line-hover), transparent);
}

/* 外链角标贴在右端半圆的中轴上，悬停时浮现 */
.fl-card-arrow {
  position: absolute;
  top: 50%;
  right: 16px;
  color: var(--color-primary);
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
  /* 头像描一圈同色系的墨蓝线：浅色头像在淡蓝卡面上不糊边 */
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--color-primary) var(--fl-ring), transparent);
}

.fl-card-avatar :deep(img) {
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
  background: color-mix(in srgb, var(--color-primary) 16%, var(--color-page-bg));
  color: var(--color-primary);
  font-size: var(--text-lg);
  font-weight: 600;
}

.fl-card-body {
  flex: 1;
  min-width: 0;
  /* 给右端的外链角标让位，标题省略号不压在角标下 */
  padding-right: 22px;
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
  color: var(--color-primary);
}

.fl-card-desc {
  font-size: var(--text-xs);
  color: var(--color-ink-muted);
  margin: 4px 0 0;
  line-height: var(--leading-normal);
}

/* 两列时每张卡不小于原来的最小列宽 280px：侧栏约占 312px，视口到 904px 时内容区 592px 刚好放下两张（含 32px 列间隔），再窄退回单列 */
@media (max-width: 903px) {
  .fl-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>

<!-- 非 scoped：给父布局打补丁的规则（body.page-xxx），必须保持全局 -->
<style>
/* 只在窄屏生效：桌面端给内容区加这段上内边距，会把导航栏整体往下顶 */
@media (max-width: 768px) {
  body.page-friend-link .home-main {
    padding-top: 60px !important;
  }
}
</style>
