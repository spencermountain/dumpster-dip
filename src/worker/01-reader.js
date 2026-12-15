import fs from 'fs'
import parseXml from './02-xml.js'
import readline from 'readline'
import sundayDriver from 'sunday-driver'
import { decode } from 'html-entities'
import { red } from '../_lib.js'

const dbNameRegex = /<dbname>(.+)wiki<\/dbname>/

async function findDbName(pathToFile) {
  const readable = fs.createReadStream(pathToFile)
  const reader = readline.createInterface({ input: readable })
  const maxLinesToLookAt = 50
  const line = await new Promise((resolve, reject) => {
    let i = 0
    reader.on('line', (line) => {
      i++
      if (i > maxLinesToLookAt) {
        reader.close()
        reject(`Didn't find dbname in first ${maxLinesToLookAt} lines`)
      }

      const match = line.match(dbNameRegex)
      if (match !== null) {
        const dbName = match[1]
        reader.close()
        resolve(dbName)
      }
    })
  })
  readable.close()
  return line
}

const pageEnd = Buffer.from('</page>')

// Snap neighboring workers to the same byte after a complete page. Include
// the preceding tag length in case the nominal cut is in or just after it.
async function boundary(file, size, cut) {
  if (cut === 0 || cut === size) return cut
  let offset = Math.max(0, cut - pageEnd.length)
  let tail = Buffer.alloc(0)
  for await (const chunk of fs.createReadStream(file, { start: offset })) {
    const bytes = Buffer.concat([tail, chunk])
    const index = bytes.indexOf(pageEnd)
    if (index !== -1) return offset + index + pageEnd.length
    tail = bytes.subarray(1 - pageEnd.length)
    offset += bytes.length - tail.length
  }
  return size
}

const readWiki = function (opts, eachPage) {
  const { index, workers, file } = opts
  return findDbName(file).then(async (language) => {
    const size = fs.statSync(file).size
    const start = await boundary(file, size, Math.floor(size * index / workers))
    const end = await boundary(file, size, Math.floor(size * (index + 1) / workers))
    if (start === end) return // several cuts may fall in the same page
    const driver = {
      file: file,
      start,
      end: end - 1, // sunday-driver uses an inclusive end
      splitter: '</page>',
      each: (xml, resume) => {
        let pageTitle = 'Unknown page'
        try {
          const meta = parseXml(xml)
          pageTitle = meta.title
          meta.wiki = decode(meta.wiki)
          meta.language = language
          eachPage(meta)
        } catch (e) {
          console.log(
            red(`\nWorker ${opts.index} couldn't process '${pageTitle}':\n got error ${e}`)
          )
        }
        resume()
      }
    }
    const p = sundayDriver(driver)
    p.catch((err) => {
      console.log(red('\n\n========== Worker error!  ====='))
      console.log('🚨       worker #' + opts.index + '           🚨')
      console.log(err)
      console.log('\n\n')
    })
    return p
  })
}
export default readWiki
