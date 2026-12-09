/**
 * Markdown → HTML 统一入口（文章 / 小记 / 更新日志 / 反馈详情共用）
 *
 * 渲染链（unified + remark/rehype + KaTeX + highlight，约 540KB gzip）只进服务端包：
 * - SSR：服务端直接渲染，结果随 payload 下发，HTML 直出
 * - 客户端：请求 Nitro 的 /render/markdown（同一套渲染代码，结果服务端缓存），
 *   站内切换文章 / 打开详情抽屉时不再下载渲染链，也不占主线程解析；
 *   接口不可用时回退为本地动态加载渲染，内容不会空白
 */
const RENDER_ENDPOINT = '/render/markdown'

export const useMarkdown = () => {
  const renderMarkdown = async (markdown: string): Promise<string> => {
    if (import.meta.server) {
      const { renderMarkdownToHtml } = await import('~/utils/markdown')
      return renderMarkdownToHtml(markdown)
    }

    try {
      const res = await $fetch<{ html: string }>(RENDER_ENDPOINT, {
        method: 'POST',
        body: { markdown }
      })
      if (typeof res?.html === 'string') return res.html
    } catch {
      // 渲染接口不可用：回退本地渲染
    }

    const { renderMarkdownToHtml } = await import('~/utils/markdown')
    return renderMarkdownToHtml(markdown)
  }

  return { renderMarkdown }
}
