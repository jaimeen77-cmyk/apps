const join = (...a) => a.join('/'); module.exports = { join, resolve: join, basename: (p) => String(p).split('/').pop(), dirname: (p) => String(p).split('/').slice(0, -1).join('/') };
