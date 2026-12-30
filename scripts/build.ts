// Turns pages/ into plain HTML in dist/: home, posts, 404, RSS, sitemap, link-preview images, redirects.
import type { PluginSimple } from 'markdown-exit'
import type { Post } from '../src/templates.ts'
import { cp, glob, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import shiki from '@shikijs/markdown-exit'
import { Feed } from 'feed'
import matter from 'gray-matter'
import { createMarkdownExit } from 'markdown-exit'
import anchor from 'markdown-it-anchor'
import deflist from 'markdown-it-deflist'
import linkAttributes from 'markdown-it-link-attributes'
import { homePage, postPage, redirectPage, simplePage } from '../src/templates.ts'
import { SITE } from './site.ts'

const DIST = 'dist'
const FONTS = ['lato-latin-400-normal', 'lato-latin-700-normal', 'lato-latin-400-italic']

function slugify(text: string) {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036F]/g, '')
    .replace(/[\s~`!@#$%^&*()\-_+=[\]{}|\\;:"'<>,.?/]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/^(\d)/, '_$1')
    .toLowerCase()
}

const markdown = createMarkdownExit({ html: true, linkify: true, typographer: true, quotes: '""\'\'' })
  .use(shiki({ theme: 'github-light' }))
  .use(deflist)
  .use(anchor as unknown as PluginSimple, { slugify, tabIndex: false })
  .use(linkAttributes, {
    matcher: (link: string) => /^https?:\/\//.test(link),
    attrs: { target: '_blank', rel: 'noopener' },
  })

async function readPage(file: string) {
  const { data, content } = matter(await readFile(file, 'utf-8'))
  return { data, content }
}

async function readPosts(drafts: boolean) {
  const posts: Post[] = []
  for await (const file of glob('pages/blog/*.md')) {
    const { data, content } = await readPage(file)
    if (data.draft && !drafts)
      continue
    const slug = basename(file, '.md')
    posts.push({
      slug,
      path: `/blog/${encodeURIComponent(slug)}/`,
      title: data.title,
      description: data.description,
      date: new Date(data.date),
      draft: !!data.draft,
      html: await markdown.renderAsync(content),
    })
  }
  return posts.sort((a, b) => +b.date - +a.date)
}

async function write(path: string, content: string) {
  const file = join(DIST, path)
  await mkdir(dirname(file), { recursive: true })
  await writeFile(file, content)
}

function feed(posts: Post[]) {
  const author = { name: SITE.author, link: SITE.url }
  const feed = new Feed({
    title: SITE.title,
    description: SITE.description,
    id: `${SITE.url}/`,
    link: `${SITE.url}/`,
    language: 'en',
    image: `${SITE.url}/og.png`,
    favicon: `${SITE.url}/favicon.svg`,
    copyright: `2026-PRESENT © ${SITE.author}`,
    feedLinks: { rss: `${SITE.url}/rss.xml` },
    author,
  })
  for (const post of posts) {
    feed.addItem({
      title: post.title,
      // GUIDs stay on the old Astro-era URL so feed readers don't re-list old entries
      id: `${SITE.url}/posts/${post.slug}/`,
      link: SITE.url + post.path,
      description: post.description,
      content: post.html.replaceAll(/(src|href)="\//g, `$1="${SITE.url}/`),
      date: post.date,
      author: [author],
    })
  }
  return feed.rss2()
}

function sitemap(paths: string[]) {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...paths.map(path => `  <url><loc>${SITE.url}${path}</loc></url>`),
    '</urlset>',
  ].join('\n')
}

export async function build({ dev = false } = {}) {
  const posts = await readPosts(dev)
  const home = await readPage('pages/index.md')
  const notFound = await readPage('pages/404.md')

  // Everything before the first `##` sits next to the photo
  const split = home.content.search(/^## /m)
  const bio = await markdown.renderAsync(home.content.slice(0, split))
  const sections = await markdown.renderAsync(home.content.slice(split))

  await rm(DIST, { recursive: true, force: true })
  await cp('public', DIST, { recursive: true })
  for (const font of FONTS)
    await cp(fileURLToPath(import.meta.resolve(`@fontsource/lato/files/${font}.woff2`)), `${DIST}/fonts/${font}.woff2`)

  await write('index.html', homePage({ title: home.data.title, photo: home.data.photo, photoAlt: home.data.photoAlt, bio, sections }, posts))
  await write('404.html', simplePage(notFound.data.title, await markdown.renderAsync(notFound.content)))
  await write('rss.xml', feed(posts))
  await write('sitemap.xml', sitemap(['/', ...posts.map(post => post.path)]))

  // The blog used to live at /posts, and the blog index and projects had their own pages
  await write('blog/index.html', redirectPage('/#blog'))
  await write('posts/index.html', redirectPage('/#blog'))
  await write('projects/index.html', redirectPage('/#projects'))
  for (const post of posts) {
    await write(`blog/${post.slug}/index.html`, postPage(post))
    await write(`posts/${post.slug}/index.html`, redirectPage(post.path))
  }

  if (!dev) {
    const { renderOg } = await import('./og.ts')
    await mkdir(`${DIST}/og`)
    await renderOg(`${SITE.author}, developer working on machine learning`, `${DIST}/og.png`)
    await Promise.all(posts.map(post => renderOg(post.title, `${DIST}/og/${post.slug}.png`)))
  }

  return posts.length
}

if (import.meta.main)
  console.log(`Built ${await build()} posts into ${DIST}/`)
