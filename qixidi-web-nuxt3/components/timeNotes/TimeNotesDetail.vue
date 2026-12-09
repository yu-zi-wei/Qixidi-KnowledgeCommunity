<template>
  <div class="time-notes-detail">
    <!-- 加载状态 -->
    <div v-if="loading" class="loading-state">
      <n-spin size="medium" />
    </div>

    <!-- 空状态 -->
    <div v-else-if="!detail" class="empty-state">
      <p>请选择一条记录查看</p>
    </div>

    <!-- 详情内容 -->
    <template v-else>
      <!-- 头部操作栏 -->
      <div class="detail-actions">
        <div class="actions-left">
          <!-- 左侧暂时留空 -->
        </div>
        <div class="actions-right">
          <!-- 编辑按钮（仅作者可见） -->
          <n-button
            v-if="detail.isAuthor === 0"
            quaternary
            size="small"
            class="btn-secondary"
            @click="handleEdit"
          >
            <template #icon>
              <n-icon><Edit /></n-icon>
            </template>
          </n-button>
          <NuxtLink v-if="detail" :to="`/time-notes/${detail.id}`" target="_blank" class="inline-flex">
            <n-button quaternary size="small" class="btn-secondary">
              <template #icon>
                <n-icon><ExternalLink /></n-icon>
              </template>
            </n-button>
          </NuxtLink>
          <n-button quaternary size="small" class="btn-secondary" @click="copyShareLink">
            <template #icon>
              <n-icon><Share /></n-icon>
            </template>
          </n-button>
        </div>
      </div>

      <!-- 内容区域（使用独立组件） -->
      <TimeNotesDetailContent :note="detail" />

      <!-- 底部操作行：点赞（与正文同轴线，评论区上方） -->
      <div class="detail-footer-actions">
        <TimeNotesLikeButton :note="detail" />
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { Edit, ExternalLink, Share } from '@vicons/tabler'
import type { TimeNotesInfo } from '~/types'

interface Props {
  detail: TimeNotesInfo | null
  loading?: boolean
}

const props = defineProps<Props>()

const emit = defineEmits<{
  edit: [id: number]
}>()

// 编辑
const handleEdit = () => {
  if (!props.detail) return
  emit('edit', props.detail.id)
}

// 分享小记（标题可为空 → 截取正文兜底）
const { shareLink } = useShareLink()
const copyShareLink = () => {
  if (!props.detail) return
  const title = props.detail.title || props.detail.content?.substring(0, 50) || '时光小记'
  shareLink(title, `/time-notes/${props.detail.id}`, props.detail.createBy)
}
</script>

<style scoped>
.time-notes-detail {
  height: 100%;
  display: flex;
  flex-direction: column;
}

.loading-state,
.empty-state {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  color: var(--color-ink-muted);
}

/* 头部操作栏 */
.detail-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid var(--color-border-light);
  flex-shrink: 0;
}

.actions-left,
.actions-right {
  display: flex;
  gap: 4px;
}

/* 底部点赞行：与正文 padding 同轴线（32px，移动端 16px），hairline 出形，点赞靠右 */
.detail-footer-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  padding: 10px 32px;
  border-top: 1px solid var(--color-border-light);
  flex-shrink: 0;
}

/* 次要按钮调淡 */
.btn-secondary {
  color: var(--color-ink-muted) !important;
}

.btn-secondary:hover {
  color: var(--color-ink) !important;
}

/* 响应式 */
@media (max-width: 768px) {
  .detail-actions {
    padding: 10px 12px;
  }

  .detail-footer-actions {
    padding: 8px 16px;
  }
}
</style>

<!-- 非 scoped 样式：修复按钮 focus 状态 -->
<style scoped>
.detail-actions :deep(.n-button:not(:hover):not(:active):not(:focus-visible)) {
  background-color: transparent !important;
}
</style>
