<template>
  <!-- 合集类内容（收藏夹 / 专栏 / 专辑）共用的封面图标：叠层 -->
  <n-icon :size="size" class="group-cover-icon">
    <Stack />
  </n-icon>
</template>

<script setup lang="ts">
import { Stack } from '@vicons/tabler'

withDefaults(defineProps<{
  /** 图标尺寸（px），默认与各列表卡片一致 */
  size?: number | string
}>(), { size: 28 })
</script>

<style scoped>
/* 图标库的线宽是写死在路径上的属性（2），这里用样式压到 1.5，线条更轻 */
.group-cover-icon :deep(svg *) {
  stroke-width: 1.5;
}
</style>
