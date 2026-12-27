// Only the downloadable file needs a loader. The hosted page uses HTTP compression.
import { unavailable } from './unavailable.ts'
if (typeof DecompressionStream === 'undefined') {
  unavailable('This copy needs a newer browser to unpack the game. Try the web version instead.')
} else {
  const packed = Uint8Array.from(atob('PACKED_GAME'), (c) => c.charCodeAt(0))
  const stream = new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))
  const script = document.createElement('script')
  script.type = 'module'
  script.textContent = await new Response(stream).text()
  document.body.append(script)
}
