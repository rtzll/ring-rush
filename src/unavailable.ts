// Replace the inactive pump targets as well as the canvas if startup fails.
export function unavailable(message: string) {
  const panel = document.createElement('main')
  panel.className = 'unavailable'
  panel.setAttribute('role', 'alert')
  const title = document.createElement('h1')
  title.textContent = 'Ring Rush'
  const text = document.createElement('p')
  text.textContent = message
  panel.append(title, text)
  document.body.classList.remove('night')
  document.body.replaceChildren(panel)
}
