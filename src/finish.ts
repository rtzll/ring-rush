import * as T from 'three'
import { paint, star, logo } from './art.ts'

const ink = '#19234d'
const cream = '#fffae7'
const yellow = '#ffdd43'

export function headline() {
  return paint(1536, 390, (c) => {
    c.translate(768, 194)
    c.save()
    c.rotate(-0.048)
    c.transform(1, 0, -0.12, 1, 0, 0)
    c.lineJoin = 'round'
    c.font = '202px Titan'
    c.wordSpacing = '12px'
    const left = c.measureText('All ').width
    const x = -c.measureText('All caught!').width / 2
    c.strokeStyle = ink
    c.lineWidth = 44
    c.strokeText('All caught!', x - 5, 78)
    c.strokeText('All caught!', x, 61)
    c.fillStyle = cream
    c.fillText('All ', x, 61)
    c.fillStyle = yellow
    c.fillText('caught!', x + left, 61)
    c.restore()
    star(c, -664, 18, 60, cream)
    star(c, -612, -74, 32, yellow)
    star(c, 644, -42, 66, cream)
    star(c, 698, 38, 33, yellow)
  })
}

export function timePrint(time: string, tint: string) {
  return paint(896, 232, (c) => {
    c.font = '174px Titan'
    c.textAlign = 'center'
    c.fillStyle = tint
    c.fillText(time, 448, 182, 806)
  })
}

export function details(best: string, streak: number, tint: string) {
  return paint(1440, 160, (c) => {
    c.translate(720, 80)
    c.font = '800 79px GoogleSans'
    c.fillStyle = tint
    c.textBaseline = 'middle'
    const text = streak > 1 ? 'Best streak  ×' + streak : ''
    const width = c.measureText(best).width
    const x = -(width + 114 + (text ? c.measureText(text).width + 153 : 0)) / 2
    c.fillText(best, x + 114, 3)
    if (text) {
      c.beginPath()
      c.arc(x + width + 190, 0, 10, 0, Math.PI * 2)
      c.fill()
      c.fillText(text, x + width + 267, 3)
    }
    // Trophy on the lower rim of the tank
    c.translate(x + 43, -2)
    c.strokeStyle = tint
    c.lineWidth = 9
    c.lineJoin = c.lineCap = 'round'
    c.stroke(new Path2D('M-25 -27H-42Q-41 0 -18 1 M25 -27H42Q41 0 18 1 M0 14V35 M-16 35H16'))
    const cup = new Path2D('M-26 -34H26 Q26 14 0 14 Q-26 14 -26 -34 Z')
    c.fillStyle = yellow
    c.fill(cup)
    c.stroke(cup)
  })
}

export function replayPrint() {
  return paint(256, 256, (c) => {
    c.strokeStyle = '#e53418'
    c.lineJoin = c.lineCap = 'round'
    c.lineWidth = 21
    c.beginPath()
    c.arc(128, 130, 69, 2.77, -2.61, true)
    c.stroke()
    c.stroke(new Path2D('M64 45V98H116'))
  })
}

// The result is printed on the toy. Keep the rings and their actual distribution
// visible through the glass, and re-use the two physical plungers for replay.
export function finish(
  toy: T.Group,
  brand: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>,
  print: T.MeshBasicMaterial,
) {
  const normal = brand.material.map,
    chevrons = print.map
  const replay = logo('Play', 'again')
  const arrows = replayPrint()
  const pieces = new T.Group()
  toy.add(pieces)
  pieces.visible = false
  function decal(w: number, h: number, y: number, map: T.Texture | null) {
    const material = new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false })
    const part = new T.Mesh(new T.PlaneGeometry(w, h), material)
    part.position.set(0, y, 0.93)
    part.renderOrder = 12
    pieces.add(part)
    return part
  }
  const title = decal(6.26, 1.59, 2.68, headline())
  const clock = decal(2.94, 0.76, 1.66, null)
  const stats = decal(5.5, 0.61, -0.895, null)
  let age = 0
  const decals = [title, clock, stats]
  let result: { time: string; best: string; streak: number },
    night = false
  function redraw() {
    const tint = night ? cream : ink
    const { time, best, streak } = result
    clock.material.map?.dispose()
    stats.material.map?.dispose()
    clock.material.map = timePrint(time, tint)
    stats.material.map = details(best, streak, tint)
  }
  function show(time: string, best: string, streak: number) {
    result = { time, best, streak }
    redraw()
    age = 0
    pieces.visible = true
    brand.material.map = replay
    print.map = arrows
  }
  function hide() {
    pieces.visible = false
    brand.material.map = normal
    print.map = chevrons
  }
  function step(dt: number, reduced: boolean, dark: boolean) {
    if (!pieces.visible) return
    if (night !== dark) {
      night = dark
      redraw()
    }
    age += dt
    decals.forEach((part, i) => {
      const p = reduced ? 1 : T.MathUtils.clamp((age - 0.075 * i) / 0.3, 0, 1)
      part.material.opacity = Math.min(1, p * 3)
      part.scale.setScalar(1 - 0.14 * (1 - p) ** 2 * Math.cos(p * Math.PI * 1.6))
    })
  }
  // Textures swapped out of the scene at teardown time.
  function dispose() {
    for (const map of [normal, chevrons, replay, arrows]) map?.dispose()
  }
  return { show, hide, step, dispose }
}
