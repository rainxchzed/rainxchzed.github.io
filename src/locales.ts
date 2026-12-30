// Everything on the site that isn't Markdown content, per language.
// To add a language: add it here, add pages/index.<locale>.md, and list it in public/admin/config.yml.
import { existsSync } from 'node:fs'

export type Locale = 'en' | 'zh'

interface Strings {
  /** Name of the language in that language, used by the language switch */
  name: string
  /** For `lang` and `hreflang` */
  lang: string
  ogLocale: string
  giscus: string
  /** URL prefix */
  base: string
  description: string
  /** Text on the home page's link-preview image */
  preview: string
  profileLinks: string
  email: string
  blog: string
  draft: string
  /** Marks a post in the blog list that only exists in the other language */
  onlyIn: Record<Locale, string>
  subscribe: string
  credit: string
}

const jeff = '<a href="https://jeffdean.info" target="_blank" rel="noopener">Jeff Dean</a>'
const jon = '<a href="https://jonbarron.info" target="_blank" rel="noopener">Jon Barron</a>'
const newsletter = 'href="https://buttondown.com/rainxchzed" target="_blank" rel="noopener"'

export const LOCALES: Record<Locale, Strings> = {
  en: {
    name: 'English',
    lang: 'en',
    ogLocale: 'en_US',
    giscus: 'en',
    base: '',
    description: 'Developer working on machine learning. Previously Android & Kotlin Multiplatform.',
    preview: 'Usmon N., developer working on machine learning',
    profileLinks: 'Profile links',
    email: 'Email',
    blog: 'Blog',
    draft: ' (draft)',
    onlyIn: { en: '', zh: ' (in Chinese)' },
    subscribe: `Get new posts by <a ${newsletter}>email</a> or <a href="/rss.xml">RSS</a>.`,
    credit: `Design inspired by the homepages of ${jeff} and ${jon}.`,
  },
  zh: {
    name: '中文',
    lang: 'zh-Hans',
    ogLocale: 'zh_CN',
    giscus: 'zh-CN',
    base: '/zh',
    description: '做机器学习的开发者，之前做 Android 和 Kotlin Multiplatform。',
    preview: '做机器学习的开发者',
    profileLinks: '个人链接',
    email: '邮箱',
    blog: '博客',
    draft: '（草稿）',
    onlyIn: { en: '（英文）', zh: '' },
    subscribe: `通过<a ${newsletter}>邮件</a>（英文）或 <a href="/zh/rss.xml">RSS</a> 订阅新文章。`,
    credit: `设计灵感来自 ${jeff} 和 ${jon} 的主页。`,
  },
}

export const DEFAULT_LOCALE: Locale = 'en'

/** Languages that are live: one is published once its home page exists */
export const LIVE_LOCALES = (Object.keys(LOCALES) as Locale[]).filter(locale => existsSync(`pages/index.${locale}.md`))
