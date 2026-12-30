// Turns pages/ into plain HTML in dist/, in every language: home, posts, 404, RSS, sitemap, link-preview images, redirects.
import type { PluginSimple } from 'markdown-exit'
import type { Locale } from '../src/locales.ts'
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
import { DEFAULT_LOCALE, LIVE_LOCALES, LOCALES } from '../src/locales.ts'
import { homePage, homes, postPage, redirectPage, simplePage } from '../src/templates.ts'
import { OLD_SLUGS, SITE } from './site.ts'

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

// `## 博客 {#blog}` sets the heading's id, so anchors can stay the same in every language
const headingIds: PluginSimple = (md) => {
  md.core.ruler.push('heading_ids', (state) => {
    state.tokens.forEach((token, i) => {
      const text = token.type === 'heading_open' && state.tokens[i + 1].children?.at(-1)
      const match = text && /\s*\{#([\w-]+)\}$/.exec(text.content)
      if (match) {
        token.attrSet('id', match[1])
        text.content = text.content.slice(0, match.index)
      }
    })
  })
}

const markdown = createMarkdownExit({ html: true, linkify: true, typographer: true, quotes: '""\'\'' })
  .use(shiki({ theme: 'github-light' }))
  .use(deflist)
  .use(headingIds)
  .use(anchor as unknown as PluginSimple, { slugify, tabIndex: false })
  .use(linkAttributes, {
    matcher: (link: string) => /^https?:\/\//.test(link),
    attrs: { target: '_blank', rel: 'noopener' },
  })

async function readPage(file: string) {
  const { data, content } = matter(await readFile(file, 'utf-8'))
  return { data, content }
}

/** One post, in whichever languages it exists */
type Entry = Partial<Record<Locale, Post>>

// Posts are `<slug>.<locale>.md`. Without a locale it's the default language.
const POST_FILE = new RegExp(`^(.+?)(?:\\.(${Object.keys(LOCALES).join('|')}))?\\.md$`)

async function readPosts(drafts: boolean) {
  const entries = new Map<string, Entry>()
  for await (const file of glob('pages/blog/*.md')) {
    const { data, content } = await readPage(file)
    // The CMS copies shared fields such as the date into a translation that isn't written yet
    if (!data.title || !content.trim())
      continue
    const [, slug, locale = DEFAULT_LOCALE] = POST_FILE.exec(basename(file)) as unknown as [string, string, Locale?]
    if (!LIVE_LOCALES.includes(locale))
      continue
    const entry = entries.get(slug) ?? {}
    entries.set(slug, entry)
    entry[locale] = {
      slug,
      originalSlug: OLD_SLUGS[slug] ?? slug,
      locale,
      path: `${LOCALES[locale].base}/blog/${encodeURIComponent(slug)}/`,
      title: data.title,
      description: data.description,
      date: new Date(data.date),
      draft: !!data.draft,
      html: await markdown.renderAsync(content),
    }
  }

  return [...entries.values()]
    .map((entry) => {
      // A draft translation is held back alone, a draft original holds back everything
      if (!drafts) {
        if (entry[DEFAULT_LOCALE]?.draft)
          return {}
        for (const post of versionsOf(entry)) {
          if (post.draft)
            delete entry[post.locale]
        }
      }
      return entry
    })
    .filter(entry => versionsOf(entry).length)
    .sort((a, b) => +versionsOf(b)[0].date - +versionsOf(a)[0].date)
}

/** Default language first */
function versionsOf(entry: Entry) {
  return LIVE_LOCALES.flatMap(locale => entry[locale] ?? [])
}

async function write(path: string, content: string) {
  const file = join(DIST, path)
  await mkdir(dirname(file), { recursive: true })
  await writeFile(file, content)
}

function feed(locale: Locale, posts: Post[]) {
  const { base, lang, description } = LOCALES[locale]
  const home = `${SITE.url}${base}/`
  const author = { name: SITE.author, link: SITE.url }
  const feed = new Feed({
    title: SITE.title,
    description,
    id: home,
    link: home,
    language: lang,
    image: `${SITE.url}${base}/og.png`,
    favicon: `${SITE.url}/favicon.svg`,
    copyright: `2026-PRESENT © ${SITE.author}`,
    feedLinks: { rss: `${home}rss.xml` },
    author,
  })
  for (const post of posts) {
    feed.addItem({
      title: post.title,
      // GUIDs stay on the first URL a post had so feed readers don't re-list old entries
      id: locale === DEFAULT_LOCALE
        ? `${SITE.url}/posts/${post.originalSlug}/`
        : `${SITE.url}${base}/blog/${encodeURIComponent(post.originalSlug)}/`,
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

async function buildHome(locale: Locale, posts: Post[]) {
  const { data, content } = await readPage(`pages/index.${locale}.md`)
  // Everything before the first `##` sits next to the photo
  const split = content.search(/^## /m)
  return homePage(locale, {
    title: data.title,
    photo: data.photo,
    photoAlt: data.photoAlt,
    bio: await markdown.renderAsync(content.slice(0, split)),
    sections: await markdown.renderAsync(content.slice(split)),
  }, posts)
}

export async function build({ dev = false } = {}) {
  const entries = await readPosts(dev)
  const posts = entries.flatMap(versionsOf)
  const notFound = await readPage('pages/404.md')

  await rm(DIST, { recursive: true, force: true })
  await cp('public', DIST, { recursive: true })
  for (const font of FONTS)
    await cp(fileURLToPath(import.meta.resolve(`@fontsource/lato/files/${font}.woff2`)), `${DIST}/fonts/${font}.woff2`)

  for (const locale of LIVE_LOCALES) {
    const { base } = LOCALES[locale]
    // Posts without a version in this language are listed in the one they have
    await write(`${base}/index.html`, await buildHome(locale, entries.map(entry => entry[locale] ?? versionsOf(entry)[0])))
    await write(`${base}/rss.xml`, feed(locale, posts.filter(post => post.locale === locale)))
    await write(`${base}/blog/index.html`, redirectPage(`${base}/#blog`))
  }
  for (const entry of entries) {
    const versions = versionsOf(entry)
    for (const post of versions) {
      const blog = `${LOCALES[post.locale].base}/blog`
      await write(`${blog}/${post.slug}/index.html`, postPage(post, versions))
      if (post.originalSlug !== post.slug)
        await write(`${blog}/${post.originalSlug}/index.html`, redirectPage(post.path))
    }
    // The blog used to live at /posts
    await write(`posts/${versions[0].originalSlug}/index.html`, redirectPage(versions[0].path))
  }
  await write('posts/index.html', redirectPage('/#blog'))
  await write('projects/index.html', redirectPage('/#projects'))
  // GitHub Pages serves this one file for every missing page, so it covers all languages
  await write('404.html', simplePage(notFound.data.title, await markdown.renderAsync(notFound.content)))
  await write('sitemap.xml', sitemap([...homes, ...posts].map(page => page.path)))

  if (!dev) {
    const { renderOg } = await import('./og.ts')
    for (const locale of LIVE_LOCALES)
      await mkdir(`${DIST}${LOCALES[locale].base}/og`)
    await Promise.all([
      ...LIVE_LOCALES.map(locale => renderOg(LOCALES[locale].preview, `${DIST}${LOCALES[locale].base}/og.png`)),
      ...posts.map(post => renderOg(post.title, `${DIST}${LOCALES[post.locale].base}/og/${post.slug}.png`)),
    ])
  }

  return entries
}

if (import.meta.main) {
  const entries = await build()
  console.log(`Built ${entries.length} posts into ${DIST}/`)
  for (const locale of LIVE_LOCALES) {
    const missing = entries.filter(entry => !entry[locale]).map(entry => versionsOf(entry)[0].slug)
    if (missing.length)
      console.log(`No ${locale} version: ${missing.join(', ')}`)
  }
}
