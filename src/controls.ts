export type ControlKey = Pick<KeyboardEvent, 'code' | 'repeat' | 'altKey' | 'ctrlKey' | 'metaKey'>

// A physical key and one or more fingers may hold the same pump independently.
export class Controls {
  private readonly held = [new Set<string | number>(), new Set<string | number>()]
  readonly arrows = [false, false]

  constructor(private readonly press: (side: number) => void) {}

  isHeld(side: number) {
    return this.held[side].size > 0
  }

  reset() {
    this.held.forEach((keys) => keys.clear())
    this.arrows.fill(false)
  }

  pointer(side: number, id: number, down: boolean) {
    if (down) {
      this.held[side].add(id)
      this.press(side)
    } else {
      this.held[side].delete(id)
    }
  }

  // Return true when the game consumes the key instead of the browser.
  key(e: ControlKey, down: boolean, buttonFocused: boolean) {
    const arrow = e.code === 'ArrowLeft' || e.code === 'ArrowRight'
    const direction = Number(e.code === 'ArrowRight')
    // Release what we captured on keydown, even if a modifier or focus changed.
    // Leave unclaimed keys to the browser (e.g. Space on a focused button).
    if (!down) {
      if (arrow) {
        const wasHeld = this.arrows[direction]
        this.arrows[direction] = false
        return wasHeld
      }
      const left = this.held[0].delete(e.code)
      const right = this.held[1].delete(e.code)
      return left || right
    }
    if (e.altKey || e.ctrlKey || e.metaKey) return false
    if (arrow) {
      this.arrows[direction] = true
      return true
    }
    if (e.code === 'Space' && buttonFocused) return false
    let handled = false
    for (let side = 0; side < 2; side++) {
      if (e.code !== (side ? 'KeyD' : 'KeyA') && e.code !== 'Space') continue
      handled = true
      if (!e.repeat) {
        this.held[side].add(e.code)
        this.press(side)
      }
    }
    return handled
  }
}
