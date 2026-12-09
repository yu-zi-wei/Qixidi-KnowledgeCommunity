<template>
  <div class="markdown-renderer">
    <div ref="contentRef" class="markdown-body" v-html="html"></div>

    <!-- 图片预览 -->
    <ImagePreview
      :visible="previewVisible"
      :image-src="previewImage"
      :alt="previewAlt"
      @close="closePreview"
    />
  </div>
</template>

<script setup lang="ts">
import JSON5 from 'json5'
import type { EChartsOption } from 'echarts'
import { toSafeHttpUrl } from '~/utils/url'
import 'highlight.js/styles/atom-one-dark.css'
import 'katex/dist/katex.min.css'

interface Props {
  html: string
}

const props = defineProps<Props>()
const contentRef = ref<HTMLElement>()

// 图片预览状态
const previewVisible = ref(false)
const previewImage = ref('')
const previewAlt = ref('')

// 用于存储事件处理器
const imageClickHandlers = new WeakMap<HTMLImageElement, () => void>()

// ECharts 实例清理
const echartsCleanups: (() => void)[] = []

// hydrate 版本号，防止过期异步操作（异步回调 hydrateMermaidDiagrams 也要引用，必须放 setup 级作用域）
let hydrateVersion = 0
let currentVersion = 0

// 客户端交互增强
const hydrate = () => {
  // 清理上一次的 ECharts 实例
  echartsCleanups.forEach(fn => fn())
  echartsCleanups.length = 0

  currentVersion = ++hydrateVersion

  nextTick(() => {
    bindLinkTargets()
    bindImageClickEvents()
    hydrateVideoEmbeds()
    enhanceCodeBlocks()
    hydrateMermaidDiagrams()
    hydrateEchartsDiagrams()
    window.dispatchEvent(new CustomEvent('markdown-rendered'))
  })
}

onMounted(hydrate)

onUnmounted(() => {
  echartsCleanups.forEach(fn => fn())
  echartsCleanups.length = 0
})

watch(() => props.html, () => {
  if (import.meta.client) hydrate()
})

// 给所有 <a> 标签添加新标签页打开
const bindLinkTargets = () => {
  if (!contentRef.value) return
  const links = contentRef.value.querySelectorAll('a')
  links.forEach((link) => {
    if (!link.getAttribute('target')) {
      link.setAttribute('target', '_blank')
      link.setAttribute('rel', 'noopener noreferrer')
    }
  })
}

// 绑定图片点击事件
const bindImageClickEvents = () => {
  if (!contentRef.value) return

  const images = contentRef.value.querySelectorAll('img')
  images.forEach((img) => {
    if (imageClickHandlers.has(img)) return
    img.style.cursor = 'zoom-in'

    const handler = () => openPreview(img.src, img.alt)
    img.addEventListener('click', handler)
    imageClickHandlers.set(img, handler)
  })
}

// 代码块增强：语言标签 + 复制按钮
const enhanceCodeBlocks = () => {
  if (!contentRef.value) return

  contentRef.value.querySelectorAll('pre').forEach((pre) => {
    if (pre.querySelector('.code-block-header')) return

    const code = pre.querySelector('code')
    if (!code) return

    // 提取语言名（优先用 data-language，其次从 class 解析）
    const dataLang = code.getAttribute('data-language')
    const classList = code.className || ''
    const classLang = classList.match(/language-(\w+)/)?.[1]
    const lang = dataLang || classLang || ''

    // 创建头部
    const header = document.createElement('div')
    header.className = 'code-block-header'

    // 左侧：三色点
    const dots = document.createElement('span')
    dots.className = 'code-block-dots'
    for (let i = 0; i < 3; i++) dots.appendChild(document.createElement('i'))

    // 语言标签
    const langLabel = document.createElement('span')
    langLabel.className = 'code-block-lang'
    langLabel.textContent = lang || 'code'

    header.appendChild(dots)

    // 右侧容器
    const right = document.createElement('span')
    right.className = 'code-block-right'

    right.appendChild(langLabel)

    const copyBtn = document.createElement('button')
    copyBtn.className = 'code-block-copy'
    copyBtn.textContent = '复制'
    copyBtn.addEventListener('click', async () => {
      const text = code.textContent || ''
      try {
        await navigator.clipboard.writeText(text)
        copyBtn.textContent = '已复制'
        copyBtn.classList.add('copied')
        setTimeout(() => {
          copyBtn.textContent = '复制'
          copyBtn.classList.remove('copied')
        }, 2000)
      } catch {
        copyBtn.textContent = '失败'
        setTimeout(() => { copyBtn.textContent = '复制' }, 2000)
      }
    })

    right.appendChild(copyBtn)
    header.appendChild(right)
    pre.insertBefore(header, pre.firstChild)
  })
}

/**
 * 将视频占位符替换为真实播放器。
 * 占位符的 data-* 属性来自文章正文（作者可控），一律用 DOM API 赋值，不拼 HTML 字符串——
 * 字符串拼接时属性值里的引号能逃逸出属性、注入事件处理器
 */
const hydrateVideoEmbeds = () => {
  if (!contentRef.value) return

  const videoEmbeds = contentRef.value.querySelectorAll('.video-embed')
  videoEmbeds.forEach((embed) => {
    const el = embed as HTMLElement
    const type = el.dataset.videoType
    const videoId = el.dataset.videoId || ''

    // 避免重复处理
    if (el.querySelector('video, iframe')) return

    const applyPlayerStyle = (node: HTMLElement, aspectRatio: boolean) => {
      node.style.width = '100%'
      if (aspectRatio) node.style.aspectRatio = '16 / 9'
      node.style.borderRadius = '8px'
    }

    if (type === 'local') {
      // 本地视频：地址与封面只接受 http(s)
      const url = toSafeHttpUrl(el.dataset.videoUrl)
      if (!url) return
      const poster = toSafeHttpUrl(el.dataset.videoPoster)

      const video = document.createElement('video')
      video.src = url.href
      if (poster) video.poster = poster.href
      video.controls = true
      video.preload = 'metadata'
      video.playsInline = true
      video.setAttribute('webkit-playsinline', '')
      video.style.maxWidth = '100%'
      video.style.borderRadius = '8px'
      video.appendChild(document.createTextNode('您的浏览器不支持视频播放，'))

      const downloadLink = document.createElement('a')
      downloadLink.href = url.href
      downloadLink.target = '_blank'
      downloadLink.rel = 'noopener noreferrer'
      downloadLink.textContent = '点击下载'
      video.appendChild(downloadLink)

      el.replaceChildren(video)
    } else if (type === 'bilibili') {
      if (!/^[\w]+$/.test(videoId)) return
      const iframe = document.createElement('iframe')
      iframe.src = `https://player.bilibili.com/player.html?bvid=${encodeURIComponent(videoId)}&high_quality=1&autoplay=0`
      iframe.title = 'B站视频'
      iframe.setAttribute('scrolling', 'no')
      iframe.setAttribute('frameborder', 'no')
      iframe.setAttribute('framespacing', '0')
      iframe.setAttribute('allowfullscreen', 'true')
      applyPlayerStyle(iframe, true)
      el.replaceChildren(iframe)
    } else if (type === 'youtube') {
      if (!/^[\w-]+$/.test(videoId)) return
      const iframe = document.createElement('iframe')
      iframe.src = `https://www.youtube.com/embed/${encodeURIComponent(videoId)}`
      iframe.title = 'YouTube视频'
      iframe.setAttribute('frameborder', '0')
      iframe.setAttribute('allow', 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture')
      iframe.setAttribute('allowfullscreen', '')
      applyPlayerStyle(iframe, true)
      el.replaceChildren(iframe)
    }
  })
}

/** 图表渲染失败提示：错误信息可能带着图表源码，按纯文本写入 */
const showChartError = (host: HTMLElement, message: string) => {
  const tip = document.createElement('p')
  tip.style.color = 'var(--color-danger)'
  tip.style.fontSize = '14px'
  tip.textContent = message
  host.replaceChildren(tip)
}

// Mermaid 图表 hydrate（懒加载）
let mermaidInitialized = false
const hydrateMermaidDiagrams = async () => {
  if (!contentRef.value) return
  const placeholders = contentRef.value.querySelectorAll('.mermaid-placeholder')
  if (placeholders.length === 0) return

  const mermaid = await import('mermaid')
  if (!mermaidInitialized) {
    mermaid.default.initialize({ startOnLoad: false, securityLevel: 'strict', theme: 'default' })
    mermaidInitialized = true
  }

  placeholders.forEach((el, index) => {
    const htmlEl = el as HTMLElement
    if (htmlEl.querySelector('svg')) return

    const source = decodeURIComponent(htmlEl.dataset.mermaidSource || '')
    if (!source) return

    mermaid.default.render(`mermaid-${Date.now()}-${index}`, source)
      .then(({ svg }) => {
        if (hydrateVersion !== currentVersion) return
        htmlEl.innerHTML = svg
        htmlEl.classList.add('mermaid-rendered')
      })
      .catch((err: Error) => {
        if (hydrateVersion !== currentVersion) return
        showChartError(htmlEl, `图表渲染失败: ${err.message}`)
      })
  })
}

// ECharts 图表 hydrate（懒加载）
const hydrateEchartsDiagrams = async () => {
  if (!contentRef.value) return
  const placeholders = contentRef.value.querySelectorAll('.echarts-placeholder')
  if (placeholders.length === 0) return

  const echarts = await import('echarts')

  placeholders.forEach((el) => {
    const htmlEl = el as HTMLElement
    if (htmlEl.querySelector('canvas')) return

    const raw = decodeURIComponent(htmlEl.dataset.echartsOption || '')
    if (!raw) return

    // 配置只能是数据（JSON5：允许注释、尾逗号、单引号、无引号键名），不求值——
    // 代码块来自作者，求值等于让文章执行任意脚本。需要格式化函数的场景用 ECharts 的模板字符串写法
    let option: unknown
    try {
      option = JSON5.parse(raw)
    } catch (err: any) {
      showChartError(htmlEl, `图表渲染失败: ${err.message}`)
      return
    }
    if (!option || typeof option !== 'object' || Array.isArray(option)) {
      showChartError(htmlEl, '图表渲染失败: 配置必须是一个对象')
      return
    }

    // 创建容器
    const chartEl = document.createElement('div')
    chartEl.style.width = '100%'
    chartEl.style.height = '400px'
    htmlEl.replaceChildren(chartEl)

    const chart = echarts.init(chartEl, undefined, { renderer: 'canvas' })
    chart.setOption(option as EChartsOption)
    htmlEl.classList.add('echarts-rendered')

    // 响应窗口变化
    const resizeObserver = new ResizeObserver(() => chart.resize())
    resizeObserver.observe(htmlEl)

    // 注册清理函数
    echartsCleanups.push(() => {
      resizeObserver.disconnect()
      chart.dispose()
    })
  })
}

const openPreview = (src: string, alt: string) => {
  previewImage.value = src
  previewAlt.value = alt
  previewVisible.value = true
}

const closePreview = () => {
  previewVisible.value = false
}
</script>

<style scoped>
.markdown-body {
  /* 长文正文 16px；行高走全局 .markdown-body 的 --leading-reading（1.8 → 28.8px） */
  font-size: var(--text-reading);
}

.markdown-body img {
  cursor: zoom-in;
  transition: opacity var(--transition-fast);
}

.markdown-body img:hover {
  opacity: 0.9;
}

/* 视频容器样式 */
.markdown-body :deep(.video-embed) {
  margin: 16px 0;
  max-width: 100%;
}

.markdown-body :deep(.video-embed video) {
  width: 100%;
  max-width: 100%;
  border-radius: 12px;
  background: #000;
}

.markdown-body :deep(.video-embed iframe) {
  width: 100%;
  border-radius: 12px;
  background: #000;
}

/* 行内代码 */
.markdown-body :deep(code:not(pre code)) {
  font-family: var(--font-mono);
  font-size: 0.9em;
  padding: 2px 6px;
  border-radius: 4px;
  background: #DAE5ED !important;
  color: #449CF8 !important;
}
</style>
