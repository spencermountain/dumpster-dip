import encodeTitle from './output/encodeTitle.js'
import toNested from './output/nested-path.js'

// a helper function for export as 'dumpster-dip/nested-path'
const makePath = function (str) {
  return toNested(encodeTitle(str))
}
export default makePath