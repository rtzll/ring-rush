// Ask for the same context as Three's renderer, then let the browser choose
// a GPU without requiring multisampling. Never force a software WebGL driver.
export function graphicsContext(canvas: HTMLCanvasElement) {
  const attempts: WebGLContextAttributes[] = [
    { alpha: true, antialias: true, powerPreference: 'high-performance' },
    { alpha: true, antialias: false, powerPreference: 'default' },
  ]
  for (const options of attempts) {
    try {
      const context = canvas.getContext('webgl2', options)
      if (context && !context.isContextLost()) return context
    } catch {
      // Some browser configurations throw instead of returning null.
    }
  }
  return null
}

export function fitToy(
  width: number,
  height: number,
  targets: HTMLButtonElement[],
  replay: HTMLButtonElement,
) {
  const narrow = width < 720
  const availableHeight =
    height <= 540 ? height * 0.92 : Math.min(height * 0.8, height - (narrow ? 142 : 126))
  const availableWidth = height <= 540 ? width - 185 : width * (narrow ? 0.932 : 0.87)
  const scale = Math.max(1, Math.min(availableWidth / 8.14, availableHeight / 8.9))
  replay.style.width = scale * 7.1 + 'px'
  replay.style.height = scale * 1.94 + 'px'
  const size = scale * 1.86 + 'px'
  for (const button of targets) button.style.width = button.style.height = size
  return scale
}
