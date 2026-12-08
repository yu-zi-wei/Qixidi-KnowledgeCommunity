<template>
  <!-- 随笔列表归属信息行（全站列表统一）：分类 = 浅灰圆角底，专辑 = 浅主题色圆角底，标签 = 无底色纯文字 -->
  <div v-if="hasMeta" class="rem-row">
    <span v-if="groupName" class="rem-group" title="随笔分类">
      <Folder class="rem-icon rem-group-icon" aria-hidden="true" />
      {{ groupName }}
    </span>

    <NuxtLink
      v-if="albumName && albumId && linkAlbum"
      :to="`/reading-essays/album/${albumId}`"
      target="_blank"
      class="rem-album rem-album-link"
      :title="`所属专辑：${albumName}`"
      @click.stop
    >
      <Stack class="rem-icon" aria-hidden="true" />
      {{ albumName }}
    </NuxtLink>
    <span v-else-if="albumName" class="rem-album" :title="`所属专辑：${albumName}`">
      <Stack class="rem-icon" aria-hidden="true" />
      {{ albumName }}
    </span>

    <div v-if="visibleLabels.length" class="rem-labels">
      <span v-for="label in visibleLabels" :key="label" class="rem-tag">
        <span class="rem-hash">#</span>{{ label }}
      </span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Folder, Stack } from '@vicons/tabler'

const props = withDefaults(defineProps<{
  groupName?: string
  albumId?: number
  albumName?: string
  labelList?: string[]
  /** 是否允许点击专辑跳转到专辑详情页（专辑页自身内设为 false 避免跳自己） */
  linkAlbum?: boolean
}>(), {
  groupName: undefined,
  albumId: undefined,
  albumName: undefined,
  labelList: () => [],
  linkAlbum: true
})

const visibleLabels = computed(() => (props.labelList || []).filter(Boolean).slice(0, 3))
const hasMeta = computed(() => !!(props.groupName || props.albumName || visibleLabels.value.length))
</script>

<style scoped>
.rem-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 8px;
}

.rem-icon {
  width: 13px;
  height: 13px;
  flex-shrink: 0;
}

/* 分类：浅灰圆角底（使用 ink 透明混合，白页与浅灰卡片、浅/深双主题下都能自然出形） */
.rem-group {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 9px;
  border-radius: var(--radius-full);
  background: color-mix(in srgb, var(--color-ink) 7%, transparent);
  font-size: var(--text-2xs);
  line-height: var(--leading-tight);
  color: var(--color-ink-light);
  white-space: nowrap;
}

.rem-group-icon {
  color: var(--color-ink-muted);
}

/* 专辑：浅色主题色圆角底 */
.rem-album {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 9px;
  border-radius: var(--radius-full);
  background: var(--color-primary-light);
  font-size: var(--text-2xs);
  line-height: var(--leading-tight);
  color: var(--color-primary);
  text-decoration: none;
  white-space: nowrap;
  transition: background-color var(--transition-fast), color var(--transition-fast);
}

.rem-album-link:hover {
  background: color-mix(in srgb, var(--color-primary) 16%, transparent);
  color: var(--color-primary-hover);
}

/* 标签：取消底色，纯文字轻量点缀 */
.rem-labels {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 8px;
}

.rem-tag {
  font-size: var(--text-2xs);
  line-height: var(--leading-tight);
  color: var(--color-ink-muted);
  white-space: nowrap;
}

.rem-hash {
  color: var(--color-ink-faint);
  margin-right: 2px;
}
</style>
