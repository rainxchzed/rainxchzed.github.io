// Rebuilds on every page load, drafts included, so a browser refresh shows the latest edit.
import type { IncomingMessage, ServerResponse } from 'node:http'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join } from 'node:path'
import { build } from './build.ts'

const PORT = 3333
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.xml': 'text/xml; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
}

async function handle(request: IncomingMessage, response: ServerResponse) {
  try {
    // Joining onto `/` drops any `..`, so the path can't leave dist/
    let path = join('/', decodeURIComponent(new URL(request.url!, 'http://localhost').pathname)).replaceAll('\\', '/')
    if (path.endsWith('/')) {
      await build({ dev: true })
      path += 'index.html'
    }
    const file = await readFile(join('dist', path))
    response.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream' }).end(file)
  }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT')
      console.error(error)
    response.writeHead(404, { 'content-type': TYPES['.html'] }).end(await readFile('dist/404.html').catch(() => 'Not found'))
  }
}

// One at a time: a build replaces dist/, so nothing else may read it meanwhile
let queue = Promise.resolve()
createServer((request, response) => {
  queue = queue.then(() => handle(request, response))
}).listen(PORT, 'localhost', () => console.log(`http://localhost:${PORT}`))
