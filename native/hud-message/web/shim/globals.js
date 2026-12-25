export { Buffer } from 'buffer';
export const process = { version: 'v0', hrtime: () => { const t = performance.now(); return [Math.floor(t / 1000), Math.floor(t % 1000 * 1e6)]; }, env: {}, argv: [], platform: 'web', once() {}, on() {}, nextTick: (f) => Promise.resolve().then(f), memoryUsage: () => ({ rss: 0, heapUsed: 0 }) };
