import { assert, g, generated, choice, host, test } from '@anomaly/tear/mbt'
import { Tank, advance, bottom, maxFrame, pegs, top } from '../src/physics.ts'
import { Turntable } from '../src/turntable.ts'

// Whole rounds through the real physics: the seed, the pumping, the frame times and
// the resets all come from Tear, so any failure shrinks and replays.

type Action =
  | { op: 'start'; seed: number; reduced: boolean }
  | { op: 'pump'; side: number }
  | { op: 'wait'; frames: number; ms: number[]; lean: number }
  | { op: 'rally'; pumps: number; first: number; gap: number; lean: number }
  | { op: 'spin' | 'release' | 'reset' }
  | { op: 'drag'; x: number }

type Broken = { name: string; detail: string }
type Snapshot = { started: boolean; score: number; broken: Broken | null; labels: string[] }

// mulberry32: expands one generated seed into the stream the tank draws from.
function prng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Everything a round can change, with non-finite numbers kept visible.
const dump = ({ rings, counts, time, playing, score, jets, swirl, water }: Tank) =>
  JSON.stringify(
    { rings, counts, time, playing, score, jets, swirl, y: [...water.y], v: [...water.v], s: [...water.samples] },
    (_, value) => (typeof value === 'number' && !Number.isFinite(value) ? String(value) : value),
  )
const fresh = dump(new Tank())

const fields = ['x', 'y', 'z', 'angle', 'roll', 'i', 'vx', 'vy', 'vz', 'spin', 'flutter', 'phase', 'rest'] as const

class Round {
  broken: Broken | null = null
  labels = new Set<string>()
  started = false
  private reduced = false
  private tank = new Tank()
  private twin = new Tank()
  private turn = new Turntable()
  private clock = 0
  private lastCatch = -10
  points = 0
  private caught = new Map<number, { peg: number; rest: number; at: number }>()

  private fail(name: string, detail: unknown) {
    this.broken ??= { name, detail: JSON.stringify(detail) }
  }

  start(seed: number, reduced: boolean) {
    this.started = true
    this.reduced = reduced
    this.tank = new Tank(
      (score, peg, ring) => {
        this.lastCatch = this.clock
        if (score !== this.points + 1 || ring.peg !== peg) this.fail('score-event', { score, peg, ring })
        this.points = score
        this.caught.set(ring.i, { peg, rest: ring.rest, at: this.tank.time })
      },
      undefined,
      prng(seed),
    )
    this.twin = new Tank(undefined, undefined, prng(seed))
  }

  // The same guard the game has: no steering once the round is won.
  private frame(delta: number, lean: number) {
    const dt = Math.min(maxFrame, delta)
    this.clock += dt
    const rate = this.reduced || this.clock - this.lastCatch > 0.085 ? 1 : 0.55
    const steer = this.tank.score === this.tank.rings.length ? 0 : lean
    advance(this.tank, dt, steer, this.turn.speed, rate)
    advance(this.twin, dt, steer, this.turn.speed, rate)
    this.turn.step(dt, this.reduced)
    this.inspect()
  }

  private pump(side: number) {
    const won = this.tank.score === this.tank.rings.length
    const before = won ? dump(this.tank) : ''
    this.tank.pump(side)
    this.twin.pump(side)
    if (won) {
      this.labels.add('pump after finish')
      if (dump(this.tank) !== before) this.fail('pump-after-finish', { side })
    }
    this.inspect()
  }

  act(action: Action) {
    if (action.op === 'start') this.start(action.seed, action.reduced)
    if (action.op === 'pump') this.pump(action.side)
    if (action.op === 'wait') {
      if (new Set(action.ms).size > 1) this.labels.add('uneven frames')
      for (let i = 0; i < action.frames; i++) this.frame(action.ms[i % action.ms.length] / 1000, action.lean)
    }
    if (action.op === 'rally') {
      for (let n = 0; n < action.pumps && this.tank.score < this.tank.rings.length; n++) {
        this.pump((action.first + n) % 2)
        for (let i = 0; i < action.gap; i++) this.frame(1 / 60, action.lean)
      }
    }
    if (action.op === 'spin') this.turn.spin()
    if (action.op === 'drag') {
      this.turn.grab(0, 0, 1000)
      this.turn.move(action.x, 0)
    }
    if (action.op === 'release') this.turn.drop(this.reduced)
    if (action.op === 'reset') {
      if (this.tank.playing && this.tank.score < this.tank.rings.length) this.labels.add('reset mid-round')
      this.tank.reset()
      this.twin.reset()
      this.points = 0
      this.caught.clear()
      this.lastCatch = -10
      if (dump(this.tank) !== fresh) this.fail('reset-clears', {})
      this.inspect()
    }
    // Same seed and same actions must give the same state.
    if (dump(this.tank) !== dump(this.twin)) this.fail('deterministic', { after: action.op })
  }

  private inspect() {
    const { tank } = this
    const { rings, counts, score, water } = tank
    let finite = Number.isFinite(tank.time + tank.swirl + score + counts[0] + counts[1] + tank.jets[0] + tank.jets[1])
    for (let i = 0; i < water.y.length; i++) finite &&= Number.isFinite(water.y[i]) && Number.isFinite(water.v[i])
    for (const r of rings) for (const key of fields) finite &&= Number.isFinite(r[key])
    if (!finite) this.fail('finite', { time: tank.time, rings: dump(tank).slice(0, 600) })
    if (tank.jets.some((j) => j < 0 || j > 1)) this.fail('jet-range', tank.jets)

    // Collisions separate rings after the wall clamp, so allow a little overlap with the walls.
    // Before the first pump the rings only drift, and a hard spin can carry them further.
    const width = tank.playing ? 3.05 : 3.31
    for (const r of rings)
      if (Math.abs(r.x) > width || Math.abs(r.z) > 0.55 || r.y < bottom - 0.05 || r.y > top + 0.3)
        this.fail('inside-tank', r)

    const pegged = rings.filter((r) => r.peg !== null)
    if (score !== pegged.length || score !== counts[0] + counts[1] || score > rings.length)
      this.fail('score-matches-pegs', { score, counts, pegged: pegged.length })
    if (score < this.points) this.fail('score-never-falls', { score, was: this.points })
    if (score !== this.points) this.fail('score-event', { score, reported: this.points })
    if (!tank.playing && score) this.fail('score-before-playing', { score })

    for (const [i, was] of this.caught) {
      const r = rings[i]
      if (r.peg !== was.peg || r.rest !== was.rest) this.fail('stays-pegged', { was, r })
    }
    for (let k = 0; k < 2; k++) {
      const p = pegs[k]
      // The map keeps capture order: each catch rests one ring height above the last.
      const stack = [...this.caught].filter(([, c]) => c.peg === k).map(([i]) => rings[i])
      if (stack.length !== counts[k]) this.fail('peg-count', { k, counts, stack: stack.length })
      stack.forEach((r, level) => {
        if (Math.abs(r.rest - (p.base + 0.16 + 0.148 * level)) > 1e-9) this.fail('stack-order', { k, level, r })
        // On the post: never below its place, never above the tip, never off the shaft.
        if (r.y < r.rest || r.y > p.tip || Math.abs(r.x - p.x) > 0.32 || Math.abs(r.z) > 0.32)
          this.fail('on-the-post', { k, level, r })
        const settled = tank.time - this.caught.get(r.i)!.at > 3
        if (settled && (r.y - r.rest > 0.01 || Math.abs(r.x - p.x) > 0.01 || Math.abs(r.z) > 0.01))
          this.fail('settles', { k, level, r })
      })
      if (stack.length > 1) this.labels.add('stacked')
    }
    if (pegged.length && counts[0] && counts[1]) this.labels.add('both pegs')
    if (score === rings.length) this.labels.add('finished')
  }
}

const round = host<Round, Action, void, Snapshot>({
  open: () => new Round(),
  act: (app, action) => app.act(action),
  observe: (app) => ({
    started: app.started,
    score: app.points,
    broken: app.broken,
    labels: [...app.labels],
  }),
})

const lean = () => g.int(-4, 4)

export default test<Action, undefined, { round: typeof round }>({
  id: 'whole-rounds',
  maxSteps: 12,
  hosts: { round },
  cover: {
    finished: 20,
    'both pegs': 25,
    stacked: 25,
    'reset mid-round': 5,
    'pump after finish': 5,
    'uneven frames': 25,
  },
  choices({ snapshots }) {
    if (!snapshots.round.started)
      return [generated<Action>('start', g.object({ op: 'start', seed: g.int(0, 1_000_000), reduced: g.bool() }))]
    return [
      generated<Action>('pump', g.object({ op: 'pump', side: g.int(0, 1) }), 6),
      generated<Action>(
        'wait',
        g.object({
          op: 'wait',
          frames: g.int(1, 120),
          // Frame times in milliseconds, repeated: stalls, 144 Hz, hitches past the cap.
          ms: g.array(g.int(0, 200), { minLen: 1, maxLen: 4 }),
          lean: lean(),
        }),
        8,
      ),
      // A patient player alternating pumps, which is how rounds get finished.
      generated<Action>(
        'rally',
        g.object({ op: 'rally', pumps: g.int(12, 30), first: g.int(0, 1), gap: g.int(100, 130), lean: lean() }),
        12,
      ),
      choice<Action>({ op: 'spin' }, 2),
      generated<Action>('drag', g.object({ op: 'drag', x: g.int(-600, 600) }), 2),
      choice<Action>({ op: 'release' }, 2),
      choice<Action>({ op: 'reset' }),
    ]
  },
  act({ hosts }, action) {
    // Lean is generated in quarters so that it shrinks toward level.
    if (action.op === 'wait' || action.op === 'rally') action = { ...action, lean: action.lean / 4 }
    hosts.round.send(action)
  },
  // Tear passes collect as a plain function.
  // oxlint-disable-next-line typescript/unbound-method
  check({ snapshots: { round: s }, collect }) {
    for (const label of s.labels) collect(label)
    assert(!s.broken, s.broken?.name ?? 'invariants', s.broken?.detail ?? '')
  },
})
