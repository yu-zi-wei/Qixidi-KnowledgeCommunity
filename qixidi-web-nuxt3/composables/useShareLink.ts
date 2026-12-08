/**
 * 分享链接统一入口：复制「标题 + 作者 · 站名 + 地址」到剪贴板。
 *
 * 三行式：地址独占一行（聊天软件才能识别成可点链接）；作者与站名单独成行，
 * 标题再长也不会把站名折行拆开；作者缺省时该行只剩站名
 */
export const useShareLink = () => {
  const message = useMessage()
  const { siteName } = useRuntimeConfig().public

  const shareLink = async (title: string, path: string, author?: string) => {
    const url = `${window.location.origin}${path}`
    // 标题/作者裁掉首尾空白：标题尾部带空格时，复制出去行尾会多出一个看不见的空格
    const authorName = author?.trim()
    const byline = authorName ? `${authorName} · ${siteName}` : siteName

    try {
      await navigator.clipboard.writeText(`${title.trim()}\n${byline}\n${url}`)
      message.success('已复制分享内容')
    } catch {
      message.error('复制失败')
    }
  }

  return { shareLink }
}
