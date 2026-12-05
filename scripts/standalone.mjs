import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

const dir = path.resolve('.build/client');
let html = await readFile(path.join(dir, 'index.html'), 'utf8');
const scripts = [
  ...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"[^>]*><\/script>/g),
];
for (const [tag, file] of scripts) {
  const code = (await readFile(path.join(dir, file), 'utf8')).replace(
    /<\/script/gi,
    '<\\/script',
  );
  html = html.replace(tag, () => '<script type="module">' + code + '</script>');
}
const styles = [
  ...html.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g),
];
for (const [tag, file] of styles) {
  const css = await readFile(path.join(dir, file), 'utf8');
  html = html.replace(tag, () => '<style>' + css + '</style>');
}
const noticePaths = [
  'LICENSE',
  'licenses/runtime-components.txt',
  'licenses/Bricolage-Grotesque.txt',
  'licenses/Nunito-Sans.txt',
];
const notices = await Promise.all(
  noticePaths.map((file) => readFile(file, 'utf8')),
);
const licenseText = notices.join('\n\n').replace(/<\/script/gi, '<\\/script');
html = html.replace(
  '</body>',
  () =>
    '<script type="text/plain" id="third-party-licenses">' +
    licenseText +
    '</script></body>',
);
await mkdir('demo', { recursive: true });
await writeFile('demo/io.schoola.html', html);
console.log('Demo siap di demo/io.schoola.html');
