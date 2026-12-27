import { expect, test } from 'bun:test'
import { Controls } from './controls.ts'

function key(code: string) {
  return { code, repeat: false, altKey: false, ctrlKey: false, metaKey: false }
}

test('releasing with a modifier stops both steering and pumping', () => {
  const input = new Controls(() => {})
  for (const code of ['KeyA', 'ArrowRight']) {
    input.key(key(code), true, false)
    input.key({ ...key(code), altKey: true }, false, false)
  }
  expect(input.isHeld(0)).toBe(false)
  expect(input.arrows).toEqual([false, false])
})

test('Space follows its original target across focus changes and leaves held fingers alone', () => {
  const presses: number[] = []
  const input = new Controls((side) => presses.push(side))
  const space = key('Space')
  expect(input.key(space, true, true)).toBe(false)
  expect(input.key(space, false, false)).toBe(false)
  input.key(space, true, false)
  input.key({ ...space, repeat: true }, true, false)
  input.pointer(1, 42, true)
  expect(input.key(space, false, true)).toBe(true)
  expect(input.isHeld(0)).toBe(false)
  expect(input.isHeld(1)).toBe(true)
  input.pointer(1, 42, false)
  expect(input.isHeld(1)).toBe(false)
  expect(presses).toEqual([0, 1, 1])
})
