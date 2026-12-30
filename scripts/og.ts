// Open Graph images, 1200x630
import { Buffer } from 'node:buffer'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import satori from 'satori'
import sharp from 'sharp'
import { SITE } from './site.ts'

// Satori reads TTF/OTF/WOFF, not WOFF2
const load = (file: string) => readFile(fileURLToPath(import.meta.resolve(file)))
const lato = await load('@fontsource/lato/files/lato-latin-400-normal.woff')
const chinese = await load('@fontsource/noto-sans-sc/files/noto-sans-sc-chinese-simplified-400-normal.woff')

export async function renderOg(title: string, output: string) {
  const svg = await satori(
    {
      type: 'div',
      props: {
        style: {
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          width: '100%',
          height: '100%',
          background: '#ffffff',
          padding: '80px',
          fontFamily: 'Lato, Noto Sans SC',
        },
        children: [
          {
            type: 'div',
            props: {
              style: {
                fontSize: title.length > 40 ? '64px' : '76px',
                color: '#111111',
                lineHeight: 1.2,
                letterSpacing: '-0.015em',
                maxWidth: '1000px',
              },
              children: title,
            },
          },
          {
            type: 'div',
            props: {
              style: {
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '30px',
              },
              children: [
                { type: 'div', props: { style: { color: '#57606a' }, children: SITE.author } },
                { type: 'div', props: { style: { color: '#1772d0' }, children: 'rainxchzed.dev' } },
              ],
            },
          },
        ],
      },
    },
    {
      width: 1200,
      height: 630,
      fonts: [
        { name: 'Lato', data: lato, weight: 400, style: 'normal' },
        { name: 'Noto Sans SC', data: chinese, weight: 400, style: 'normal' },
      ],
    },
  )
  await sharp(Buffer.from(svg)).png().toFile(output)
}
