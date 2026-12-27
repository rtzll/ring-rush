import { bubble, logo, pumpPrint, star } from './art.ts'
import { details, headline, replayPrint, timePrint } from './finish.ts'
import { fitToy } from './graphics.ts'
import { colors, pegs, type Impact, type Ring, type Tank } from './physics.ts'
import { nameplate, Turntable } from './turntable.ts'

const tau = Math.PI * 2
type Paint = string | CanvasGradient
type Particle = { x: number; y: number; vx: number; vy: number; size: number; life: number; spark: boolean }

// A second view of the same simulation for browsers that can't create a WebGL context.
// Cabinet dimensions are in tank units. Canvas Y increases down the screen.
export function createCanvasToy(
  canvas: HTMLCanvasElement,
  targets: HTMLButtonElement[],
  replay: HTMLButtonElement,
) {
  const c = canvas.getContext('2d')!
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const turn = new Turntable()
  const brand = logo().image,
    pumpFace = pumpPrint().image,
    foam = bubble().image
  const back = nameplate().image
  const particles: Particle[] = []
  const labels = pegs.map(() => ({ age: 1, chain: 0 }))
  let result:
    | {
        time: string
        best: string
        streak: number
        title: HTMLCanvasElement
        clock: HTMLCanvasElement
        stats: HTMLCanvasElement
        logo: HTMLCanvasElement
        arrows: HTMLCanvasElement
      }
    | undefined
  let scale = 1,
    dpr = 1,
    lean = 0,
    night = false
  let inverse = new DOMMatrix()
  function resize() {
    if (!innerWidth || !innerHeight) return
    scale = fitToy(innerWidth, innerHeight, targets, replay)
    dpr = Math.min(1.5, devicePixelRatio, Math.sqrt(2e6 / (innerWidth * innerHeight)))
    canvas.width = Math.round(innerWidth * dpr)
    canvas.height = Math.round(innerHeight * dpr)
  }
  resize()
  window.addEventListener('resize', resize)
  function gradient(x: number, y: number, dx: number, dy: number, ...stops: string[]) {
    const g = c.createLinearGradient(x, y, x + dx, y + dy)
    stops.forEach((v, i) => g.addColorStop(i / (stops.length - 1), v))
    return g
  }
  function box(x: number, y: number, w: number, h: number, r: number, fill: Paint) {
    c.fillStyle = fill
    c.beginPath()
    c.roundRect(x, y, w, h, r)
    c.fill()
  }
  function oval(x: number, y: number, w: number, h: number, fill: Paint) {
    c.fillStyle = fill
    c.beginPath()
    c.ellipse(x, y, w, h, 0, 0, tau)
    c.fill()
  }
  function glow(x: number, y: number, r: number, color: string) {
    const g = c.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, color + '9c')
    g.addColorStop(1, color + '00')
    c.fillStyle = g
    c.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  function burst(x: number, y: number, n = 24, spark = false) {
    if (reduced.matches) return
    for (let i = 0; i < n; i++) {
      const a = (i * tau) / n,
        v = 1 + Math.random() * 1.7
      particles.push({
        x,
        y: -y,
        vx: Math.cos(a) * v * (spark ? 1 : 0.22),
        vy: spark ? Math.sin(a) * v : -v,
        size: 0.028 + Math.random() * 0.066,
        life: 1,
        spark,
      })
    }
    if (particles.length > 150) particles.splice(0, particles.length - 150)
  }
  function pump(side: number) {
    burst(side ? 1.94 : -1.94, -1.37, 20)
  }
  function catchRing(side: number, _ring: Ring, chain: number, win: boolean) {
    labels[side] = { age: 0, chain }
    burst(pegs[side].x, pegs[side].tip, 14, true)
    if (win) for (const p of pegs) burst(p.x, p.base + 0.91, 26, true)
  }
  function impact(kind: Impact, r: Ring, force: number) {
    if (kind === 'land' || force > 1.65) burst(r.x, r.y, 4)
  }
  function reset() {
    result = undefined
    particles.length = 0
    labels.forEach((label) => (label.age = 1))
  }
  function showResults(time: string, best: string, streak: number) {
    const tint = night ? '#fffae7' : '#19234d'
    result = {
      time,
      best,
      streak,
      title: headline().image,
      clock: timePrint(time, tint).image,
      stats: details(best, streak, tint).image,
      logo: logo('Play', 'again').image,
      arrows: replayPrint().image,
    }
  }
  function pick(x: number, y: number, tap = false) {
    const p = inverse.transformPoint({ x: x * dpr, y: y * dpr })
    if (Math.abs(p.x) > 3.52) return false
    if (p.y >= -4.29 && p.y <= -3.66) return true
    if (tap && p.y > -3.48 && p.y < 1.53) burst(p.x, -p.y, 7)
    return false
  }
  function target(el: HTMLButtonElement, x: number, y: number) {
    const p = c.getTransform().transformPoint({ x, y })
    el.style.transform = 'translate3d(' + p.x / dpr + 'px,' + p.y / dpr + 'px,0) translate(-50%,-50%)'
  }
  function hoop(r: Ring, front: boolean) {
    c.save()
    c.translate(r.x, -r.y + 0.14 * r.z)
    c.rotate(-r.roll)
    const ry = 0.31 * Math.abs(Math.sin(r.angle + 0.17))
    const color = colors[r.i]
    if (night && !front) glow(0, 0, 0.68, color)
    const start = front ? 0 : Math.PI
    c.beginPath()
    c.ellipse(0, 0, 0.304, ry, 0, start, start + Math.PI)
    c.lineWidth = 0.165
    c.strokeStyle = night ? '#ffffffb0' : '#14327160'
    c.stroke()
    c.lineWidth = 0.148
    c.strokeStyle = color
    c.stroke()
    c.beginPath()
    c.ellipse(0, -0.038, 0.304, ry, 0, start + 0.09, start + 2.9)
    c.lineWidth = night ? 0.044 : 0.029
    c.strokeStyle = night ? '#ffffffbd' : '#ffffff81'
    c.stroke()
    c.restore()
  }
  function tank(state: Tank, t: number, dt: number) {
    const glass = gradient(
      0,
      -3.7,
      0,
      5.5,
      ...(night
        ? ['#227af0', '#11175b', '#071a47', '#1664ad']
        : ['#c4ffff', '#43dafa', '#38bbee', '#96f5ff']),
    )
    box(-3.42, -3.8, 6.84, 5.55, 0.14, glass)
    c.save()
    c.clip()
    c.beginPath()
    c.moveTo(-3.45, -3.85)
    for (let i = 0; i <= 80; i++) {
      const x = -3.43 + (i * 6.86) / 80
      c.lineTo(x, -3.45 - state.water.at(x))
    }
    c.lineTo(3.45, -3.85)
    c.fillStyle = '#ffffff57'
    c.fill()
    c.strokeStyle = '#e7ffffcf'
    c.lineWidth = 0.026
    c.stroke()
    for (let i = 0; i < 9; i++) {
      const x = i * 0.96 - 4 + 0.34 * Math.sin(t * 0.85 + i)
      c.fillStyle = gradient(x, -3.4, -0.78, 0, '#ffffff00', '#b7ffff47', '#ffffff00')
      c.beginPath()
      c.moveTo(x - 1, -3.48)
      c.lineTo(x + 0.34, -3.48)
      c.lineTo(x - 1.6, 1.5)
      c.fill()
    }
    for (let i = 0; i < 46; i++) {
      const x = 3.12 * Math.sin(1.73 * i + 0.2 * Math.sin(i + t * 0.42))
      const y = 1.5 - ((i * 3.13 + t * (0.24 + (i % 7) * 0.06)) % 4.9)
      const r = 0.024 + (i % 6) * 0.016
      c.drawImage(foam, x - r, y - r, r * 2, r * 2)
    }
    box(-3.4, 1.43, 6.8, 0.29, 0.04, night ? '#438bdf' : '#ccffff')
    for (const [i, x] of [-1.94, 1.94].entries()) {
      oval(x, 1.46, 0.42, 0.122, '#12699e')
      oval(x, 1.4, 0.36, 0.088, '#ebffff')
      oval(x, 1.4, 0.225, 0.057, '#135681')
      c.globalAlpha = state.jets[i]
      glow(x, 1.32, 0.82, '#a5ffff')
      c.globalAlpha = 1
    }
    const pearl = gradient(0, 0, 0, 1, '#ffffff', '#7ce2ff')
    for (const { x, base } of pegs) {
      oval(x + 0.08, -base, 0.39, 0.39, '#0e457669')
      oval(x + 0.06, -base, 0.31, 0.31, pearl)
      oval(x, -base, 0.39, 0.13, '#146599')
      oval(x, -base - 0.05, 0.36, 0.1, '#fff9da')
    }
    for (const r of state.rings) hoop(r, false)
    for (const { x, tip, base } of pegs) {
      box(
        x - 0.104,
        -tip,
        0.208,
        tip - base,
        0.095,
        gradient(x - 0.104, 0, 0.208, 0, '#bd9190', '#fffde3', night ? '#71dfff' : '#ffe6ad'),
      )
      box(x - 0.106, -tip, 0.212, 0.18, 0.09, '#ff4329')
      box(x - 0.106, -tip + 0.215, 0.212, 0.056, 0.01, '#dc2831')
    }
    for (const r of state.rings) hoop(r, true)
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i]
      p.x += dt * p.vx
      p.y += dt * p.vy
      p.life -= dt * (p.spark ? 1.55 : 0.77)
      if (p.life <= 0 || p.y < -3.45) {
        particles.splice(i, 1)
        continue
      }
      c.globalAlpha = Math.min(1, p.life * 3)
      if (p.spark) star(c, p.x, p.y, p.size * 1.6, i % 2 ? '#ffee5d' : '#fff')
      else c.drawImage(foam, p.x - p.size, p.y - p.size, 2 * p.size, 2 * p.size)
    }
    c.globalAlpha = 1
    for (const x of [-3.42, 3.18])
      box(
        x,
        -3.72,
        0.24,
        5.44,
        0.05,
        gradient(x, 0, 0.24, 0, '#176ea3a0', '#efffffdd', '#c2ffff32', '#0d418360'),
      )
    for (const [i, label] of labels.entries()) {
      label.age += dt
      if (label.age >= 0.78 || reduced.matches) continue
      const { x, tip } = pegs[i]
      const text = label.chain === 1 ? '+1' : '×' + label.chain
      const y = -tip - 0.2 - 0.67 * Math.min(1, label.age * 2)
      c.font = '.51px Titan'
      c.textAlign = 'center'
      c.lineWidth = 0.116
      c.strokeStyle = '#19234d'
      c.fillStyle = label.chain === 1 ? '#fff' : '#ffdd43'
      c.globalAlpha = Math.min(1, (0.78 - label.age) * 6)
      c.strokeText(text, x, y)
      c.fillText(text, x, y)
    }
    c.restore()
    if (result) {
      c.drawImage(result.title, -3.13, -3.47, 6.26, 1.59)
      c.drawImage(result.clock, -1.47, -2.04, 2.94, 0.76)
      c.drawImage(result.stats, -2.75, 0.59, 5.5, 0.61)
    }
  }
  function draw(
    state: Tank,
    dt: number,
    t: number,
    tilt: number,
    view: { x: number; y: number },
    press: boolean[],
    dark: boolean,
  ) {
    if (night !== dark) {
      night = dark
      if (result) showResults(result.time, result.best, result.streak)
    }
    turn.step(dt, reduced.matches)
    const motion = reduced.matches ? 0 : 1
    lean += (motion * tilt * 0.113 - lean) * (1 - Math.exp(-7 * dt))
    const yaw =
      turn.yaw + (state.score === 10 ? 0 : -0.14 + motion * (view.x * 0.11 - 0.45 * Math.exp(-t * 4)))
    const facing = Math.cos(yaw),
      side = Math.sin(yaw),
      face = Math.max(0.001, Math.abs(facing))
    const pitch = 0.115 + turn.pitch * 0.49 + motion * view.y * 0.025
    const px = scale * dpr
    c.resetTransform()
    c.clearRect(0, 0, canvas.width, canvas.height)
    c.translate(canvas.width / 2, canvas.height / 2)
    c.scale(px, px)
    c.lineCap = c.lineJoin = 'round'
    c.save()
    c.translate(0.22, 4.23)
    c.scale(1, 0.128)
    glow(0, 0, 5, night ? '#354fff' : '#9a491d')
    oval(0, 0, 3.75 * face + 1.29 * Math.abs(side), 1.44, '#4e101622')
    c.restore()
    c.rotate(lean)
    c.translate(0, -Math.abs(lean) * 2.12)
    c.scale(1 - 0.38 * Math.abs(lean), 0.984)
    // Project the side and front faces separately as the lid turns.
    const inset = side * Math.sign(facing)
    const shear = -inset * pitch
    function panel(w: number, y: number, h: number, depth: number, fill: string) {
      const edge = (-Math.sign(inset) * w) / 2
      const x = edge * face,
        top = y + edge * shear
      const dx = inset * depth,
        dy = pitch * depth * face
      c.fillStyle = fill
      c.beginPath()
      c.moveTo(x - dx, top - dy)
      c.lineTo(x + dx, top + dy)
      c.lineTo(x + dx, top + dy + h)
      c.lineTo(x - dx, top - dy + h)
      c.closePath()
      c.fill()
      c.beginPath()
      c.moveTo(x - dx, top - dy)
      c.lineTo(-x - dx, y - edge * shear - dy)
      c.lineTo(-x + dx, y - edge * shear + dy)
      c.lineTo(x + dx, top + dy)
      c.fillStyle = fill
      c.fill()
    }
    panel(6.78, -3.75, 5.48, 0.88, night ? '#143381' : '#37bcdf')
    panel(7.0, -4.21, 0.49, 0.95, night ? '#820e34' : '#c71d14')
    panel(7.53, 1.66, 2.45, 1.32, night ? '#65102e' : '#ac160e')
    c.transform(face, shear, 0, 1, inset * 0.88, pitch * 0.88 * face)
    inverse = c.getTransform().inverse()
    tank(state, t, dt)
    const plastic = (y: number, h: number) =>
      gradient(
        0,
        y,
        0,
        h,
        ...(night
          ? ['#ff5463', '#bd1435', '#930c25', '#4c0726']
          : ['#ff9081', '#ff4229', '#f32513', '#d81c10', '#ad110b']),
      )
    box(-3.52, -4.24, 7.04, 0.55, 0.13, plastic(-4.24, 0.55))
    box(-3.43, -3.82, 6.86, 0.047, 0.02, night ? '#ff4666' : '#ff7162')
    c.translate((0.44 * inset) / face, 0.44 * pitch * face - (shear * 0.44 * inset) / face)
    box(-3.8, 1.62, 7.6, 2.52, 0.23, plastic(1.62, 2.52))
    box(-3.82, 3.8, 7.64, 0.36, 0.105, plastic(3.8, 0.36))
    box(-3.56, 1.69, 7.12, 0.04, 0.018, '#ffefe792')
    if (facing < 0) c.drawImage(back, -2.16, 2.04, 4.32, 1.42)
    else {
      c.drawImage(result?.logo ?? brand, -1.56, 1.86, 3.12, 1.82)
      if (result) target(replay, 0, 2.8)
    }
    for (const [i, x] of [-2.48, 2.48].entries()) {
      targets[i].style.pointerEvents = facing > 0.42 ? 'auto' : 'none'
      if (facing < 0) continue
      const down = press[i]
      const y = down ? 2.84 : 2.735
      target(targets[i], x, 2.77)
      if (night) glow(x, y, 1.2, '#ff8b21')
      oval(x, 2.84, 0.93, 0.93, '#71061061')
      oval(x, 2.77, 0.89, 0.89, plastic(1.88, 1.78))
      oval(x, 2.79, 0.766, 0.766, '#760915')
      oval(x, 2.86, 0.69, 0.69, night ? '#fe7731' : '#c9855e')
      const r = down ? 0.62 : 0.69
      oval(
        x,
        y,
        r,
        r,
        gradient(
          x,
          y - r,
          0,
          r * 2,
          ...(night ? ['#fffbd1', '#ffab52'] : ['#ffffff', down ? '#e7c7a6' : '#ffe6c0']),
        ),
      )
      c.drawImage(result?.arrows ?? pumpFace, x - r * 0.72, y - r * 0.72, r * 1.44, r * 1.44)
    }
  }
  const dispose = () => window.removeEventListener('resize', resize)
  return { draw, turn, reset, pick, pump, burst, catchRing, impact, showResults, dispose }
}
