import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// 本試験の問題（data/exam）に足すデータの場所。ふだんは空（data/extra）。
// アプリ版を作るときだけ、環境変数 KAKOMON_DATA で、本物の分野タグと解説の入った非公開のフォルダに替える。
const dataDir = resolve(process.env.KAKOMON_DATA ?? 'data/extra');

export default defineConfig({
  base: './', // 相対パス。GitHub Pages（/cpa-kakomon/）でも、アプリ（Capacitor）の中でも同じに動く
  plugins: [react()],
  resolve: { alias: { '@data': dataDir } },
  server: { fs: { allow: ['.', dataDir] } },
  build: { chunkSizeWarningLimit: 2000 }, // 問題は科目ごとに1つのファイルにするので、大きさの注意（500 kB）は出さない
});
