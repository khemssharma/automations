// Usage: npm i terser && node build.mjs
// Turns src/*.js into one-line javascript: bookmarklets.
import { readFileSync, writeFileSync } from 'node:fs';
import { minify } from 'terser';

const MAP = {
  'src/collect.js': 'indeed-collect-jobs.bookmarklet',
  'src/apply.js': 'indeed-apply-jobs.bookmarklet',
  'src/fill.js': 'indeed-auto-fill.bookmarklet',
};

for (const [src, out] of Object.entries(MAP)) {
  const res = await minify(readFileSync(src, 'utf8'), { compress: true, mangle: true, format: { comments: false } });
  const code = res.code.trim();
  // A bookmarklet URL is percent-decoded by the browser, so a literal % can corrupt the code.
  if (code.includes('%')) throw new Error(out + ': contains % - rewrite that part of ' + src);
  if (/[\r\n]/.test(code)) throw new Error(out + ': minified output is not a single line');
  writeFileSync(out, 'javascript:' + code + '\n');
  console.log(out.padEnd(34), (code.length + 11) + ' chars');
}
