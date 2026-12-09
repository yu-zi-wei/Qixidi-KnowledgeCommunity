<template>
  <div class="admin-mcp">
    <!-- 管理区：API key / 写作 skill tab 切换（不用 animated：两 pane 高度不同，滑动过渡会造成高度先高后低抽动） -->
    <n-tabs type="segment" class="mcp-tabs mcp-manage-tabs">
      <n-tab-pane name="apiKey" tab="API Key">
        <section class="mcp-section">
      <div class="mcp-section-header">
        <h2 class="mcp-section-title"><n-icon><Key /></n-icon>API Key</h2>
        <n-button size="small" type="primary" @click="openKeyCreate">
          <template #icon><n-icon><Plus /></n-icon></template>
          新建 Key
        </n-button>
      </div>

      <div v-if="keyLoading" class="mcp-loading"><n-spin size="small" /></div>
      <CommonEmptyState v-else-if="!keyList.length" description="还没有 API key，新建一个接入你的 agent" />
      <div v-else class="mcp-key-list">
        <div v-for="key in keyList" :key="key.id" class="mcp-key-item">
          <div class="mcp-key-main">
            <div class="mcp-key-name-row">
              <span class="mcp-key-name">{{ key.keyName }}</span>
              <n-tag size="small" :type="key.status === 1 && !isKeyExpired(key) ? 'success' : 'error'" round>
                {{ key.status === 1 && !isKeyExpired(key) ? '有效' : '已失效' }}
              </n-tag>
            </div>
            <div class="mcp-key-meta">
              <span :title="key.expireTime ? getFullDateTime(key.expireTime) : ''">
                {{ key.expireTime ? `有效期至 ${formatTime(key.expireTime)}` : '永久有效' }}
              </span>
              <span :title="key.lastUsedTime ? getFullDateTime(key.lastUsedTime) : ''">
                {{ key.lastUsedTime ? `最近使用 ${formatTime(key.lastUsedTime)}` : '从未使用' }}
              </span>
              <span :title="getFullDateTime(key.createTime)">创建于 {{ formatTime(key.createTime) }}</span>
            </div>
          </div>
          <div class="mcp-key-actions">
            <n-button quaternary size="tiny" @click="openKeyRename(key)">
              <template #icon><n-icon><Edit /></n-icon></template>
              改名
            </n-button>
            <n-popconfirm @positive-click="handleRevoke(key.id)">
              <template #trigger>
                <n-button quaternary size="tiny" type="error">
                  <template #icon><n-icon><Trash /></n-icon></template>
                  吊销
                </n-button>
              </template>
              吊销后该 key 调用 MCP 立即失效，确定吊销「{{ key.keyName }}」？
            </n-popconfirm>
          </div>
        </div>
      </div>
        </section>
      </n-tab-pane>
      <n-tab-pane name="skill" tab="写作 Skill">
        <section class="mcp-section">
      <div class="mcp-section-header">
        <h2 class="mcp-section-title"><n-icon><Robot /></n-icon>写作 Skill</h2>
        <n-button size="small" type="primary" @click="openSkillCreate">
          <template #icon><n-icon><Plus /></n-icon></template>
          新建 Skill
        </n-button>
      </div>

      <div v-if="skillLoading" class="mcp-loading"><n-spin size="small" /></div>
      <CommonEmptyState v-else-if="!skillList.length" description="还没有 skill，新建一个沉淀你的写作偏好" />
      <div v-else class="mcp-skill-list">
        <div v-for="skill in skillList" :key="skill.id" class="mcp-skill-item">
          <div class="mcp-skill-main">
            <div class="mcp-key-name-row">
              <span class="mcp-key-name">{{ skill.name }}</span>
              <n-tag v-if="skill.userId == null" size="small" type="info" round>官方</n-tag>
              <n-tag v-else size="small" :type="skill.status === 1 ? 'success' : 'default'" round>
                {{ skill.status === 1 ? '启用' : '停用' }}
              </n-tag>
            </div>
            <p v-if="skill.description" class="mcp-skill-desc">{{ skill.description }}</p>
            <span v-if="skill.userId != null" class="mcp-key-meta" :title="getFullDateTime(skill.createTime)">
              创建于 {{ formatTime(skill.createTime) }}
            </span>
          </div>
          <div class="mcp-key-actions">
            <n-button v-if="skill.userId == null" quaternary size="tiny" @click="openSkillView(skill)">
              <template #icon><n-icon><Eye /></n-icon></template>
              查看
            </n-button>
            <template v-else>
              <n-button quaternary size="tiny" @click="openSkillEdit(skill)">
                <template #icon><n-icon><Edit /></n-icon></template>
                编辑
              </n-button>
              <n-popconfirm @positive-click="handleSkillDelete(skill.id)">
                <template #trigger>
                  <n-button quaternary size="tiny" type="error">
                    <template #icon><n-icon><Trash /></n-icon></template>
                    删除
                  </n-button>
                </template>
                删除后 agent 将不再加载该 skill，确定删除「{{ skill.name }}」？
              </n-popconfirm>
            </template>
          </div>
        </div>
      </div>
        </section>
      </n-tab-pane>
    </n-tabs>

    <!-- 文档区：概览 / 接入指南 / 工具清单 -->
    <n-tabs type="line" animated class="mcp-tabs mcp-doc-tabs">
      <n-tab-pane name="overview" tab="概览">
        <section class="mcp-section">
          <p class="mcp-overview-intro">
            栖息地 MCP 服务让 AI agent（Claude Code、Codex 等）以你的身份在栖息地读写内容：写文章、发小记、查询列表等。
            agent 的所有操作等同于你本人登录。
          </p>
          <template v-if="mcpInfo">
            <div class="mcp-info-grid">
              <div class="mcp-info-item">
                <span class="mcp-info-label">端点地址</span>
                <div class="mcp-info-value-row">
                  <code class="mcp-info-code">{{ mcpInfo.endpoint }}</code>
                  <n-button quaternary circle size="tiny" @click="copyText(mcpInfo.endpoint)">
                    <template #icon><n-icon><Copy /></n-icon></template>
                  </n-button>
                </div>
              </div>
              <div class="mcp-info-item">
                <span class="mcp-info-label">认证请求头</span>
                <div class="mcp-info-value-row">
                  <code class="mcp-info-code">{{ mcpInfo.headerName }}</code>
                  <n-button quaternary circle size="tiny" @click="copyText(mcpInfo.headerName)">
                    <template #icon><n-icon><Copy /></n-icon></template>
                  </n-button>
                </div>
              </div>
            </div>
            <div class="mcp-notice">
              <n-icon class="mcp-notice-icon"><ShieldLock /></n-icon>
              <span>{{ mcpInfo.notice }}</span>
            </div>
          </template>
          <div v-else-if="infoLoading" class="mcp-loading">
            <n-spin size="small" />
          </div>
        </section>
      </n-tab-pane>
      <n-tab-pane name="guide" tab="接入指南">
        <section class="mcp-section">
          <template v-if="mcpInfo">
            <div class="mcp-snippets">
              <div v-for="item in snippetList" :key="item.label" class="mcp-snippet">
                <div class="mcp-snippet-header">
                  <span class="mcp-snippet-label"><n-icon><Code /></n-icon>{{ item.label }}</span>
                  <n-button quaternary circle size="tiny" @click="copyText(item.text)">
                    <template #icon><n-icon><Copy /></n-icon></template>
                  </n-button>
                </div>
                <pre class="mcp-snippet-code">{{ item.text }}</pre>
              </div>
            </div>
          </template>
          <div v-else-if="infoLoading" class="mcp-loading">
            <n-spin size="small" />
          </div>
        </section>
      </n-tab-pane>
      <n-tab-pane name="tools" :tab="toolsTabLabel">
        <section class="mcp-section">
          <div v-if="toolsLoading" class="mcp-loading"><n-spin size="small" /></div>
          <CommonEmptyState v-else-if="!mcpTools.length" description="工具清单加载失败或暂无工具" />
          <div v-else class="mcp-tool-list">
            <div v-for="tool in mcpTools" :key="tool.name" class="mcp-tool-item">
              <code class="mcp-tool-name">{{ tool.name }}</code>
              <p class="mcp-tool-desc">{{ tool.description }}</p>
            </div>
          </div>
        </section>
      </n-tab-pane>
    </n-tabs>

    <!-- 新建 API key -->
    <n-modal v-model:show="keyCreateVisible" preset="card" title="新建 API Key" :style="mcpModalStyle">
      <n-form ref="keyCreateFormRef" :model="keyCreateForm" :rules="keyCreateRules" label-placement="top">
        <n-form-item label="备注名" path="keyName">
          <n-input v-model:value="keyCreateForm.keyName" placeholder="如 workbuddy、claude-code" :maxlength="64" show-count />
        </n-form-item>
        <n-form-item label="有效期" path="validDays">
          <div class="mcp-valid-days">
            <n-switch v-model:value="keyCreateForm.permanent" size="small">
              <template #checked>永久</template>
              <template #unchecked>限期</template>
            </n-switch>
            <n-input-number
              v-model:value="keyCreateForm.validDays"
              :min="1"
              :max="3650"
              :disabled="keyCreateForm.permanent"
              placeholder="默认 365"
              class="mcp-full"
            />
          </div>
        </n-form-item>
      </n-form>
      <template #footer>
        <div class="mcp-modal-footer">
          <n-button @click="keyCreateVisible = false">取消</n-button>
          <n-button type="primary" :loading="keySubmitting" @click="handleKeyCreate">创建</n-button>
        </div>
      </template>
    </n-modal>

    <!-- 明文 key 展示（仅一次）：明文只展示这一次，禁遮罩/ESC/右上角 X 全部误关途径，仅 footer 按钮可关 -->
    <n-modal
      v-model:show="plaintextVisible"
      preset="card"
      title="API Key 创建成功"
      :style="mcpModalStyle"
      :mask-closable="false"
      :close-on-esc="false"
      :closable="false"
    >
      <n-alert type="warning" :show-icon="true">
        明文 key 仅此一次展示，关闭后无法再次查看，请立即复制保存。
      </n-alert>
      <div class="mcp-plaintext">
        <code>{{ plaintextKey }}</code>
        <n-button size="small" @click="copyText(plaintextKey)">
          <template #icon><n-icon><Copy /></n-icon></template>
          复制
        </n-button>
      </div>
      <template #footer>
        <div class="mcp-modal-footer">
          <n-button type="primary" @click="plaintextVisible = false">我已保存，关闭</n-button>
        </div>
      </template>
    </n-modal>

    <!-- key 改名 -->
    <n-modal v-model:show="keyRenameVisible" preset="card" title="重命名 Key" :style="mcpModalStyle">
      <n-form ref="keyRenameFormRef" :model="keyRenameForm" :rules="keyCreateRules" label-placement="top">
        <n-form-item label="备注名" path="keyName">
          <n-input v-model:value="keyRenameForm.keyName" :maxlength="64" show-count />
        </n-form-item>
      </n-form>
      <template #footer>
        <div class="mcp-modal-footer">
          <n-button @click="keyRenameVisible = false">取消</n-button>
          <n-button type="primary" :loading="keySubmitting" @click="handleKeyRename">保存</n-button>
        </div>
      </template>
    </n-modal>

    <!-- skill 新建/编辑 -->
    <n-modal v-model:show="skillFormVisible" preset="card" :title="skillModalTitle" :style="mcpModalStyle">
      <n-form ref="skillFormRef" :model="skillForm" :rules="skillRules" label-placement="top">
        <n-form-item label="名称" path="name">
          <n-input v-model:value="skillForm.name" :disabled="skillReadonly" placeholder="如 技术教程写作规范" :maxlength="100" show-count />
        </n-form-item>
        <n-form-item label="简介" path="description">
          <n-input
            v-model:value="skillForm.description"
            type="textarea"
            :rows="2"
            :disabled="skillReadonly"
            placeholder="一两句话说明用途，agent 通过它决定是否加载"
            :maxlength="500"
            show-count
          />
        </n-form-item>
        <n-form-item label="正文（Markdown 写作指令）" path="content">
          <n-input
            v-model:value="skillForm.content"
            type="textarea"
            :rows="10"
            :disabled="skillReadonly"
            placeholder="写入偏好、结构要求、语气示例等，agent 写作时会遵循"
          />
        </n-form-item>
      </n-form>
      <template #footer>
        <div class="mcp-modal-footer">
          <n-button @click="skillFormVisible = false">{{ skillReadonly ? '关闭' : '取消' }}</n-button>
          <n-button v-if="!skillReadonly" type="primary" :loading="skillSubmitting" @click="handleSkillSubmit">保存</n-button>
        </div>
      </template>
    </n-modal>
  </div>
</template>

<script setup lang="ts">
import { Code, Copy, Edit, Eye, Key, Plus, Robot, ShieldLock, Trash } from '@vicons/tabler'
import type { FormInst, FormRules } from 'naive-ui'
import type { AgentApiKeyItem, AgentSkillItem, McpToolSummaryItem } from '~/composables/useAgentApi'

definePageMeta({ layout: 'admin', middleware: 'creator' })

const message = useMessage()
const agentApi = useAgentApi()

// ==================== MCP 接入信息 ====================
const infoLoading = ref(false)
const mcpInfo = ref<Awaited<ReturnType<typeof agentApi.getMcpInfo>> | null>(null)

const snippetList = computed(() => {
  if (!mcpInfo.value) return []
  const s = mcpInfo.value.snippets
  return [
    { label: 'Claude Code', text: s.claudeCode },
    { label: 'Codex', text: s.codex },
    { label: '通用 JSON', text: s.generic }
  ]
})

const fetchMcpInfo = async () => {
  infoLoading.value = true
  try {
    mcpInfo.value = await agentApi.getMcpInfo()
  } catch {
  } finally {
    infoLoading.value = false
  }
}

// ==================== MCP 工具清单 ====================
const toolsLoading = ref(false)
const mcpTools = ref<McpToolSummaryItem[]>([])

const toolsTabLabel = computed(() =>
  mcpTools.value.length ? `McpTool (${mcpTools.value.length})` : 'McpTool'
)

const fetchMcpTools = async () => {
  toolsLoading.value = true
  try {
    mcpTools.value = (await agentApi.getMcpTools()) || []
  } catch {
  } finally {
    toolsLoading.value = false
  }
}

// ==================== API key ====================
const keyLoading = ref(false)
const keyList = ref<AgentApiKeyItem[]>([])

const keyCreateVisible = ref(false)
const keyCreateFormRef = ref<FormInst | null>(null)
const keyCreateForm = ref({ keyName: '', permanent: false, validDays: 365 })

/** n-modal teleport 到 body，scoped CSS 选不中节点，宽度只能走 inline style */
const mcpModalStyle = { width: '560px', maxWidth: 'calc(100vw - 32px)' }

/** expireTime 空 = 永久，不算过期 */
const isKeyExpired = (key: AgentApiKeyItem) =>
  !!key.expireTime && new Date(key.expireTime).getTime() < Date.now()
const keyCreateRules: FormRules = {
  keyName: { required: true, message: '请输入备注名', trigger: ['blur', 'input'] }
}

const plaintextVisible = ref(false)
const plaintextKey = ref('')

const keyRenameVisible = ref(false)
const keyRenameFormRef = ref<FormInst | null>(null)
const keyRenameForm = ref({ keyName: '' })
const renamingId = ref<number | null>(null)

const keySubmitting = ref(false)

const fetchKeyList = async () => {
  keyLoading.value = true
  try {
    keyList.value = (await agentApi.getKeyList()) || []
  } catch {
  } finally {
    keyLoading.value = false
  }
}

/** 创建 key/skill 是创作者权益：非创作者点创建 → 弹申请引导（与后端门槛对齐，不发无效请求） */
const guardCreator = () => {
  const authStore = useAuthStore()
  if (Number(authStore.user?.roleId ?? 1) >= 2) return true
  useCreatorApplyStore().show()
  return false
}

const openKeyCreate = () => {
  if (!guardCreator()) return
  keyCreateForm.value = { keyName: '', permanent: false, validDays: 365 }
  keyCreateVisible.value = true
}

const handleKeyCreate = async () => {
  try {
    await keyCreateFormRef.value?.validate()
  } catch {
    return
  }
  keySubmitting.value = true
  try {
    const result = await agentApi.createKey({
      keyName: keyCreateForm.value.keyName.trim(),
      validDays: keyCreateForm.value.permanent ? 0 : keyCreateForm.value.validDays
    })
    keyCreateVisible.value = false
    plaintextKey.value = result.apiKey
    plaintextVisible.value = true
    fetchKeyList()
  } catch {
  } finally {
    keySubmitting.value = false
  }
}

const openKeyRename = (key: AgentApiKeyItem) => {
  renamingId.value = key.id
  keyRenameForm.value = { keyName: key.keyName }
  keyRenameVisible.value = true
}

const handleKeyRename = async () => {
  if (renamingId.value == null) return
  try {
    await keyRenameFormRef.value?.validate()
  } catch {
    return
  }
  keySubmitting.value = true
  try {
    await agentApi.renameKey(renamingId.value, { keyName: keyRenameForm.value.keyName.trim() })
    message.success('已重命名')
    keyRenameVisible.value = false
    fetchKeyList()
  } catch {
  } finally {
    keySubmitting.value = false
  }
}

const handleRevoke = async (id: number) => {
  try {
    await agentApi.revokeKey(id)
    message.success('已吊销')
    fetchKeyList()
  } catch {}
}

// ==================== 写作 skill ====================
const skillLoading = ref(false)
const skillList = ref<AgentSkillItem[]>([])

const skillFormVisible = ref(false)
const skillFormRef = ref<FormInst | null>(null)
const skillEditingId = ref<number | null>(null)
const skillSubmitting = ref(false)
/** 官方 skill（userId 为空）只读查看：表单全禁用、不显示保存 */
const skillReadonly = ref(false)
const skillModalTitle = computed(() => {
  if (skillReadonly.value) return '查看 Skill'
  return skillEditingId.value ? '编辑 Skill' : '新建 Skill'
})
const skillForm = ref({ name: '', description: '', content: '' })
const skillRules: FormRules = {
  name: { required: true, message: '请输入名称', trigger: ['blur', 'input'] },
  content: { required: true, message: '请输入正文', trigger: ['blur', 'input'] }
}

const fetchSkillList = async () => {
  skillLoading.value = true
  try {
    skillList.value = (await agentApi.getSkillList()) || []
  } catch {
  } finally {
    skillLoading.value = false
  }
}

const openSkillCreate = () => {
  if (!guardCreator()) return
  skillReadonly.value = false
  skillEditingId.value = null
  skillForm.value = { name: '', description: '', content: '' }
  skillFormVisible.value = true
}

const openSkillEdit = (skill: AgentSkillItem) => {
  skillReadonly.value = false
  skillEditingId.value = skill.id
  skillForm.value = {
    name: skill.name,
    description: skill.description || '',
    content: skill.content
  }
  skillFormVisible.value = true
}

const openSkillView = (skill: AgentSkillItem) => {
  skillReadonly.value = true
  skillEditingId.value = null
  skillForm.value = {
    name: skill.name,
    description: skill.description || '',
    content: skill.content
  }
  skillFormVisible.value = true
}

const handleSkillSubmit = async () => {
  try {
    await skillFormRef.value?.validate()
  } catch {
    return
  }
  skillSubmitting.value = true
  try {
    const payload = {
      name: skillForm.value.name.trim(),
      description: skillForm.value.description.trim() || undefined,
      content: skillForm.value.content
    }
    if (skillEditingId.value != null) {
      await agentApi.updateSkill(skillEditingId.value, payload)
      message.success('已保存')
    } else {
      await agentApi.createSkill(payload)
      message.success('已创建')
    }
    skillFormVisible.value = false
    fetchSkillList()
  } catch {
  } finally {
    skillSubmitting.value = false
  }
}

const handleSkillDelete = async (id: number) => {
  try {
    await agentApi.deleteSkill(id)
    message.success('已删除')
    fetchSkillList()
  } catch {}
}

// ==================== 通用 ====================
const copyText = async (text: string) => {
  try {
    await navigator.clipboard.writeText(text)
    message.success('已复制')
  } catch {
    message.error('复制失败，请手动复制')
  }
}

onMounted(() => {
  fetchMcpInfo()
  fetchMcpTools()
  fetchKeyList()
  fetchSkillList()
})
</script>

<style scoped>
.admin-mcp {
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
  max-width: 960px;
  height: 100%;
}

/* 两块 tabs 外壳：透明（白纸上不出面板底/边框/投影），分区线由 Naive tab 导航自带 */
.mcp-tabs {
  padding: 0;
}

/* 管理区/文档区 5:5 分配页面高度，各自 pane 内部滚动 */
.mcp-manage-tabs {
  flex: 5;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

/* 非 animated 的 n-tabs 不渲染 pane wrapper（Naive 源码实证：pane 直挂根下），
   滚动约束必须直接落在 pane 上；animated 的 wrapper 还有 inline height 切换动画，flex 布局下会抖 */
.mcp-manage-tabs :deep(.n-tab-pane) {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}

/* 文档区自管滚动：tab 条常驻外卡顶部，pane 内容区独立滚动 */
.mcp-doc-tabs {
  flex: 5;
  min-height: 0;
}

.mcp-doc-tabs :deep(.n-tabs-pane-wrapper) {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}

/* 上下两个滚动区与代码片段复用创作者中心同款细滚动条：
   全站 main.css 的 ::-webkit-scrollbar-thumb:hover 用了 background 简写，会重置 background-clip 导致滑块从 8px 膨胀到 16px；
   这里显式覆盖并在 hover 时保持原宽原色，不再放大 */
.mcp-manage-tabs :deep(.n-tab-pane::-webkit-scrollbar),
.mcp-doc-tabs :deep(.n-tabs-pane-wrapper::-webkit-scrollbar),
.mcp-snippet-code::-webkit-scrollbar {
  width: 10px;
  height: 10px;
}

.mcp-manage-tabs :deep(.n-tab-pane::-webkit-scrollbar-thumb),
.mcp-manage-tabs :deep(.n-tab-pane::-webkit-scrollbar-thumb:hover),
.mcp-doc-tabs :deep(.n-tabs-pane-wrapper::-webkit-scrollbar-thumb),
.mcp-doc-tabs :deep(.n-tabs-pane-wrapper::-webkit-scrollbar-thumb:hover),
.mcp-snippet-code::-webkit-scrollbar-thumb,
.mcp-snippet-code::-webkit-scrollbar-thumb:hover {
  border: 3px solid transparent;
  border-radius: var(--radius-full);
  background-color: color-mix(in srgb, var(--color-ink-faint) 60%, transparent);
  background-clip: padding-box;
}

/* section 只是语义容器：外层 tabs 不再出壳（透明），内层内容直接落在白纸上 */

.mcp-section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: var(--space-4);
}

.mcp-section-title {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  font-size: var(--text-xl);
  font-family: var(--font-display);
  color: var(--color-ink);
  margin: 0;
}

.mcp-loading {
  display: flex;
  justify-content: center;
  padding: var(--space-8) 0;
}

/* ---- 接入信息 ---- */
.mcp-info-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: var(--space-4);
}

.mcp-info-item {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.mcp-info-label {
  font-size: var(--text-xs);
  color: var(--color-ink-muted);
}

.mcp-info-value-row {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  min-width: 0;
}

.mcp-info-code {
  font-family: var(--font-mono);
  font-size: var(--text-sm);
  color: var(--color-ink);
  background: var(--color-surface);
  border: none;
  border-radius: var(--radius-sm);
  padding: var(--space-1) var(--space-2);
  overflow-wrap: anywhere;
}

/* 提示条：浅灰底块（白纸上比页深一档出形），不出边框 */
.mcp-notice {
  display: flex;
  align-items: flex-start;
  gap: var(--space-2);
  margin-top: var(--space-4);
  padding: var(--space-3);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  border: none;
  font-size: var(--text-sm);
  color: var(--color-ink-light);
  line-height: var(--leading-normal);
}

.mcp-notice-icon {
  flex-shrink: 0;
  align-self: center;
  color: var(--color-accent);
}

.mcp-overview-intro {
  margin: 0 0 var(--space-4);
  font-size: var(--text-sm);
  color: var(--color-ink-light);
  line-height: var(--leading-relaxed);
}

.mcp-snippets {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

/* 配置片段：代码块容器，浅灰底（无框无投影） */
.mcp-snippet {
  background: var(--color-surface);
  border-radius: var(--radius-md);
  overflow: hidden;
}

.mcp-snippet-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--space-2) var(--space-3);
  background: var(--color-surface-dim);
}

.mcp-snippet-label {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--color-ink-light);
}

.mcp-snippet-code {
  margin: 0;
  padding: var(--space-3);
  font-family: var(--font-mono);
  font-size: var(--text-xs);
  line-height: var(--leading-normal);
  color: var(--color-ink);
  overflow-x: auto;
  white-space: pre-wrap;
  word-break: break-all;
}

/* ---- key / skill 列表：不出卡片，透明行 + hairline 分行 ---- */
.mcp-key-list,
.mcp-skill-list {
  display: flex;
  flex-direction: column;
  gap: 0;
}

.mcp-key-item,
.mcp-skill-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  padding: var(--space-3) var(--space-4);
  transition: background-color var(--transition-base);
}

.mcp-key-item + .mcp-key-item,
.mcp-skill-item + .mcp-skill-item {
  border-top: 1px solid var(--color-border-light);
}

.mcp-key-main,
.mcp-skill-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.mcp-key-name-row {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.mcp-key-name {
  font-size: var(--text-base);
  font-weight: 600;
  color: var(--color-ink);
}

.mcp-key-meta {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-1) var(--space-4);
  font-size: var(--text-xs);
  color: var(--color-ink-muted);
}

.mcp-key-actions {
  display: flex;
  flex-shrink: 0;
  gap: var(--space-1);
}

.mcp-skill-desc {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--color-ink-light);
  line-height: var(--leading-normal);
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

/* ---- 工具清单：不出卡片，透明行 + hairline 分行 ---- */
.mcp-tool-list {
  display: flex;
  flex-direction: column;
  gap: 0;
}

.mcp-tool-item {
  padding: var(--space-3) var(--space-4);
}

.mcp-tool-item + .mcp-tool-item {
  border-top: 1px solid var(--color-border-light);
}

.mcp-tool-name {
  font-family: var(--font-mono);
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--color-primary);
}

.mcp-tool-desc {
  margin: var(--space-1) 0 0;
  font-size: var(--text-sm);
  color: var(--color-ink-light);
  line-height: var(--leading-normal);
  white-space: pre-line;
}

/* ---- 弹窗 ---- */
.mcp-valid-days {
  display: flex;
  flex: 1;
  align-items: center;
  gap: var(--space-3);
}

.mcp-modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-3);
}

.mcp-plaintext {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  margin-top: var(--space-4);
}

.mcp-plaintext code {
  flex: 1;
  min-width: 0;
  font-family: var(--font-mono);
  font-size: var(--text-sm);
  color: var(--color-ink);
  background: var(--color-surface);
  border: none;
  border-radius: var(--radius-sm);
  padding: var(--space-2) var(--space-3);
  overflow-wrap: anywhere;
}

.mcp-full {
  width: 100%;
}

@media (max-width: 640px) {
  .mcp-info-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .mcp-key-item,
  .mcp-skill-item {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
