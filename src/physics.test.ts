import { test, expect } from 'bun:test'
import { Tank, pegs } from './physics.ts'
import { Steering, roll } from './motion.ts'
import { Turntable } from './turntable.ts'

function advance(game: Tank, frames: number, lean = 0) {
  for (let i = 0; i < frames; i++) game.step(1 / 120, lean)
}

test('attract mode floats without scoring until a pump is pressed', () => {
  const game = new Tank()
  const y = game.rings[0].y
  advance(game, 1200)
  expect(game.rings[0].y).not.toBe(y)
  expect(game.playing).toBe(false)
  expect(game.score).toBe(0)
  game.pump(0)
  expect(game.rings[0].vy).toBeGreaterThan(game.rings[3].vy)
  expect(game.playing).toBe(true)
  game.reset()
  expect(game.jets).toEqual([0, 0])
  expect(game.playing).toBe(false)
})

test('only downward crossings score, and the stack stays put under pressure', () => {
  const events: number[][] = []
  const game = new Tank((score, i) => events.push([score, i]))
  game.playing = true
  game.rings.length = 3
  Object.assign(game.rings[2], { x: 2.6, y: -1, z: 0.1 })
  const p = pegs[0]
  Object.assign(game.rings[0], { x: p.x, y: p.tip - 0.01, vy: 2, z: 0 })
  advance(game, 2)
  expect(game.score).toBe(0)
  for (const ring of game.rings.slice(0, 2)) {
    Object.assign(ring, { x: p.x, y: p.tip + 0.01, vy: -2, z: 0 })
    advance(game, 105)
  }
  expect(events).toEqual([
    [1, 0],
    [2, 0],
  ])
  game.pump(0)
  advance(game, 100, 1)
  expect(game.rings[0].peg).toBe(0)
  expect(game.rings[1].y).toBeGreaterThan(game.rings[0].y)
  expect(game.rings[0].y).toBeCloseTo(p.base + 0.16)
})

test('alternating taps can finish a round and replay clears the pegs', () => {
  const random = Math.random
  let seed = 762
  Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  try {
    const game = new Tank()
    for (let i = 0; i < 50 && game.score < 10; i++) {
      game.pump(i % 2)
      advance(game, 240)
    }
    expect(game.score).toBe(10)
    expect(game.counts[0] + game.counts[1]).toBe(10)
    expect(game.rings.every((r) => r.peg !== null)).toBe(true)
    game.reset()
    expect(game.score).toBe(0)
    expect(game.counts).toEqual([0, 0])
    expect(game.rings.every((r) => r.peg === null)).toBe(true)
  } finally {
    Math.random = random
  }
})

test('surface waves travel across the tank, damp out and respond to tilt', () => {
  const game = new Tank()
  const w = game.water
  w.disturb(-1.94, 1.35)
  advance(game, 8)
  expect(w.y[17]).toBeGreaterThan(0.03)
  expect(Math.abs(w.y[56])).toBeLessThan(0.001)
  advance(game, 90)
  expect(Math.max(...Array.from(w.y.slice(40), Math.abs))).toBeGreaterThan(0.002)
  advance(game, 330)
  expect(Math.max(...Array.from(w.y, Math.abs))).toBeLessThan(0.001)
  advance(game, 180, 1)
  expect(w.at(3) - w.at(-3)).toBeGreaterThan(0.24)
  game.reset()
  expect(w.at(3)).toBe(0)
})

test('flat hoops have more drag and landings only emit one impact', () => {
  const impacts: string[] = []
  function drop(angle: number) {
    const game = new Tank(
      () => {},
      (kind) => impacts.push(kind),
    )
    game.playing = true
    game.rings.length = 1
    const r = game.rings[0]
    Object.assign(r, { x: 0.1, y: 2, angle, roll: 0, vy: -2 })
    advance(game, 12)
    return r.vy
  }
  expect(drop(0)).toBeGreaterThan(drop(Math.PI / 2))
  const game = new Tank(
    () => {},
    (kind) => impacts.push(kind),
  )
  game.playing = true
  game.rings.length = 1
  Object.assign(game.rings[0], { x: pegs[0].x, y: pegs[0].tip + 0.1, z: 0, vy: -2 })
  advance(game, 360)
  expect(impacts).toEqual(['land'])
})

test('phone roll follows the right edge in portrait and either landscape', () => {
  expect(roll(0, 15, 0)).toBeCloseTo(15)
  expect(roll(15, 35, 90)).toBeCloseTo(15)
  expect(roll(-15, -50, 270)).toBeCloseTo(15)
  expect(roll(0, -15, 180)).toBeCloseTo(15)
  expect(roll(null, 5, 0)).toBeNull()
  expect(roll(45, NaN, 0)).toBeNull()
})
test('tilt calibrates, filters noise and recenters after rotation', () => {
  const s = new Steering()
  s.sample(0, 12, 0)
  s.sample(0, 13, 0)
  expect(s.step(0.1)).toBe(0)
  s.sample(0, -16, 0)
  expect(s.step(0.05)).toBeLessThan(-0.4)
  expect(s.step(0.7)).toBeCloseTo(-1)
  s.sample(16, 0, 90)
  expect(s.step(0.05)).toBe(0)
  s.reset()
  expect(s.step(0.1)).toBe(0)
})

test('drag and spin return to the front, including reduced motion', () => {
  const turn = new Turntable()
  turn.grab(0, 0, 1000)
  turn.move(255, 60)
  for (let i = 0; i < 60; i++) turn.step(1 / 60, false)
  expect(turn.yaw).toBeCloseTo(Math.PI)
  turn.drop()
  for (let i = 0; i < 150; i++) turn.step(1 / 60, false)
  expect(turn.yaw).toBe(0)
  turn.spin()
  turn.step(0.08, false)
  expect(turn.speed).toBeGreaterThan(0)
  turn.step(0.016, true)
  expect(turn.yaw).toBe(0)
})

test('turning the case alone cannot start the timer or score', () => {
  const tank = new Tank()
  const turn = new Turntable()
  turn.spin()
  for (let i = 0; i < 600; i++) {
    turn.step(1 / 120, false)
    tank.step(1 / 120, 0, turn.speed)
  }
  expect(tank.score).toBe(0)
  expect(tank.playing).toBe(false)
  expect(tank.swirl).toBeCloseTo(0)
  expect(tank.rings.every((r) => Number.isFinite(r.angle))).toBe(true)
})
