import { graphicsContext } from './graphics.ts'
import { createCanvasToy } from './canvas-toy.ts'
import { unavailable } from './unavailable.ts'
import { Controls } from './controls.ts'
import { createToy } from './toy.ts'
import { Tank, type Ring, type Impact } from './physics.ts'

import { phoneSteering } from './motion.ts'
function $<T extends HTMLElement = HTMLElement>(id: string) {
  const element = document.getElementById(id)
  if (!element) throw new Error('Missing element #' + id)
  return element as T
}
const phone = phoneSteering($<HTMLButtonElement>('tilt'), $('tiltStatus'))
const targets = [$<HTMLButtonElement>('left'), $<HTMLButtonElement>('right')]
const keys = [...document.querySelectorAll('kbd')]
const modal = $<HTMLDialogElement>('modal')
const read = (key: string) => {
  try {
    return localStorage.getItem('ringRush.' + key)
  } catch {
    return null
  }
}
const save = (key: string, value: boolean | number) => {
  try {
    localStorage.setItem('ringRush.' + key, String(value))
  } catch {}
}
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const lifetime = new AbortController()
const { signal } = lifetime
const sample = Uint8Array.from(atob('PUMP_WAV'), (c) => c.charCodeAt(0))
let buffer: AudioBuffer | undefined, master: GainNode, decoding: Promise<void> | undefined
let muted = read('muted') === 'true',
  audio: AudioContext | undefined
function unlock() {
  if (muted) return
  try {
    if (!audio) {
      audio = new AudioContext({ latencyHint: 'interactive' })
      master = audio.createGain()
      master.connect(audio.destination)
      decoding = audio
        .decodeAudioData(sample.buffer)
        .then((b) => {
          buffer = b
        })
        .catch(() => {})
    }
    master.gain.setTargetAtTime(muted ? 0 : 0.88, audio.currentTime, 0.008)
    if (audio.state === 'suspended') audio.resume()
  } catch {}
}
// Short slices of the same plastic click tie collisions to the sound of the case.
async function click(x: number, volume: number, rate: number, full = false) {
  if (!buffer && full) await decoding
  if (!audio || !buffer || muted) return
  const source = audio.createBufferSource(),
    gain = audio.createGain()
  const pan = audio.createStereoPanner()
  pan.pan.value = Math.max(-0.68, Math.min(0.68, x * 0.22))
  source.buffer = buffer
  source.playbackRate.value = rate
  gain.gain.value = volume
  if (!full) gain.gain.setTargetAtTime(0, audio.currentTime + 0.047, 0.009)
  source.connect(gain).connect(pan).connect(master)
  source.start()
}
function tone(
  hz: number,
  endHz: number,
  duration: number,
  volume: number,
  delay = 0,
  type: OscillatorType = 'sine',
) {
  if (muted || !audio) return
  const o = audio.createOscillator(),
    gain = audio.createGain()
  const t = audio.currentTime + delay
  o.type = type
  o.frequency.setValueAtTime(hz, t)
  o.frequency.exponentialRampToValueAtTime(endHz, t + duration)
  gain.gain.setValueAtTime(0, t)
  gain.gain.linearRampToValueAtTime(volume, t + 0.008)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
  o.connect(gain).connect(master)
  o.start(t)
  o.stop(t + duration + 0.01)
}
function updateMute() {
  const b = $('sound')
  b.classList.toggle('muted', muted)
  b.setAttribute('aria-label', (b.title = muted ? 'Enable sound' : 'Mute sound'))
}
updateMute()
$('sound').onclick = () => {
  muted = !muted
  if (muted && audio && master) master.gain.setTargetAtTime(0, audio.currentTime, 0.008)
  save('muted', muted)
  updateMute()
  unlock()
  tone(480, 920, 0.16, 0.12)
}
let night = read('night') === 'true'
function setLighting(on: boolean) {
  night = on
  document.body.classList.toggle('night', on)
  $('lighting').setAttribute('aria-pressed', String(on))
  $('lighting').title = on ? 'Day mode (N)' : 'Night mode (N)'
}
setLighting(night)
$('lighting').onclick = () => {
  setLighting(!night)
  save('night', night)
  unlock()
  click(0, 0.42, night ? 0.85 : 1.15)
}
const display = (s: number) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0')
let elapsed = 0,
  finished = 0,
  time = 0,
  previous = 0
let view = { x: 0, y: 0 },
  cursor = { x: 0, y: 0 },
  drag: { id: number; x: number; spin: boolean } | null = null,
  tilt = 0
const controls = new Controls((side) => {
  unlock()
  pump(side)
})
const { arrows } = controls
const last = [-1, -1]
const replay = $<HTMLButtonElement>('replay')
let outcome: { time: string; best: string; streak: number } | null = null
const precise = (s: number) => display(s) + '.' + (Math.floor(s * 10) % 10)
const toy = await start().catch((error: unknown) => {
  unavailable('The game couldn’t start. Try reloading the page or opening it in another browser.')
  throw error
})
async function start() {
  await Promise.all([document.fonts.load('310px Titan'), document.fonts.load('700 16px GoogleSans')])
  const canvas = $<HTMLCanvasElement>('game')
  const context = graphicsContext(canvas)
  if (context) {
    try {
      return createToy(canvas, targets, replay, context)
    } catch (error) {
      console.warn('Ring Rush: switching to Canvas after 3D setup failed', error)
    }
  }
  // A canvas that already acquired a WebGL context cannot switch to 2D.
  const replacement = canvas.cloneNode(false) as HTMLCanvasElement
  canvas.replaceWith(replacement)
  return createCanvasToy(replacement, targets, replay)
}
let lastCatch = -10,
  lastScoreTime = -10,
  chain = 0,
  bestChain = 0,
  contact = -1
function impact(kind: Impact, r: Ring, force: number) {
  toy.impact(kind, r, force)
  if (kind === 'land') {
    click(r.x, 0.35, 1.21 + 0.035 * r.i)
  } else if (time - contact > 0.085 && kind !== 'surface') {
    contact = time
    click(r.x, Math.min(0.16, 0.04 * force), 1.4 + Math.random() * 0.37)
  }
}
const tank = new Tank((score, index, r) => {
  chain = elapsed - lastScoreTime < 1.6 ? chain + 1 : 1
  lastScoreTime = elapsed
  lastCatch = time
  bestChain = Math.max(chain, bestChain)
  $('score').textContent = String(score)
  if (!reduced.matches)
    $('score').animate([{ transform: 'scale(1.6)' }, { transform: 'scale(1)' }], {
      duration: 250,
      easing: 'cubic-bezier(0.23,1,0.32,1)',
    })
  toy.catchRing(index, r, chain, score === 10)
  const freq = [523, 587, 659, 784, 880, 1046, 1174, 1318, 1568, 1760][score - 1]
  tone(freq, freq, 0.5, 0.105)
  tone(freq * 1.5, freq * 1.5, 0.4, chain > 1 ? 0.085 : 0.045, 0.085)
  if (score === 10) {
    finished = time
    for (const [i, n] of [784, 988, 1175, 1568].entries()) tone(n, n, 0.62, 0.105, 0.2 + i * 0.12)
    toy.burst(-1.94, -1.34, 48)
    toy.burst(1.94, -1.34, 48)
    const best = Number(read('best'))
    const record = !best || elapsed < best
    if (record) save('best', elapsed)
    release()
    outcome = { time: precise(elapsed), best: record ? 'New best!' : 'Best  ' + precise(best), streak: bestChain }
  }
}, impact)
function pump(i: number) {
  if (modal.open || finished || contextLost || time - last[i] < 0.095) return
  document.body.classList.add('playing')
  last[i] = time
  tank.pump(i)
  toy.pump(i)
  click(i ? 1.94 : -1.94, 0.72, (i ? 1.03 : 0.91) + Math.random() * 0.06, true)
  tone(166, 51, 0.135, 0.22, 0, 'triangle')
  for (let n = 0; n < 6; n++) {
    const v = (i ? 450 : 330) + Math.random() * 240
    tone(v, v * 2.15, 0.095, 0.025, 0.03 + n * 0.036 + Math.random() * 0.025)
  }
}
function release() {
  toy.turn.drop(reduced.matches)
  $<HTMLCanvasElement>('game').style.cursor = ''
  controls.reset()
  drag = null
  tilt = 0
  cursor = { x: 0, y: 0 }
}
function restart() {
  outcome = null
  document.body.classList.remove('playing', 'complete')
  replay.hidden = true
  $('result').textContent = ''
  release()
  tank.reset()
  toy.reset()
  finished = elapsed = chain = bestChain = 0
  lastCatch = lastScoreTime = -10
  $('clock').textContent = '0:00'
  $('score').textContent = '0'
  last.fill(-1)
  modal.close()
}
function showResult() {
  if (!outcome) return
  const { time, best, streak } = outcome
  toy.showResults(time, best, streak)
  document.body.classList.add('complete')
  $('result').textContent =
    'All caught! ' + time + '. ' + best + (streak > 1 ? ' Best streak of ' + streak + '.' : '')
  replay.hidden = false
}
function playAgain() {
  unlock()
  click(0, 0.64, 1, true)
  restart()
}
replay.onclick = playAgain
$('help').onclick = () => {
  if (finished) return
  release()
  modal.showModal()
}
$('action').onclick = () => modal.close()
$('restart').onclick = restart
modal.addEventListener(
  'click',
  (e) => {
    if (e.target === modal) modal.close()
  },
  { signal },
)
targets.forEach((b, i) => {
  b.onpointerdown = (e) => {
    if (e.button !== 0) return
    e.preventDefault()
    b.setPointerCapture(e.pointerId)
    controls.pointer(i, e.pointerId, true)
  }
  b.onpointerup = b.onpointercancel = b.onlostpointercapture = (e) => controls.pointer(i, e.pointerId, false)
  b.onclick = (e) => {
    if (e.detail === 0) {
      unlock()
      pump(i)
    }
  }
})
const stage = $('stage')
stage.onpointerdown = (e) => {
  if (finished || e.target !== $<HTMLCanvasElement>('game') || drag || e.button !== 0) return
  const spin = e.shiftKey || toy.pick(e.clientX, e.clientY, true)
  drag = { id: e.pointerId, x: e.clientX, spin }
  if (spin) {
    toy.turn.grab(e.clientX, e.clientY, innerWidth)
    $<HTMLCanvasElement>('game').style.cursor = 'grabbing'
  }
  stage.setPointerCapture(e.pointerId)
}
stage.onpointerup =
  stage.onpointercancel =
  stage.onlostpointercapture =
    (e) => {
      if (e.pointerId === drag?.id) {
        toy.turn.drop(reduced.matches)
        drag = null
        tilt = 0
        $<HTMLCanvasElement>('game').style.cursor = ''
      }
    }
function pointerMove(e: PointerEvent) {
  if (e.pointerId === drag?.id) {
    if (drag.spin) toy.turn.move(e.clientX, e.clientY)
    else tilt = Math.max(-1, Math.min(1, (e.clientX - drag.x) / Math.min(135, innerWidth * 0.22)))
  } else if (e.pointerType === 'mouse' && !modal.open) {
    $<HTMLCanvasElement>('game').style.cursor = !finished && toy.pick(e.clientX, e.clientY) ? 'grab' : ''
    cursor.x = (e.clientX * 2) / innerWidth - 1
    cursor.y = (e.clientY * 2) / innerHeight - 1
  }
}
window.addEventListener('pointermove', pointerMove, { signal })
function keyboard(e: KeyboardEvent, down: boolean) {
  if (modal.open || (down && (e.altKey || e.ctrlKey || e.metaKey))) return
  if (e.code === 'KeyN' && down && !e.repeat) return $('lighting').click()
  if (e.code === 'KeyS' && down && !e.repeat && !finished && !reduced.matches) return toy.turn.spin()
  if (e.code === 'KeyR' && down && !e.repeat) return restart()
  if (finished) {
    if (!replay.hidden && ['KeyA', 'KeyD', 'Enter', 'Space', 'Escape'].includes(e.code)) {
      if (document.activeElement?.classList.contains('icon') && ['Space', 'Enter'].includes(e.code)) return
      e.preventDefault()
      if (down && !e.repeat) playAgain()
    }
    return
  }
  if (controls.key(e, down, document.activeElement?.tagName === 'BUTTON')) e.preventDefault()
}
window.addEventListener('keydown', (e) => keyboard(e, true), { signal })
window.addEventListener('keyup', (e) => keyboard(e, false), { signal })
window.addEventListener('blur', release, { signal })
// One place starts and stops the loop: nothing runs while the page is hidden or
// the graphics context is gone. Time spent stopped never reaches the clock.
let request = 0,
  contextLost = false
function schedule() {
  cancelAnimationFrame(request)
  previous = 0
  if (!document.hidden && !contextLost && !signal.aborted) request = requestAnimationFrame(frame)
}
document.addEventListener(
  'visibilitychange',
  () => {
    release()
    schedule()
  },
  { signal },
)
// The toy registers its own listeners first, so it is rebuilt before the loop resumes.
const surface = $<HTMLCanvasElement>('game')
surface.addEventListener(
  'webglcontextlost',
  () => {
    contextLost = true
    release()
    schedule()
  },
  { signal },
)
surface.addEventListener(
  'webglcontextrestored',
  () => {
    contextLost = false
    schedule()
  },
  { signal },
)
function frame(now: number) {
  const delta = previous ? (now - previous) / 1000 : 0
  previous = now
  const dt = Math.min(0.085, delta)
  time += dt
  const sensor = phone.step(dt)
  const lean =
    finished || modal.open
      ? 0
      : arrows.some(Boolean)
        ? Number(arrows[1]) - Number(arrows[0])
        : drag
          ? tilt
          : sensor
  if (!modal.open) {
    for (let i = 0; i < 2; i++) if (controls.isHeld(i) && time - last[i] > 0.47) pump(i)
    if (tank.playing && !finished) elapsed += delta
    $('clock').textContent = display(elapsed)
    const steps = Math.ceil(dt * 120)
    // Give a catch a moment to register without slowing the timer or the controls.
    const rate = reduced.matches || time - lastCatch > 0.085 ? 1 : 0.55
    for (let j = 0; j < steps; j++) tank.step((dt * rate) / steps, lean, toy.turn.speed)
    if (finished && replay.hidden && time - finished > 0.84) showResult()
  }
  const pressed = last.map((v) => time - v < 0.145)
  keys.forEach((k, i) => k.classList.toggle('pressed', i < 2 ? pressed[i] : arrows[i - 2]))
  for (const a of ['x', 'y'] as const) view[a] += (cursor[a] - view[a]) * (1 - Math.exp(-dt * 4))
  toy.draw(tank, dt, time, lean, view, pressed, night)
  request = requestAnimationFrame(frame)
}
schedule()

export function dispose() {
  lifetime.abort()
  cancelAnimationFrame(request)
  release()
  const buttons = ['sound', 'lighting', 'help', 'action', 'restart'].map((id) => $(id))
  for (const element of [replay, stage, ...targets, ...buttons])
    element.onclick = element.onpointerdown = element.onpointerup = null
  for (const element of [stage, ...targets]) element.onpointercancel = element.onlostpointercapture = null
  phone.dispose()
  audio?.close()
  toy.dispose()
}
