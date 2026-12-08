<template>
  <div class="admin-essays">
    <!-- 页头：第一行 搜索框 + 搜索 + 筛选 …… 写随笔；第二行（点「筛选」展开）是时间范围；第三行左边状态 Tab、右边随笔总数 -->
    <AdminListHeader
      v-model:keyword="searchKeyword"
      v-model:expanded="filtersExpanded"
      placeholder="搜索随笔内容..."
      :tabs="statusTabs"
      :tab="currentStatus"
      :active-filters="dateRange ? 1 : 0"
      @search="handleSearch"
      @tab-change="handleTabChange"
    >
      <template #actions>
        <n-button type="primary" @click="essayDrawerStore.open()">
          <template #icon>
            <n-icon><Plus /></n-icon>
          </template>
          写随笔
        </n-button>
      </template>

      <template #filters>
        <!-- 时间范围：按随笔的创作时间筛选，选完起止两天即生效 -->
        <AdminDateRangeFilter v-model="dateRange" class="date-filter" />
      </template>

      <template #right>
        <span v-if="!loading" class="total-count">共 {{ total }} 篇随笔</span>
      </template>
    </AdminListHeader>

    <!-- 列表区域 -->
    <div class="list-section">
      <!-- 加载状态 -->
      <div v-if="loading" class="loading-state">
        <n-spin size="large" />
      </div>

      <!-- 空状态（「写随笔」常驻页头左端，这里不再重复放一个） -->
      <div v-else-if="!essayList.length" class="empty-state">
        <CommonEmptyState :description="dateRange || searchKeyword ? '没有符合条件的随笔' : '暂无随笔'" />
      </div>

      <!-- 列表 -->
      <template v-else>
        <div class="essay-list">
          <div
            v-for="essay in essayList"
            :key="essay.id"
            class="essay-item"
          >
            <!-- 随笔内容 -->
            <div class="essay-content" @click="handleShowDetail(essay)">
              {{ essay.content }}
            </div>

            <!-- 作者和作品 -->
            <div v-if="essay.author || essay.worksName" class="essay-source">
              <span class="source-sep">——</span>
              <span v-if="essay.author" class="source-author">{{ essay.author }}</span>
              <span v-if="essay.worksName" class="source-work">《{{ essay.worksName }}》</span>
            </div>

            <!-- 归属信息：分类 / 专辑用图标+纯文本展示，仅标签保留胶囊样式 -->
            <div
              v-if="essay.groupName || essay.albumName || (essay.labelList && essay.labelList.length > 0)"
              class="essay-meta"
            >
              <span v-if="essay.groupName" class="essay-meta-text" title="随笔分类">
                <n-icon><Folder /></n-icon>
                {{ essay.groupName }}
              </span>
              <span v-if="essay.albumName" class="essay-meta-text" title="所属专辑">
                <n-icon><Stack /></n-icon>
                {{ essay.albumName }}
              </span>
              <div v-if="essay.labelList && essay.labelList.length > 0" class="meta-labels">
                <span v-for="label in essay.labelList.slice(0, 3)" :key="label" class="label-tag">
                  # {{ label }}
                </span>
              </div>
            </div>

            <!-- 底部：数据信息（评论 / 时间 / 状态）+ 操作按钮 -->
            <div class="essay-footer">
              <div class="footer-left">
                <span class="admin-stat">
                  <n-icon><MessageCircle /></n-icon>
                  {{ essay.commentSum || 0 }}
                </span>
                <span class="admin-stat" :title="getFullDateTime(essay.createTime)">
                  <n-icon><Calendar /></n-icon>
                  {{ formatTime(essay.createTime) }}
                </span>
                <span
                  class="state-badge"
                  :class="essay.dictumState === 1 ? 'state-public' : 'state-private'"
                >
                  {{ essay.dictumState === 1 ? '公开' : '私有' }}
                </span>
              </div>
              <div class="footer-actions">
                <n-button text size="tiny" type="primary" @click="handleCopy(essay)">复制</n-button>
                <n-button text size="tiny" type="primary" @click="handleEdit(essay)">编辑</n-button>
                <n-popconfirm @positive-click="handleDelete(essay)">
                  <template #trigger>
                    <n-button text size="tiny" type="error">删除</n-button>
                  </template>
                  确定要删除这篇随笔吗？
                </n-popconfirm>
              </div>
            </div>
          </div>
        </div>

        <!-- 分页 -->
        <div v-if="total > pageSize" class="pagination">
          <n-pagination
            v-model:page="currentPage"
            v-model:page-size="pageSize"
            :item-count="total"
            show-size-picker
            :page-sizes="[20, 50]"
            :page-slot="5"
            @update:page="handlePageChange"
            @update:page-size="handlePageSizeChange"
          />
        </div>
      </template>
    </div>

    <!-- 详情抽屉 -->
    <n-drawer v-model:show="detailVisible" :width="680" placement="right">
      <n-drawer-content title="随笔详情" closable :native-scrollbar="false">
        <template #header>
          <div class="drawer-header">
            <span class="drawer-title">随笔详情</span>
            <div class="drawer-actions">
              <n-button v-if="selectedEssay" quaternary size="small" @click="handleEditFromDetail">
                <template #icon><n-icon><Edit /></n-icon></template>
              </n-button>
              <NuxtLink v-if="selectedEssay" :to="`/reading-essays/${selectedEssay.id}`" target="_blank" class="inline-flex">
                <n-button quaternary size="small">
                  <template #icon><n-icon><ExternalLink /></n-icon></template>
                </n-button>
              </NuxtLink>
              <n-button v-if="selectedEssay" quaternary size="small" @click="copyShareLink">
                <template #icon><n-icon><Share /></n-icon></template>
              </n-button>
            </div>
          </div>
        </template>
        <ReadingEssaysDetailContent
          v-if="selectedEssay"
          :essay="selectedEssay"
          @comment-added="handleCommentAdded"
        />
      </n-drawer-content>
    </n-drawer>

    <!-- 全局随笔编辑抽屉 -->
    <ReadingEssaysEssayDrawerGlobal />
  </div>
</template>

<script setup lang="ts">
import { Plus, Calendar, MessageCircle, Edit, ExternalLink, Share, Folder, Stack } from '@vicons/tabler'
import type { ReadingEssaysInfo } from '~/types'

definePageMeta({ layout: 'admin', middleware: 'creator' })

const message = useMessage()
const essayDrawerStore = useEssayDrawerStore()
const dictumApi = useReadingEssaysApi()

// 状态
const loading = ref(false)
const essayList = ref<ReadingEssaysInfo[]>([])
const total = ref(0)
const currentPage = ref(1)
const pageSize = ref(20)
const searchKeyword = ref('')
const currentStatus = ref<number | undefined>(undefined)
// 时间范围（创作时间，yyyy-MM-dd）
const dateRange = ref<[string, string] | null>(null)

const statusTabs = [
  { label: '全部', value: undefined },
  { label: '公开', value: 1 },
  { label: '私有', value: 2 }
]

// 获取列表
const fetchList = async () => {
  loading.value = true
  try {
    const res = await dictumApi.getAdminList({
      pageNum: currentPage.value,
      pageSize: pageSize.value,
      dictumState: currentStatus.value,
      content: searchKeyword.value || undefined,
      params: dateRange.value
        ? { beginCreateTime: dateRange.value[0], endCreateTime: dateRange.value[1] }
        : undefined
    })
    essayList.value = res.rows || []
    total.value = res.total || 0
  } catch {
  } finally {
    loading.value = false
  }
}

// 搜索
const handleSearch = () => {
  currentPage.value = 1
  fetchList()
}

// 时间范围一变就回到第 1 页重新查询
watch(dateRange, handleSearch)

// 「筛选」行（时间范围）的展开态，默认收起
const filtersExpanded = ref(false)

// Tab 切换
const handleTabChange = (status: number | undefined) => {
  currentStatus.value = status
  currentPage.value = 1
  fetchList()
}

// 分页
const handlePageChange = (page: number) => {
  currentPage.value = page
  fetchList()
}

const handlePageSizeChange = (size: number) => {
  pageSize.value = size
  currentPage.value = 1
  fetchList()
}

// 详情抽屉
const detailVisible = ref(false)
const selectedEssay = ref<ReadingEssaysInfo | null>(null)

const handleShowDetail = (essay: ReadingEssaysInfo) => {
  selectedEssay.value = essay
  detailVisible.value = true
}

const handleEditFromDetail = () => {
  if (!selectedEssay.value) return
  detailVisible.value = false
  essayDrawerStore.openEdit(selectedEssay.value.id)
}

const copyShareLink = async () => {
  if (!selectedEssay.value) return
  const url = `${window.location.origin}/reading-essays/${selectedEssay.value.id}`
  try {
    await navigator.clipboard.writeText(url)
    message.success('链接已复制')
  } catch {
    message.error('复制失败')
  }
}

const handleCommentAdded = () => {
  if (selectedEssay.value) {
    selectedEssay.value.commentSum = (selectedEssay.value.commentSum || 0) + 1
  }
}

// 编辑
const handleEdit = (essay: ReadingEssaysInfo) => {
  essayDrawerStore.openEdit(essay.id)
}

// 复制（基于已有随笔的分类/作者/作品/专辑快速新建）
const handleCopy = (essay: ReadingEssaysInfo) => {
  essayDrawerStore.openWithPreset({
    groupId: essay.groupId,
    author: essay.author,
    worksName: essay.worksName,
    albumId: essay.albumId
  })
}

// 删除
const handleDelete = async (essay: ReadingEssaysInfo) => {
  try {
    await dictumApi.deleteDictum(essay.id, essay.groupId)
    message.success('删除成功')
    fetchList()
  } catch {
  }
}

// 监听编辑抽屉关闭后刷新列表
watch(() => essayDrawerStore.visible, (val) => {
  if (!val) fetchList()
})

onMounted(() => fetchList())
</script>

<style scoped>
.admin-essays {
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  overflow: hidden;
}

/* 页头的通用部分（搜索行、筛选行、状态页签 + 总数那一行、底部 hairline）在 AdminListHeader 里 */

/* 时间范围：已选时要完整放下两个 yyyy-MM-dd + 清除图标（极窄屏最宽到整行） */
.date-filter {
  width: 264px;
  max-width: 100%;
}

/* 列表区域：透明（白纸上不出面板底，卡片各自成块） */
.list-section {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.loading-state,
.empty-state {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}

.essay-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  /* 不出卡片：行间靠 hairline 分隔 */
  gap: 0;
}

.essay-list::-webkit-scrollbar {
  width: 6px;
}

.essay-list::-webkit-scrollbar-thumb {
  background: var(--color-ink-faint);
  border-radius: 3px;
}

.essay-list::-webkit-scrollbar-thumb:hover {
  background: var(--color-ink-muted);
}

/* 随笔行：透明行 + hairline 分行，hover 墨染 */
.essay-item {
  padding: var(--space-4);
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  transition: background-color var(--transition-base);
}

.essay-item + .essay-item {
  border-top: 1px solid var(--color-border-light);
}

.essay-item:hover {
  background: color-mix(in srgb, var(--color-ink) 3%, transparent);
}

/* 随笔内容 */
.essay-content {
  font-size: var(--text-base);
  line-height: var(--leading-relaxed);
  color: var(--color-ink);
  white-space: pre-wrap;
  overflow-wrap: break-word;
  word-break: break-word;
  display: -webkit-box;
  -webkit-line-clamp: 4;
  -webkit-box-orient: vertical;
  overflow: hidden;
  cursor: pointer;
  transition: color var(--transition-fast);
}

.essay-content:hover {
  color: var(--color-primary);
}

/* 作者和作品 */
.essay-source {
  font-size: var(--text-xs);
  color: var(--color-ink-muted);
  font-style: italic;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
}

.source-sep {
  color: var(--color-ink-faint);
}

.source-author {
  color: var(--color-ink-light);
}

.source-work {
  color: var(--color-ink-muted);
}

/* 归属信息行：分类 / 专辑走图标+纯文本，仅标签用浅蓝胶囊 */
.essay-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--space-2) var(--space-3);
}

.essay-meta-text {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: var(--text-xs);
  color: var(--color-ink-light);
  white-space: nowrap;
}

.essay-meta-text :deep(.n-icon) {
  font-size: 14px;
  color: var(--color-ink-muted);
}

.state-badge {
  padding: 2px 8px;
  font-size: 12px;
  font-weight: 500;
  border-radius: var(--radius-full);
}

.state-public {
  background: rgba(34, 197, 94, 0.1);
  color: #22c55e;
}

.state-private {
  background: rgba(107, 114, 128, 0.1);
  color: #6b7280;
}

.meta-labels {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.label-tag {
  font-size: 12px;
  color: var(--color-primary);
  background: var(--color-primary-light);
  padding: 2px 8px;
  border-radius: var(--radius-full);
}

/* 底部信息栏 + 操作按钮：与正文/出处之间不画线，直接跟随 .essay-item 的 gap */
.essay-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
}

.footer-left {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--space-2) var(--space-3);
}

.admin-stat {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: var(--text-xs);
  color: var(--color-ink-muted);
  white-space: nowrap;
}

.footer-actions {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

/* 分页 */
.pagination {
  flex-shrink: 0;
  display: flex;
  justify-content: center;
  padding-top: var(--space-4);
}

/* 详情抽屉头部 */
.drawer-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
}

.drawer-title {
  font-size: var(--text-lg);
  font-weight: 600;
  color: var(--color-ink);
}

.drawer-actions {
  display: flex;
  gap: 4px;
}
</style>
