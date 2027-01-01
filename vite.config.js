import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// 本試験の問題（data/exam）に足すデータの場所。ふだんは空（data/extra）。
// アプリ版を作るときだけ、環境変数 KAKOMON_DATA で、本物の分野タグと解説の入った非公開のフォルダに替える。
const dataDir = resolve(process.env.KAKOMON_DATA ?? 'data/extra');

// 版（中身のハッシュ）を index.html の <meta name="app-version"> と version.json に入れる。
// ページは開いたとき・アプリに戻ったときに version.json と比べ、違えば開き直す（src/update.js）
function appVersion() {
  let version = '';
  return {
    name: 'app-version',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html, { bundle }) {
        const files = Object.values(bundle ?? {})
          .map((file) => `${file.fileName}\n${file.type === 'chunk' ? file.code : file.source}`)
          .sort();
        version = createHash('sha256').update(html).update(files.join('\n')).digest('hex').slice(0, 12);
        return [{ tag: 'meta', attrs: { name: 'app-version', content: version }, injectTo: 'head' }];
      },
    },
    writeBundle({ dir }) {
      writeFileSync(join(dir, 'version.json'), `${JSON.stringify({ version })}\n`);
    },
  };
}

export default defineConfig({
  base: './', // 相対パス。GitHub Pages（/cpa-kakomon/）でも、アプリ（Capacitor）の中でも同じに動く
  plugins: [react(), appVersion()],
  resolve: { alias: { '@data': dataDir } },
  server: { fs: { allow: ['.', dataDir] } },
  build: { chunkSizeWarningLimit: 2000 }, // 問題は科目ごとに1つのファイルにするので、大きさの注意（500 kB）は出さない
});
