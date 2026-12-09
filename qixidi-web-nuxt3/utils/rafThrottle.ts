/**
 * 把高频事件回调（scroll / resize / mousemove）合并到下一帧执行：一帧内最多跑一次。
 * 回调里读布局（getBoundingClientRect 等）时放在 rAF 里，不会在一帧内被事件连续触发多次强制重排。
 * 返回的函数引用稳定，可以直接传给 addEventListener / removeEventListener
 */
export const rafThrottle = <T extends unknown[]>(fn: (...args: T) => void) => {
  let scheduled = false
  let lastArgs: T | undefined

  const throttled = (...args: T) => {
    lastArgs = args
    if (scheduled) return
    scheduled = true
    requestAnimationFrame(() => {
      scheduled = false
      fn(...(lastArgs as T))
    })
  }

  throttled.cancel = () => {
    scheduled = false
  }

  return throttled
}
