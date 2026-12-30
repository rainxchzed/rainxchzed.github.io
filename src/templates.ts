import type { Locale } from './locales.ts'
import { readFileSync } from 'node:fs'
import { SITE } from '../scripts/site.ts'
import { DEFAULT_LOCALE, LIVE_LOCALES, LOCALES } from './locales.ts'

/** A page in one language */
export interface Version {
  locale: Locale
  path: string
}

export interface Post extends Version {
  slug: string
  /** The slug it was first published under, which comments and RSS entries are tied to */
  originalSlug: string
  title: string
  description?: string
  date: Date
  draft: boolean
  html: string
}

const escape = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;')

function time(date: Date, locale: Locale, options: Intl.DateTimeFormatOptions) {
  // Frontmatter dates have no time zone, YAML reads them as UTC
  const text = date.toLocaleDateString(LOCALES[locale].lang, { ...options, timeZone: 'UTC' })
  return `<time datetime="${date.toISOString().slice(0, 10)}">${text}</time>`
}

export const homes: Version[] = LIVE_LOCALES.map(locale => ({ locale, path: `${LOCALES[locale].base}/` }))

function alternates(versions: Version[]) {
  if (versions.length < 2)
    return ''
  const link = (hreflang: string, path: string) => `<link rel="alternate" hreflang="${hreflang}" href="${SITE.url}${path}">`
  const fallback = versions.find(version => version.locale === DEFAULT_LOCALE) ?? versions[0]
  return [...versions.map(version => link(LOCALES[version.locale].lang, version.path)), link('x-default', fallback.path)].join('\n')
}

/** Links to the same page in the other languages */
function languageSwitch(locale: Locale, versions: Version[]) {
  return versions
    .filter(version => version.locale !== locale)
    .map(version => `<a class="language" href="${version.path}" hreflang="${LOCALES[version.locale].lang}" lang="${LOCALES[version.locale].lang}">${LOCALES[version.locale].name}</a>`)
    .join('')
}

function layout(page: {
  locale: Locale
  versions: Version[]
  title: string
  body: string
  path?: string
  description?: string
  image?: string
  className?: string
}) {
  const title = page.title === SITE.author ? page.title : `${page.title} - ${SITE.author}`
  const t = LOCALES[page.locale]
  const description = page.description || t.description
  const css = readFileSync('src/style.css', 'utf-8')

  return `<!doctype html>
<html lang="${t.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)}</title>
<meta name="author" content="${SITE.author}">
<meta name="description" content="${escape(description)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${SITE.title}">
<meta property="og:locale" content="${t.ogLocale}">
<meta property="og:title" content="${escape(title)}">
<meta property="og:description" content="${escape(description)}">
<meta property="og:image" content="${SITE.url}${page.image || `${t.base}/og.png`}">
<meta name="twitter:card" content="summary_large_image">
${page.path ? `<meta property="og:url" content="${SITE.url}${page.path}">\n<link rel="canonical" href="${SITE.url}${page.path}">` : ''}
${page.path ? alternates(page.versions) : ''}
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="alternate" type="application/rss+xml" title="${SITE.title}" href="${t.base}/rss.xml">
<link rel="preload" href="/fonts/lato-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<style>${css}</style>
<script data-goatcounter="https://rainxchzed.goatcounter.com/count" async src="https://gc.zgo.at/count.js"></script>
</head>
<body${page.className ? ` class="${page.className}"` : ''}>
${page.body}
<footer>
<span>${SITE.author}</span>
<span>${t.credit}</span>
</footer>
</body>
</html>
`
}

export function homePage(locale: Locale, home: { title: string, photo: string, photoAlt: string, bio: string, sections: string }, posts: Post[]) {
  const t = LOCALES[locale]
  const list = posts.map((post) => {
    const { lang } = LOCALES[post.locale]
    const foreign = post.locale === locale ? '' : ` hreflang="${lang}" lang="${lang}"`
    return `<li>${time(post.date, locale, { month: 'short', year: 'numeric' })}<span><a href="${post.path}"${foreign}>${escape(post.title)}</a>${t.onlyIn[post.locale]}${post.draft ? t.draft : ''}</span></li>`
  })

  return layout({
    locale,
    versions: homes,
    title: home.title,
    path: `${t.base}/`,
    body: `<header class="hero">
<div class="bio">
<h1>${escape(home.title)}</h1>
${home.bio}
<nav class="links" aria-label="${t.profileLinks}">
<button type="button" popovertarget="email">${t.email}</button>
<a href="https://github.com/rainxchzed" target="_blank" rel="noopener">GitHub</a>
<a href="https://linkedin.com/in/rainxchzed" target="_blank" rel="noopener">LinkedIn</a>
${languageSwitch(locale, homes)}
</nav>
<div id="email" popover><a href="mailto:${SITE.email}">${SITE.email}</a></div>
</div>
<img class="photo" src="${escape(home.photo)}" alt="${escape(home.photoAlt)}" width="215" height="215">
</header>
<main>
${home.sections.replace('<!-- posts -->', () => `<ul class="posts">\n${list.join('\n')}\n</ul>`)}
</main>`,
  })
}

function breadcrumb(locale: Locale, versions: Version[]) {
  const { base, blog } = LOCALES[locale]
  return `<nav class="links"><a href="${base}/">${SITE.author}</a><a href="${base}/#blog">${blog}</a>${languageSwitch(locale, versions)}</nav>`
}

export function postPage(post: Post, versions: Version[]) {
  const t = LOCALES[post.locale]
  return layout({
    locale: post.locale,
    versions,
    title: post.title,
    description: post.description,
    path: post.path,
    image: `${t.base}/og/${encodeURIComponent(post.slug)}.png`,
    className: 'post',
    body: `${breadcrumb(post.locale, versions)}
<main>
<h1>${escape(post.title)}</h1>
${time(post.date, post.locale, { month: 'long', day: 'numeric', year: 'numeric' })}
<article>
${post.html}
</article>
<p>${t.subscribe}</p>
${comments(post)}
</main>`,
  })
}

// Giscus, backed by this repo's GitHub Discussions. Threads are titled after the
// old `/posts/<slug>/` URLs, so the term stays pinned to keep them attached.
// All languages of a post share one thread.
function comments(post: Post) {
  return `<script src="https://giscus.app/client.js"
data-repo="rainxchzed/rainxchzed.github.io"
data-repo-id="R_kgDOR_9_JA"
data-category="General"
data-category-id="DIC_kwDOR_9_JM4C6poe"
data-mapping="specific"
data-term="posts/${encodeURIComponent(post.originalSlug)}/"
data-strict="0"
data-reactions-enabled="1"
data-emit-metadata="0"
data-input-position="top"
data-theme="light"
data-lang="${LOCALES[post.locale].giscus}"
data-loading="lazy"
crossorigin="anonymous" async></script>`
}

export function simplePage(title: string, html: string) {
  return layout({
    locale: DEFAULT_LOCALE,
    versions: homes,
    title,
    className: 'post',
    body: `${breadcrumb(DEFAULT_LOCALE, homes)}
<main>
<h1>${escape(title)}</h1>
<article>
${html}
</article>
</main>`,
  })
}

// GitHub Pages has no server redirects
export function redirectPage(to: string) {
  return `<!doctype html><meta charset="utf-8"><title>Moved</title><link rel="canonical" href="${SITE.url}${to}"><meta http-equiv="refresh" content="0; url=${to}"><script>location.replace('${to}' + ${to.includes('#') ? `''` : 'location.hash'})</script>`
}
