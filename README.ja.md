# Rails on Nautra

[English](README.md) | 日本語 | [中文](README.zh.md)

**試す：https://o6lvl4.github.io/sandbox-nautra-rails/**（パソコンの新しい Chrome か Edge で開いてください）

`ruby:3.4-alpine` に Rails 8.1、Puma、SQLite を載せた発表一覧アプリです。Wasm 用に作り直さず、Linux のイメージのままブラウザのタブの中で動きます。サーバーはありません。

できること：発表の追加、編集、削除。データはタブの中だけにあり、再読み込みで最初に戻ります。

## 仕組み

1. ページが arm64 Linux のイメージを静的ファイルとして読み込む
2. Web Worker の中の [Nautra](https://github.com/nautrahq/nautra) がイメージを起動し、arm64 の命令を WebAssembly に変換しながら動かす
3. `/sandbox-nautra-rails/app/` への要求を Service Worker が受け取り、イメージの中のサーバーに HTTP で届ける

WebAssembly の JSPI という機能が必要です。

## 手元で動かす

Node.js 24.19 以上と Docker が必要です。

```sh
npm install
npm run image   # Linux イメージを作り、public/image/ に置く
npm run build
npm run preview -- --port 4173
npm test        # 別の端末で。ブラウザで一通り操作する
```

## 構成

- `image/app/`、`image/template.rb`：`rails new` で作るアプリに足すもの
- `image/Dockerfile`：動かすイメージ
- `engine/`：ブラウザ用の Nautra 0.9.1（Apache-2.0）。変えたところは `engine/README.md`
- `web/`、`public/sw.js`：アプリのまわりの画面と、要求の受け渡し
- `site.config.js`、`page.json`：その画面に出す内容

ロゴは各プロジェクトのもので、使っているものを示すために載せています。Nautra のロゴは Aid-On の商標です。Rails 公式のプロジェクトではありません。
