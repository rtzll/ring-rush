import * as T from 'three'
import { paint } from './art.ts'
import { pegs } from './physics.ts'

const ivory = 0xfffeea,
  gold = 0xffd12a
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const random = (lo: number, hi: number) => lo + (hi - lo) * Math.random()

function label(text: string) {
  return paint(512, 256, (c) => {
    c.translate(256, 126)
    c.transform(1, 0, -0.08, 1, 0, 0)
    c.font = '164px Titan'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.lineJoin = 'round'
    c.strokeStyle = '#19234d'
    c.lineWidth = 28
    c.strokeText(text, 0, 10, 448)
    c.strokeText(text, 0, 0, 448)
    c.fillStyle = text === '+1' ? '#fffae7' : '#ffdb34'
    c.fillText(text, 0, 0, 448)
  })
}

export function effects(toy: T.Group) {
  const sprite = new T.PlaneGeometry(1, 1)
  const ripple = new T.RingGeometry(0.94, 1, 64)
  const sparkle = paint(96, 96, (c) => {
    c.fillStyle = 'white'
    c.translate(48, 48)
    c.beginPath()
    c.moveTo(0, -48)
    for (let i = 0; i < 4; i++) {
      c.quadraticCurveTo(6, -6, 48, 0)
      c.rotate(Math.PI / 2)
    }
    c.fill()
  })
  const numbers = new Map<string, T.Texture>()
  // Pool the short-lived meshes so holding the pumps doesn't allocate GPU assets.
  type Particle = T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>
  const pool: Particle[] = []
  let next = 0
  function add(
    shape: T.BufferGeometry,
    x: number,
    y: number,
    z: number,
    color: number,
    duration: number,
    animate: (mesh: Particle, progress: number) => void,
    map: T.Texture | null = null,
  ) {
    const index = next++ % 116
    if (!pool[index]) {
      const material = new T.MeshBasicMaterial({ transparent: true, side: T.DoubleSide, depthWrite: false })
      material.forceSinglePass = true
      const mesh = new T.Mesh(shape, material)
      mesh.renderOrder = 6
      toy.add(mesh)
      pool[index] = mesh
    }
    const mesh = pool[index]
    mesh.geometry = shape
    mesh.position.set(x, y, z)
    mesh.rotation.set(0, 0, 0)
    mesh.scale.setScalar(1)
    mesh.material.color.setHex(color)
    mesh.material.opacity = 1
    if (!!mesh.material.map !== !!map) mesh.material.needsUpdate = true
    mesh.material.map = map
    mesh.userData = { age: 0, duration, animate }
    mesh.visible = true
    return mesh
  }
  function wave(x: number, y: number, z: number, radius: number, up: number, color = ivory) {
    if (reduced.matches) return
    const o = add(ripple, x, y, z, color, 0.38, (o, p) => {
      o.position.y = y + up * p
      o.scale.setScalar(0.23 + radius * (1 - (1 - p) ** 3))
      o.material.opacity = 0.8 * (1 - p) ** 2
    })
    o.rotation.x = -Math.PI * 0.5
  }
  function stars(x: number, y: number, n: number, radius: number, winning = false) {
    if (reduced.matches) return
    for (let i = 0; i < n; i++) {
      const a = (i * Math.PI * 2) / n + random(-0.17, 0.17)
      const dx = Math.cos(a) * radius * random(0.68, 1.08)
      const dy = Math.sin(a) * radius * random(0.68, 1.08)
      const size = random(0.09, 0.24) * (winning ? 1.38 : 1)
      const life = random(0.35, 0.68) * (winning ? 1.7 : 1)
      add(
        sprite,
        x,
        y,
        0.69,
        i % 3 === 0 ? gold : ivory,
        life,
        (o, p) => {
          const travel = 1 - (1 - p) ** 3
          o.position.x = x + dx * travel
          o.position.y = y + dy * travel - 0.38 * p * p
          o.scale.setScalar(size * Math.sin(Math.PI * (0.09 + 0.91 * p)))
          o.rotation.z = 0.45 * Math.sin(a + p * 4)
          o.material.opacity = Math.min(1, 3 * (1 - p))
        },
        sparkle,
      )
    }
  }
  const labels: (Particle | null)[] = [null, null]
  function caught(side: number, chain: number, win: boolean) {
    const { x, tip } = pegs[side]
    const text = chain === 1 ? '+1' : '×' + chain
    if (!numbers.has(text)) numbers.set(text, label(text))
    const last = labels[side]
    if (last?.visible && last.userData.label) last.visible = false
    const o = add(
      sprite,
      x,
      tip + 0.45,
      0.82,
      0xffffff,
      0.78,
      (o, p) => {
        const bump = reduced.matches ? 1 : 1 - 0.26 * Math.cos(p * 21) * Math.exp(-p * 6)
        const h = (chain > 1 ? 0.77 : 0.63) * bump
        o.scale.set(2 * h, h, 1)
        o.position.y = tip + 0.38 + (reduced.matches ? 0 : 0.64 * (1 - (1 - p) ** 2))
        o.material.opacity = Math.min(1, (1 - p) * 4)
        o.rotation.z = side ? -0.09 : 0.09
      },
      numbers.get(text),
    )
    o.renderOrder = 10
    o.userData.label = true
    labels[side] = o
    wave(x, tip, 0.01, 0.58, 0.29)
    stars(x, tip, chain > 1 ? 14 : 9, 0.96)
    if (win) {
      for (const post of pegs) stars(post.x, post.base + 0.91, 26, 1.72, true)
    }
  }
  function update(dt: number) {
    for (const o of pool)
      if (o.visible) {
        const d = o.userData
        d.age += dt
        if (d.age >= d.duration) o.visible = false
        else d.animate(o, d.age / d.duration)
      }
  }
  return { wave, caught, update, reset: () => pool.forEach((o) => (o.visible = false)) }
}
