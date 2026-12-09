<template>
  <div>
    <!-- 未登录提示 -->
    <div v-if="!authStore.isLoggedIn" class="login-prompt-card">
      <div class="login-prompt-content">
        <n-icon :size="32" class="lock-icon">
          <Lock />
        </n-icon>
        <h3>需要登录</h3>
        <p>登录后查看关注用户的文章动态</p>
        <button class="login-btn-prompt" @click="authDialogStore.showLoginDialog('/follow')">
          立即登录
        </button>
      </div>
    </div>

    <template v-else>
      <!-- 关注用户列表（横向滚动） -->
      <div class="follow-users-card">
        <div class="follow-header">
          <n-icon :size="16">
            <Heart />
          </n-icon>
          <span>关注列表</span>
        </div>

        <div v-if="followUsers.length" class="follow-users-scroll">
          <NuxtLink
            v-for="user in followUsers"
            :key="user.userId || user.uuid"
            :to="`/user-home/article/${user.userId || user.uuid}`"
            target="_blank"
            class="follow-user-item"
          >
            <img :src="user.avatar" :alt="user.nickname" class="follow-avatar" loading="lazy" decoding="async" />
            <span class="follow-name">{{ user.nickname }}</span>
          </NuxtLink>
        </div>
        <p v-else class="follow-empty">还没有关注任何用户</p>
      </div>

      <!-- 推荐 / 最新 切换标签 -->
      <div class="custom-tabs">
        <button
          v-for="tab in tabs"
          :key="tab.value"
          class="tab-button"
          :class="{ active: activeTab === tab.value }"
          @click="handleTabChange(tab.value)"
        >
          {{ tab.label }}
        </button>
      </div>

      <div v-if="articles.length === 0 && !loadingMore" class="empty-state">
        <p>暂无文章</p>
      </div>

      <ArticleList
        v-show="articles.length > 0"
        :articles="articles"
        :loading="loadingMore"
        :no-more="noMore"
        @load-more="loadMore"
      />
    </template>
  </div>
</template>

<script setup lang="ts">
import { Lock, Heart } from '@vicons/tabler'
import type { FollowUser } from '~/types'

definePageMeta({
  showTabBar: true,
  sidebar: 'home',
  middleware: 'auth'
})

useHead({ title: '关注', bodyAttrs: { class: 'page-home' } })

const route = useRoute()
const authStore = useAuthStore()
const authDialogStore = useAuthDialogStore()
const articleApi = useArticleApi()
const userApi = useUserApi()
const labelStore = useLabelStore()

// ============ 关注用户列表（需登录） ============
const followUsers = ref<FollowUser[]>([])

// 页面挂载时初始化数据
onMounted(async () => {
  // 加载标签列表
  if (!labelStore.loaded) {
    await labelStore.fetchLabelList()
  }

  // 加载关注用户列表（需要登录）
  if (authStore.isLoggedIn) {
    try {
      const users = await userApi.getFollowList(1)
      followUsers.value = users || []
    } catch {
      followUsers.value = []
    }
  }
})

// ============ 子标签：推荐 / 最新 ============
// 标签配置
const tabs = [
  { label: '最新', value: 'latest', sortType: 2 },  // 按时间
  { label: '推荐', value: 'recommend', sortType: 1 }  // 按权重
]

// 当前激活的标签（默认最新）
const activeTab = ref('latest')

// Store key：根据当前标签动态生成
const storeKey = computed(() => `follow-${activeTab.value}`)

// 使用无限滚动 Hook
const { articles, loadingMore, noMore, loadMore, initArticles } = useInfiniteScroll({
  fetchFn: (page) => articleApi.getFollowList({
    pageNum: page,
    pageSize: 10,
    sortType: activeTab.value === 'latest' ? 2 : 1  // 最新=2, 推荐=1
  }),
  storeKey: storeKey
})

// 标签切换时重新加载数据
const handleTabChange = (value: string) => {
  if (activeTab.value === value) return
  activeTab.value = value
  // 切换页签后 storeKey 变了：重新拉新页签的第 1 页
  initArticles()
}
</script>

<style scoped>
/* === 登录提示卡片 === */
.login-prompt-card {
  background: var(--color-surface);
  border-radius: var(--radius-md);
  padding: 60px var(--space-5);
  margin-bottom: var(--space-4);
  border: 1px solid var(--color-border-light);
  text-align: center;
}

.login-prompt-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-4);
}

.lock-icon {
  color: var(--color-ink-muted);
  opacity: 0.6;
}

.login-prompt-content h3 {
  font-size: var(--text-xl);
  font-weight: 600;
  color: var(--color-ink);
  margin: 0;
}

.login-prompt-content p {
  font-size: var(--text-sm);
  color: var(--color-ink-light);
  margin: 0;
}

.login-btn-prompt {
  margin-top: var(--space-2);
  padding: var(--space-2) var(--space-6);
  background: var(--color-primary);
  color: white;
  border: none;
  border-radius: var(--radius-sm);
  font-size: var(--text-sm);
  font-weight: 500;
  cursor: pointer;
  transition: all var(--transition-base);
}

.login-btn-prompt:hover {
  opacity: 0.9;
}

/* === 关注用户列表 === */
.follow-users-card {
  background: var(--card-bg);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  border-radius: var(--radius-md);
  padding: 10px 16px;
  margin-bottom: var(--space-4);
  border: none;
}

:root.dark .follow-users-card {
  background: rgba(255, 255, 255, 0.04);
}

.follow-header {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 500;
  color: var(--color-ink-muted);
  margin-bottom: 8px;
}

.follow-users-scroll {
  display: flex;
  gap: var(--space-3);
  overflow-x: auto;
  scrollbar-width: none;
}

.follow-users-scroll::-webkit-scrollbar {
  display: none;
}

.follow-user-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
  text-decoration: none;
  transition: all var(--transition-fast);
}

.follow-user-item:hover {
  opacity: 0.7;
}

.follow-avatar {
  width: 32px;
  height: 32px;
  border-radius: var(--radius-full);
  object-fit: cover;
  background: var(--color-surface-dim);
  border: 1px solid var(--color-border-light);
}

.follow-name {
  font-size: 12px;
  color: var(--color-ink-muted);
  max-width: 48px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  text-align: center;
}

.follow-empty {
  font-size: var(--text-sm);
  color: var(--color-ink-muted);
  text-align: center;
  padding: var(--space-2) 0;
}

/* === 自定义 Tabs === */
.custom-tabs {
  display: flex;
  gap: 4px;
  margin-bottom: 16px;
  padding: 0 4px;
}

.tab-button {
  padding: 6px 14px;
  font-size: 14px;
  font-weight: 500;
  color: var(--color-ink-light);
  background: transparent;
  border: none;
  border-bottom: 2px solid transparent;
  cursor: pointer;
  transition: all 0.2s ease;
  white-space: nowrap;
}

.tab-button:hover {
  color: var(--color-ink);
}

.tab-button.active {
  color: var(--color-primary);
  border-bottom-color: var(--color-primary);
}

/* === 空状态 === */
.empty-state {
  text-align: center;
  padding: 60px var(--space-5);
  color: var(--color-ink-muted);
}

.empty-state p {
  font-size: var(--text-sm);
  margin: 0;
}
</style>
