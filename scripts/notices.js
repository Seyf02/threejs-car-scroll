// Dağıtımda proje ve bağımlılık bildirimlerini dosyalarla birlikte taşı.
import { readFileSync, writeFileSync } from 'node:fs';

const read = file => readFileSync(file, 'utf8');
const notices = [read('LICENSE')];
for (const name of ['three', 'lenis', '@fontsource/unbounded', '@fontsource/jetbrains-mono', '@fontsource-variable/manrope']) {
  notices.push(name + '\n' + read('node_modules/' + name + '/LICENSE'));
}
for (const file of ['gsap-core', 'ScrollTrigger']) {
  const source = read('node_modules/gsap/' + file + '.js');
  const start = source.indexOf('/*!');
  const end = source.indexOf('*/', start);
  if (start < 0 || end < 0) throw new Error(file + ' için lisans bildirimi bulunamadı');
  notices.push(source.slice(start, end + 2));
}
writeFileSync('dist/LICENSES.txt', notices.join('\n\n---\n\n'));
