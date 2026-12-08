<template>
  <div class="settings-page">
    <div class="settings-shell">
      <header class="settings-head">
        <NuxtLink :to="`/user-home/article/${authStore.user?.uuid}`" class="settings-back">
          <n-icon size="16"><ArrowLeft /></n-icon>
          返回个人主页
        </NuxtLink>
      </header>

      <div class="settings-body">
        <!-- 左侧菜单 -->
        <nav class="settings-nav" aria-label="设置分区">
          <button
            v-for="tab in tabs"
            :key="tab.value"
            type="button"
            class="settings-nav-item"
            :class="{ active: activeTab === tab.value }"
            :aria-current="activeTab === tab.value ? 'true' : undefined"
            @click="activeTab = tab.value"
          >
            {{ tab.label }}
          </button>
        </nav>

        <!-- 内容 -->
        <main class="settings-main">
          <!-- 个人信息 -->
          <template v-if="activeTab === 1">
            <!-- 资料预览：随下方表单实时变化（个人主页头部展示的也是头像、昵称、介绍、职业 / 公司 / 主页这几项） -->
            <section class="settings-profile">
              <div class="settings-avatar-wrap">
                <button type="button" class="settings-avatar" aria-label="更换头像" @click="triggerAvatarUpload">
                  <img v-if="form.avatar" :src="form.avatar" alt="头像" />
                  <n-icon v-else :size="28"><User /></n-icon>
                  <span class="settings-avatar-mask">
                    <n-icon size="18"><Camera /></n-icon>
                  </span>
                </button>
                <n-button text type="primary" size="tiny" class="settings-avatar-button" @click="triggerAvatarUpload">更换头像</n-button>
                <p class="settings-avatar-hint">支持 JPG、PNG<br>最大 5MB</p>
                <input
                  ref="avatarInputRef"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  style="display: none"
                  @change="handleAvatarChange"
                />
              </div>
              <div class="settings-profile-main">
                <h2 class="settings-profile-name">
                  {{ form.nickname.trim() || '未填写昵称' }}
                  <UserRoleBadge v-if="userInfo?.roleId" :role-id="userInfo.roleId" />
                </h2>
                <p class="settings-profile-bio" :class="{ 'is-placeholder': !form.introduce.trim() }">
                  {{ form.introduce.trim() || '写一句个人介绍吧' }}
                </p>
                <p v-if="metaItems.length" class="settings-profile-meta">
                  <template v-for="(item, index) in metaItems" :key="index">
                    <a
                      v-if="item.href"
                      :href="item.href"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="settings-profile-meta-item"
                    >{{ item.text }}</a>
                    <span v-else class="settings-profile-meta-item">{{ item.text }}</span>
                  </template>
                </p>
              </div>
            </section>

            <div class="settings-rows">
              <div v-for="field in profileFields" :key="field.key" class="settings-row">
                <label class="settings-row-label" :for="`settings-${field.key}`">{{ field.label }}</label>
                <div class="settings-row-control">
                  <n-input
                    v-model:value="form[field.key]"
                    :input-props="{ id: `settings-${field.key}` }"
                    :type="field.rows ? 'textarea' : 'text'"
                    :rows="field.rows"
                    :placeholder="field.placeholder"
                    :maxlength="field.max"
                    show-count
                  >
                    <template v-if="field.key === 'homepage'" #prefix>
                      <n-icon><Link /></n-icon>
                    </template>
                  </n-input>
                  <!-- 只有需要特别注意的项才补一句说明 -->
                  <p v-if="field.hint" class="settings-field-hint">{{ field.hint }}</p>
                </div>
              </div>
            </div>

            <!-- 保存 -->
            <div class="settings-actions">
              <template v-if="isDirty">
                <span class="settings-dirty">有未保存的修改</span>
                <n-button quaternary @click="fillForm(userInfo)">放弃修改</n-button>
              </template>
              <n-button type="primary" :loading="saving" @click="handleSaveInfo">
                保存修改
              </n-button>
            </div>
          </template>

          <!-- 账号资料 -->
          <template v-else>
            <h2 class="settings-section-title">账号资料</h2>

            <div class="settings-rows">
              <!-- 邮箱绑定 -->
              <div class="settings-row">
                <span class="settings-row-label">邮箱</span>
                <div class="settings-row-control settings-inline">
                  <template v-if="userInfo?.email">
                    <span class="settings-value">
                      <n-icon :size="16"><Mail /></n-icon>{{ userInfo.email }}
                    </span>
                    <!-- 状态与操作绑在一起换行：窄屏上是「邮箱」一行、「已绑定 + 换绑」一行 -->
                    <span class="settings-inline-group">
                      <span class="settings-status">已绑定</span>
                      <n-button quaternary size="small" @click="showEmailDialog = true">换绑</n-button>
                    </span>
                  </template>
                  <template v-else>
                    <span class="settings-value is-empty">尚未绑定</span>
                    <n-button type="primary" @click="showEmailDialog = true">绑定邮箱</n-button>
                  </template>
                </div>
              </div>

              <!-- 重置密码 -->
              <div class="settings-row">
                <span class="settings-row-label">密码</span>
                <div class="settings-row-control">
                  <div class="settings-inline">
                    <n-button :disabled="!userInfo?.email" @click="showPasswordDialog = true">
                      重置密码
                    </n-button>
                  </div>
                  <!-- 按钮不可用时才说明原因 -->
                  <p v-if="!userInfo?.email" class="settings-field-hint">绑定邮箱后才能重置密码</p>
                </div>
              </div>
            </div>

            <!-- 账号注销：与上面的常规设置拉开距离 -->
            <section class="settings-danger">
              <div class="settings-row">
                <span class="settings-row-label is-danger">注销账号</span>
                <div class="settings-row-control">
                  <p class="settings-danger-text">注销后，账号下的所有数据将被永久删除，无法恢复。</p>
                  <n-button type="error" ghost @click="showCancelDialog = true">注销账号</n-button>
                </div>
              </div>
            </section>
          </template>
        </main>
      </div>
    </div>

    <!-- 头像裁剪弹窗 -->
    <AvatarCropper
      v-model:show="showCropper"
      :image-src="cropperImageSrc"
      @confirm="handleCropConfirm"
    />

    <!-- 邮箱绑定/换绑弹窗 -->
    <n-modal v-model:show="showEmailDialog" preset="dialog" :title="userInfo?.email ? '换绑邮箱' : '绑定邮箱'" :show-icon="false" style="width: min(420px, 90vw);">
      <div class="dialog-form">
        <n-input v-model:value="emailForm.email" placeholder="请输入邮箱地址" size="medium" />
        <div class="code-row">
          <n-input v-model:value="emailForm.code" placeholder="验证码" size="medium" />
          <n-button size="medium" :disabled="emailCountdown > 0" :loading="sendingCode" @click="handleSendEmailCode(3)">
            {{ emailCountdown > 0 ? `${emailCountdown}s` : '获取验证码' }}
          </n-button>
        </div>
      </div>
      <template #action>
        <n-button @click="showEmailDialog = false">取消</n-button>
        <n-button type="primary" :loading="bindingEmail" @click="handleBindEmail">确定</n-button>
      </template>
    </n-modal>

    <!-- 重置密码弹窗 -->
    <n-modal v-model:show="showPasswordDialog" preset="dialog" title="重置密码" :show-icon="false" style="width: min(420px, 90vw);">
      <div class="dialog-form">
        <n-input v-model:value="passwordForm.password" type="password" show-password-on="click" placeholder="请输入新密码" size="medium" />
        <div class="code-row">
          <n-input v-model:value="passwordForm.code" placeholder="验证码" size="medium" />
          <n-button size="medium" :disabled="pwdCountdown > 0" :loading="sendingCode" @click="handleSendEmailCode(2)">
            {{ pwdCountdown > 0 ? `${pwdCountdown}s` : '获取验证码' }}
          </n-button>
        </div>
      </div>
      <template #action>
        <n-button @click="showPasswordDialog = false">取消</n-button>
        <n-button type="primary" :loading="resettingPwd" @click="handleResetPassword">确定</n-button>
      </template>
    </n-modal>

    <!-- 注销确认弹窗 -->
    <n-modal v-model:show="showCancelDialog" preset="dialog" title="确认注销" type="error" positive-text="确认注销" negative-text="取消" @positive-click="handleCancelAccount">
      <p>确认要注销账号吗？此操作不可恢复，所有数据将被永久删除。</p>
    </n-modal>
  </div>
</template>

<script setup lang="ts">
import { User, Camera, Mail, ArrowLeft, Link } from '@vicons/tabler'
import { toSafeHttpUrl } from '~/utils/url'

definePageMeta({
  layout: 'blank',
  middleware: 'auth',
  ssr: false
})

useHead({ title: '设置' })

const authStore = useAuthStore()
const settingsApi = useSettingsApi()
const ossApi = useOssApi()
const message = useMessage()

const activeTab = ref(1)
const avatarInputRef = ref<HTMLInputElement | null>(null)
const showCropper = ref(false)
const cropperImageSrc = ref('')

const tabs = [
  { value: 1, label: '个人信息' },
  { value: 2, label: '账号资料' }
]

// --- 用户信息 ---
interface SettingsUserInfo {
  avatar?: string
  nickname?: string
  occupation?: string
  company?: string
  homepage?: string
  introduce?: string
  email?: string
  roleId?: number
}
const { data: userInfo, refresh: refreshInfo } = await useAsyncData<SettingsUserInfo>(
  'settings-user-info',
  () => settingsApi.getUserInfo()
)

// --- 个人信息表单 ---
// rows 有值即为多行文本；hint 只给需要特别注意的项，不是每项都有
type ProfileFieldKey = 'nickname' | 'occupation' | 'company' | 'homepage' | 'introduce'
const profileFields: { key: ProfileFieldKey; label: string; placeholder: string; max: number; hint?: string; rows?: number }[] = [
  { key: 'nickname', label: '昵称', placeholder: '请输入昵称', max: 24 },
  { key: 'occupation', label: '职业', placeholder: '请输入职业', max: 20 },
  { key: 'company', label: '公司', placeholder: '请输入公司', max: 40 },
  { key: 'homepage', label: '个人主页', placeholder: 'https://', max: 60, hint: '需以 http:// 或 https:// 开头' },
  { key: 'introduce', label: '个人介绍', placeholder: '写一句介绍自己', max: 200, rows: 4 }
]

const form = reactive({
  avatar: '',
  nickname: '',
  occupation: '',
  company: '',
  homepage: '',
  introduce: ''
})

// 已保存的基线：表单与它不一致即「有未保存的修改」
const savedSnapshot = ref('')
const toSnapshot = (source: typeof form) =>
  [source.avatar, ...profileFields.map(field => source[field.key].trim())].join('\u0001')

// 把接口返回的资料回填进表单，并记为已保存
const fillForm = (info: SettingsUserInfo | null | undefined) => {
  if (!info) return
  form.avatar = info.avatar || ''
  form.nickname = info.nickname || ''
  form.occupation = info.occupation || ''
  form.company = info.company || ''
  form.homepage = info.homepage || ''
  form.introduce = info.introduce || ''
  savedSnapshot.value = toSnapshot(form)
}

watch(userInfo, fillForm, { immediate: true })

const isDirty = computed(() => savedSnapshot.value !== '' && toSnapshot(form) !== savedSnapshot.value)

// 资料预览里的标签行：职业 / 公司 / 个人主页（与个人主页头部的展示一致，空值不显示）
const metaItems = computed(() => {
  const items: { text: string; href?: string }[] = []
  if (form.occupation.trim()) items.push({ text: form.occupation.trim() })
  if (form.company.trim()) items.push({ text: form.company.trim() })
  const homepage = toSafeHttpUrl(form.homepage)
  if (homepage) items.push({ text: homepage.hostname, href: homepage.href })
  return items
})

// 头像上传
const triggerAvatarUpload = () => {
  avatarInputRef.value?.click()
}

const handleAvatarChange = (e: Event) => {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file) return
  if (file.size > 5 * 1024 * 1024) {
    message.warning('图片大小不能超过 5MB')
    return
  }
  // 读取为 data URL，传给裁剪组件
  const reader = new FileReader()
  reader.onload = (ev) => {
    cropperImageSrc.value = ev.target?.result as string
    showCropper.value = true
  }
  reader.readAsDataURL(file)
  // 重置 input，允许再次选择同一文件
  ;(e.target as HTMLInputElement).value = ''
}

const handleCropConfirm = async (blob: Blob) => {
  try {
    const file = new File([blob], 'avatar.png', { type: 'image/png' })
    const url = await ossApi.uploadFile(file)
    form.avatar = url
    message.success('头像上传成功')
  } catch {}
}

// 保存个人信息
const saving = ref(false)
const handleSaveInfo = async () => {
  if (!form.nickname.trim()) {
    message.warning('昵称不能为空')
    return
  }
  saving.value = true
  try {
    await settingsApi.updateUserInfo({
      uuid: authStore.user!.uuid,
      nickname: form.nickname,
      avatar: form.avatar || undefined,
      occupation: form.occupation || undefined,
      company: form.company || undefined,
      homepage: form.homepage || undefined,
      introduce: form.introduce || undefined
    })
    message.success('保存成功')
    await refreshInfo()
    // 重新获取用户信息，更新 authStore 缓存（头像、昵称等所有字段）
    await authStore.fetchUser()
  } catch {} finally {
    saving.value = false
  }
}

// --- 邮箱绑定/换绑 ---
const showEmailDialog = ref(false)
const emailForm = reactive({ email: '', code: '' })
const bindingEmail = ref(false)
const emailCountdown = ref(0)
const sendingCode = ref(false)

const startCountdown = (seconds: number, target: Ref<number>) => {
  target.value = seconds
  const timer = setInterval(() => {
    target.value--
    if (target.value <= 0) clearInterval(timer)
  }, 1000)
}

const handleSendEmailCode = async (type: number) => {
  const email = type === 3 ? emailForm.email : userInfo.value?.email
  if (!email) {
    message.warning('请输入邮箱地址')
    return
  }
  sendingCode.value = true
  try {
    await settingsApi.sendEmailCode(email, type)
    message.success('验证码已发送')
    startCountdown(60, type === 3 ? emailCountdown : pwdCountdown)
  } catch {} finally {
    sendingCode.value = false
  }
}

const handleBindEmail = async () => {
  if (!emailForm.email.trim()) {
    message.warning('请输入邮箱地址')
    return
  }
  if (!emailForm.code.trim()) {
    message.warning('请输入验证码')
    return
  }
  bindingEmail.value = true
  try {
    await settingsApi.bindEmail({
      type: userInfo.value?.email ? 2 : 1,
      email: emailForm.email,
      code: emailForm.code
    })
    message.success(userInfo.value?.email ? '换绑成功' : '绑定成功')
    showEmailDialog.value = false
    emailForm.email = ''
    emailForm.code = ''
    await refreshInfo()
  } catch {} finally {
    bindingEmail.value = false
  }
}

// --- 重置密码 ---
const showPasswordDialog = ref(false)
const passwordForm = reactive({ password: '', code: '' })
const resettingPwd = ref(false)
const pwdCountdown = ref(0)

const handleResetPassword = async () => {
  if (!passwordForm.password.trim()) {
    message.warning('请输入新密码')
    return
  }
  if (!passwordForm.code.trim()) {
    message.warning('请输入验证码')
    return
  }
  resettingPwd.value = true
  try {
    await settingsApi.resetPassword({
      registerType: 2,
      email: userInfo.value!.email,
      password: passwordForm.password,
      phone: '',
      code: passwordForm.code
    })
    message.success('密码重置成功')
    showPasswordDialog.value = false
    passwordForm.password = ''
    passwordForm.code = ''
  } catch {} finally {
    resettingPwd.value = false
  }
}

// --- 账号注销 ---
const showCancelDialog = ref(false)
const handleCancelAccount = async () => {
  try {
    await settingsApi.cancelAccount()
    message.success('账号已注销')
    authStore.logout()
    navigateTo('/')
  } catch {}
}
</script>

<style scoped>
/* 一张白纸：不铺卡片，层次来自 hairline 分行与左侧留白 */

@keyframes settings-rise {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* 进场：页头 → 导航 → 内容 依次轻抬（backwards：动画结束后不留 transform，不影响吸顶与弹层） */
.settings-head,
.settings-nav,
.settings-main {
  animation: settings-rise 0.4s cubic-bezier(0.16, 1, 0.3, 1) backwards;
}

.settings-nav {
  animation-delay: 0.06s;
}

.settings-main {
  animation-delay: 0.12s;
}

.settings-page {
  box-sizing: border-box; /* min-height 含上下内边距：内容不满一屏时不出现没有内容的滚动条 */
  min-height: 100vh;
  padding: var(--space-6) var(--space-6) calc(var(--space-8) * 2);
  background: var(--color-page-bg);
}

.settings-shell {
  max-width: 960px;
  margin: 0 auto;
}

/* 页头只有返回链接，用一条 hairline 与下面的内容分区 */
.settings-head {
  padding-bottom: var(--space-4);
  border-bottom: 1px solid var(--color-border-light);
}

.settings-back {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  margin-left: calc(var(--space-2) * -1);
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-md);
  font-size: var(--text-sm);
  color: var(--color-ink-muted);
  text-decoration: none;
  transition: color var(--transition-fast), background-color var(--transition-fast);
}

.settings-back:hover {
  color: var(--color-primary);
  background: color-mix(in srgb, var(--color-ink) 4%, transparent);
}

/* 主体：左导航 + 右内容 */
.settings-body {
  display: grid;
  grid-template-columns: 168px minmax(0, 1fr);
  gap: calc(var(--space-8) + var(--space-6));
  margin-top: var(--space-5);
}

/* 左侧菜单：吸顶；选中 = 浅蓝纸底 + 墨蓝字（与创作者中心侧栏同一语言） */
.settings-nav {
  position: sticky;
  top: var(--space-6);
  align-self: start;
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.settings-nav-item {
  display: flex;
  align-items: center;
  padding: var(--space-2) var(--space-3);
  border: none;
  border-radius: var(--radius-md);
  background: none;
  cursor: pointer;
  font-family: inherit;
  font-size: var(--text-sm);
  line-height: var(--leading-tight);
  color: var(--color-ink-muted);
  text-align: left;
  white-space: nowrap;
  transition: color var(--transition-fast), background-color var(--transition-fast);
}

.settings-nav-item:hover {
  color: var(--color-ink);
  background: color-mix(in srgb, var(--color-ink) 4%, transparent);
}

.settings-nav-item.active {
  color: var(--color-primary);
  background: var(--color-primary-light);
  font-weight: 500;
}

/* 资料预览 */
.settings-profile {
  display: flex;
  align-items: center;
  gap: var(--space-5);
  padding-bottom: var(--space-5);
}

.settings-avatar-wrap {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-1);
}

.settings-avatar {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 80px;
  height: 80px;
  padding: 0;
  border: none;
  border-radius: var(--radius-full);
  overflow: hidden;
  background: var(--color-surface-dim);
  color: var(--color-ink-muted);
  cursor: pointer;
}

.settings-avatar img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

/* 头像上的遮罩：墨色半透明 + 反白图标，浅色是暗遮罩白图标，深色主题自动反过来 */
.settings-avatar-mask {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--color-page-bg);
  background: color-mix(in srgb, var(--color-ink) 55%, transparent);
  opacity: 0;
  transition: opacity var(--transition-base);
}

.settings-avatar:hover .settings-avatar-mask,
.settings-avatar:focus-visible .settings-avatar-mask {
  opacity: 1;
}

.settings-avatar-button {
  margin-top: var(--space-1);
}

.settings-avatar-hint {
  margin: 0;
  font-size: var(--text-2xs);
  line-height: var(--leading-normal);
  text-align: center;
  color: var(--color-ink-faint);
}

.settings-profile-main {
  flex: 1;
  min-width: 0;
}

.settings-profile-name {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  margin: 0;
  font-size: var(--text-xl);
  font-weight: 600;
  line-height: var(--leading-tight);
  letter-spacing: -0.01em;
  color: var(--color-ink);
  overflow-wrap: anywhere;
}

.settings-profile-bio {
  margin: var(--space-1) 0 0;
  font-size: var(--text-sm);
  line-height: var(--leading-normal);
  color: var(--color-ink-light);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.settings-profile-bio.is-placeholder {
  color: var(--color-ink-faint);
}

.settings-profile-meta {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  margin: var(--space-2) 0 0;
}

/* 职业 / 公司 / 主页做成小胶囊（纸桌底色的小面积点缀）：整颗换行，不会把分隔符留在行首 */
.settings-profile-meta-item {
  display: inline-flex;
  align-items: center;
  max-width: 100%;
  padding: 1px 8px;
  border-radius: var(--radius-full);
  font-size: var(--text-2xs);
  line-height: var(--leading-normal);
  color: var(--color-ink-light);
  background: var(--color-surface-dim);
  overflow-wrap: anywhere;
}

.settings-profile-meta a {
  text-decoration: none;
  transition: color var(--transition-fast), background-color var(--transition-fast);
}

.settings-profile-meta a:hover {
  color: var(--color-primary);
  background: var(--color-primary-light);
}

/* 设置行：标签 | 控件。行与行之间不画线，靠留白分隔 */
.settings-rows {
  border-top: 1px solid var(--color-border-light);
}

.settings-row {
  display: grid;
  grid-template-columns: 88px minmax(0, 1fr);
  column-gap: var(--space-5);
  align-items: start;
  padding: var(--space-3) 0;
}

.settings-row-label {
  font-size: var(--text-sm);
  line-height: 34px; /* 与输入框等高，文字垂直居中 */
  color: var(--color-ink);
}

.settings-row-label.is-danger {
  color: var(--color-danger);
}

.settings-row-control {
  min-width: 0;
  max-width: 440px;
}

/* 说明只出现在需要特别注意的项上，跟在控件下方 */
.settings-field-hint {
  margin: var(--space-2) 0 0;
  font-size: var(--text-2xs);
  line-height: var(--leading-normal);
  color: var(--color-ink-muted);
}

/* 保存 */
.settings-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: var(--space-3);
  padding-top: var(--space-4);
  border-top: 1px solid var(--color-border-light);
}

.settings-dirty {
  font-size: var(--text-2xs);
  color: var(--color-ink-muted);
}

/* 账号资料 */
.settings-section-title {
  margin: 0 0 var(--space-5);
  font-size: var(--text-xl);
  font-weight: 600;
  line-height: var(--leading-tight);
  letter-spacing: -0.01em;
  color: var(--color-ink);
}

.settings-inline {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-3);
  min-height: 34px;
}

.settings-inline-group {
  display: inline-flex;
  align-items: center;
  gap: var(--space-3);
}

.settings-value {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  font-size: var(--text-sm);
  color: var(--color-ink);
  overflow-wrap: anywhere;
}

.settings-value.is-empty {
  color: var(--color-ink-muted);
}

.settings-status {
  padding: 2px 8px;
  border-radius: var(--radius-full);
  font-size: var(--text-2xs);
  font-weight: 500;
  color: var(--tag-green);
  background: color-mix(in srgb, var(--tag-green) 13%, transparent);
}

.settings-danger {
  margin-top: var(--space-6);
  border-top: 1px solid var(--color-border-light);
}

/* 这一行是「说明 + 按钮」纵向排的，标签与说明首行对齐而不是居中 */
.settings-danger .settings-row-label {
  line-height: var(--leading-normal);
}

.settings-danger-text {
  margin: 0 0 var(--space-3);
  font-size: var(--text-sm);
  line-height: var(--leading-normal);
  color: var(--color-ink-muted);
}

/* 弹窗表单 */
.dialog-form {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  padding: var(--space-2) 0;
}

.code-row {
  display: flex;
  gap: var(--space-2);
}

.code-row .n-input {
  flex: 1;
}

/* 窄屏：单列，菜单变成顶部页签，标签在控件上方 */
@media (max-width: 768px) {
  .settings-page {
    padding: var(--space-4) var(--space-4) calc(var(--space-8) * 2);
  }

  .settings-body {
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-5);
    margin-top: var(--space-4);
  }

  .settings-nav {
    position: static;
    flex-direction: row;
    gap: 0;
    border-bottom: 1px solid var(--color-border-light);
  }

  .settings-nav-item {
    flex: 1;
    justify-content: center;
    margin-bottom: -1px;
    padding: var(--space-3);
    border-bottom: 2px solid transparent;
    border-radius: 0;
  }

  .settings-nav-item.active {
    background: none;
    border-bottom-color: var(--color-primary);
  }

  .settings-profile {
    gap: var(--space-4);
    padding-bottom: var(--space-5);
  }

  .settings-avatar {
    width: 64px;
    height: 64px;
  }

  .settings-avatar-button {
    margin-top: 0;
  }

  .settings-row {
    grid-template-columns: minmax(0, 1fr);
    row-gap: var(--space-2);
    padding: var(--space-4) 0;
  }

  .settings-row-label,
  .settings-danger .settings-row-label {
    line-height: var(--leading-normal);
  }

  .settings-row-control {
    max-width: none;
  }

  /* 保存按钮吸在视口底部：改完任意一项都能直接保存 */
  .settings-actions {
    position: sticky;
    bottom: 0;
    padding: var(--space-3) 0;
    background: var(--color-page-bg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .settings-head,
  .settings-nav,
  .settings-main {
    animation: none;
  }
}
</style>
