/* Single-source pointer (Stage 12).
 *
 * The canonical universal frame driver lives at ../src/universal_frame_driver.js and is
 * loaded directly by every scene page. This file exists so Node-side tooling can require
 * it from the template directory; it contains NO logic and never duplicates the driver.
 */
if (typeof module === 'object' && module.exports) {
  module.exports = require('../src/universal_frame_driver.js');
}
