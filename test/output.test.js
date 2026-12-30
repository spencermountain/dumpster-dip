import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import makePath from '../src/makePath.js'
import output from '../src/output/index.js'

function directory(t) {
  const dir = mkdtempSync(join(tmpdir(), 'dip-output-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

function write(outputDir, outputMode, title) {
  output({ title, body: title }, title, { outputDir, outputMode })
}

test('a 255-byte filename including .txt is preserved', t => {
  const dir = directory(t)
  const title = 'A'.repeat(251)
  write(dir, 'flat', title)
  assert.deepEqual(readdirSync(dir), [title + '.txt'])
})

test('the extension counts towards the filename limit', t => {
  const dir = directory(t)
  const title = 'A'.repeat(252)
  write(dir, 'flat', title)
  const [file] = readdirSync(dir)
  assert.ok(Buffer.byteLength(file) <= 255)
  assert.equal(JSON.parse(readFileSync(join(dir, file), 'utf8')), title)
})

test('long titles sharing a prefix stay distinct in every directory layout', t => {
  const root = directory(t)
  const prefix = 'Cneoridium ' + 'é'.repeat(50)
  const titles = [prefix + '1', prefix + '2']
  for (const [mode, folder] of [
    ['flat', ''], ['encyclopedia', 'c'], ['encyclopedia-one', 'c'],
    ['encyclopedia-two', 'cn'], ['encyclopedia-2', 'cn']
  ]) {
    const dir = join(root, mode)
    for (const title of titles) write(dir, mode, title)
    const parent = join(dir, folder)
    const files = readdirSync(parent)
    assert.equal(files.length, 2)
    for (const file of files) {
      assert.ok(Buffer.byteLength(file) <= 255)
      assert.ok(file.endsWith('.txt'))
    }
    assert.deepEqual(files.map(file => JSON.parse(readFileSync(join(parent, file), 'utf8'))).sort(), titles)
  }
})

test('nested lookup and writes agree after the second encoding step', t => {
  const dir = directory(t)
  // Fits after one encoding, but the nested layout also escapes each percent sign.
  const title = 'é'.repeat(30)
  const file = makePath(title)
  assert.ok(Buffer.byteLength(basename(file)) <= 255)
  write(dir, 'hash', title)
  assert.equal(JSON.parse(readFileSync(join(dir, file), 'utf8')), title)
})
