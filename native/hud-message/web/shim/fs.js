// the few files the car app reads for its pictures, from the bundle; everything else is not there
const files = { 'bold.json': require('car/kit/fonts/bold.json'), 'gear.json': require('car/kit/fonts/gear.json'), 'korean.json': require('car/kit/fonts/korean.json'), 'label.json': require('car/kit/fonts/label.json'), 'light.json': require('car/kit/fonts/light.json'), 'num.json': require('car/kit/fonts/num.json') };
const none = () => { const e = new Error('ENOENT'); e.code = 'ENOENT'; throw e; };
module.exports = { readFileSync: (p) => { const f = files[String(p).split('/').pop()]; return f ? JSON.stringify(f) : none(); }, existsSync: () => false, readdirSync: () => [], statSync: none, lstatSync: none, openSync: none, writeFileSync: none, unlinkSync: none, renameSync: none, constants: {} };
