const radians = Math.PI / 180
// Project gravity onto screen-right. Using gamma alone reverses direction near
// upright and fails when the device is held in landscape.
export function roll(beta: number | null, gamma: number | null, angle: number) {
  if (beta === null || gamma === null || !Number.isFinite(beta) || !Number.isFinite(gamma)) return null
  const side = Math.sin(gamma * radians) * Math.cos(beta * radians)
  const length = Math.sin(beta * radians)
  const component = side * Math.cos(angle * radians) + length * Math.sin(angle * radians)
  return Math.asin(Math.max(-1, Math.min(1, component))) / radians
}

export class Steering {
  angle: number | null = null
  neutral = 0
  value = 0
  target = 0
  reset() {
    this.angle = null
    this.value = this.target = 0
  }
  sample(beta: number | null, gamma: number | null, angle: number) {
    const reading = roll(beta, gamma, angle)
    if (reading === null) return false
    if (angle !== this.angle) {
      this.neutral = reading
      this.value = 0
      this.angle = angle
    }
    const change = reading - this.neutral
    this.target = Math.sign(change) * Math.max(0, Math.min(1, (Math.abs(change) - 2) / 15))
    return true
  }
  step(dt: number) {
    this.value += (this.target - this.value) * (1 - Math.exp(-dt * 17))
    return this.value
  }
}

export function phoneSteering(toggle: HTMLButtonElement, status: HTMLElement) {
  const steering = new Steering()
  const label = toggle.querySelector('span')!
  let pending = false,
    listening = false,
    timeout: ReturnType<typeof setTimeout>,
    hideMessage: ReturnType<typeof setTimeout>
  function message(text: string) {
    clearTimeout(hideMessage)
    status.textContent = text
    hideMessage = setTimeout(() => (status.textContent = ''), 4000)
  }
  function stop() {
    clearTimeout(timeout)
    listening = pending = false
    window.removeEventListener('deviceorientation', sample)
    steering.reset()
    toggle.setAttribute('aria-pressed', 'false')
    label.textContent = 'Enable tilt'
  }
  function sample(e: DeviceOrientationEvent) {
    const angle = screen.orientation?.angle ?? window.orientation ?? 0
    if (!steering.sample(e.beta, e.gamma, angle) || !pending) return
    clearTimeout(timeout)
    pending = false
    toggle.setAttribute('aria-pressed', 'true')
    label.textContent = 'Tilt on'
    message('Lean left or right to steer')
  }
  function unavailable(text: string) {
    stop()
    message(text + ' · Drag to steer')
  }
  toggle.onclick = async () => {
    if (listening) {
      stop()
      message('Drag to steer')
      return
    }
    if (pending) return
    if (!window.isSecureContext) return unavailable('Tilt needs HTTPS')
    const orientation = window.DeviceOrientationEvent as
      | (typeof DeviceOrientationEvent & {
          requestPermission?: () => Promise<PermissionState>
        })
      | undefined
    if (!orientation) return unavailable('Tilt unavailable')
    pending = true
    label.textContent = 'Hold steady…'
    message('')
    try {
      if (typeof orientation.requestPermission === 'function') {
        const granted = await orientation.requestPermission()
        if (granted !== 'granted') return unavailable('Tilt permission denied')
      }
      listening = true
      window.addEventListener('deviceorientation', sample)
      timeout = setTimeout(() => unavailable('No tilt signal'), 3000)
    } catch {
      unavailable('Tilt unavailable')
    }
  }
  const reset = () => steering.reset()
  document.addEventListener('visibilitychange', reset)
  function dispose() {
    stop()
    clearTimeout(hideMessage)
    toggle.onclick = null
    document.removeEventListener('visibilitychange', reset)
  }
  return Object.assign(steering, { dispose })
}
