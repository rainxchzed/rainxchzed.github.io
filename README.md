**[rainxchzed.dev](https://rainxchzed.dev)**

personal site of Usmon, a developer working on machine learning

## how it works

Plain HTML and one inlined stylesheet, no framework. [`scripts/build.ts`](./scripts/build.ts) turns the Markdown in [`pages/`](./pages) into `dist/`, which GitHub Pages serves.

|                                            |                                                                                |
| :----------------------------------------- | :----------------------------------------------------------------------------- |
| [`pages/index.en.md`](./pages/index.en.md) | the home page: bio, projects, personal. `<!-- posts -->` becomes the blog list |
| [`pages/blog/`](./pages/blog)              | blog posts                                                                     |
| [`src/locales.ts`](./src/locales.ts)       | languages and their interface text                                             |
| [`src/templates.ts`](./src/templates.ts)   | HTML around the content                                                        |
| [`src/style.css`](./src/style.css)         | all of the styling                                                             |

The build also writes the RSS feed, sitemap, link-preview images and redirects from old URLs. Comments are [giscus](https://giscus.app) on GitHub Discussions.

## writing

Posts take `title`, `date`, and optional `description`, `tags`, and `draft` in their frontmatter. Drafts show up in dev but are left out of the build. Posts can also be written through the Decap CMS editor at `/admin`.

The file name is the post's URL. To change the URL of a published post, rename its files and add the old name to `OLD_SLUGS` in [`scripts/site.ts`](./scripts/site.ts), so old links redirect and the comments stay attached.

## languages

English lives at `/`, Chinese at `/zh/`. Files carry their language in the name:

```
pages/index.en.md            → /
pages/index.zh.md            → /zh/
pages/blog/my-post.en.md     → /blog/my-post/
pages/blog/my-post.zh.md     → /zh/blog/my-post/
```

- A language is published once its home page exists.
- Translating a post is optional. Without a `.zh.md` file, the Chinese blog list links to the English post and says so. `pnpm build` prints which posts are missing a version.
- `draft: true` in a translation holds back only that translation. In the English file it holds back both.
- Headings on the Chinese home page need the English ids, like `## 博客 {#blog}`, so links to sections keep working.
- Each language has its own RSS feed (`/rss.xml`, `/zh/rss.xml`). Both versions of a post share one comment thread.

## run it locally

Needs Node 24.2 or newer.

```bash
pnpm install
pnpm dev     # → http://localhost:3333, refresh to see edits
pnpm build   # → dist/
```

## credits

Design follows [Jeff Dean's homepage](https://jeffdean.info), itself inspired by [Jon Barron's](https://jonbarron.info).
