// GitHub Pages yalnızca derleme çıktısını görür. Kaynak dalına ve dizinine dokunma.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const out = resolve('dist');
const branch = 'refs/heads/gh-pages';
for (const name of ['index.html', 'models.html', 'LICENSES.txt']) {
  if (!statSync(join(out, name)).size) throw new Error(name + ' boş');
}
writeFileSync(join(out, '.nojekyll'), '');

// Geçici bir Git indeksiyle sadece dist dosyalarından bir kayıt oluştur.
const temp = mkdtempSync(join(tmpdir(), 'car-pages-'));
try {
  const env = { ...process.env, GIT_INDEX_FILE: join(temp, 'index') };
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8', env }).trim();
  const gitDir = git('rev-parse', '--absolute-git-dir');
  const remote = git('ls-remote', '--heads', 'origin', branch);
  const parents = [];
  if (remote) {
    git('fetch', '--no-tags', 'origin', branch);
    parents.push('-p', git('rev-parse', 'FETCH_HEAD'));
  }
  git('read-tree', '--empty');
  git('-C', out, '--git-dir=' + gitDir, '--work-tree=' + out, 'add', '-f', '--', '.');
  const tree = git('write-tree');
  const files = git('ls-tree', '--name-only', tree).split('\n');
  if (files.some(f => !['.nojekyll', 'index.html', 'models.html', 'LICENSES.txt', 'assets'].includes(f))) {
    throw new Error('Beklenmeyen dosyalar var. Yayından önce dist klasörünü inceleyin.');
  }
  const revision = git('rev-parse', '--short', 'HEAD');
  const commit = git('commit-tree', tree, ...parents, '-m', 'Canlı demo ' + revision);
  git('push', 'origin', commit + ':' + branch);
} finally {
  rmSync(temp, { recursive: true, force: true });
}
