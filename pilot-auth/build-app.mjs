import { cpSync, mkdirSync } from 'node:fs';

const output = new URL('./dist/', import.meta.url);
mkdirSync(output, { recursive: true });
cpSync(new URL('./app/index.html', import.meta.url), new URL('index.html', output));
cpSync(new URL('./app/pdf-editor/index.html', import.meta.url), new URL('pdf-editor/index.html', output));
for (const name of ['fin-rez-excel.js', 'tax-report.html']) {
  cpSync(new URL('../' + name, import.meta.url), new URL(name, output));
}
