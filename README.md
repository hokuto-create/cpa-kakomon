# cpa-kakomon

公認会計士試験（短答式）の過去問を、年度別・分野別に解くサイトです。

https://hokuto-create.github.io/cpa-kakomon/

- 今は企業法だけです。平成25年〜令和8年の本試験 27回・532問が入っています。正解は試験当時のものです
- 本試験の問題は、公認会計士・監査審査会がウェブサイトで公表したものを hokuto-create が加工しました。出典は [data/exam](data/exam/README.md) にあります
- 解説・分野別・苦手分析は準備中です
- 解いた記録は、使っている端末の中だけに保存します。サーバーには送りません
- 公認会計士・監査審査会が作成・監修したものではありません

## 動かす

Node.js 22.12 以上が必要です。

```sh
npm install
npm run dev     # 手元で開く
npm test        # テスト
npm run build   # データを点検して dist/ に作る
```
