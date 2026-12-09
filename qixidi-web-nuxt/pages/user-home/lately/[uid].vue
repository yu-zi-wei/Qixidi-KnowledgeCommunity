<template>
  <div class="lately-page">
    <!-- 加载状态 -->
    <div v-if="pending" class="loading-state">
      <n-spin size="large" />
    </div>

    <!-- 空状态 -->
    <div v-else-if="!historyList.length" class="empty-state">
      <CommonEmptyState description="暂无动态" />
    </div>

    <!-- 动态时间线：左侧一条竖向时间轴，日期与每条动态都挂在这条轴上 -->
    <template v-else>
      <div class="history-list">
        <div class="lately-timeline">
          <section v-for="group in historyGroups" :key="group.key" class="lately-day">
            <h3 class="lately-day-title">{{ group.label }}</h3>

            <NuxtLink
              v-for="item in group.items"
              :key="item.id"
              :to="getTargetLink(item)"
              class="lately-activity"
              @click="handleClick(item)"
            >
              <!-- 节点：这条动态由什么行为产生 -->
              <span class="lately-node" :class="getActionClass(item.actionType)">
                <n-icon size="13">
                  <component :is="getActionIcon(item.actionType)" />
                </n-icon>
              </span>

              <div class="lately-main">
                <div class="lately-body">
                  <div class="lately-head">
                    <span class="lately-action">{{ getActionText(item) }}</span>
                    <span class="lately-time" :title="getFullDateTime(item.createTime)">
                      {{ formatTime(item.createTime) }}
                    </span>
                  </div>
                  <h4 class="lately-title">{{ item.targetTitle }}</h4>
                  <!-- 评论内容快照：评论删除后仍保留当时评的内容 -->
                  <p v-if="item.content" class="lately-quote">{{ item.content }}</p>
                </div>
                <n-icon class="lately-arrow"><ArrowRight /></n-icon>
              </div>
            </NuxtLink>
          </section>
        </div>
      </div>

      <!-- 分页 -->
      <div v-if="total > pageSize" class="pagination">
        <n-pagination
          v-model:page="currentPage"
          :item-count="total"
          :page-size="pageSize"
          :page-slot="5"
          size="small"
        />
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ArrowRight, Eye, Heart, MessageCircle } from '@vicons/tabler'
import type { Component } from 'vue'
import type { BrowsingHistoryVo } from '~/composables/useBrowsingHistoryApi'

definePageMeta({ layout: 'user-home' })

const route = useRoute()
const browsingHistoryApi = useBrowsingHistoryApi()

const uid = computed(() => route.params.uid as string)
const pageSize = 20
const currentPage = ref(1)

// 客户端：从 history.state 恢复页码
if (import.meta.client) {
  const saved = window.history.state?.latelyPage
  if (saved) currentPage.value = saved
}

// computed key —— 页码变化时自动重新获取
const cacheKey = computed(() => `user-home-lately-${uid.value}-${currentPage.value}`)

const { data: pageData, pending, refresh: refreshHistory } = useAsyncData(
  cacheKey,
  () => browsingHistoryApi.getList({
    pageNum: currentPage.value,
    pageSize,
    uid: uid.value
  })
)

// 登录后刷新浏览记录
const authStore = useAuthStore()
watch(() => authStore.isLoggedIn, (val) => {
  if (val) refreshHistory()
})

const historyList = computed(() => pageData.value?.rows || [])
const total = computed(() => pageData.value?.total || 0)

interface HistoryGroup {
  key: string
  label: string
  items: BrowsingHistoryVo[]
}

// 按天分段（列表本身按时间倒序，相邻同一天的记录归到一组）
const historyGroups = computed<HistoryGroup[]>(() => {
  const groups: HistoryGroup[] = []
  for (const item of historyList.value) {
    const key = getDayKey(item.createTime)
    const last = groups[groups.length - 1]
    if (last && last.key === key) {
      last.items.push(item)
    } else {
      groups.push({ key, label: formatDayLabel(item.createTime), items: [item] })
    }
  }
  return groups
})

// 点击时保存当前状态，返回后可恢复
const handleClick = (item: BrowsingHistoryVo) => {
  if (import.meta.client) {
    const listEl = document.querySelector('.history-list') as HTMLElement | null
    history.replaceState({
      ...(window.history.state || {}),
      latelyPage: currentPage.value,
      latelyScroll: listEl?.scrollTop || 0
    }, '')
  }
}

const getTargetLink = (item: BrowsingHistoryVo) => {
  if (item.targetType === 1) return `/articles/${item.targetId}`
  if (item.targetType === 2) return `/time-notes/${item.targetId}`
  if (item.targetType === 3) return `/reading-essays/${item.targetId}`
  return ''
}

// 恢复滚动位置（仅从详情页返回时）
onMounted(() => {
  if (import.meta.client && window.history.state?.latelyScroll) {
    nextTick(() => {
      const listEl = document.querySelector('.history-list') as HTMLElement | null
      if (listEl) listEl.scrollTop = window.history.state.latelyScroll
    })
  }
})

const getTypeName = (type: number) => {
  return type === 1 ? '文章' : type === 2 ? '小记' : type === 3 ? '随笔' : '内容'
}

// 行为（点赞/评论会覆盖此前的阅读记录）：动态读起来是一句话，如「评论了小记」「赞了文章」
const getActionText = (item: BrowsingHistoryVo) => {
  const verb = item.actionType === 2 ? '赞' : item.actionType === 3 ? '评论' : '阅读'
  return `${verb}了${getTypeName(item.targetType)}`
}

const getActionIcon = (action: number): Component => {
  return action === 2 ? Heart : action === 3 ? MessageCircle : Eye
}

const getActionClass = (action: number) => {
  return action === 2 ? 'action-like' : action === 3 ? 'action-comment' : 'action-read'
}
</script>

<style scoped>
.lately-page {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
}

.loading-state,
.empty-state {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 80px 0;
}

.history-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  padding-bottom: 12px;
}

/* ==================== 动态时间线 ==================== */
/* 时间轴本体：一条竖向细线，日期与每条动态的节点都落在这条线上 */
.lately-timeline {
  position: relative;
  padding: var(--space-2) 0 var(--space-4);
}

.lately-timeline::before {
  content: '';
  position: absolute;
  top: 0;
  bottom: 0;
  left: 10px;
  width: 1px;
  background: var(--color-border-light);
}

.lately-day + .lately-day {
  margin-top: var(--space-4);
}

/* 日期：空心圆环挂在轴上 */
.lately-day-title {
  position: relative;
  margin: 0 0 var(--space-1);
  padding: var(--space-1) 0 var(--space-1) 40px;
  font-size: var(--text-xs);
  font-weight: 600;
  line-height: var(--leading-normal);
  color: var(--color-ink-light);
}

.lately-day-title::before {
  content: '';
  position: absolute;
  left: 6px;
  top: 50%;
  transform: translateY(-50%);
  box-sizing: border-box;
  width: 9px;
  height: 9px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-full);
  background: var(--color-page-bg);
}

.lately-activity {
  position: relative;
  display: block;
  padding-left: 40px;
  cursor: pointer;
  text-decoration: none;
}

/* 节点：行为图标。外圈用页面底色把时间轴隔开一圈 */
.lately-node {
  position: absolute;
  left: 0;
  top: 7px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: var(--radius-full);
  box-shadow: 0 0 0 3px var(--color-page-bg);
}

.action-read {
  background: var(--color-surface-dim);
  color: var(--color-ink-muted);
}

.action-like {
  background: color-mix(in srgb, var(--color-danger) 12%, transparent);
  color: var(--color-danger);
}

.action-comment {
  background: color-mix(in srgb, var(--tag-teal) 14%, transparent);
  color: var(--tag-teal);
}

/* 内容区在时间轴右侧；hover 墨染只落在这一块，不盖住时间轴 */
.lately-main {
  display: flex;
  align-items: flex-start;
  gap: var(--space-2);
  padding: var(--space-2);
  border-radius: var(--radius-md);
  transition: background-color var(--transition-base);
}

.lately-activity:hover .lately-main {
  background: color-mix(in srgb, var(--color-ink) 3%, transparent);
}

.lately-body {
  flex: 1;
  min-width: 0;
}

.lately-head {
  display: flex;
  align-items: baseline;
  gap: var(--space-2);
  min-width: 0;
  font-size: var(--text-xs);
  line-height: var(--leading-normal);
}

.lately-action {
  flex-shrink: 0;
  font-weight: 500;
  color: var(--color-ink-light);
}

.lately-time {
  min-width: 0;
  white-space: nowrap;
  color: var(--color-ink-faint);
}

.lately-time::before {
  content: '·';
  margin-right: var(--space-2);
}

.lately-title {
  margin: 2px 0 0;
  font-size: var(--text-sm);
  font-weight: 500;
  line-height: var(--leading-normal);
  color: var(--color-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  transition: color var(--transition-fast);
}

.lately-activity:hover .lately-title {
  color: var(--color-primary);
}

/* 评论内容快照：引用式一行截断，淡墨。前置引号标明这是当时评论的原话 */
.lately-quote {
  margin: 2px 0 0;
  font-size: var(--text-xs);
  line-height: var(--leading-normal);
  color: var(--color-ink-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lately-quote::before {
  content: '“';
}

.lately-arrow {
  flex-shrink: 0;
  margin-top: 3px;
  color: var(--color-ink-faint);
  transition: color var(--transition-fast);
}

.lately-activity:hover .lately-arrow {
  color: var(--color-primary);
}

.pagination {
  flex-shrink: 0;
  display: flex;
  justify-content: center;
  padding-top: 12px;
  border-top: 1px solid var(--color-border-light);
  margin-top: 8px;
}

/* 细滚动条 */
.history-list::-webkit-scrollbar {
  width: 4px;
}

.history-list::-webkit-scrollbar-track {
  background: transparent;
}

.history-list::-webkit-scrollbar-thumb {
  background: var(--color-border);
  border-radius: 4px;
}

.history-list::-webkit-scrollbar-thumb:hover {
  background: var(--color-ink-faint);
}
</style>
