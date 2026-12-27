import { expect, test } from 'bun:test'
import { graphicsContext } from './graphics.ts'

function probe(attempt: (options: WebGLContextAttributes) => WebGL2RenderingContext | null) {
  const calls: WebGLContextAttributes[] = []
  const canvas = {
    getContext(type: string, options: WebGLContextAttributes) {
      expect(type).toBe('webgl2')
      calls.push(options)
      return attempt(options)
    },
  } as HTMLCanvasElement
  return { context: graphicsContext(canvas), calls }
}

const usable = { isContextLost: () => false } as WebGL2RenderingContext

test('prefer the full renderer without requesting an extra context', () => {
  const { context, calls } = probe(() => usable)
  expect(context).toBe(usable)
  expect(calls).toEqual([{ alpha: true, antialias: true, powerPreference: 'high-performance' }])
})

test('retry without multisampling or a dedicated GPU preference', () => {
  const { context, calls } = probe((options) => (options.antialias ? null : usable))
  expect(context).toBe(usable)
  expect(calls[1]).toEqual({ alpha: true, antialias: false, powerPreference: 'default' })
})

test('denied, lost or missing contexts select the Canvas renderer', () => {
  expect(probe(() => null).context).toBeNull()
  expect(probe(() => ({ isContextLost: () => true }) as WebGL2RenderingContext).context).toBeNull()
  expect(
    probe(() => {
      throw new Error('WebGL disabled')
    }).context,
  ).toBeNull()
})
