// The narrow tank lets us solve a single strip across the water surface.
// Fixed ends reflect pressure waves. Substeps keep the wave speed frame independent.
export class Surface {
  readonly y = new Float32Array(81)
  readonly v = new Float32Array(81)
  readonly samples = new Uint8Array(81)
  constructor() {
    this.reset()
  }
  reset() {
    this.y.fill(0)
    this.v.fill(0)
    this.samples.fill(128)
  }
  disturb(x: number, power: number) {
    const center = 40 + (x * 40) / 3.31
    for (let i = 0; i < 81; i++) {
      const d = (i - center) / 4
      this.v[i] += power * (1 - d * d) * Math.exp(-0.5 * d * d)
    }
  }
  step(dt: number, t: number, tilt: number) {
    const { v, y } = this
    const n = Math.ceil(dt * 120)
    const h = dt / n
    for (let j = 0; j < n; j++) {
      for (let i = 0; i <= 80; i++) {
        const slope = (i === 0 ? y[0] : y[i - 1]) + (i === 80 ? y[80] : y[i + 1]) - 2 * y[i]
        const target = tilt * 0.55 * (i - 40) * 0.083
        v[i] += h * (2500 * slope + 61 * (target - y[i]) - 4.6 * v[i])
      }
      for (let i = 0; i <= 80; i++) {
        y[i] = Math.max(-0.26, Math.min(0.185, y[i] + v[i] * h))
      }
    }
    for (let i = 0; i <= 80; i++) {
      const x = (i - 40) * 0.083
      this.samples[i] = Math.round(
        128 + 360 * (y[i] + 0.024 * Math.sin(t * 1.56 + x * 2) + 0.012 * Math.cos(t * 2.29 + x * 4)),
      )
    }
  }
  at(x: number) {
    return (this.samples[Math.max(0, Math.min(80, Math.round(40 + (x * 40) / 3.31)))] - 128) / 360
  }
}
