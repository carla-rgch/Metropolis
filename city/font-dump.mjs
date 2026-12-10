import { dumpGlyph, TRACK } from './lett.mjs';
import fs from 'fs';
const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,’\'- ÉÈÊÀÂÇÔÎÛÙ';
const out = { TRACK, glyphs: {} };
for (const ch of chars) out.glyphs[ch] = dumpGlyph(ch);
fs.writeFileSync('glyphs.json', JSON.stringify(out));
console.log(Object.keys(out.glyphs).length);
