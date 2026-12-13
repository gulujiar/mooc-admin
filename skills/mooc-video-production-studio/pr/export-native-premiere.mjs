import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { JSDOM } from 'jsdom';
import { exportNativePremiere } from '../src/features/mooc-editor/native-premiere.ts';

const [inputXml, templatePrproj, outputPrproj, ...flags] = process.argv.slice(2);
const effectMode = flags.includes('--keep-clip-effects');
if (flags.some(flag => flag !== '--keep-clip-effects')) throw new Error('只支持用户 PR 参考工程效果；小窗自动识别与蒙版重建已停用。');
if (!inputXml || !templatePrproj || !outputPrproj || !/\.prproj$/i.test(outputPrproj) ||
    [inputXml, templatePrproj].some(p => path.resolve(p) === path.resolve(outputPrproj)))
  throw new Error('Usage: npx tsx scripts/export-native-premiere.mjs input.xml same-course-template.prproj output.prproj [--keep-clip-effects]');
const dom = new JSDOM();
for (const key of ['DOMParser', 'XMLSerializer']) globalThis[key] = dom.window[key];
const result = exportNativePremiere(await readFile(inputXml, 'utf8'), new Uint8Array(await readFile(templatePrproj)), { unifyCameraEffects: !effectMode });
await writeFile(outputPrproj, result.bytes, { flag: 'wx' });
await writeFile(outputPrproj + '.report.json', JSON.stringify(result.report, null, 2), { flag: 'wx' });
console.log(JSON.stringify({ ...result.report, output: path.resolve(outputPrproj) }));
