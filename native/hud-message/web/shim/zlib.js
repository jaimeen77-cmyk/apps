const { unzlibSync, zlibSync } = require('fflate');
module.exports = { inflateSync: (b) => Buffer.from(unzlibSync(b)), deflateSync: (b) => Buffer.from(zlibSync(b)) };
