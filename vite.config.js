import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// 問題データの場所。ふだんは公開してよいサンプル。
// アプリ版を作るときだけ、環境変数 KAKOMON_DATA で非公開のデータのフォルダに替える（4つのファイルを同じ名前で置く）。
const dataDir = resolve(process.env.KAKOMON_DATA ?? 'data/sample');

export default defineConfig({
  base: './', // 相対パス。GitHub Pages（/cpa-kakomon/）でも、アプリ（Capacitor）の中でも同じに動く
  plugins: [react()],
  resolve: { alias: { '@data': dataDir } },
  server: { fs: { allow: ['.', dataDir] } },
});
