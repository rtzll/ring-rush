import * as T from 'three'
import { paint, star } from './art.ts'

const circle = 2 * Math.PI
const clamp = T.MathUtils.clamp
export class Turntable {
  yaw = 0
  speed = 0
  goal = 0
  pitch = 0
  pitchGoal = 0
  held = false
  private width = 1
  private anchor = { yaw: 0, x: 0, y: 0 }
  grab(x: number, y: number, width: number) {
    this.held = true
    this.width = Math.min(width * 0.78, 510)
    this.anchor = { yaw: this.yaw, x, y }
    this.goal = this.yaw
    this.speed = 0
  }
  move(x: number, y: number) {
    if (!this.held) return
    this.goal = this.anchor.yaw + ((x - this.anchor.x) * circle) / this.width
    this.pitchGoal = clamp(((y - this.anchor.y) * 1.5) / this.width, -0.19, 0.33)
  }
  drop(reduce = false) {
    if (!this.held) return
    this.held = false
    this.pitchGoal = 0
    const momentum = reduce ? 0 : clamp(this.speed * 0.17, -3.9, 3.9)
    this.goal = Math.round((this.goal + momentum) / circle) * circle
  }
  spin() {
    if (!this.held) this.goal = Math.round(this.yaw / circle) * circle + circle
  }
  step(dt: number, reduce: boolean) {
    if (reduce && !this.held) {
      this.yaw = this.goal
      this.pitch = this.speed = 0
    }
    const n = Math.ceil(dt * 120)
    for (let i = 0; i < n; i++) {
      const h = dt / n
      const k = this.held ? 32 : 6.4
      this.speed += (k * k * (this.goal - this.yaw) - 1.78 * k * this.speed) * h
      this.speed = clamp(this.speed, -17, 17)
      this.yaw += this.speed * h
      this.pitch += (this.pitchGoal - this.pitch) * (1 - Math.exp(-h * 12))
    }
    if (!this.held && Math.abs(this.goal - this.yaw) < 0.001 && Math.abs(this.speed) < 0.01) {
      this.yaw = this.goal = this.speed = 0
    }
  }
}

export function nameplate() {
  return paint(1200, 395, (c) => {
    c.fillStyle = '#ffedbd'
    c.beginPath()
    c.roundRect(0, 0, 1200, 395, 52)
    c.fill()
    c.fillStyle = '#182449'
    c.beginPath()
    c.roundRect(16, 16, 1168, 363, 39)
    c.fill()
    c.fillStyle = '#ffedbd'
    c.font = 'italic 139px Titan'
    c.fillText('Ring Rush', 70, 184, 772)
    c.font = '800 44px GoogleSans'
    c.letterSpacing = '7px'
    c.fillText('WATER RING TOSS', 82, 277)
    c.letterSpacing = '0px'
    c.fillStyle = '#ffce39'
    c.fillText('RR–01', 642, 277)
    c.strokeStyle = '#ffedbd'
    c.lineWidth = 4
    c.strokeRect(84, 321, 710, 2)
    c.save()
    c.translate(980, 198)
    c.rotate(-0.43)
    c.lineWidth = 29
    for (const [i, tint] of ['#ff4a39', '#ffce39', '#25dece'].entries()) {
      c.beginPath()
      c.strokeStyle = tint
      c.ellipse(0, (i - 1) * 65, 102, 41, 0, 0, Math.PI * 2)
      c.stroke()
    }
    c.restore()
    star(c, 901, 78, 27, '#fff6dc')
    star(c, 1092, 276, 24, '#fff6dc')
  })
}

type CabinetParts = {
  box: (w: number, h: number, d: number, r: number, m: T.Material, x: number, y: number, z: number) => T.Mesh
  cyl: (r: number, h: number, m: T.Material, x: number, y: number, z: number) => T.Mesh
  plane: (w: number, h: number, m: T.Material, x: number, y: number, z: number) => T.Mesh
  stamp: (map: T.Texture) => T.Material
  red: T.Material
  trim: T.Material
  groove: T.Material
  chrome: T.Material
}
export function cabinet({ box, cyl, plane, stamp, red, trim, groove, chrome }: CabinetParts) {
  // Raised back panel, ribs, and recessed cross-head fasteners.
  box(6.76, 1.52, 0.092, 0.044, trim, 0, -2.75, -1.39)
  box(6.68, 1.45, 0.102, 0.049, red, 0, -2.75, -1.4)
  plane(3.43, 1.13, stamp(nameplate()), 0, -2.75, -1.457).rotation.y = Math.PI
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const x = s * (2.02 + 0.135 * i)
      box(0.068, 0.78, 0.045, 0.02, trim, x, -2.75, -1.46)
      box(0.038, 0.72, 0.027, 0.012, groove, x, -2.75, -1.478)
    }
    for (const y of [-3.23, -2.27]) {
      const x = 3.04 * s
      cyl(0.132, 0.043, groove, x, y, -1.46).rotation.x = Math.PI / 2
      cyl(0.104, 0.052, chrome, x, y, -1.474).rotation.x = Math.PI / 2
      for (const d of [0, Math.PI / 2])
        box(0.029, 0.151, 0.02, 0.009, groove, x, y, -1.5).rotation.z = d + 0.36 * s
    }
  }
}
