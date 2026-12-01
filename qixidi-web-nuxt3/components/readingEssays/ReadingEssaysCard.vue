<template>
  <div ref="cardRef" class="reading-essays-card" :class="{ 'is-visible': isVisible }" :style="{ '--delay': Math.min(delay, 8) }">
    <!-- 随笔内容 -->
    <div class="reading-essays-content" @click="openDetail">
      {{ readingEssay.content }}
    </div>

    <!-- 作者和作品 -->
    <div v-if="readingEssay.author || readingEssay.worksName" class="reading-essays-source">
      <span class="source-sep">——</span>
      <span v-if="readingEssay.author" class="author-name">{{ readingEssay.author }}</span>
      <span v-if="readingEssay.worksName" class="work-name">《{{ readingEssay.worksName }}》</span>
    </div>

    <!-- 分类和标签 -->
    <div class="reading-essays-meta">
      <span v-if="readingEssay.groupName" class="meta-badge">{{ readingEssay.groupName }}</span>
      <div v-if="readingEssay.labelList && readingEssay.labelList.length > 0" class="meta-labels">
        <span v-for="label in readingEssay.labelList.slice(0, 3)" :key="label" class="label-tag">
          # {{ label }}
        </span>
      </div>
    </div>

    <!-- 底部栏 -->
    <div class="reading-essays-footer">
      <div class="footer-left">
        <span v-if="readingEssay.commentSum" class="essay-card-stat" title="评论">
          <MessageCircle class="stat-icon" />
          {{ readingEssay.commentSum }}
        </span>
        <span v-if="readingEssay.createTime" class="time-text" :title="getFullDateTime(readingEssay.createTime)">
          {{ formatTime(readingEssay.createTime) }}
        </span>
      </div>
      <!-- 点赞（未登录点击弹登录框） -->
      <ReadingEssaysLikeButton :essay="readingEssay" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { MessageCircle } from '@vicons/tabler'
import type { ReadingEssaysInfo } from '~/types'
import { formatTime, getFullDateTime } from '~/utils/formatTime'

interface Props {
  readingEssay: ReadingEssaysInfo
  delay?: number
}

const props = withDefaults(defineProps<Props>(), {
  delay: 0
})

const emit = defineEmits<{
  collect: []
  showDetail: []
}>()

const cardRef = ref<HTMLElement | null>(null)
const isVisible = ref(false)

const openDetail = () => {
  emit('showDetail')
}

// 使用 IntersectionObserver 监听卡片进入视口
onMounted(() => {
  if (!cardRef.value) return

  const observer = new IntersectionObserver(
    (entries) => {
      if (entries[0].isIntersecting) {
        isVisible.value = true
        observer.disconnect()
      }
    },
    { rootMargin: '50px', threshold: 0.1 }
  )

  observer.observe(cardRef.value)

  onUnmounted(() => observer.disconnect())
})
</script>

<style scoped>
/* 卡片入场动画 */
@keyframes essay-card-in {
  from {
    opacity: 0;
    transform: translateY(16px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.reading-essays-card {
  /* 卡面：全站同款的浅灰面（--color-surface），与侧栏胶囊、其他卡片同一色系；无框无投影。
     圆角同站内其他卡片（--radius-md）。瀑布流靠卡面高低错落出形——卡底不可透明，否则瀑布流消失 */
  background: var(--color-surface);
  border-radius: var(--radius-md);
  padding: 20px;
  transition: background var(--transition-base);
  break-inside: avoid;
  margin-bottom: 20px;
  display: inline-block;
  width: 100%;
  box-sizing: border-box;
  /* 初始状态：不可见 */
  opacity: 0;
  transform: translateY(16px);
}

/* 可见状态：触发动画 */
.reading-essays-card.is-visible {
  animation: essay-card-in 0.4s cubic-bezier(0.16, 1, 0.3, 1) calc(var(--delay, 0) * 0.05s) forwards;
}

.reading-essays-card:hover {
  /* hover 只做墨水反应：卡面沾墨，无位移无投影（浓度 2%：卡片面积大，hover 变色需克制） */
  background: color-mix(in srgb, var(--color-ink) 2%, var(--color-surface));
}

/* 随笔内容（点击打开详情，悬停显示与详情抽屉同款虚线下划线） */
.reading-essays-content {
  font-size: var(--text-base);
  line-height: var(--leading-relaxed);
  color: var(--color-ink);
  margin-bottom: 16px;
  max-height: 448px;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 16;
  -webkit-box-orient: vertical;
  white-space: pre-wrap;
  overflow-wrap: break-word;
  word-break: break-word;
  cursor: pointer;
}

.reading-essays-content:hover {
  text-decoration: underline;
  text-decoration-style: dashed;
  text-underline-offset: 6px;
  text-decoration-color: var(--color-border);
}

/* 作者和作品 */
.reading-essays-source {
  font-size: var(--text-xs);
  color: var(--color-ink-muted);
  font-style: italic;
  margin-bottom: 12px;
  margin-top: -6px;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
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

/* 分类和标签 */
.reading-essays-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  flex-wrap: wrap;
}

.meta-badge {
  font-size: var(--text-xs);
  padding: 4px 10px;
  /* 底色微浸墨，双主题同式 */
  background: color-mix(in srgb, var(--color-ink) 5%, transparent);
  border-radius: var(--radius-sm);
  color: var(--color-ink-light);
}

.meta-labels {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.label-tag {
  font-size: 13px;
  color: var(--color-primary);
  background: var(--color-primary-light);
  padding: 4px 10px;
  border-radius: var(--radius-sm);
}

/* 底部栏 */
.reading-essays-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 12px;
  border-top: 1px solid var(--color-border-light);
}

.footer-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

/* 时间文本 */
.time-text {
  font-size: var(--text-xs);
  color: var(--color-ink-muted);
}

/* 统计项 */
.essay-card-stat {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: var(--text-xs);
  color: var(--color-ink-muted);
}

.stat-icon {
  width: 14px;
  height: 14px;
}

.author-name {
  color: var(--color-ink-light);
}

.work-name {
  color: var(--color-ink-muted);
}

/* ==================== 移动端适配 ==================== */
@media (max-width: 768px) {
  .reading-essays-card {
    /* 移动端列表样式 */
    break-inside: auto;
    margin-bottom: 16px;
    padding: 16px;
  }

  /* 底部栏调整 */
  .reading-essays-footer {
    padding-top: 10px;
  }

  .stat-icon {
    width: 13px;
    height: 13px;
  }

  /* 标签缩小 */
  .meta-badge,
  .label-tag {
    font-size: var(--text-xs);
    padding: 2px 6px;
  }
}
</style>
