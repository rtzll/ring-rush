import { join } from 'node:path'

const root = import.meta.dir
const read = (file: string) => Bun.file(join(root, file)).text()
const base64 = async (file: string) => Buffer.from(await Bun.file(join(root, file)).arrayBuffer()).toString('base64')
const font = async (family: string) => 'data:font/woff2;base64,' + (await base64('fonts/' + family + '.woff2'))

async function bundle(entry: string) {
  const result = await Bun.build({
    entrypoints: [join(root, entry)],
    target: 'browser',
    format: 'esm',
    minify: true,
  })
  if (!result.success) throw new AggregateError(result.logs)
  return result.outputs[0].text()
}

async function build() {
  const licenses = await Promise.all(
    ['three', '@fontsource/titan-one', '@fontsource-variable/google-sans'].map(
      async (name) => name + '\n' + (await read('node_modules/' + name + '/LICENSE')),
    ),
  )
  const template =
    (await read('src/index.html'))
      .replace('GAME_STYLE', await read('src/style.css'))
      .replace('LOGO_FONT', await font('RushDisplay'))
      .replace('UI_FONT', await font('RushInterface')) +
    '\n<!--\n' +
    licenses.join('\n\n').replaceAll('--', '- -') +
    '\n-->\n'
  const code = (await bundle('src/game.ts')).replace('PUMP_WAV', await base64('src/pump.wav'))
  const page = (script: string) => template.replace('GAME_CODE', () => script.replaceAll('</script', '<\\/script'))
  return { page, code }
}

function shareCard(html: string, site: string | undefined) {
  if (!site) return html
  const url = new URL(site)
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash)
    throw new Error('SITE_URL must be a public HTTPS base URL without credentials, query or fragment')
  if (!url.pathname.endsWith('/')) url.pathname += '/'
  const canonical = url.href.replaceAll('&', '&amp;')
  const image = canonical + 'social.jpg'
  const title = 'Ring Rush · Water Ring Toss'
  const description =
    'Pump the water, tilt the tank and land all ten rings. Play the classic pocket toy in 3D in your browser.'
  const alt = 'Ring Rush, a red water toy with two pumps and colorful rings floating above the pegs.'
  return html.replace(
    '</head>',
    () => `<link rel="canonical" href="${canonical}">
<meta name="description" content="${description}">
<meta property="og:type" content="website">
<meta property="og:url" content="${canonical}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:image" content="${image}">
<meta property="og:image:width" content="1280">
<meta property="og:image:height" content="640">
<meta property="og:image:alt" content="${alt}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${title}">
<meta name="twitter:description" content="${description}">
<meta name="twitter:image" content="${image}">
<meta name="twitter:image:alt" content="${alt}">
</head>`,
  )
}

async function output() {
  const { page, code } = await build()
  // Keep the HTTP response easy for Brotli to compress. Only the standalone
  // download embeds a gzip stream, containing the very same minified module.
  const packed = Buffer.from(Bun.gzipSync(code, { level: 9 })).toString('base64')
  const loader = (await bundle('src/unpack.ts')).replace('PACKED_GAME', packed)
  const offline = await Bun.write(join(root, 'Ring Rush.html'), page(loader))
  const site = process.env.SITE_URL ?? 'https://ring-rush.christianrotzoll.com/'
  const web = shareCard(page(code), site).replace(
    /<link rel="icon"[^>]+>/,
    '<link rel="icon" href="favicon.ico" sizes="16x16 32x32 48x48 64x64">\n' +
      '<link rel="icon" type="image/svg+xml" href="favicon.svg" sizes="any">\n' +
      '<link rel="apple-touch-icon" href="apple-touch-icon.png">',
  )
  for (const file of ['favicon.svg', 'favicon.ico', 'apple-touch-icon.png'])
    await Bun.write(join(root, 'dist', file), Bun.file(join(root, 'public', file)))
  await Bun.write(join(root, 'dist/social.jpg'), Bun.file(join(root, 'docs/social.jpg')))
  const raw = await Bun.write(join(root, 'dist/index.html'), web)
  console.log('Bytes:', { offline, web: raw, webGzip: Bun.gzipSync(web, { level: 9 }).length })
}

await output()
if (process.argv.includes('--serve')) {
  const server = Bun.serve({
    hostname: '127.0.0.1',
    port: 5178,
    async fetch(request) {
      const headers = { 'Content-Type': 'text/html;charset=utf-8', 'Cache-Control': 'no-store' }
      if (new URL(request.url).pathname === '/offline')
        return new Response(Bun.file(join(root, 'Ring Rush.html')), { headers })
      const { page, code } = await build()
      return new Response(page(code), { headers })
    },
  })
  console.log(server.url.href)
}
