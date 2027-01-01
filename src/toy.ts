import { fitToy } from './graphics.ts'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { pegs, colors, type Tank, type Impact, type Ring } from './physics.ts'
import * as art from './art.ts'

import { finish } from './finish.ts'
import { effects } from './effects.ts'
import { bake } from './bake.ts'
import { optics, plankton, wetPlastic, spill } from './optics.ts'
import { cabinet, Turntable } from './turntable.ts'

export function createToy(
  canvas: HTMLCanvasElement,
  targets: HTMLButtonElement[],
  replay: HTMLButtonElement,
  context?: WebGL2RenderingContext,
) {
  const renderer = new T.WebGLRenderer({
    canvas,
    context,
    antialias: context?.getContextAttributes()?.antialias ?? true,
    alpha: true,
    powerPreference: 'high-performance',
  })
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(24, 1, 0.1, 80)
  camera.position.set(0, 4.76, 25)
  camera.lookAt(0, 0.02, 0)
  let studio = art.studio(renderer)
  scene.environment = studio.texture
  scene.environmentIntensity = 0.62
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const heights = new T.DataTexture(new Uint8Array(81), 81, 1, T.RedFormat)
  heights.minFilter = heights.magFilter = T.LinearFilter
  const glass = optics(renderer, heights)
  const { uniforms } = glass
  const turn = new Turntable()
  const plastic = (color: T.ColorRepresentation, roughness = 0.26, metalness = 0) =>
    new T.MeshStandardMaterial({ color, roughness, metalness })
  const red = plastic(0xea2316, 0.225)
  const lip = plastic(0xfa321d, 0.21)
  const trim = plastic(0xb81009, 0.31)
  const groove = plastic(0x730d08)
  const white = plastic(0xfff5dc, 0.245)
  const blue = plastic(0x088bb8, 0.22, 0.19)
  const pearl = plastic(0xc3f5ff, 0.17, 0.16)
  const chrome = plastic(0xe4f6ff, 0.2, 0.6)
  const group = (parent: T.Object3D, x = 0, y = 0, z = 0) => {
    const g = new T.Group()
    parent.add(g)
    g.position.set(x, y, z)
    return g
  }
  const toy = group(scene)
  const fx = effects(toy)
  // Motionless plastic is merged below. The rear panel only shows once the case turns.
  const fixed = group(toy),
    rear = group(toy)
  const mesh = <M extends T.Material>(
    g: T.BufferGeometry,
    m: M,
    x: number,
    y: number,
    z: number,
    parent: T.Object3D = toy,
  ) => {
    const o = new T.Mesh(g, m)
    parent.add(o)
    o.position.set(x, y, z)
    return o
  }
  const box = <M extends T.Material>(
    w: number,
    h: number,
    d: number,
    r: number,
    m: M,
    x: number,
    y: number,
    z: number,
    parent?: T.Object3D,
    segments = r >= 0.25 ? 4 : r >= 0.1 ? 3 : r >= 0.03 ? 2 : 1,
  ) => mesh(new RoundedBoxGeometry(w, h, d, segments, r), m, x, y, z, parent)
  const cyl = <M extends T.Material>(
    r: number,
    h: number,
    m: M,
    x: number,
    y: number,
    z: number,
    parent?: T.Object3D,
  ) => mesh(new T.CylinderGeometry(r, r, h, r >= 0.3 ? 64 : r >= 0.15 ? 48 : 32), m, x, y, z, parent)
  const ball = <M extends T.Material>(r: number, m: M, x: number, y: number, z: number, parent?: T.Object3D) =>
    mesh(new T.SphereGeometry(r, 32, 16), m, x, y, z, parent)
  const torus = <M extends T.Material>(
    r: number,
    t: number,
    m: M,
    x: number,
    y: number,
    z: number,
    parent?: T.Object3D,
  ) => mesh(new T.TorusGeometry(r, t, t >= 0.07 ? 14 : 12, 64), m, x, y, z, parent)
  const plane = <M extends T.Material>(
    w: number,
    h: number,
    m: M,
    x: number,
    y: number,
    z: number,
    parent?: T.Object3D,
  ) => mesh(new T.PlaneGeometry(w, h), m, x, y, z, parent)
  const stamp = (map: T.Texture, color = 0xffffff, opacity = 1) =>
    new T.MeshBasicMaterial({ map, color, transparent: true, opacity, depthWrite: false })
  const shade = art.shade()
  const shadow = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    color: number,
    alpha: number,
    parent: T.Object3D = toy,
  ) => plane(w, h, stamp(shade, color, alpha), x, y, z, parent)
  const flatShadow = (...args: Parameters<typeof shadow>) => {
    const s = shadow(...args)
    s.rotation.x = -Math.PI * 0.5
    return s
  }
  const light = (color: number, power: number, x: number, y: number, z: number) => {
    const source = new T.DirectionalLight(color, power)
    source.position.set(x, y, z)
    scene.add(source)
    return source
  }
  const ambientLight = new T.HemisphereLight(0xfff7f2, 0xffd0b1, 1.12)
  scene.add(ambientLight)
  const keyLight = light(0xfff1de, 2.1, -5, 9, 5)
  const rimLight = light(0xe0f3ff, 1.15, 4, 4, -4)
  const fillLight = light(0xffddd0, 0.45, 2, 1, 6)
  spill(scene, uniforms)
  const baseGlow = flatShadow(0, -4.32, 0.08, 14, 9, 0x4437ff, 0, scene)
  baseGlow.material.blending = T.AdditiveBlending
  const haloMaterial = () =>
    new T.SpriteMaterial({ map: shade, transparent: true, blending: T.AdditiveBlending, depthWrite: false })
  function halo(x: number, y: number, z: number, r: number, color: T.ColorRepresentation) {
    const o = new T.Sprite(haloMaterial())
    o.position.set(x, y, z)
    o.material.color.set(color)
    o.scale.setScalar(r)
    o.renderOrder = 5
    toy.add(o)
    return o
  }
  // Soft floor shadows are anchored in the studio, so the toy can rock above them.
  flatShadow(1.45, -4.31, -0.5, 15, 8.5, 0xb85c24, 0.27, scene)
  flatShadow(0.52, -4.3, 0, 10.6, 5.4, 0x842603, 0.38, scene)
  const footShadow = group(scene)
  flatShadow(0, -4.14, 0.28, 10.6, 4.45, 0x681705, 0.42, footShadow)
  for (const x of [-2.4, -1.2, 0, 1.2, 2.4]) flatShadow(x, -4.12, 0.4, 4.1, 3.05, 0x571107, 0.47, footShadow)
  for (const s of [-1, 1]) {
    flatShadow(s * 2.86, -4.12, 0.63, 2.4, 2.45, 0x480d00, 0.72, footShadow)
    box(1.02, 0.244, 2.29, 0.082, groove, s * 2.86, -4.17, 0, fixed)
  }
  box(7.68, 0.37, 2.96, 0.144, red, 0, -3.94, 0, fixed)
  box(7.58, 0.12, 2.84, 0.045, groove, 0, -3.775, 0, fixed)
  const body = box(7.55, 1.99, 2.76, 0.29, red, 0, -2.75, 0, fixed)
  const attr = body.geometry.getAttribute('position')
  for (let i = 0; i < attr.count; i++) {
    const y = attr.getY(i)
    attr.setX(i, attr.getX(i) * (1 - 0.024 * y))
  }
  box(7.01, 0.17, 1.96, 0.08, trim, 0, -1.77, 0, fixed)
  box(6.91, 0.13, 1.89, 0.06, lip, 0, -1.716, 0, fixed)
  cabinet({
    box: (w, h, d, r, m, x, y, z) => box(w, h, d, r, m, x, y, z, rear),
    cyl: (r, h, m, x, y, z) => cyl(r, h, m, x, y, z, rear),
    plane: (w, h, m, x, y, z) => plane(w, h, m, x, y, z, rear),
    stamp,
    red,
    trim,
    groove,
    chrome,
  })
  const logo = plane(3.12, 1.82, stamp(art.logo()), 0, -2.78, 1.392)
  logo.renderOrder = 3
  const pumps: { cap: T.Group; face: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>; light: T.Sprite }[] = []
  const print = stamp(art.pumpPrint())
  const results = finish(toy, logo, print)
  const profile = [
    [0, 0],
    [0.62, 0],
    [0.65, 0.025],
    [0.66, 0.08],
    [0.66, 0.28],
    [0.657, 0.32],
    [0.648, 0.35],
    [0.63, 0.377],
    [0.6, 0.397],
    [0.56, 0.405],
    [0, 0.405],
  ]
  const capGeo = new T.LatheGeometry(
    profile.map((p) => new T.Vector2(...p)),
    96,
  )
  capGeo.rotateX(Math.PI / 2)
  for (const s of [-1, 1]) {
    const x = s * 2.48,
      y = -2.77
    shadow(x + 0.07, y - 0.09, 1.386, 2.41, 2.26, 0x590400, 0.95) // socket contact
    torus(0.788, 0.111, lip, x, y, 1.38, fixed)
    torus(0.729, 0.067, trim, x, y, 1.46, fixed)
    cyl(0.735, 0.11, groove, x, y, 1.449, fixed).rotation.x = Math.PI / 2
    const cap = group(toy, x, y, 1.475)
    const face = mesh(capGeo, white.clone(), 0, 0, 0, cap)
    plane(0.95, 0.95, print, 0, 0, 0.409, cap)
    const light = halo(x, y, 1.42, 2.52, 0xff3316)
    pumps.push({ cap, face, light })
  }
  // Lid and inset mould line
  box(6.94, 0.165, 1.96, 0.079, trim, 0, 3.692, 0, fixed)
  const lid = box(7.09, 0.49, 2.07, 0.188, red, 0, 3.973, 0)
  box(6.98, 0.088, 1.99, 0.042, lip, 0, 3.772, 0, fixed)
  for (let i = -3; i <= 3; i++) box(0.068, 0.035, 0.92, 0.017, trim, i * 0.19, 4.216, 0, fixed)
  for (const s of [-1, 1]) {
    const cap = cyl(0.164, 0.04, trim, s * 2.82, 4.216, 0, fixed)
    cyl(0.116, 0.041, red, cap.position.x, 4.221, 0, fixed)
  }
  // Tank lining, side walls, and acrylic shell
  const tankY = 0.985
  plane(6.7, 5.51, art.water(uniforms), 0, tankY, -0.836)
  plane(6.7, 5.51, art.water(uniforms, 0, true), 0, tankY, 0.836).rotation.y = Math.PI
  plankton(toy, uniforms)
  for (const s of [-1, 1]) {
    const wall = art.water(uniforms, s)
    plane(1.68, 5.51, wall, s * 3.333, tankY, 0).rotation.y = (-s * Math.PI) / 2
    box(0.049, 5.43, 0.045, 0.02, pearl, s * 3.331, 0.98, -0.77, fixed)
  }
  box(6.69, 0.105, 1.7, 0.048, blue, 0, -1.694, 0, fixed)
  const floorMat = wetPlastic(pearl.clone(), uniforms)
  wetPlastic(pearl, uniforms)
  box(6.47, 0.085, 1.55, 0.041, floorMat, 0, -1.66, 0, fixed)
  const shell = box(6.86, 5.64, 1.83, 0.21, art.acrylic(uniforms), 0, tankY, 0, toy, 5)
  shell.renderOrder = 8
  shell.onBeforeRender = glass.capture
  const waterLine = new T.PlaneGeometry(6.62, 1.6, 80, 6)
  waterLine.rotateX(-Math.PI / 2)
  const surface = mesh(
    waterLine,
    new T.MeshBasicMaterial({
      color: 0xc2ffff,
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    }),
    0,
    3.45,
    0,
  )
  const lineGeo = new T.BufferGeometry()
  const linePoints = new Float32Array(81 * 3)
  lineGeo.setAttribute('position', new T.BufferAttribute(linePoints, 3))
  const line = new T.Line(lineGeo, new T.LineBasicMaterial({ color: 0xf2ffff, transparent: true, opacity: 0.93 }))
  surface.add(line)
  const jets: T.Sprite[] = []
  for (const s of [-1, 1]) {
    const x = s * 1.94
    jets.push(halo(x, -1.37, 0.1, 1.22, 0x3eefff))
    flatShadow(x, -1.61, 0.02, 1.62, 1.3, 0x00739b, 0.72)
    cyl(0.4, 0.13, blue, x, -1.586, 0, fixed)
    cyl(0.324, 0.11, chrome, x, -1.529, 0, fixed)
    cyl(0.22, 0.015, blue, x, -1.466, 0, fixed)
    torus(0.27, 0.055, pearl, x, -1.462, 0, fixed).rotation.x = Math.PI / 2
  }
  const postMat = wetPlastic(white.clone(), uniforms)
  const tips: T.MeshStandardMaterial[] = []
  for (const { x, base, tip } of pegs) {
    const tipMat = lip.clone()
    tips.push(tipMat)
    shadow(x + 0.12, base - 0.12, -0.825, 1.5, 1.12, 0x095089, 0.47)
    cyl(0.342, 0.13, blue, x, base - 0.025, -0.69, fixed).rotation.x = Math.PI / 2
    torus(0.272, 0.038, chrome, x, base - 0.025, -0.758, fixed)
    cyl(0.187, 0.042, pearl, x, base - 0.025, -0.767, fixed).rotation.x = Math.PI / 2
    cyl(0.09, 0.052, chrome, x, base - 0.025, -0.771, fixed).rotation.x = Math.PI / 2
    torus(0.28, 0.044, pearl, x, base - 0.025, -0.62, fixed)
    cyl(0.113, 0.72, pearl, x, base - 0.025, -0.345, fixed).rotation.x = Math.PI / 2
    cyl(0.356, 0.1, blue, x, base, 0, fixed)
    torus(0.327, 0.053, pearl, x, base + 0.04, 0, fixed).rotation.x = Math.PI / 2
    cyl(0.318, 0.066, white, x, base + 0.052, 0, fixed)
    cyl(0.103, tip - base - 0.06, postMat, x, (tip + base) / 2, 0, fixed)
    cyl(0.106, 0.055, red, x, tip - 0.22, 0, fixed)
    cyl(0.106, 0.126, tipMat, x, tip - 0.085, 0, fixed)
    ball(0.106, tipMat, x, tip - 0.026, 0, fixed)
  }
  bake(fixed)
  bake(rear)
  const hoopGeo = new T.TorusGeometry(0.304, 0.078, 14, 64)
  const hoops = colors.map((color, _i) => {
    const mat = wetPlastic(plastic(color, 0.157, 0.04), uniforms)
    mat.emissive.set(color).multiplyScalar(0.085)
    const ring = mesh(hoopGeo, mat, 0, 0, 0)
    const back = shadow(0, 0, -0.82, 0.97, 0.72, 0x00579e, 0.21)
    const floor = flatShadow(0, -1.61, 0, 1.2, 0.9, 0x044b79, 0.33)
    const bloom = halo(0, 0, 0, 1.7, color)
    return { ring, back, floor, flash: 0, bloom }
  })
  type Bubble = T.Object3D & { userData: { size: number; speed: number; drift: number } }
  const bubbles: Bubble[] = []
  const bubbleMat = stamp(art.bubble())
  const geo = new T.PlaneGeometry(1, 1)
  const foam = new T.InstancedMesh(geo, bubbleMat, 160)
  foam.renderOrder = 4
  foam.frustumCulled = false
  foam.instanceMatrix.setUsage(T.DynamicDrawUsage)
  toy.add(foam)
  for (let i = 0; i < 160; i++) {
    const b = new T.Object3D() as Bubble
    b.visible = false
    bubbles.push(b)
  }
  let next = 0
  function spawn(x: number, y: number, z: number, size: number, speed: number, drift: number) {
    const b = bubbles[next++ % bubbles.length]
    b.position.set(x, y, z)
    b.visible = true
    b.userData = { size, speed, drift }
    b.scale.setScalar(size)
  }
  function ambient(y: number) {
    spawn(
      Math.random() * 6.41 - 3.205,
      y,
      Math.random() * 1.5 - 0.75,
      0.025 + 0.146 * Math.random() ** 3,
      0.09 + Math.random() * 0.38,
      0,
    )
  }
  function burst(x: number, y: number, n = 24) {
    for (let i = 0; i < n; i++)
      spawn(
        x + Math.random() * 0.42 - 0.21,
        y + Math.random() * 0.33,
        Math.random() * 0.68 - 0.34,
        0.052 + Math.random() ** 2 * 0.18,
        1.7 + Math.random() * 3,
        (Math.random() - 0.5) * 1.6,
      )
  }

  const flashes = [0, 0]
  const stroke = [0, 0],
    speed = [0, 0]
  const wake = [0, 0]
  let rock = 0,
    rockSpeed = 0
  function pump(side: number) {
    const x = side ? 1.94 : -1.94
    rockSpeed += (side ? 1 : -1) * 0.52
    wake[side] = 0.235
    if (!reduced.matches) glass.ripple(x, -1.34, 0.88)
    speed[side] = 10
    burst(x, -1.37, 19)
    fx.wave(x, -1.33, 0, 0.49, 0.59)
  }
  function catchRing(side: number, r: Ring, chain: number, win: boolean) {
    flashes[side] = 1
    if (!reduced.matches) glass.ripple(pegs[side].x, pegs[side].tip, 0.7)
    hoops[r.i].flash = 1
    fx.caught(side, chain, win)
    burst(pegs[side].x, pegs[side].tip, 12)
  }
  function impact(kind: Impact, r: Ring, force: number) {
    if (kind === 'land') {
      fx.wave(r.x, r.rest, 0, 0.38, 0.13, 0xffef99)
      hoops[r.i].flash = 0.54
      burst(r.x, r.rest, 6)
    } else if (kind === 'surface') {
      fx.wave(r.x, 3.36, 0, 0.41, 0)
    } else if (force > 1.65) {
      for (let j = 0; j < 4; j++)
        spawn(r.x, r.y, r.z, 0.04 + 0.06 * Math.random(), 0.64 + Math.random(), Math.random() - 0.5)
    }
  }
  reset()
  let width = 1,
    height = 1,
    scale = 1
  function resize() {
    // Hidden frames and some in-app browsers briefly report an empty viewport.
    if (!innerWidth || !innerHeight) return
    width = innerWidth
    height = innerHeight
    scale = fitToy(width, height, targets, replay)
    camera.fov = (2 * Math.atan(height / (2 * scale * 25.45)) * 180) / Math.PI
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(2, devicePixelRatio, Math.sqrt(4e6 / (width * height))))
    renderer.setSize(width, height, false)
    glass.resize(scale)
  }
  resize()
  window.addEventListener('resize', resize)
  // Three.js restores its own state. Render targets need rebuilding here; release
  // them while the context is lost so stale handles are never deleted later.
  function contextLost(event: Event) {
    event.preventDefault()
    studio.dispose()
    glass.release()
  }
  function contextRestored() {
    studio = art.studio(renderer)
    scene.environment = studio.texture
    glass.resize(scale)
  }
  canvas.addEventListener('webglcontextlost', contextLost)
  canvas.addEventListener('webglcontextrestored', contextRestored)
  function dispose() {
    window.removeEventListener('resize', resize)
    canvas.removeEventListener('webglcontextlost', contextLost)
    canvas.removeEventListener('webglcontextrestored', contextRestored)
    scene.traverse((o) => {
      if (!(o instanceof T.Mesh || o instanceof T.Line || o instanceof T.Points || o instanceof T.Sprite)) return
      o.geometry.dispose()
      for (const material of [o.material].flat() as (T.Material & { map?: T.Texture | null })[]) {
        material.map?.dispose()
        material.dispose()
      }
    })
    foam.dispose()
    for (const asset of [fx, results, studio, heights]) asset.dispose()
    glass.release()
    renderer.dispose()
  }
  const pos = new T.Vector3()
  const caster = new T.Raycaster()
  const point = new T.Vector2()
  function pick(x: number, y: number, tap = false) {
    point.set((x * 2) / width - 1, 1 - (2 * y) / height)
    caster.setFromCamera(point, camera)
    if (caster.intersectObject(lid, false).length) return true
    if (tap && !reduced.matches) {
      const hit = caster.intersectObject(shell, false)[0]
      if (hit) {
        const p = toy.worldToLocal(hit.point)
        glass.ripple(p.x, p.y, 1.35)
        burst(p.x, p.y, 5)
      }
    }
    return false
  }
  const warmKey = new T.Color(0xfff1de),
    coolKey = new T.Color(0x93aaff)
  const warmRim = new T.Color(0xe0f3ff),
    coolRim = new T.Color(0x39e9ff)
  let sway = 0,
    front = 0,
    dark = 0
  function lights(night: boolean, dt: number) {
    dark += (Number(night) - dark) * (reduced.matches ? 1 : 1 - Math.exp(-dt * 7))
    uniforms.night.value = dark
    keyLight.color.lerpColors(warmKey, coolKey, dark)
    rimLight.color.lerpColors(warmRim, coolRim, dark)
    ambientLight.intensity = 1.12 - 0.93 * dark
    keyLight.intensity = 2.1 - 1.11 * dark
    fillLight.intensity = 0.45 - 0.36 * dark
    rimLight.intensity = 1.15 + 1.32 * dark
    scene.environmentIntensity = 0.62 - 0.38 * dark
    baseGlow.material.opacity = 0.56 * dark
    red.emissive.setRGB(0.053 * dark, 0.001 * dark, 0.018 * dark)
    lip.emissive.setRGB(0.28 * dark, 0.006 * dark, 0.012 * dark)
    floorMat.emissive.setRGB(0.01 * dark, 0.052 * dark, 0.14 * dark)
    pearl.emissive.setRGB(0.013 * dark, 0.3 * dark, 0.64 * dark)
    postMat.emissive.setRGB(0.11 * dark, 0.32 * dark, 0.46 * dark)
    white.emissive.copy(postMat.emissive)
    blue.emissive.setRGB(0.006 * dark, 0.07 * dark, 0.32 * dark)
  }
  function draw(
    state: Tank,
    dt: number,
    t: number,
    tilt: number,
    view: { x: number; y: number },
    press: boolean[],
    night: boolean,
  ) {
    glass.update(dt)
    lights(night, dt)
    turn.step(dt, reduced.matches)
    const spinning = Math.min(1, Math.abs(turn.speed) * 0.15)
    const facing = Math.cos(turn.yaw) > 0.42
    // Give the plungers and the case separate masses and damping.
    const steps = Math.ceil(dt * 160)
    for (let n = 0; n < steps; n++) {
      const h = dt / steps
      rockSpeed -= (395 * rock + 19 * rockSpeed) * h
      rock += rockSpeed * h
      for (let i = 0; i < 2; i++) {
        speed[i] += (1410 * ((press[i] ? 1 : 0) - stroke[i]) - 43 * speed[i]) * h
        stroke[i] += speed[i] * h
      }
    }
    const kick = Math.max(...stroke)
    const motion = reduced.matches ? 0 : 1
    sway += (tilt * 0.113 - sway) * (1 - Math.exp(-dt * 7))
    uniforms.time.value = t
    heights.image.data = state.water.samples
    heights.needsUpdate = true
    uniforms.jets.value.fromArray(state.jets)
    fx.update(dt)
    results.step(dt, reduced.matches, night)
    const goal = state.score === 10 ? 1 : 0
    front += (goal - front) * (reduced.matches ? 1 : 1 - Math.exp(-dt * 5))
    toy.rotation.order = 'ZXY'
    document.body.classList.toggle('turning', turn.held || spinning > 0.1)
    const intro = motion * 0.52 * Math.exp(-t * 3.8) * Math.cos(t * 2.35)
    toy.rotation.y = (1 - front) * (-0.184 + motion * (view.x * 0.12 + rock) - intro) + turn.yaw
    footShadow.rotation.y = toy.rotation.y
    rear.visible = Math.cos(toy.rotation.y) < 0.5
    toy.rotation.x = motion * (view.y * 0.052 - 0.011 * kick + turn.pitch) * (1 - front)
    toy.rotation.z = -sway
    const lift = motion * (Math.abs(turn.pitch) * 0.79 + spinning * 0.13)
    toy.position.y = 0.19 + Math.abs(sway) * 2.46 - 0.027 * kick * motion + lift
    footShadow.scale.z = 1 + lift * 0.5
    const narrow = Math.max(0, Math.min(1, (height / width - 0.9) * 1.5))
    const turnMargin = 0.071 * Math.abs(Math.sin(turn.yaw)) + 0.24 * Math.abs(turn.pitch)
    toy.scale.setScalar(1 - Math.max(turnMargin, 0.046 * spinning) - narrow * 0.6 * Math.abs(sway))
    toy.position.x = -0.04 * (1 - front)
    for (let i = 0; i < 2; i++) {
      const { cap, face, light } = pumps[i]
      face.material.emissive.setRGB(dark * 0.65, dark * 0.33, dark * 0.09)
      light.material.opacity = dark * (0.31 + 0.46 * stroke[i])
      light.visible = dark > 0.005 && facing
      jets[i].material.opacity = dark * (0.35 + 0.64 * state.jets[i])
      jets[i].visible = dark > 0.005
      cap.position.z = 1.475 - 0.279 * stroke[i]
      face.material.color.copy(white.color).multiplyScalar(1 - 0.24 * stroke[i])
      flashes[i] *= Math.exp(-dt * 6.2)
      tips[i].emissive.setRGB(
        0.7 * dark + 1.7 * flashes[i],
        0.026 * dark + 1.3 * flashes[i],
        0.022 * dark + 0.42 * flashes[i],
      )
      if (wake[i] > 0) {
        wake[i] -= dt
        const nozzle = i ? 1.94 : -1.94
        for (let j = 0; j < Math.floor(dt * 85 + Math.random()); j++)
          spawn(
            nozzle + Math.random() * 0.32 - 0.16,
            -1.38,
            Math.random() * 0.5 - 0.25,
            0.044 + 0.119 * Math.random(),
            2.8 + Math.random() * 2,
            Math.random() - 0.5,
          )
      }
    }
    const a = waterLine.attributes.position
    for (let i = 0; i < a.count; i++) {
      const x = a.getX(i),
        z = a.getZ(i)
      const wave = state.water.at(x) + 0.012 * z * Math.sin(4 * x - 2 * t)
      a.setY(i, wave)
      if (i < 81) lineGeo.attributes.position.setXYZ(i, x, wave, 0.81)
    }
    a.needsUpdate = lineGeo.attributes.position.needsUpdate = true
    state.rings.forEach((r, i) => {
      const { ring, back, floor, bloom } = hoops[i]
      hoops[i].flash *= Math.exp(-dt * 6.7)
      const glow = hoops[i].flash
      ring.material.emissive
        .copy(ring.material.color)
        .multiplyScalar(0.085 + glow * 0.8)
        .addScalar(0.43 * glow)
      ring.material.emissive.multiplyScalar(1 + dark * 5.6)
      ring.position.set(r.x, r.y, r.z)
      bloom.position.copy(ring.position)
      bloom.material.opacity = dark * (0.42 + 0.4 * glow + 0.04 * Math.sin(t * 3 + i))
      bloom.visible = dark > 0.005
      if (r.peg === null && r.vy > 2.65 && Math.random() < dt * 12)
        spawn(r.x + 0.25 * Math.cos(t * 12), r.y - 0.14, r.z, 0.046 + 0.035 * Math.random(), 0.68, 0.3 * r.vx)
      ring.rotation.set(Math.PI * 0.5 - r.angle, 0, r.roll, 'ZXY')
      back.position.set(r.x + 0.118, r.y - 0.14, -0.82)
      back.visible = facing
      back.rotation.z = r.roll
      back.material.opacity = 0.2 - 0.14 * r.z
      floor.position.set(r.x, -1.61, r.z)
      floor.material.opacity = Math.max(0, 0.52 * (-0.65 - r.y))
    })
    if (Math.random() < dt * 3.5) ambient(-1.48)
    foam.count = 0
    for (const b of bubbles)
      if (b.visible) {
        const p = b.position,
          d = b.userData
        p.y += d.speed * dt
        p.x += dt * (Math.sin(t * 3 + p.y * 4 + p.x) * 0.11 + d.drift)
        d.drift *= Math.exp(-dt * 1.9)
        d.speed -= Math.max(0, d.speed - 0.39) * dt * 0.64
        const gap = 3.45 + state.water.at(p.x) - p.y
        if (gap < 0 || Math.abs(p.x) > 3.27) {
          b.visible = false
          continue
        }
        const squash = Math.min(1, 0.36 + gap / (d.size + 0.001))
        b.scale.set(d.size * (1.45 - 0.45 * squash), d.size * squash, 1)
        b.rotation.y = -toy.rotation.y
        b.updateMatrix()
        foam.setMatrixAt(foam.count++, b.matrix)
      }
    foam.instanceMatrix.needsUpdate = true
    renderer.render(scene, camera)
    if (!replay.hidden) {
      logo.getWorldPosition(pos).project(camera)
      replay.style.transform = `translate3d(${(pos.x * 0.5 + 0.5) * width}px,${(0.5 - pos.y * 0.5) * height}px,0) translate(-50%,-50%)`
    }
    pumps.forEach((p, i) => {
      pos.set(0, 0, 0.405)
      p.cap.localToWorld(pos).project(camera)
      targets[i].style.pointerEvents = facing ? 'auto' : 'none'
      targets[i].style.transform =
        `translate3d(${(pos.x * 0.5 + 0.5) * width}px,${(0.5 - pos.y * 0.5) * height}px,0) translate(-50%,-50%)`
    })
  }
  function reset() {
    results.hide()
    fx.reset()
    rock = rockSpeed = 0
    for (const values of [stroke, speed, flashes, wake]) values.fill(0)
    hoops.forEach((o) => (o.flash = 0))
    bubbles.forEach((b) => (b.visible = false))
    for (let i = 0; i < 52; i++) ambient(Math.random() * 4.86 - 1.54)
  }
  return { draw, burst, reset, pump, catchRing, impact, showResults: results.show, pick, turn, dispose }
}
