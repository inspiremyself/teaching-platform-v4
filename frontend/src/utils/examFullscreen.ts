export function isFullscreenApiSupported(): boolean {
  if (typeof document === 'undefined') return false
  return typeof document.documentElement?.requestFullscreen === 'function'
    && typeof document.exitFullscreen === 'function'
    && 'onfullscreenchange' in document
}

export async function requestExamFullscreen(): Promise<boolean> {
  if (typeof document === 'undefined') return false
  if (document.fullscreenElement) return true
  if (!isFullscreenApiSupported()) return false
  try {
    await document.documentElement.requestFullscreen()
    return Boolean(document.fullscreenElement)
  } catch {
    return false
  }
}

export async function exitExamFullscreen(): Promise<void> {
  if (typeof document === 'undefined' || !document.fullscreenElement) return
  try {
    await document.exitFullscreen()
  } catch (error) {
    console.warn('当前浏览器无法退出全屏', error)
  }
}
