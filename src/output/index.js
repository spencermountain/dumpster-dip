import makePath from '../makePath.js'
import fs from 'fs'
import encodeTitle, { fileName } from './encodeTitle.js'

import path from 'path'

// recursively create any nested directories
const writeFile = function (file, json) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, JSON.stringify(json, null, 2))
}

const append = function (file, txt) {
  fs.writeFileSync(file, txt, { flag: 'a' })
}

// modes:  nested | flat | ndjson
const output = function (res, title, opts) {
  const { outputDir, outputMode } = opts
  let dir = outputDir
  if (outputMode === 'flat') {
    title = encodeTitle(title)
    dir = path.join(dir, fileName(title))
    writeFile(dir, res.body)
  } else if (outputMode === 'encyclopedia' || outputMode === 'encyclopedia-one') {
    let title = encodeTitle(res.title)
    let c = title.substring(0, 1).toLowerCase() || '-'
    dir = path.join(dir, c, fileName(title))
    writeFile(dir, res.body)
  } else if (outputMode === 'encyclopedia-two' || outputMode === 'encyclopedia-2') {
    let title = encodeTitle(res.title)
    let c = title.substring(0, 2).toLowerCase() || '--'
    dir = path.join(dir, c, fileName(title))
    writeFile(dir, res.body)
  } else if (outputMode === 'ndjson') {
    dir = path.join(dir, './index.ndjson')
    append(dir, JSON.stringify(res.body) + '\n')
  } else {
    // (nested hash)
    dir = path.join(dir, makePath(title))
    writeFile(dir, res.body)
  }
}
export default output
