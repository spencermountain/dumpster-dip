import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const cli = fileURLToPath(new URL('../bin/dumpster-dip.js', import.meta.url))

function run(t, args, xml) {
  const cwd = mkdtempSync(join(tmpdir(), 'dip-cli-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  if (xml) writeFileSync(join(cwd, 'local dump.xml'), xml)
  const result = spawnSync(process.execPath, [cli, ...args], {
    cwd, input: '', encoding: 'utf8', timeout: 30000
  })
  assert.ifError(result.error)
  assert.doesNotMatch(result.stdout, /Which language|Downloading|What format/)
  return { ...result, output: join(cwd, 'dip') }
}

const page = '<page><title>Local</title><ns>0</ns><id>1</id><revision><id>2</id>' +
  '<text xml:space="preserve">Hello world</text></revision></page>\n</mediawiki>'

test('a local input skips the download prompts and honours output options', t => {
  const xml = '<mediawiki>\n<siteinfo><dbname>enwiki</dbname></siteinfo>\n' + page
  const result = run(t, ['--input', 'local dump.xml', '--output', 'flat', '--text'], xml)
  assert.equal(result.status, 0, result.stderr)
  assert.equal(JSON.parse(readFileSync(join(result.output, 'Local.txt'), 'utf8')), 'Hello world')
})

test('a positional filename accepts a language override for non-Wikipedia dumps', t => {
  const xml = '<mediawiki>\n<siteinfo><dbname>frwikivoyage</dbname></siteinfo>\n' + page
  const result = run(t, ['local dump.xml', '--lang', 'fr', '--output', 'ndjson', '--text'], xml)
  assert.equal(result.status, 0, result.stderr)
  assert.equal(JSON.parse(readFileSync(join(result.output, 'index.ndjson'), 'utf8')), 'Hello world')
})

test('a missing local path does not trigger a download', t => {
  const result = run(t, ['missing.xml'])
  assert.equal(result.status, 1)
  assert.match(result.stdout + result.stderr, /missing\.xml/)
  assert.equal(existsSync(result.output), false)
})

test('a missing database name fails before starting workers', t => {
  const result = run(t, ['local dump.xml'], '<mediawiki></mediawiki>')
  assert.equal(result.status, 1)
  assert.match(result.stderr, /--lang/)
  assert.equal(existsSync(result.output), false)
})

test('empty, duplicate and directory inputs do not start workers', t => {
  for (const args of [['--input'], ['one.xml', 'two.xml'], ['--input', '.']]) {
    const result = run(t, args)
    assert.equal(result.status, 1)
    assert.equal(existsSync(result.output), false)
  }
})
