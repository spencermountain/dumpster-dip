import md5 from './md5.js'

// get ready for filename
const encodeTitle = function (title) {
  title = title || ''
  title = title.trim()
  //titlecase it
  title = title.charAt(0).toUpperCase() + title.substring(1)
  //spaces to underscores
  title = title.replace(/ /g, '_')
  // escape slashes, or possible absolute paths
  title = encodeURIComponent(title)
  // clobber any potential dot files, or relative paths
  title = title.replace(/^\./g, '\\./')
  return title
}
export default encodeTitle

// URI-encoded stems are ASCII. Check the final component including the extension,
// after any extra escaping for nested paths. A literal '+' cannot be produced
// by encodeURIComponent, so fallback names cannot shadow normal titles.
export function fileName(stem) {
  const ext = '.txt'
  if (stem.length + ext.length > 255) return '+' + md5(stem) + ext
  return stem + ext
}
