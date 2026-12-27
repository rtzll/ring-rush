import { choice, expect, host, test } from '@anomaly/tear/mbt'
import { Controls } from '../src/controls.ts'

const keys = ['KeyA', 'KeyD', 'Space', 'ArrowLeft', 'ArrowRight'] as const
type Key = (typeof keys)[number]
type Action =
  | { op: 'press'; code: Key; focused: boolean }
  | { op: 'release'; code: Key; focused: boolean; modifier: 'none' | 'alt' | 'ctrl' | 'meta' }
  | { op: 'touch' | 'lift' | 'cancel'; id: number }
  | { op: 'reset' | 'focus' }

type State = { down: Key[]; fingers: number[]; focused: boolean }
type Snapshot = { left: boolean; right: boolean; arrows: boolean[] }

const controls = host<Controls, Action, void, Snapshot>({
  open: () => new Controls(() => {}),
  act(input, action) {
    if (action.op === 'reset') input.reset()
    if (action.op === 'touch' || action.op === 'lift' || action.op === 'cancel') {
      input.pointer(action.id % 2, action.id, action.op === 'touch')
    }
    if (action.op === 'press' || action.op === 'release') {
      const modifier = action.op === 'release' ? action.modifier : 'none'
      input.key(
        {
          code: action.code,
          repeat: false,
          altKey: modifier === 'alt',
          ctrlKey: modifier === 'ctrl',
          metaKey: modifier === 'meta',
        },
        action.op === 'press',
        action.focused,
      )
    }
  },
  observe: (input) => ({ left: input.isHeld(0), right: input.isHeld(1), arrows: [...input.arrows] }),
})

export default test<Action, State, { controls: typeof controls }>({
  id: 'independent-inputs',
  maxSteps: 30,
  hosts: { controls },
  state: () => ({ down: [], fingers: [], focused: false }),
  choices({ state }) {
    const actions: Action[] = [{ op: 'reset' }, { op: 'focus' }]
    for (const code of keys) {
      if (state.down.includes(code)) {
        for (const modifier of ['none', 'alt', 'ctrl', 'meta'] as const)
          actions.push({ op: 'release', code, modifier, focused: state.focused })
      } else if (code !== 'Space' || !state.focused) {
        actions.push({ op: 'press', code, focused: state.focused })
      }
    }
    for (const id of [0, 1, 2]) {
      if (state.fingers.includes(id)) actions.push({ op: 'lift', id }, { op: 'cancel', id })
      else actions.push({ op: 'touch', id })
    }
    return actions.map((a) => choice(a))
  },
  act({ state, hosts }, a) {
    if (a.op === 'reset') {
      state.down = []
      state.fingers = []
    }
    if (a.op === 'focus') state.focused = !state.focused
    if (a.op === 'press') state.down.push(a.code)
    if (a.op === 'release') state.down = state.down.filter((k) => k !== a.code)
    if (a.op === 'touch') state.fingers.push(a.id)
    if (a.op === 'lift' || a.op === 'cancel') state.fingers = state.fingers.filter((id) => id !== a.id)
    hosts.controls.send(a)
  },
  check({ state: { down, fingers }, snapshots: { controls: s } }) {
    expect(s.left, 'left-pump').toEqual(
      down.includes('KeyA') || down.includes('Space') || fingers.includes(0) || fingers.includes(2),
    )
    expect(s.right, 'right-pump').toEqual(down.includes('KeyD') || down.includes('Space') || fingers.includes(1))
    expect(s.arrows, 'steering').toEqual([down.includes('ArrowLeft'), down.includes('ArrowRight')])
  },
})
