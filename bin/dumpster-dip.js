#!/usr/bin/env node
import prompt from 'prompt'
import optimist from 'optimist'
import dlWiki from './download/dump-dl.js'
import dlPageviews from './download/pageviews-dl.js'
import dumpster from '../src/index.js'
import fs from 'fs'
import path from 'path'
import { whichFormat } from './prompts.js'
import { checkFile } from '../src/pool/prep.js'
import { findDbName } from '../src/worker/01-reader.js'

const dir = process.cwd()

var schema = {
  properties: {
    lang: {
      type: 'string',
      description: '\nWhich language wikipedia to download? (please use 2-letter code)',
      mesage: "Use 'fr' to download the french wikipedia, etc.",
      required: true,
      default: 'en'
    }
    // output: {
    //   description: '\nWhat format do you want the results to be?',
    //   message: 'hash, flat, encyclopedia, enclyclopedia-two, or ndjson',
    //   default: 'hash'
    // }
    // pageviews: {
    //   description: 'Do you also want to download pageviews data? y/n',
    //   message: 'To include pageview data, type y',
    //   validator: /y[es]*|n[o]?/,
    //   default: 'n'
    // },
  }
}

console.log('\n\nWelcome to dumpster-dip\n   a utility to download and parse a wikimedia dump.\n\n')
const args = optimist.string(['_', 'input', 'lang', 'output']).boolean('text').argv
const inputs = args.input === undefined ? args._ : [args.input, ...args._]
const [input] = inputs
const local = inputs.length === 1
if (inputs.length > 1 || (local && (typeof input !== 'string' || !input))) {
  console.error('Provide one XML dump path as a filename or with --input')
  process.exit(1)
}

let file
let language
let outputMode = args.output
if (local) {
  file = path.resolve(dir, input)
  checkFile(file)
  if (!fs.statSync(file).isFile()) {
    console.error(`Expected an XML file: ${file}`)
    process.exit(1)
  }
  // Check once before starting workers so a bad header cannot stall the pool.
  try {
    language = await findDbName(file, args.lang)
  } catch (err) {
    console.error(err.message)
    process.exit(1)
  }
} else {
  prompt.start()
  prompt.override = args
  const { lang } = await prompt.get(schema)
  file = path.join(dir, `./${lang}wiki-latest-pages-articles.xml`)
  if (!outputMode) outputMode = (await whichFormat()).size

  if (args.pageviews === 'y') {
    console.log('Downloading wikipedia pageviews dataset')
    await dlPageviews(dir)
  }

  if (!fs.existsSync(file)) {
    console.log(`Downloading ${lang} wikipedia dump`)
    await dlWiki(lang, dir)
  }
}

console.log('\n\nBeginning to process wikipedia dump:\n')
let opts = {
  input: file,
  language,
  outputMode: outputMode || 'hash',
  pageviews: !local && args.pageviews === 'y',
  parse: function (doc) {
    return doc.json()
  }
}
if (args.text) {
  opts.parse = function (doc) {
    return doc.text()
  }
}
await dumpster(opts)
