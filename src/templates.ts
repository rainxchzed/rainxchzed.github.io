import { readFileSync } from 'node:fs'
import { SITE } from '../scripts/site.ts'

export interface Post {
  slug: string
  path: string
  title: string
  description?: string
  date: Date
  draft: boolean
  html: string
}

const escape = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;')

function time(date: Date, options: Intl.DateTimeFormatOptions) {
  // Frontmatter dates have no time zone, YAML reads them as UTC
  const text = date.toLocaleDateString('en-US', { ...options, timeZone: 'UTC' })
  return `<time datetime="${date.toISOString().slice(0, 10)}">${text}</time>`
}

function layout(page: {
  title: string
  body: string
  path?: string
  description?: string
  image?: string
  className?: string
}) {
  const title = page.title === SITE.author ? page.title : `${page.title} - ${SITE.author}`
  const description = page.description || SITE.description
  const css = readFileSync('src/style.css', 'utf-8')

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)}</title>
<meta name="author" content="${SITE.author}">
<meta name="description" content="${escape(description)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${SITE.title}">
<meta property="og:title" content="${escape(title)}">
<meta property="og:description" content="${escape(description)}">
<meta property="og:image" content="${SITE.url}${page.image || '/og.png'}">
<meta name="twitter:card" content="summary_large_image">
${page.path ? `<meta property="og:url" content="${SITE.url}${page.path}">\n<link rel="canonical" href="${SITE.url}${page.path}">` : ''}
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="alternate" type="application/rss+xml" title="${SITE.title}" href="/rss.xml">
<link rel="preload" href="/fonts/lato-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<style>${css}</style>
<script data-goatcounter="https://rainxchzed.goatcounter.com/count" async src="https://gc.zgo.at/count.js"></script>
</head>
<body${page.className ? ` class="${page.className}"` : ''}>
${page.body}
<footer>
<span>${SITE.author}</span>
<span>Design inspired by the homepages of <a href="https://jeffdean.info" target="_blank" rel="noopener">Jeff Dean</a> and <a href="https://jonbarron.info" target="_blank" rel="noopener">Jon Barron</a>.</span>
</footer>
</body>
</html>
`
}

export function homePage(home: { title: string, photo: string, photoAlt: string, bio: string, sections: string }, posts: Post[]) {
  const list = posts.map(post => `<li>${time(post.date, { month: 'short', year: 'numeric' })}<a href="${post.path}">${escape(post.title)}</a>${post.draft ? ' (draft)' : ''}</li>`)

  return layout({
    title: home.title,
    path: '/',
    body: `<header class="hero">
<div class="bio">
<h1>${escape(home.title)}</h1>
${home.bio}
<nav class="links" aria-label="Profile links">
<button type="button" popovertarget="email">Email</button>
<a href="https://github.com/rainxchzed" target="_blank" rel="noopener">GitHub</a>
<a href="https://linkedin.com/in/rainxchzed" target="_blank" rel="noopener">LinkedIn</a>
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

const breadcrumb = `<nav class="links"><a href="/">${SITE.author}</a><a href="/#blog">Blog</a></nav>`

export function postPage(post: Post) {
  return layout({
    title: post.title,
    description: post.description,
    path: post.path,
    image: `/og/${encodeURIComponent(post.slug)}.png`,
    className: 'post',
    body: `${breadcrumb}
<main>
<h1>${escape(post.title)}</h1>
${time(post.date, { month: 'long', day: 'numeric', year: 'numeric' })}
<article>
${post.html}
</article>
<p>Get new posts by <a href="https://buttondown.com/rainxchzed" target="_blank" rel="noopener">email</a> or <a href="/rss.xml">RSS</a>.</p>
${comments(post)}
</main>`,
  })
}

// Giscus, backed by this repo's GitHub Discussions. Threads are titled after the
// old `/posts/<slug>/` URLs, so the term stays pinned to keep them attached.
function comments(post: Post) {
  return `<script src="https://giscus.app/client.js"
data-repo="rainxchzed/rainxchzed.github.io"
data-repo-id="R_kgDOR_9_JA"
data-category="General"
data-category-id="DIC_kwDOR_9_JM4C6poe"
data-mapping="specific"
data-term="posts/${encodeURIComponent(post.slug)}/"
data-strict="0"
data-reactions-enabled="1"
data-emit-metadata="0"
data-input-position="top"
data-theme="light"
data-lang="en"
data-loading="lazy"
crossorigin="anonymous" async></script>`
}

export function simplePage(title: string, html: string) {
  return layout({
    title,
    className: 'post',
    body: `${breadcrumb}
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
