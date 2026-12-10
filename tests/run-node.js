import { runTests } from './tests.js';

import { readFileSync } from 'node:fs';
import { globSync } from 'node:fs';

let fails = await runTests();

// Только в node: файлы PWA в порядке.
const root = new URL('../', import.meta.url);
const sw = readFileSync(new URL('sw.js', root), 'utf8');
const ver = readFileSync(new URL('js/version.js', root), 'utf8').match(/VERSION = '([\d.]+)'/)[1];
const swVer = sw.match(/VERSION = '([\d.]+)'/)[1];
const check = (ok, msg) => { console.log(`${ok ? '✔' : '✘'} ${msg}`); if (!ok) fails++; };
check(ver === swVer, `версия в sw.js (${swVer}) = js/version.js (${ver})`);
const jsFiles = globSync('js/**/*.js', { cwd: root.pathname });
const missing = jsFiles.filter((f) => !sw.includes(`'${f}'`));
check(missing.length === 0, `все файлы js в офлайн-кэше${missing.length ? ': нет ' + missing.join(', ') : ''}`);
JSON.parse(readFileSync(new URL('manifest.webmanifest', root), 'utf8'));
check(true, 'manifest.webmanifest читается');
process.exit(fails ? 1 : 0);
