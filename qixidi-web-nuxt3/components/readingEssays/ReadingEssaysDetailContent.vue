<template>
  <div class="essay-detail-content">
    <!-- 操作按钮插槽 -->
    <div v-if="$slots.actions" class="essay-actions">
      <slot name="actions" />
    </div>

    <!-- 随笔内容 -->
    <div class="essay-content">
      {{ essay.content }}
    </div>

    <!-- 作者和作品 -->
    <div v-if="essay.author || essay.worksName" class="essay-source">
      <span class="source-sep">——</span>
      <span v-if="essay.author" class="author-name">{{ essay.author }}</span>
      <span v-if="essay.worksName" class="work-name">《{{ essay.worksName }}》</span>
    </div>

    <!-- 分割线 -->
    <div class="divider"></div>

    <!-- 点赞行（评论区上方） -->
    <div class="essay-like-row">
      <ReadingEssaysLikeButton :essay="essay" />
    </div>

    <!-- 元信息区 -->
    <div class="essay-meta-section">
      <!-- 左侧：分类和专辑 -->
      <div class="meta-left">
        <div v-if="essay.groupName" class="meta-row">
          <span class="meta-label">分类</span>
          <span class="meta-value">{{ essay.groupName }}</span>
        </div>
        <div v-if="essay.albumName" class="meta-row">
          <span class="meta-label">专辑</span>
          <NuxtLink
            v-if="essay.albumId"
            :to="`/reading-essays/album/${essay.albumId}`"
            target="_blank"
            class="meta-value essay-detail-album-link"
          >
            {{ essay.albumName }}
            <ArrowUpRight class="essay-detail-album-arrow" aria-hidden="true" />
          </NuxtLink>
          <span v-else class="meta-value">{{ essay.albumName }}</span>
        </div>
        <div class="meta-row">
          <span class="meta-label">时间</span>
          <span class="meta-value meta-time">{{ getFullDateCN(essay.createTime) }}</span>
        </div>
      </div>

      <!-- 右侧：标签 -->
      <div v-if="essay.labelList && essay.labelList.length > 0" class="meta-right">
        <div class="essay-detail-labels">
          <span v-for="label in essay.labelList" :key="label" class="essay-detail-tag">
            # {{ label }}
          </span>
        </div>
      </div>
    </div>

    <!-- 评论区域（通用评论区组件，业务 id 通过闭包组装） -->
    <ThreadedCommentSection
      :key="essay.id"
      :biz-id="essay.id"
      :biz-uid="essay.uid"
      :fetch-list="fetchCommentList"
      :submit="submitComment"
      :remove="removeComment"
      @comment-added="handleCommentAdded"
    />
  </div>
</template>

<script setup lang="ts">
import { ArrowUpRight } from '@vicons/tabler'
import type { CommentSubmitPayload, PageQuery, ReadingEssaysInfo } from '~/types'
import { getFullDateCN } from '~/utils/formatTime'

interface Props {
  essay: ReadingEssaysInfo
}

const props = defineProps<Props>()
const emit = defineEmits<{
  commentAdded: []
}>()

// 评论区数据注入（业务 id 通过闭包组装，组件本身业务无关）
const dictumCommentApi = useDictumCommentApi()

const fetchCommentList = (pageQuery: PageQuery) =>
  dictumCommentApi.getCommentList(props.essay.id, pageQuery)

const submitComment = (payload: CommentSubmitPayload) =>
  dictumCommentApi.addComment({ dictumId: props.essay.id, ...payload })

const removeComment = (id: string | number) =>
  dictumCommentApi.deleteComment(id)

const handleCommentAdded = () => {
  emit('commentAdded')
}
</script>

<style scoped>
.essay-detail-content {
  padding: 24px 32px;
  position: relative;
}

.essay-actions {
  position: absolute;
  top: 16px;
  right: 16px;
  display: flex;
  gap: 4px;
  z-index: 10;
}

.essay-content {
  font-size: 18px;
  line-height: 1.9;
  color: var(--color-ink);
  margin-bottom: 28px;
  padding-top: 28px;
  white-space: pre-wrap;
  overflow-wrap: break-word;
  word-break: break-word;
  text-decoration: underline;
  text-decoration-style: dashed;
  text-underline-offset: 6px;
  text-decoration-color: var(--color-border);
}

.essay-source {
  font-size: var(--text-base);
  color: var(--color-ink-muted);
  font-style: italic;
  margin-bottom: 24px;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
}

.source-sep {
  color: var(--color-ink-faint);
}

.author-name {
  color: var(--color-ink-light);
}

.work-name {
  color: var(--color-ink-muted);
}

.divider {
  height: 1px;
  background: var(--color-border-light);
  margin-bottom: 20px;
}

/* 点赞行：分割线下右对齐 */
.essay-like-row {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 16px;
}

/* 元信息区 */
.essay-meta-section {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 24px;
  margin-bottom: 24px;
}

.meta-left {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.meta-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.meta-label {
  font-size: var(--text-sm);
  color: var(--color-ink-muted);
  width: 36px;
  flex-shrink: 0;
}

.meta-value {
  font-size: var(--text-sm);
  color: var(--color-ink);
}

.essay-detail-album-link {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  color: var(--color-primary);
  text-decoration: none;
  transition: color var(--transition-fast);
}

.essay-detail-album-link:hover {
  color: var(--color-primary-hover);
}

.essay-detail-album-arrow {
  width: 14px;
  height: 14px;
  flex-shrink: 0;
  transition: transform var(--transition-fast);
}

.essay-detail-album-link:hover .essay-detail-album-arrow {
  transform: translate(1px, -1px);
}

.meta-time {
  color: var(--color-ink-light);
}

.meta-right {
  min-width: 0;
}

.essay-detail-labels {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  justify-content: flex-end;
}

.essay-detail-tag {
  font-size: var(--text-2xs);
  line-height: var(--leading-tight);
  color: var(--color-primary);
  background: var(--color-primary-light);
  padding: 2px 9px;
  border-radius: var(--radius-full);
  white-space: nowrap;
}

/* 响应式 */
@media (max-width: 640px) {
  .essay-detail-content {
    padding: 20px 16px;
  }

  .essay-meta-section {
    flex-direction: column;
    gap: 16px;
  }

  .meta-right {
    width: 100%;
  }

  .essay-detail-labels {
    justify-content: flex-start;
  }
}
</style>
