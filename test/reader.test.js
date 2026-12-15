import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import readWiki from '../src/worker/01-reader.js'

const header = '<mediawiki>\n<siteinfo><dbname>enwiki</dbname></siteinfo>\n'
const footer = '\n</mediawiki>'
const page = (id, text) =>
  '<page><title>Page ' + id + '</title><ns>0</ns><id>' + id +
  '</id><revision><id>42</id><text xml:space="preserve">' + text +
  '</text></revision></page>'

async function check(t, texts, workers, padding = '') {
  const dir = mkdtempSync(join(tmpdir(), 'dip-reader-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const file = join(dir, 'test.xml')
  const xml = texts.map((text, i) => page(i + 1, text)).join('\n')
  writeFileSync(file, header + xml + padding + footer)
  const parts = await Promise.all(Array.from({ length: workers }, async (_, index) => {
    const rows = []
    await readWiki({ file, index, workers }, row => {
      if (row.pageID) rows.push([row.pageID, row.wiki])
    })
    return rows
  }))
  assert.deepEqual(parts.flat(), texts.map((text, i) => [String(i + 1), text]))
}

test('each page keeps its full text when several cuts land inside one page', async t => {
  const texts = ['First', 'é🍀'.repeat(30000), '#REDIRECT [[First]]']
  for (const n of [1, 2, 4, 9]) await check(t, texts, n)
})

test('a cut inside or immediately after a closing tag emits the page once', async t => {
  const texts = ['First', 'Next']
  const end = header.length + page(1, texts[0]).length
  const length = end + 1 + page(2, texts[1]).length + footer.length
  for (let i = 0; i <= 7; i++) {
    await check(t, texts, 2, ' '.repeat(2 * (end - i) - length))
  }
})

test('the boundary scan keeps a closing tag split across two reads', async t => {
  // Align the midpoint so the first scan buffer ends inside the tag.
  const first = 'x'.repeat(150000)
  const end = header.length + page(1, first).length
  const length = end + 1 + page(2, '').length + footer.length
  const cut = end - 65536 + 4
  await check(t, [first, 'z'.repeat(2 * cut - length)], 2)
})
