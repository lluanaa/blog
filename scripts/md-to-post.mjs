#!/usr/bin/env node
// Converts a .md file (with frontmatter) into a .ts post and registers it in index.ts.
//
// Expected .md format:
//
// ---
// slug: field-mask
// title: title in portuguese
// title_en: title in english
// excerpt: summary in portuguese
// excerpt_en: summary in english
// date: 2025-04-20
// readTime: 8
// tags: protobuf, golang, microservices
// gopher: /images/GOPHER_LAPTOP.png
// ---
//
// content in portuguese (plain markdown, ```code``` etc. allowed)
//
// <!-- en -->
//
// content in english (optional; if missing, content_en stays empty)

import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const postsDir = path.join(__dirname, '..', 'src', 'data', 'posts')
const indexPath = path.join(postsDir, 'index.ts')

const [, , mdPathArg] = process.argv

if (!mdPathArg) {
  console.error('usage: npm run md-to-post -- path/to/post.md')
  process.exit(1)
}

const mdPath = path.resolve(mdPathArg)
if (!existsSync(mdPath)) {
  console.error(`file not found: ${mdPath}`)
  process.exit(1)
}

const raw = readFileSync(mdPath, 'utf8').replace(/\r\n/g, '\n')

const fmMatch = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/)
if (!fmMatch) {
  console.error('frontmatter not found (--- ... --- block at the top of the file)')
  process.exit(1)
}

const [, fmBlock, body] = fmMatch

// simple "key: value" parser (one line per key, no nested YAML)
const meta = {}
for (const line of fmBlock.split('\n')) {
  if (!line.trim()) continue
  const m = line.match(/^([a-zA-Z_]+):\s*(.*)$/)
  if (!m) continue
  const [, key, value] = m
  meta[key.trim()] = value.trim()
}

const required = ['slug', 'title', 'date']
for (const key of required) {
  if (!meta[key]) {
    console.error(`frontmatter missing required field: ${key}`)
    process.exit(1)
  }
}

const [ptContent, enContent = ''] = body.split(/<!--\s*en\s*-->/i).map((s) => s.trim())

const tags = meta.tags
  ? meta.tags.split(',').map((t) => t.trim()).filter(Boolean)
  : []

const slug = meta.slug
  .toLowerCase()
  .normalize('NFD')
  .replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-+|-+$/g, '')
const postFile = path.join(postsDir, `${slug}.ts`)
const isUpdate = existsSync(postFile)

// escape backticks and ${ so the template literal doesn't break
const escapeTemplate = (s) => s.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${')

const esc = (s) => (s || '').replace(/'/g, "\\'")

const template = `import type { Post } from './types'

export const post: Post = {
  slug: '${esc(slug)}',
  title: '${esc(meta.title)}',
  title_en: '${esc(meta.title_en || '')}',
  excerpt: '${esc(meta.excerpt || '')}',
  excerpt_en: '${esc(meta.excerpt_en || '')}',
  content: \`
${escapeTemplate(ptContent)}
\`,
  content_en: \`
${escapeTemplate(enContent)}
\`,
  date: '${esc(meta.date)}',
  readTime: ${Number(meta.readTime) || 5},
  tags: [${tags.map((t) => `'${esc(t)}'`).join(', ')}],${meta.featured === 'true' ? '\n  featured: true,' : ''}
  gopher: '${esc(meta.gopher || '/images/GOPHER_LAPTOP.png')}',
}
`

writeFileSync(postFile, template)
console.log(isUpdate ? `updated: ${postFile}` : `created: ${postFile}`)

// wire into index.ts (idempotent: only registers if not already there)
const camelCase = slug.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase())

let indexSrc = readFileSync(indexPath, 'utf8')
const eol = indexSrc.includes('\r\n') ? '\r\n' : '\n'
const alreadyRegistered = indexSrc.includes(`from './${slug}'`)

if (alreadyRegistered) {
  console.log(`already registered in ${indexPath}, nothing to do`)
} else {
  const importLine = `import { post as ${camelCase} } from './${slug}'${eol}`
  const lastImportMatch = [...indexSrc.matchAll(/^import .*\r?\n/gm)].pop()
  if (lastImportMatch) {
    const insertAt = lastImportMatch.index + lastImportMatch[0].length
    indexSrc = indexSrc.slice(0, insertAt) + importLine + indexSrc.slice(insertAt)
  } else {
    indexSrc = importLine + indexSrc
  }

  indexSrc = indexSrc.replace(
    /(export const posts: Post\[\] = \[\r?\n)([\s\S]*?)(\r?\n\])/,
    (_, open, bodyArr, close) => `${open}${bodyArr.replace(/,\s*$/, '')},${eol}  ${camelCase}${close}`,
  )

  writeFileSync(indexPath, indexSrc)
  console.log(`updated: ${indexPath}`)
}

console.log('\ndone! check it out with npm run dev')
