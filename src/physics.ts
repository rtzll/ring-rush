import { Surface } from './surface.ts'

export const colors = [
  '#ff3159',
  '#ffe311',
  '#4f47ff',
  '#5fe629',
  '#ff7512',
  '#f421ac',
  '#ffdd00',
  '#176afa',
  '#ff3540',
  '#28ed89',
]
export const pegs = [
  { x: -1.35, base: -0.56, tip: 1.04 },
  { x: 1.35, base: -0.04, tip: 1.56 },
]
export const bottom = -1.58
export const top = 3.32
// The game loop caps a slow frame, then splits it into steps of at most 1/120 s.
export const maxFrame = 0.085
export function advance(tank: Tank, dt: number, lean: number, spin: number, rate: number) {
  const steps = Math.ceil(dt * 120)
  for (let j = 0; j < steps; j++) tank.step((dt * rate) / steps, lean, spin)
}
const positions = [
  [-2.27, 2.38, 0.22, 0.46, -0.48],
  [-0.65, 2.71, -0.13, 1.03, 0.22],
  [1.31, 2.48, 0.06, 0.34, 0.65],
  [2.51, 1.65, -0.15, 0.88, -0.43],
  [-0.16, 1.49, 0.14, 0.53, 0.45],
  [-2.55, 0.61, -0.1, 1.08, 0.32],
  [0.18, 0.17, 0.23, 0.66, -0.41],
  [2.43, -0.49, 0.09, 0.43, 0.48],
  [-0.4, -1.05, -0.27, 0.91, 0.26],
  [-2.12, -0.97, 0.2, 0.39, -0.45],
]
const clamp = (v: number, l: number, h: number) => Math.max(l, Math.min(h, v))
export type Ring = {
  x: number
  y: number
  z: number
  angle: number
  roll: number
  i: number
  vx: number
  vy: number
  vz: number
  spin: number
  peg: number | null
  landed: boolean
  flutter: number
  phase: number
  rest: number
}
export type Impact = 'land' | 'surface' | 'wall' | 'floor' | 'ring'
export class Tank {
  readonly water = new Surface()
  rings: Ring[] = []
  counts = [0, 0]
  time = 0
  playing = false
  score = 0
  jets = [0, 0]
  swirl = 0
  constructor(
    private readonly onScore: (score: number, index: number, ring: Ring) => void = () => {},
    private readonly onImpact: (kind: Impact, ring: Ring, force: number) => void = () => {},
    private readonly random: () => number = Math.random,
  ) {
    this.reset()
  }
  reset() {
    this.water.reset()
    this.rings = positions.map(([x, y, z, angle, roll], i) => ({
      x,
      y,
      z,
      angle,
      roll,
      i,
      vx: 0,
      vy: 0,
      vz: 0,
      spin: 0,
      peg: null,
      rest: 0,
      landed: false,
      flutter: 0,
      phase: i * 2.35,
    }))
    this.counts = [0, 0]
    this.time = 0
    this.playing = false
    this.score = 0
    this.jets = [0, 0]
    this.swirl = 0
  }
  pump(side: number) {
    if (this.score === this.rings.length) return
    this.playing = true
    this.jets[side] = 1
    const dir = side ? -1 : 1
    const rand = () => this.random() - 0.5
    this.water.disturb(-dir * 1.94, 1.35)
    for (const r of this.rings) {
      if (r.peg !== null) continue
      const d = Math.abs(r.x + dir * 1.94)
      const lift = Math.exp((-d * d) / 5.95)
      const low = clamp((1.1 - r.y) / 2.5, 0, 1)
      const power = lift * (0.74 + 0.26 * low) + 0.08
      r.vy = Math.min(9.5, Math.max(-1, r.vy) + power * (6.9 + rand() * 2.2))
      r.vx += dir * (0.91 + lift * 0.1 + 1.49 * Math.exp((-r.x * r.x) / 1.25)) + rand() * 1.7 * lift
      r.vz += rand() * 2 * power
      r.spin += (rand() * 12 + dir * 2.1) * power
    }
  }
  step(dt: number, tilt = 0, spin = 0) {
    this.time += dt
    const t = this.time
    // A flick of the case displaces water and leaves a decaying swirl.
    const delta = spin - this.swirl
    this.swirl += delta * (1 - Math.exp(-dt * 3.4))
    if (Math.abs(delta) > 0.1) {
      this.water.disturb(2.6, dt * delta * 0.82)
      this.water.disturb(-2.6, -dt * delta * 0.82)
    }
    this.water.step(dt, t, tilt * 0.113)
    if (!this.playing) {
      this.rings.forEach((r, i) => {
        const [x, y, z, a, b] = positions[i]
        r.x = x + 0.068 * Math.sin(t * 0.85 + i) + 0.022 * this.swirl * Math.sin(i + t * 2)
        r.y = y + 0.105 * Math.sin(t * 1.24 + r.phase) + 0.014 * this.swirl * Math.cos(i + t * 3)
        r.z = z + 0.04 * Math.cos(t + i)
        r.angle = a + 0.16 * Math.sin(0.82 * t + i) + 0.08 * this.swirl
        r.roll = b + 0.14 * Math.cos(0.92 * t + i)
      })
      return
    }
    const drag = Math.exp(-dt * 1.62)
    for (const r of this.rings) {
      if (r.peg !== null) {
        const p = pegs[r.peg]
        r.x += (p.x - r.x) * (1 - Math.exp(-dt * 12))
        r.z *= Math.exp(-dt * 12)
        r.vy -= dt * (10.5 + 2.2 * r.vy)
        r.y += dt * r.vy
        if (r.y < r.rest) {
          r.y = r.rest
          if (!r.landed) {
            this.onImpact('land', r, Math.abs(r.vy))
            r.landed = true
          }
          r.vy *= -0.24
        }
        r.angle *= Math.exp(-dt * 12)
        r.roll *= Math.exp(-dt * 12)
        continue
      }
      const phase = t * 2 + r.phase
      let ax = delta * r.z * 0.51 + tilt * 7 + 0.8 * Math.sin(phase) + 0.42 * Math.sin(3 * r.y - t)
      let ay = -3.48 + 0.38 * Math.cos(phase)
      for (let j = 0; j < 2; j++) {
        const dir = j ? -1 : 1
        const dx = r.x + dir * 1.94
        const plume = this.jets[j] * Math.exp((-dx * dx) / 3.3)
        ay += plume * 19
        ax += plume * (dir * 1.95 + dx * 2.9)
      }
      // A weak return current keeps a ring in reach of one of the nozzles.
      if (r.y < -0.9) ax += ((r.x < 0 ? -1.88 : 1.88) - r.x) * 2.6
      // Flat rings meet more resistance. Edge-on rings slice through the jet.
      const area = Math.abs(Math.cos(r.angle) * Math.cos(r.roll))
      const rising = r.vy > 0
      const resistance = (area - 0.68) * (rising ? 0.45 : 0.76)
      r.vy = (r.vy + ay * dt) * drag * Math.exp(-dt * resistance)
      ax += 0.61 * Math.sin(2 * r.roll) * Math.min(2, Math.abs(r.vy))
      if (!rising && r.y > -0.86) ax += 0.32 * Math.sin(phase * 1.6)
      r.vx = (r.vx + ax * dt) * drag
      r.vz = (r.vz + (0.28 * delta * r.x + 0.88 * Math.sin(phase * 0.75) - 3.4 * r.z) * dt) * drag
      r.spin *= Math.exp(-dt * 1.92)
      r.angle += r.spin * dt
      const falling = r.vy < 0
      const target = (falling ? 0.28 : 0.65) + 0.27 * Math.sin(phase * 1.25)
      r.angle += Math.sin((target - r.angle) * 2) * dt * (falling ? 1.52 : 0.6)
      const pitch = 0.43 * Math.sin(phase * 0.87) + 0.24 * r.vx + 0.17 * Math.sin(r.angle * 2)
      r.flutter += ((pitch - r.roll) * 24 - 5.8 * r.flutter) * dt
      r.roll += r.flutter * dt
      const prev = r.y
      r.x += r.vx * dt
      r.y += r.vy * dt
      r.z += r.vz * dt
      // The shallow tank funnels descending rings into the plane of the posts.
      for (let k = 0; k < 2; k++) {
        const p = pegs[k],
          dx = r.x - p.x,
          h = r.y - p.tip
        if (falling && h < 0.8 && h > -0.08 && Math.abs(dx) < 0.63) {
          r.z *= Math.exp(-dt * 6)
          r.vx -= dx * dt * 6
          r.angle -= Math.sin(r.angle * 2) * dt * 3
          r.roll *= Math.exp(-dt * 4)
          if (prev >= p.tip && h <= 0 && Math.hypot(dx, r.z) < 0.315) {
            r.peg = k
            r.angle -= Math.round(r.angle / Math.PI) * Math.PI
            r.rest = p.base + 0.16 + 0.148 * this.counts[k]++
            this.onScore(++this.score, k, r)
            break
          }
        }
        if (h < -0.06 && r.y > p.base - 0.12 && Math.abs(dx) < 0.4 && Math.abs(r.z) < 0.32) {
          // Deflect an ascending ring past the shaft.
          r.vx += Math.sign(dx || 1) * 20 * dt
          r.vz += Math.sign(r.z || 1) * 7 * dt
        }
      }
      if (r.peg !== null) continue
      if (Math.abs(r.x) > 2.94) {
        r.x = Math.sign(r.x) * 2.94
        if (Math.abs(r.vx) > 1.25) this.onImpact('wall', r, Math.abs(r.vx))
        r.vx *= -0.52
        r.spin += r.vx
      }
      if (Math.abs(r.z) > 0.43) {
        r.z = Math.sign(r.z) * 0.43
        r.vz *= -0.55
      }
      const radius = 0.07 + 0.3 * Math.hypot(Math.sin(r.angle), Math.sin(r.roll) * Math.cos(r.angle))
      const floor = bottom + 0.18 * clamp((0.69 - Math.abs(Math.abs(r.x) - 1.94)) * 3.5, 0, 1)
      if (r.y < floor + radius) {
        r.y = floor + radius
        if (r.vy < -1.15) this.onImpact('floor', r, -r.vy)
        r.vy = Math.abs(r.vy) * 0.32
        r.spin *= 0.87
        r.angle -= Math.sin(2 * r.angle) * dt * 2
        r.roll *= Math.exp(-dt * 3)
      }
      const ceiling = top + this.water.at(r.x)
      if (r.y > ceiling - radius) {
        r.y = ceiling - radius
        if (r.vy > 0.65) {
          this.water.disturb(r.x, Math.min(1.7, r.vy * 0.5))
          this.onImpact('surface', r, r.vy)
        }
        r.vy = -Math.abs(r.vy) * 0.29
        r.spin *= 0.55
      }
    }
    // Soft ellipsoids approximate tumbling hoops without locking them together.
    for (const a of this.rings)
      for (const b of this.rings) {
        if (a.i >= b.i || a.peg !== null || b.peg !== null) continue
        let x = a.x - b.x,
          y = (a.y - b.y) * 1.62,
          z = a.z - b.z
        const d = Math.hypot(x, y, z) || 0.001
        if (d > 0.68) continue
        const f = (0.68 - d) / d
        const speed = (x * (a.vx - b.vx) + y * (a.vy - b.vy) + z * (a.vz - b.vz)) / d
        const impulse = (Math.max(0, -speed) * 0.51) / d
        if (speed < -2.3) {
          a.spin += 0.58 * y * speed
          b.spin -= 0.58 * y * speed
          this.onImpact('ring', a, -speed)
        }
        const factor = Math.min(0.38, dt * 22) * f
        a.x += x * factor
        b.x -= x * factor
        a.y += y * factor * 0.6
        b.y -= y * factor * 0.6
        a.z += z * factor
        b.z -= z * factor
        a.vx += x * impulse
        b.vx -= x * impulse
        a.vy += y * impulse
        b.vy -= y * impulse
        a.vz += z * impulse
        b.vz -= z * impulse
      }
    this.jets[0] *= Math.exp(-4.3 * dt)
    this.jets[1] *= Math.exp(-4.3 * dt)
  }
}
