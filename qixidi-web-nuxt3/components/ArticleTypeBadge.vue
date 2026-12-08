<template>
  <span v-if="text" class="article-type-badge" :class="`is-${type}`">{{ text }}</span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { ARTICLE_SOURCE_TYPE_TEXT } from '~/types'

/** 文章类型标记：只标注转载/翻译，原创不展示。根节点是 span，可安全放进 NuxtLink 内部 */
const props = defineProps<{
  type?: number | null
}>()

const text = computed(() => ARTICLE_SOURCE_TYPE_TEXT[props.type ?? 0])
</script>

<style scoped>
/* 小面积点缀：语义墨色文字 + 同色 13% 纸底（与站点其他 meta 标签同一配比），方角与分类圆胶囊区分开 */
.article-type-badge {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  padding: 2px 7px;
  border-radius: var(--radius-sm);
  font-family: var(--font-body);
  font-size: var(--text-2xs);
  font-weight: 500;
  line-height: 1.3;
  letter-spacing: 0.02em;
  white-space: nowrap;
  /* 跟在大号标题后面时由使用方上移到标题字面的视觉中线（如 --type-badge-shift: 0.25em），默认按中线对齐 */
  vertical-align: var(--type-badge-shift, middle);
}

.article-type-badge.is-2 {
  color: var(--tag-amber);
  background: color-mix(in srgb, var(--tag-amber) 13%, transparent);
}

.article-type-badge.is-3 {
  color: var(--tag-teal);
  background: color-mix(in srgb, var(--tag-teal) 13%, transparent);
}
</style>
