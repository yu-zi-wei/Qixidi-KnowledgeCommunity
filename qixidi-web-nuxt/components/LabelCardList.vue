<template>
  <div class="label-grid">
    <NuxtLink
      v-for="label in list"
      :key="label.id"
      :to="`/public/label/${label.id}`"
      target="_blank"
      class="bm-card label-card"
    >
      <div v-if="label.labelCover" class="label-card-cover" v-html="label.labelCover" />
      <div v-else class="label-card-cover label-card-placeholder">
        <n-icon size="20"><Tag /></n-icon>
      </div>
      <div class="label-card-body">
        <h3 class="label-card-name bm-card-name">{{ label.labelName }}</h3>
        <p v-if="hasDesc(label)" class="label-card-desc">{{ label.labelDescribe }}</p>
        <div class="label-card-meta">
          <span><n-icon><FileText /></n-icon>{{ label.articleNumber || 0 }} 篇</span>
          <span><n-icon><Users /></n-icon>{{ label.followNumber || 0 }} 关注</span>
        </div>
      </div>
      <!-- 卡片本身是链接，里面不能再嵌按钮（a 内禁嵌 button），用 span 承接点击，补上 role 与键盘操作 -->
      <span
        class="label-follow"
        :class="{ 'is-followed': isFollow(label.id), 'is-busy': togglingId === label.id }"
        role="button"
        tabindex="0"
        :aria-busy="togglingId === label.id"
        @click.prevent.stop="handleToggle(label)"
        @keydown.enter.prevent.stop="handleToggle(label)"
        @keydown.space.prevent.stop="handleToggle(label)"
      >
        <n-icon size="14">
          <Check v-if="isFollow(label.id)" />
          <Plus v-else />
        </n-icon>
        {{ isFollow(label.id) ? '已关注' : '关注' }}
      </span>
    </NuxtLink>
  </div>
</template>

<script setup lang="ts">
import { Tag, FileText, Users, Plus, Check } from '@vicons/tabler'

interface LabelItem {
  id: number
  labelName: string
  labelDescribe?: string
  labelCover?: string
  followNumber?: number
  articleNumber?: number
  isFollow?: boolean
}

const props = defineProps<{
  list: LabelItem[]
}>()

const followApi = useFollowApi()
const authStore = useAuthStore()
const authDialogStore = useAuthDialogStore()

const togglingId = ref<number | null>(null)
const followState = reactive<Record<number, boolean>>({})

const isFollow = (id: number) => {
  if (followState[id] !== undefined) return followState[id]
  return !!props.list.find(l => l.id === id)?.isFollow
}

/** 描述与名称相同（如「vue / vue」）时不重复占一行 */
const hasDesc = (label: LabelItem) => {
  const desc = label.labelDescribe?.trim()
  return !!desc && desc !== label.labelName?.trim()
}

const handleToggle = async (item: LabelItem) => {
  // 需要登录的操作统一弹登录框，而不是只给一条提示
  if (!authStore.isLoggedIn) {
    authDialogStore.showLoginDialog()
    return
  }
  if (togglingId.value !== null) return
  togglingId.value = item.id

  const followed = isFollow(item.id)
  try {
    if (followed) {
      await followApi.cancelFollow(item.id, 2)
    } else {
      await followApi.addFollow(item.id, 2)
    }
    followState[item.id] = !followed
  } finally {
    togglingId.value = null
  }
}
</script>

<style scoped>
.label-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: var(--space-3);
}

/* 卡片形态走全局 .bm-card 书签条（main.css），此处仅补充业务细节。
   等高：三行内容（名称 + 描述 + 元信息）的自然高度——有无描述的卡片混排时行高才整齐 */
.label-card {
  min-width: 0;
  min-height: 104px;
}

.label-card-cover {
  width: 44px;
  height: 44px;
  border-radius: var(--radius-sm);
  overflow: hidden;
  flex-shrink: 0;
}

/* 标签封面是内联 SVG，自带 width / height 属性（多为 48），必须撑满容器，否则会被 44px 的容器裁掉一角 */
.label-card-cover > :deep(svg) {
  width: 100%;
  height: 100%;
  display: block;
}

.label-card-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--color-surface-dim);
  color: var(--color-ink-muted);
}

.label-card-body {
  flex: 1;
  min-width: 0;
}

.label-card-name {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--color-ink);
  margin: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.label-card-desc {
  font-size: var(--text-xs);
  color: var(--color-ink-muted);
  margin: 2px 0 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.label-card-meta {
  display: flex;
  gap: 10px;
  font-size: var(--text-xs);
  /* 最浅一档的墨色在灰卡面上几乎看不清，元信息用 ink-muted */
  color: var(--color-ink-muted);
  margin-top: 4px;
}

.label-card-meta :deep(span) {
  display: flex;
  align-items: center;
  gap: 3px;
}

/* 关注：未关注是描边胶囊，已关注只留文字。几十张卡三列并排，实心按钮会盖过标签名，这里刻意压低存在感 */
.label-follow {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  flex-shrink: 0;
  height: 28px;
  padding: 0 12px;
  font-size: var(--text-xs);
  font-weight: 500;
  line-height: 1;
  color: var(--color-primary);
  border: 1px solid color-mix(in srgb, var(--color-primary) 45%, transparent);
  border-radius: var(--radius-full);
  cursor: pointer;
  user-select: none;
  transition: background-color var(--transition-fast), border-color var(--transition-fast);
}

.label-follow:hover {
  background: color-mix(in srgb, var(--color-primary) 12%, transparent);
  border-color: var(--color-primary);
}

.label-follow:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

/* 已关注：去掉边框只留文字，表示"已完成"的安静态；hover 沾墨提示可以点击取消 */
.label-follow.is-followed {
  padding: 0 4px 0 2px;
  color: var(--color-ink-light);
  border-color: transparent;
}

.label-follow.is-followed:hover {
  background: color-mix(in srgb, var(--color-ink) 6%, transparent);
}

.label-follow.is-busy {
  opacity: 0.6;
  pointer-events: none;
}

@media (max-width: 768px) {
  .label-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 640px) {
  .label-grid {
    grid-template-columns: 1fr;
  }
}
</style>
