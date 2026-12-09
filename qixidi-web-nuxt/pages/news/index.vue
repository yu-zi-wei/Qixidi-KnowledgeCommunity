<template>
  <div class="news-page">
    <!-- 竖向菜单 -->
    <nav class="news-sidebar">
      <template v-for="tab in tabs" :key="tab.type">
        <span
          v-if="tab.type === 4 && isMobile"
          class="news-tab disabled"
        >
          <span class="tab-label">{{ tab.label }}</span>
          <span v-if="getUnreadCount(tab.type) > 0" class="tab-badge">
            {{ getUnreadCount(tab.type) > 99 ? '99+' : getUnreadCount(tab.type) }}
          </span>
        </span>
        <NuxtLink
          v-else
          :to="{ path: '/news', query: tab.type === 1 ? undefined : { type: tab.type } }"
          class="news-tab"
          :class="{ active: currentType === tab.type }"
          @click.prevent="switchTab(tab.type)"
        >
          <span class="tab-label">{{ tab.label }}</span>
          <span v-if="getUnreadCount(tab.type) > 0" class="tab-badge">
            {{ getUnreadCount(tab.type) > 99 ? '99+' : getUnreadCount(tab.type) }}
          </span>
        </NuxtLink>
      </template>
    </nav>

    <!-- 内容区 -->
    <div class="news-content">
      <!-- 私信 -->
      <div v-if="currentType === 4" class="chat-wrapper">
        <!-- 左侧：用户列表 -->
        <div class="chat-user-list">
          <div v-if="chatUserLoading" class="chat-loading"><n-spin size="small" /></div>
          <div v-else-if="!chatUserList.length" class="chat-empty"><CommonEmptyState description="暂无私信" size="small" /></div>
          <template v-else>
            <div
              v-for="user in chatUserList"
              :key="user.targetUid"
              class="chat-user-item"
              :class="{ active: selectedTargetUid === user.targetUid }"
              @click="selectChatUser(user)"
            >
              <div class="chat-user-avatar-wrap">
                <img :src="user.targetAvatar || defaultAvatar" class="chat-user-avatar" alt="" @error="onAvatarError" />
                <span class="chat-online-dot" v-if="onlineMap[user.targetUid]"></span>
              </div>
              <div class="chat-user-info">
                <div class="chat-user-top">
                  <span class="chat-user-name">{{ user.targetName }}</span>
                  <time class="chat-user-time">{{ formatTime(user.updateTime) }}</time>
                </div>
                <div class="chat-user-bottom">
                  <span class="chat-user-last">{{ user.lastNews }}</span>
                  <span v-if="user.unreadCount > 0" class="chat-unread-badge">{{ user.unreadCount > 99 ? '99+' : user.unreadCount }}</span>
                </div>
              </div>
              <button class="chat-user-delete" title="删除" @click.stop="handleDeleteUser(user)">×</button>
            </div>
          </template>
        </div>

        <!-- 右侧：聊天区域 -->
        <div class="chat-panel">
          <!-- 未选择用户 -->
          <div v-if="!selectedTargetUid" class="chat-panel-empty">
            <CommonEmptyState description="选择一个用户开始聊天" size="small" />
          </div>

          <template v-else>
            <!-- 头部 -->
            <div class="chat-panel-header">
              <NuxtLink :to="`/user-home/article/${selectedTargetUid}`" class="chat-target-link">
                <img :src="selectedUser?.targetAvatar || defaultAvatar" class="chat-target-avatar" alt="" @error="onAvatarError" />
                {{ selectedUser?.targetName || '' }}
              </NuxtLink>
              <span class="chat-online-status" :class="{ online: onlineMap[selectedTargetUid] }">
                {{ onlineMap[selectedTargetUid] ? '在线' : '离线' }}
              </span>
            </div>

            <!-- 消息列表 -->
            <div ref="chatMsgRef" class="chat-messages">
              <div v-if="chatMsgLoading" class="chat-loading"><n-spin size="small" /></div>
              <template v-else>
                <template v-for="(msg, idx) in chatMessageList" :key="msg.id">
                  <!-- 时间分隔 -->
                  <div v-if="msg.timeMark === 1" class="chat-time-divider">
                    {{ formatTime(msg.createTime) }}
                  </div>
                  <!-- 消息行 -->
                  <div class="chat-msg-row" :class="{ mine: msg.uid === authStore.user?.uuid }">
                    <div class="chat-msg-bubble">
                      <span class="chat-msg-text">{{ msg.newsComment }}</span>
                      <span class="chat-msg-time">{{ formatTime(msg.createTime) }}</span>
                    </div>
                  </div>
                </template>
              </template>
            </div>

            <!-- 输入区域 -->
            <div class="chat-input-area">
              <div class="chat-input-box">
                <textarea
                  ref="chatTextareaRef"
                  v-model="chatInput"
                  class="chat-textarea"
                  placeholder="输入消息..."
                  rows="1"
                  @input="autoResize"
                  @keydown.enter.exact.prevent="handleSendMsg"
                ></textarea>
                <div class="chat-input-footer">
                  <div class="chat-input-left">
                    <n-popover placement="top-start" trigger="click" :show-arrow="false">
                      <template #trigger>
                        <button class="emoji-btn" type="button" title="表情"><span class="emoji-trigger">😊</span></button>
                      </template>
                      <div class="emoji-picker">
                        <div class="emoji-category" v-for="(emojis, category) in emojiCategories" :key="category">
                          <div class="emoji-category-title">{{ category }}</div>
                          <div class="emoji-list">
                            <span v-for="emoji in emojis" :key="emoji" class="emoji-item" @click="insertEmoji(emoji)">{{ emoji }}</span>
                          </div>
                        </div>
                      </div>
                    </n-popover>
                    <span class="chat-input-hint">Enter 发送，Shift+Enter 换行</span>
                  </div>
                  <button class="chat-send-btn" :disabled="!chatInput.trim() || sendingMsg" @click="handleSendMsg">发送</button>
                </div>
              </div>
            </div>
          </template>
        </div>
      </div>

      <!-- 消息列表 -->
      <template v-else>
        <!-- 消息二级子 tab（评论：文章/小记/随笔；点赞：文章/小记） -->
        <div v-if="currentSubs.length" class="news-sub-bar">
          <NuxtLink
            v-for="sub in currentSubs"
            :key="sub.key"
            :to="{ path: '/news', query: buildSubQuery(sub.key) }"
            class="news-sub-tab"
            :class="{ active: currentSub === sub.key }"
            @click.prevent="switchCommentSub(sub.key)"
          >
            {{ sub.label }}
            <span v-if="getSubUnreadCount(sub.type) > 0" class="tab-badge">
              {{ getSubUnreadCount(sub.type) > 99 ? '99+' : getSubUnreadCount(sub.type) }}
            </span>
          </NuxtLink>
        </div>

        <!-- 加载状态 -->
        <div v-if="pending" class="loading-state">
          <n-spin size="large" />
        </div>

        <!-- 空状态 -->
        <div v-else-if="!newsList.length" class="empty-state">
          <CommonEmptyState :description="`暂无${currentTabLabel}消息`" />
        </div>

        <!-- 列表内容 -->
        <template v-else>
          <div class="news-list">
            <!-- 评论消息 - 文章 (type=1, sub=article) -->
            <template v-if="currentType === 1 && currentSub === 'article'">
              <div
                v-for="item in (newsList as ArticleCommentNewsVo[])"
                :key="item.id"
                class="news-item"
              >
                <NuxtLink :to="`/user-home/article/${item.commentUid}`" class="news-avatar-link">
                  <img :src="item.commentAvatar || defaultAvatar" class="news-avatar" alt="" @error="onAvatarError" />
                </NuxtLink>
                <div class="news-body">
                  <div class="news-header">
                    <NuxtLink :to="`/user-home/article/${item.commentUid}`" class="news-user">{{ item.commentName }}</NuxtLink>
                    <template v-if="item.type === 2">
                      <span class="news-action">回复了你的评论，来源于文章</span>
                    </template>
                    <template v-else>
                      <span class="news-action">评论了你的文章</span>
                    </template>
                    <time class="news-time" :title="getFullDateTime(item.createTime)">{{ formatTime(item.createTime) }}</time>
                    <span v-if="!item.beenRead" class="news-unread-dot"></span>
                  </div>
                  <NuxtLink :to="`/articles/${item.articleId}`" class="news-target">《{{ item.articleTitle }}》</NuxtLink>
                  <div class="news-comment-content">{{ item.content }}</div>
                </div>
              </div>
            </template>

            <!-- 评论消息 - 小记 (type=1, sub=timeNotes) -->
            <template v-else-if="currentType === 1 && currentSub === 'timeNotes'">
              <div
                v-for="item in (newsList as TimeNotesCommentNewsVo[])"
                :key="item.id"
                class="news-item"
              >
                <NuxtLink :to="`/user-home/article/${item.commentUid}`" class="news-avatar-link">
                  <img :src="item.commentAvatar || defaultAvatar" class="news-avatar" alt="" @error="onAvatarError" />
                </NuxtLink>
                <div class="news-body">
                  <div class="news-header">
                    <NuxtLink :to="`/user-home/article/${item.commentUid}`" class="news-user">{{ item.commentName }}</NuxtLink>
                    <template v-if="item.type === 2">
                      <span class="news-action">回复了你的评论，来源于小记</span>
                    </template>
                    <template v-else>
                      <span class="news-action">评论了你的小记</span>
                    </template>
                    <time class="news-time" :title="getFullDateTime(item.createTime)">{{ formatTime(item.createTime) }}</time>
                    <span v-if="!item.beenRead" class="news-unread-dot"></span>
                  </div>
                  <NuxtLink :to="`/time-notes/${item.timeNotesId}`" class="news-target">《{{ item.title }}》</NuxtLink>
                  <div class="news-comment-content">{{ item.content }}</div>
                </div>
              </div>
            </template>

            <!-- 评论消息 - 随笔 (type=1, sub=dictum，随笔无标题，展示截断内容) -->
            <template v-else-if="currentType === 1 && currentSub === 'dictum'">
              <div
                v-for="item in (newsList as DictumCommentNewsVo[])"
                :key="item.id"
                class="news-item"
              >
                <NuxtLink :to="`/user-home/article/${item.commentUid}`" class="news-avatar-link">
                  <img :src="item.commentAvatar || defaultAvatar" class="news-avatar" alt="" @error="onAvatarError" />
                </NuxtLink>
                <div class="news-body">
                  <div class="news-header">
                    <NuxtLink :to="`/user-home/article/${item.commentUid}`" class="news-user">{{ item.commentName }}</NuxtLink>
                    <template v-if="item.type === 2">
                      <span class="news-action">回复了你的评论，来源于随笔</span>
                    </template>
                    <template v-else>
                      <span class="news-action">评论了你的随笔</span>
                    </template>
                    <time class="news-time" :title="getFullDateTime(item.createTime)">{{ formatTime(item.createTime) }}</time>
                    <span v-if="!item.beenRead" class="news-unread-dot"></span>
                  </div>
                  <NuxtLink :to="`/reading-essays/${item.dictumId}`" class="news-target news-target-text">{{ truncateText(item.worksContent, 20) }}</NuxtLink>
                  <div class="news-comment-content">{{ item.content }}</div>
                </div>
              </div>
            </template>

            <!-- 点赞消息 (type=2) -->
            <template v-else-if="currentType === 2">
              <div
                v-for="item in (newsList as NewsUserInfoVo[])"
                :key="item.newsId"
                class="news-item"
              >
                <NuxtLink :to="`/user-home/article/${item.senderId}`" class="news-avatar-link">
                  <img :src="item.senderAvatar || defaultAvatar" class="news-avatar" alt="" @error="onAvatarError" />
                </NuxtLink>
                <div class="news-body">
                  <div class="news-header">
                    <NuxtLink :to="`/user-home/article/${item.senderId}`" class="news-user">{{ item.senderName }}</NuxtLink>
                    <span class="news-action">{{ fabulousActionText(item.type) }}</span>
                    <time class="news-time" :title="getFullDateTime(item.createTime)">{{ formatTime(item.createTime) }}</time>
                    <span v-if="!item.beenRead" class="news-unread-dot"></span>
                  </div>
                  <NuxtLink
                    v-if="item.newsContent"
                    :to="fabulousTargetLink(item)"
                    class="news-target"
                  >{{ item.type === 9 ? item.newsContent : `《${item.newsContent}》` }}</NuxtLink>
                </div>
              </div>
            </template>

            <!-- 关注消息 (type=3) -->
            <template v-else-if="currentType === 3">
              <div
                v-for="item in (newsList as NewsUserInfoVo[])"
                :key="item.newsId"
                class="news-item"
              >
                <NuxtLink :to="`/user-home/article/${item.senderId}`" class="news-avatar-link">
                  <img :src="item.senderAvatar || defaultAvatar" class="news-avatar" alt="" @error="onAvatarError" />
                </NuxtLink>
                <div class="news-body">
                  <div class="news-header">
                    <NuxtLink :to="`/user-home/article/${item.senderId}`" class="news-user">{{ item.senderName }}</NuxtLink>
                    <span class="news-action">关注了你</span>
                    <time class="news-time" :title="getFullDateTime(item.createTime)">{{ formatTime(item.createTime) }}</time>
                    <span v-if="!item.beenRead" class="news-unread-dot"></span>
                  </div>
                </div>
              </div>
            </template>

            <!-- 系统消息 (type=5) -->
            <template v-else-if="currentType === 5">
              <div
                v-for="(item, idx) in (newsList as NewsUserInfoVo[])"
                :key="idx"
                class="news-item system-item"
              >
                <div class="system-icon">
                  <n-icon size="20"><Bell /></n-icon>
                </div>
                <div class="news-body">
                  <div class="news-header">
                    <span class="news-title">{{ item.newsTitle }}</span>
                    <time class="news-time" :title="getFullDateTime(item.createTime)">{{ formatTime(item.createTime) }}</time>
                  </div>
                  <!-- 公告按后台保存的换行排版（pre-wrap），默认折叠三行，长内容行内展开看全文 -->
                  <div class="news-system-content" :class="{ expanded: expandedNews.has(idx) }">{{ item.newsContent }}</div>
                  <button v-if="isNewsLong(item.newsContent)" class="news-expand-btn" @click="toggleNewsExpand(idx)">
                    {{ expandedNews.has(idx) ? '收起' : '展开全文' }}
                  </button>
                </div>
              </div>
            </template>
          </div>

          <!-- 分页 -->
          <div v-if="total > pageSize" class="news-pagination">
            <n-pagination
              :page="currentPage"
              :item-count="total"
              :page-size="pageSize"
              :page-slot="5"
              size="small"
              @update:page="handlePageChange"
            />
          </div>
        </template>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Bell } from '@vicons/tabler'
import type { NewsUserSumVo, NewsUserInfoVo, ArticleCommentNewsVo, TimeNotesCommentNewsVo, DictumCommentNewsVo, PrivateUserVo, PrivateNewsInfoVo } from '~/types'
import { formatTime, getFullDateTime } from '~/utils/formatTime'
import { emojiCategories } from '~/utils/emoji'

definePageMeta({
  showTabBar: false,
  middleware: 'auth'
})

const route = useRoute()
const newsApi = useNewsApi()
const defaultAvatar = '/images/default-avatar.svg'

// 移动端判断
const isMobile = ref(false)
if (import.meta.client) {
  const checkMobile = () => { isMobile.value = window.innerWidth <= 768 }
  onMounted(() => {
    checkMobile()
    window.addEventListener('resize', checkMobile)
  })
  onUnmounted(() => window.removeEventListener('resize', checkMobile))
}

const onAvatarError = (e: Event) => {
  ;(e.target as HTMLImageElement).src = defaultAvatar
}

// Tab 配置
const tabs = [
  { type: 1, label: '评论' },
  { type: 2, label: '点赞' },
  { type: 3, label: '关注' },
  { type: 4, label: '私信' },
  { type: 5, label: '系统' }
]

// 评论消息二级子 tab（key 对应 route.query.sub，type 对应后端 NewsType）
const commentSubs = [
  { key: 'article', type: 1, label: '文章' },
  { key: 'timeNotes', type: 7, label: '小记' },
  { key: 'dictum', type: 6, label: '随笔' }
]

// 点赞消息二级子 tab（文章=2 / 小记=8 / 随笔=9）
const fabulousSubs = [
  { key: 'article', type: 2, label: '文章' },
  { key: 'timeNotes', type: 8, label: '小记' },
  { key: 'dictum', type: 9, label: '随笔' }
]

// 当前选中的 Tab 类型（默认评论）
const currentType = computed(() => Number(route.query.type) || 1)

// 当前 tab 的子 tab 集合（评论/点赞有二级切换）
const currentSubs = computed(() => currentType.value === 1 ? commentSubs : currentType.value === 2 ? fabulousSubs : [])

// 当前子 tab（仅评论/点赞生效，默认第一个）
const currentSub = computed(() => {
  const sub = currentSubs.value.find(s => s.key === route.query.sub)
  return sub ? sub.key : currentSubs.value[0]?.key || ''
})

// 当前子 tab 对应的消息类型（markRead 用）
const currentSubType = computed(() => currentSubs.value.find(s => s.key === currentSub.value)?.type)

// 移动端直接访问私信页时重定向到评论
watch(isMobile, (mobile) => {
  if (mobile && currentType.value === 4) {
    navigateTo({ path: '/news' })
  }
})

const currentTabLabel = computed(() => {
  const label = tabs.find(t => t.type === currentType.value)?.label || ''
  // 有二级子 tab 的（评论/点赞）细化到子类型（空状态文案用）
  const subLabel = currentSubs.value.find(s => s.key === currentSub.value)?.label
  return subLabel ? `${subLabel}${label}` : label
})

// 分页
const pageSize = 20
const currentPage = ref(1)

// 未读汇总（使用 WebSocket 实时数据）
const { unreadMap, subUnreadMap, connected: wsConnected } = useWebSocket()
const getUnreadCount = (type: number) => unreadMap.value[type] || 0
// 评论子类型分项未读（二级 tab 红点）
const getSubUnreadCount = (type: number) => subUnreadMap.value[type] || 0

// 拉取未读汇总（force=true 时无视 WebSocket 在线状态强制拉取，如标已读后刷新、进入页面初始化分项）
const fetchUnreadSum = async (force = false) => {
  if (!force && wsConnected.value) return
  try {
    const list = await newsApi.getNewsSum()
    const map: Record<number, number> = {}
    const subMap: Record<number, number> = {}
    list.forEach((item: NewsUserSumVo) => {
      map[item.type] = item.newsSum
      item.subList?.forEach((sub) => {
        subMap[sub.type] = sub.newsSum
      })
    })
    unreadMap.value = map
    subUnreadMap.value = subMap
  } catch {
    // useApi 统一处理错误
  }
}

// 消息列表（评论 tab 按二级子 tab 区分缓存）
const cacheKey = computed(() => `news-${currentType.value}-${currentSub.value}-${currentPage.value}`)

const fetchNewsList = (): Promise<any> => {
  const type = currentType.value
  if (type === 1) {
    if (currentSub.value === 'timeNotes') return newsApi.getTimeNotesCommentList(currentPage.value, pageSize)
    if (currentSub.value === 'dictum') return newsApi.getDictumCommentList(currentPage.value, pageSize)
    return newsApi.getCommentList(currentPage.value, pageSize)
  }
  if (type === 2) {
    // 二级子 tab 按消息类型过滤（文章=2 / 小记=8）
    const newsType = currentSubType.value
    return newsApi.getFabulousList(currentPage.value, pageSize, newsType)
  }
  if (type === 3) return newsApi.getFollowList(currentPage.value, pageSize)
  if (type === 5) return newsApi.getSystemList(currentPage.value, pageSize)
  return Promise.resolve({ rows: [], total: 0 })
}

const { data: pageData, pending } = await useAsyncData(cacheKey, fetchNewsList)

const newsList = computed(() => (pageData.value as any)?.rows || [])
const total = computed(() => (pageData.value as any)?.total || 0)

// Tab 切换
const switchTab = (type: number) => {
  currentPage.value = 1
  if (type === 1) {
    navigateTo({ path: '/news' })
  } else {
    navigateTo({ path: '/news', query: { type } })
  }
}

// 二级子 tab 切换（评论/点赞通用：保留一级 type，默认子 tab 回到裸一级路由）
const buildSubQuery = (key: string) => {
  const query: Record<string, any> = {}
  if (currentType.value !== 1) query.type = currentType.value
  if (currentSubs.value[0]?.key !== key) query.sub = key
  return query
}

const switchCommentSub = (key: string) => {
  currentPage.value = 1
  navigateTo({ path: '/news', query: buildSubQuery(key) })
}

// 点赞消息文案/跳转（2=文章、8=小记、9=随笔；随笔无标题展示内容快照不加书名号）
const fabulousActionText = (type: number) => {
  if (type === 8) return '赞了你的小记'
  if (type === 9) return '赞了你的随笔'
  return '赞了你的文章'
}

const fabulousTargetLink = (item: NewsUserInfoVo) => {
  if (item.type === 8) return `/time-notes/${item.targetId}`
  if (item.type === 9) return `/reading-essays/${item.targetId}`
  return `/articles/${item.targetId}`
}

// 文本截断（随笔无标题，用内容前缀展示）
const truncateText = (text: string, max: number) => {
  if (!text) return ''
  return text.length > max ? `${text.slice(0, max)}…` : text
}

// ==================== 系统消息展开（公告较长，默认折叠三行，行内展开看全文） ====================
// 系统消息行无稳定 id（SQL 裸 id 列不匹配 VO 的 newsId），用行 idx 作 key；翻页/切 tab 重置
const expandedNews = ref<Set<number>>(new Set())
const toggleNewsExpand = (idx: number) => {
  const next = new Set(expandedNews.value)
  next.has(idx) ? next.delete(idx) : next.add(idx)
  expandedNews.value = next
}
// 超过约三行才给展开入口（短通知完整显示，不需要按钮）
const isNewsLong = (content?: string) => (content || '').length > 90

// 从 URL 获取选中的聊天用户
const chatTargetUid = computed(() => route.query.uid as string || '')

// 切换 Tab / 评论子 tab 时重置页码
watch(currentType, () => {
  currentPage.value = 1
  expandedNews.value = new Set()
  markReadIfNeeded()
})

watch(currentSub, () => {
  currentPage.value = 1
  markReadIfNeeded()
})

// 分页切换
const handlePageChange = (page: number) => {
  currentPage.value = page
  expandedNews.value = new Set()
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

// 标记已读
const markReadIfNeeded = async () => {
  const type = currentType.value
  if (type === 4) return
  // 有二级子 tab 的（评论/点赞）按子 tab 对应类型标记（评论：文章1/小记7/随笔6；点赞：文章2/小记8）；
  // 未读判断用一级类型（后端把子类型的未读合并进了主类型总数）
  const readType = currentSubs.value.length > 0 && currentSubType.value ? currentSubType.value : type
  if (getUnreadCount(type) > 0) {
    try {
      await newsApi.markRead(readType)
      //刷新汇总拿最新合并数与分项：不能本地把合并总数归零（子 tab 只清了当前子类型的部分）
      await fetchUnreadSum(true)
    } catch {
      // useApi 统一处理错误
    }
  }
}

// 页面初始化（分项未读不依赖 WebSocket 推送，强制拉一次保证二级 tab 红点初始化）
onMounted(async () => {
  await fetchUnreadSum(true)
  markReadIfNeeded()
})

// ==================== 私信功能 ====================
const authStore = useAuthStore()
const privateApi = usePrivateMessageApi()

// 用户列表
const chatUserList = ref<PrivateUserVo[]>([])
const chatUserLoading = ref(false)
const selectedTargetUid = computed(() => chatTargetUid.value)
const selectedUser = computed(() => chatUserList.value.find(u => u.targetUid === selectedTargetUid.value))
const onlineMap = ref<Record<string, boolean>>({})

// 消息列表
const chatMessageList = ref<PrivateNewsInfoVo[]>([])
const chatMsgLoading = ref(false)
const chatMsgRef = ref<HTMLElement>()
const chatTextareaRef = ref<HTMLTextAreaElement>()
const chatInput = ref('')
const sendingMsg = ref(false)

const insertEmoji = (emoji: string) => {
  const ta = chatTextareaRef.value
  if (!ta) return
  const start = ta.selectionStart
  const end = ta.selectionEnd
  chatInput.value = chatInput.value.substring(0, start) + emoji + chatInput.value.substring(end)
  nextTick(() => {
    const pos = start + emoji.length
    ta.setSelectionRange(pos, pos)
    ta.focus()
  })
}

const autoResize = () => {
  const ta = chatTextareaRef.value
  if (!ta) return
  ta.style.height = 'auto'
  ta.style.height = Math.min(ta.scrollHeight, 120) + 'px'
}

// 加载用户列表
const fetchChatUsers = async () => {
  if (!authStore.isLoggedIn) return
  chatUserLoading.value = true
  try {
    const res = await privateApi.getUserList(authStore.user!.uuid)
    chatUserList.value = res.rows || []
    // 检查在线状态
    chatUserList.value.forEach(async (user) => {
      try {
        const info = await privateApi.isOnline(user.targetUid)
        onlineMap.value = { ...onlineMap.value, [user.targetUid]: !!info.isOnline }
      } catch {}
    })
    // URL 指定了用户，自动加载聊天消息
    if (chatTargetUid.value && chatUserList.value.some(u => u.targetUid === chatTargetUid.value)) {
      await loadChatMessages(chatTargetUid.value)
    }
  } catch {} finally {
    chatUserLoading.value = false
  }
}

// 防止 WebSocket 回调与主动操作重复加载
let lastMsgLoadTime = 0

// 选中用户 → 写入 URL + 加载消息 + 标记已读
const selectChatUser = async (user: PrivateUserVo) => {
  navigateTo({ path: '/news', query: { type: 4, uid: user.targetUid } })
  await loadChatMessages(user.targetUid)
}

const loadChatMessages = async (targetUid: string) => {
  chatMsgLoading.value = true
  lastMsgLoadTime = Date.now()
  try {
    await privateApi.markRead(targetUid)
    const user = chatUserList.value.find(u => u.targetUid === targetUid)
    if (user) user.unreadCount = 0
    const res = await privateApi.getMessageList(targetUid)
    chatMessageList.value = res.rows || []
  } catch {} finally {
    chatMsgLoading.value = false
    nextTick(() => scrollToBottom())
  }
}

// 发送消息
const handleSendMsg = async () => {
  const text = chatInput.value.trim()
  if (!text || !selectedTargetUid.value || sendingMsg.value) return
  sendingMsg.value = true
  lastMsgLoadTime = Date.now()
  try {
    await privateApi.sendMessage({ newsComment: text, replyTargetUid: selectedTargetUid.value })
    chatInput.value = ''
    const res = await privateApi.getMessageList(selectedTargetUid.value)
    chatMessageList.value = res.rows || []
    const user = chatUserList.value.find(u => u.targetUid === selectedTargetUid.value)
    if (user) user.lastNews = text
    nextTick(() => scrollToBottom())
  } catch {} finally {
    sendingMsg.value = false
  }
}

const scrollToBottom = () => {
  const el = chatMsgRef.value
  if (el) el.scrollTop = el.scrollHeight
}

// 删除私信用户
const dialog = useDialog()

const handleDeleteUser = async (user: PrivateUserVo) => {
  dialog.warning({
    title: '删除确认',
    content: `确定删除与 ${user.targetName} 的私信记录吗？`,
    positiveText: '删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      await privateApi.deleteUser(user.targetUid)
      chatUserList.value = chatUserList.value.filter(u => u.targetUid !== user.targetUid)
      // 如果删除的是当前聊天用户，清空右侧面板
      if (selectedTargetUid.value === user.targetUid) {
        navigateTo({ path: '/news', query: { type: 4 } })
        chatMessageList.value = []
      }
    }
  })
}

// 切换到私信 tab 时加载用户列表
watch(currentType, (type) => {
  if (type === 4) fetchChatUsers()
}, { immediate: true })

// ==================== WebSocket 实时更新 ====================
const { onPrivateMessage, offPrivateMessage } = useWebSocket()

// 注册 WebSocket 私信回调
onPrivateMessage((wsUserList: PrivateUserVo[]) => {
  // 只在私信 tab 激活时处理
  if (currentType.value !== 4) return

  // 合并 WebSocket 数据到用户列表（保留在线状态等本地数据）
  const merged = wsUserList.map((wsUser) => {
    const local = chatUserList.value.find(u => u.targetUid === wsUser.targetUid)
    return { ...(local || {}), ...wsUser }
  })
  chatUserList.value = merged

  // 如果当前正在和某人聊天，重新加载消息（跳过刚主动加载过的，避免重复调用）
  if (selectedTargetUid.value && Date.now() - lastMsgLoadTime > 2000) {
    privateApi.getMessageList(selectedTargetUid.value).then((res) => {
      chatMessageList.value = res.rows || []
      nextTick(() => scrollToBottom())
    }).catch(() => {})

    // 清除当前聊天用户的未读数
    const cur = chatUserList.value.find(u => u.targetUid === selectedTargetUid.value)
    if (cur) cur.unreadCount = 0
  }
})

onUnmounted(() => offPrivateMessage())

useHead({
  title: '消息中心',
  bodyAttrs: {
    class: 'page-news'
  }
})
</script>

<style scoped>
.news-page {
  display: flex;
  gap: 16px;
  max-width: 960px;
  margin: 0 auto;
  padding: 24px 8px 32px 4px;
}

/* ==================== 竖向菜单 ==================== */
.news-sidebar {
  width: 100px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding-top: 16px;
  position: sticky;
  top: 86px;
  align-self: flex-start;
}

.news-tab {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px;
  font-size: 15px;
  color: var(--color-ink-light);
  text-decoration: none;
  border-radius: var(--radius-md);
  border-left: 3px solid transparent;
  cursor: pointer;
  transition: all var(--transition-fast);
  user-select: none;
  white-space: nowrap;
}

.news-tab:hover:not(.disabled) {
  background: var(--color-surface-dim);
  color: var(--color-ink);
}

.news-tab.active {
  background: var(--color-primary-light);
  color: var(--color-primary);
  font-weight: 500;
  border-left-color: var(--color-primary);
}

.news-tab.disabled {
  opacity: 0.4;
  cursor: default;
}

.tab-label {
  flex: 1;
}

/* 未读红点 */
.tab-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  font-size: 12px;
  font-weight: 600;
  line-height: 1;
  color: #fff;
  background: var(--color-danger);
  border-radius: 9px;
}

/* ==================== 内容区 ==================== */
.news-content {
  flex: 1;
  min-width: 0;
}

/* 评论消息二级子 tab */
.news-sub-bar {
  display: flex;
  gap: 4px;
  margin-bottom: 12px;
  border-bottom: 1px solid var(--color-border-light);
}

.news-sub-tab {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 8px 14px;
  font-size: 14px;
  color: var(--color-ink-muted);
  text-decoration: none;
  border-bottom: 2px solid transparent;
  margin-bottom: -1px;
  transition: all var(--transition-fast);
}

.news-sub-tab:hover {
  color: var(--color-ink);
}

.news-sub-tab.active {
  color: var(--color-primary);
  font-weight: 500;
  border-bottom-color: var(--color-primary);
}

/* 二级 tab 红点比一级小一档 */
.news-sub-tab .tab-badge {
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  font-size: 11px;
  border-radius: 8px;
}

/* 随笔无标题，消息目标展示截断的正文 */
.news-target-text {
  color: var(--color-ink);
}

.news-target-text:hover {
  color: var(--color-primary);
}

/* 加载/空状态 */
.loading-state,
.empty-state {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 300px;
}

/* ==================== 消息列表 ==================== */
.news-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

/* 消息卡片：白底纸片，hover 浮现边框线（透明占位边框，浮现时不跳布局） */
.news-item {
  display: flex;
  gap: 14px;
  padding: 14px 16px;
  background: var(--color-paper);
  border: 1px solid transparent;
  border-radius: var(--radius-lg);
  transition: border-color var(--transition-base);
}

.news-item:hover {
  border-color: var(--color-border);
}

/* 头像（36px：消息动作行与正文都不重，头像过大压过内容） */
.news-avatar {
  width: 36px;
  height: 36px;
  border-radius: var(--radius-full);
  object-fit: cover;
  flex-shrink: 0;
}

.news-avatar-link {
  flex-shrink: 0;
}

/* 系统消息图标（与头像同步 36px，卡片节奏一致） */
.system-icon {
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: color-mix(in srgb, var(--color-primary) 12%, transparent);
  color: var(--color-primary);
  border-radius: var(--radius-full);
  flex-shrink: 0;
}

/* 消息主体 */
.news-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 7px;
}

/* 首行：用户名 + 动作 + 时间（右侧）+ 未读圆点，单行 */
.news-header {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  font-size: 15px;
  line-height: 1.5;
}

.news-user {
  font-weight: 600;
  color: var(--color-ink);
  text-decoration: none;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.news-user:hover {
  color: var(--color-primary);
}

.news-action {
  color: var(--color-ink-muted);
  font-size: 14px;
  flex-shrink: 0;
}

/* 目标标题独立一行（主色链接） */
.news-target {
  align-self: flex-start;
  max-width: 100%;
  font-size: 15px;
  font-weight: 500;
  color: var(--color-primary);
  text-decoration: none;
  line-height: 1.5;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.news-target:hover {
  text-decoration: underline;
}

.news-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--color-ink);
  line-height: 1.5;
  flex: 1;
  min-width: 0;
}

.news-time {
  margin-left: auto;
  font-size: 13px;
  color: var(--color-ink-faint);
  white-space: nowrap;
  flex-shrink: 0;
}

/* 未读小圆点（替代原整卡浅蓝底） */
.news-unread-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--color-danger);
  flex-shrink: 0;
}

/* 系统消息正文：引用竖线分层 + 保留后台保存的换行排版，默认三行截断（类名独立，避免与内容区容器 .news-content 撞名） */
.news-system-content {
  font-size: 14px;
  color: var(--color-ink-muted);
  line-height: 1.7;
  padding-left: 10px;
  border-left: 2px solid var(--color-border-light);
  white-space: pre-wrap;
  word-break: break-word;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
}

/* 展开态：解除行数限制完整显示 */
.news-system-content.expanded {
  display: block;
  -webkit-line-clamp: none;
}

/* 展开全文 / 收起（左缘与正文文字对齐：border 2px + padding 10px） */
.news-expand-btn {
  align-self: flex-start;
  margin-left: 12px;
  padding: 0;
  font-size: 13px;
  color: var(--color-primary);
  background: none;
  border: none;
  cursor: pointer;
}

.news-expand-btn:hover {
  text-decoration: underline;
}

/* 评论内容：引用竖线分层 + 三行截断，保留换行 */
.news-comment-content {
  font-size: 14px;
  color: var(--color-ink-muted);
  line-height: 1.7;
  white-space: pre-wrap;
  word-break: break-word;
  margin: 0;
  padding-left: 10px;
  border-left: 2px solid var(--color-border-light);
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
}

/* 分页 */
.news-pagination {
  display: flex;
  justify-content: center;
  padding: 24px 0 8px;
}

/* ==================== 私信聊天 ==================== */
/* 聊天区：一张白纸——不铺灰底、不画外框，会话列表 / 聊天头部 / 输入区之间靠 hairline 分隔 */
.chat-wrapper {
  display: flex;
  height: calc(100vh - 160px);
  min-height: 400px;
  overflow: hidden;
}

/* 左侧用户列表 */
.chat-user-list {
  width: 260px;
  flex-shrink: 0;
  border-right: 1px solid var(--color-border-light);
  overflow-y: auto;
}

/* 细滚动条（覆盖全局 16px 圆头粗滚动条；hover 保持原样不放大） */
.chat-user-list::-webkit-scrollbar {
  width: 4px;
}

.chat-user-list::-webkit-scrollbar-thumb {
  background: var(--color-border);
  border: none;
}

.chat-user-list::-webkit-scrollbar-thumb:hover {
  background: var(--color-border);
}

.chat-user-item {
  display: flex;
  gap: 10px;
  padding: 12px 14px;
  cursor: pointer;
  transition: background var(--transition-fast);
}

/* 用户之间 hairline 分隔（首条不画线） */
.chat-user-item + .chat-user-item {
  border-top: 1px solid var(--color-border-light);
}

.chat-user-item:hover {
  background: color-mix(in srgb, var(--color-ink) 3%, transparent);
}

.chat-user-item.active {
  background: var(--color-primary-light);
}

.chat-user-avatar-wrap {
  position: relative;
  flex-shrink: 0;
}

.chat-user-avatar {
  width: 40px;
  height: 40px;
  border-radius: var(--radius-full);
  object-fit: cover;
}

.chat-online-dot {
  position: absolute;
  bottom: 1px;
  right: 1px;
  width: 10px;
  height: 10px;
  background: #52c41a;
  border: 2px solid var(--color-paper);
  border-radius: 50%;
}

.chat-user-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
  justify-content: center;
}

.chat-user-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
}

.chat-user-name {
  font-size: 15px;
  font-weight: 500;
  color: var(--color-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.chat-user-time {
  font-size: 12px;
  color: var(--color-ink-faint);
  flex-shrink: 0;
}

.chat-user-bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.chat-user-last {
  font-size: 13px;
  color: var(--color-ink-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
}

.chat-unread-badge {
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  font-size: 11px;
  font-weight: 600;
  line-height: 17px;
  text-align: center;
  color: #fff;
  background: var(--color-danger);
  border-radius: 8px;
  flex-shrink: 0;
}

/* 删除按钮：图标用辅助文字那一级的墨色（再浅一级在悬停底色上看不清） */
.chat-user-delete {
  display: none;
  position: absolute;
  top: 6px;
  right: 6px;
  width: 20px;
  height: 20px;
  font-size: 15px;
  line-height: 1;
  color: var(--color-ink-light);
  background: var(--color-paper);
  border: none;
  border-radius: 50%;
  cursor: pointer;
  align-items: center;
  justify-content: center;
  transition: all var(--transition-fast);
}

/* 悬停只把图标变红，底色保持白 */
.chat-user-delete:hover {
  color: var(--color-danger);
}

.chat-user-item {
  position: relative;
}

.chat-user-item:hover .chat-user-delete {
  display: flex;
}

/* 右侧聊天面板 */
.chat-panel {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.chat-panel-empty {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}

.chat-panel-header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--color-border-light);
  flex-shrink: 0;
}

.chat-target-link {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 600;
  color: var(--color-ink);
  text-decoration: none;
}

.chat-target-link:hover {
  color: var(--color-primary);
}

.chat-target-avatar {
  width: 28px;
  height: 28px;
  border-radius: var(--radius-full);
  object-fit: cover;
}

.chat-online-status {
  font-size: 13px;
  color: var(--color-ink-faint);
}

.chat-online-status.online {
  color: #52c41a;
}

/* 消息区域 */
.chat-messages {
  flex: 1;
  overflow-y: auto;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

/* 时间分隔 */
.chat-time-divider {
  text-align: center;
  font-size: 12px;
  color: var(--color-ink-faint);
  padding: 12px 0 8px;
}

/* 消息行 */
.chat-msg-row {
  display: flex;
  margin-bottom: 4px;
}

.chat-msg-row.mine {
  justify-content: flex-end;
}

/* 消息气泡 */
.chat-msg-bubble {
  max-width: 65%;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.chat-msg-text {
  padding: 8px 12px;
  border-radius: 12px;
  font-size: 15px;
  line-height: 1.6;
  word-break: break-word;
  white-space: pre-wrap;
  background: var(--color-surface-dim);
  color: var(--color-ink);
  border-top-left-radius: 4px;
}

.chat-msg-row.mine .chat-msg-text {
  background: var(--color-primary);
  color: #fff;
  border-top-left-radius: 12px;
  border-top-right-radius: 4px;
}

.chat-msg-time {
  font-size: 12px;
  color: var(--color-ink-faint);
  padding: 0 4px;
}

.chat-msg-row.mine .chat-msg-time {
  text-align: right;
}

/* 输入区域 */
.chat-input-area {
  padding: 12px 16px;
  border-top: 1px solid var(--color-border-light);
  flex-shrink: 0;
}

.chat-input-box {
  background: var(--color-sunken);
  border-radius: var(--radius-md);
  padding: 10px 12px 8px;
}

.chat-textarea {
  width: 100%;
  padding: 0;
  font-size: 15px;
  line-height: 1.5;
  color: var(--color-ink);
  background: transparent;
  border: none;
  outline: none;
  resize: none;
  font-family: inherit;
  max-height: 120px;
  overflow-y: auto;
}

.chat-textarea::placeholder {
  color: var(--color-ink-faint);
}

.chat-input-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 8px;
}

.chat-input-left {
  display: flex;
  align-items: center;
  gap: 8px;
}

.emoji-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  color: var(--color-ink-muted);
  background: transparent;
  border: none;
  cursor: pointer;
  border-radius: var(--radius-sm);
  transition: all var(--transition-fast);
}

.emoji-btn:hover {
  color: var(--color-primary);
  background: color-mix(in srgb, var(--color-ink) 6%, transparent);
}

.emoji-trigger {
  font-size: 17px;
  line-height: 1;
}

.emoji-picker {
  padding: 12px;
  background: transparent;
  border-radius: var(--radius-md);
  max-width: 300px;
  max-height: 280px;
  overflow-y: auto;
}

.emoji-category {
  margin-bottom: 10px;
}

.emoji-category:last-child {
  margin-bottom: 0;
}

.emoji-category-title {
  font-size: 12px;
  font-weight: 500;
  color: var(--color-ink-muted);
  margin-bottom: 6px;
  padding-bottom: 4px;
  border-bottom: 1px solid var(--color-border-light);
}

.emoji-list {
  display: grid;
  grid-template-columns: repeat(8, 1fr);
  gap: 2px;
}

.emoji-item {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  font-size: 17px;
  cursor: pointer;
  border-radius: var(--radius-sm);
  transition: all var(--transition-fast);
}

.emoji-item:hover {
  background: var(--color-surface-dim);
  transform: scale(1.15);
}

.chat-input-hint {
  font-size: 12px;
  color: var(--color-ink-faint);
}

.chat-send-btn {
  padding: 5px 16px;
  font-size: 14px;
  font-weight: 500;
  color: #fff;
  background: var(--color-primary);
  border: none;
  border-radius: var(--radius-md);
  cursor: pointer;
  transition: all var(--transition-fast);
}

.chat-send-btn:hover:not(:disabled) {
  opacity: 0.9;
}

.chat-send-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.chat-loading,
.chat-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40px 0;
}

/* ==================== 移动端适配 ==================== */
@media (max-width: 768px) {
  .news-page {
    flex-direction: column;
    gap: 0;
    padding: 0 12px 24px;
  }

  .news-sidebar {
    width: 100%;
    flex-direction: row;
    gap: 4px;
    padding: 12px 0;
    position: sticky;
    top: 56px;
    overflow-x: auto;
    border-bottom: 1px solid var(--color-border-light);
    margin-bottom: 12px;
    background: var(--color-surface);
    z-index: 40;
  }

  .news-tab {
    padding: 6px 14px;
    font-size: 14px;
    border-left: none;
    border-bottom: 2px solid transparent;
    border-radius: var(--radius-sm);
  }

  .news-tab.active {
    border-left-color: transparent;
    border-bottom-color: var(--color-primary);
  }

  .news-item {
    padding: 14px 12px;
    gap: 12px;
  }

  /* 窄屏动作文案较长，放不下时用户名/动作换行 */
  .news-header {
    flex-wrap: wrap;
  }

  .news-avatar,
  .system-icon {
    width: 34px;
    height: 34px;
  }

  /* 移动端私信 */
  .chat-wrapper {
    height: calc(100vh - 130px);
  }

  .chat-user-list {
    width: 200px;
  }

  .chat-user-avatar {
    width: 36px;
    height: 36px;
  }
}
</style>

<!-- 非 scoped：覆盖移动端布局间距 -->
<style>
@media (max-width: 768px) {
  body.page-news .home-main {
    padding-top: 70px !important;
  }
}
</style>
