import alpine from 'simple-icons/icons/alpinelinux.svg?raw';
import ruby from 'simple-icons/icons/ruby.svg?raw';
import sqlite from 'simple-icons/icons/sqlite.svg?raw';
import { icon } from './logos/icon.js';
import nautra from './logos/nautra.svg?url';
import puma from './logos/puma.svg?url';
import rails from './logos/rails.svg?url';

export default {
  id: 'sandbox-nautra-rails',
  name: 'Rails',
  opens: '/talks',
  port: 3000,
  memoryMiB: 512,
  // What comes up in turn: how many pieces of arm64 code Nautra has translated by then (measured,
  // for the picture only), and what the server prints when it has.
  steps: [
    { part: 'ruby', count: 9960, until: 'Booting Puma', say: { en: 'Starting Ruby', ja: 'Ruby を起動しています', zh: '正在启动 Ruby' } },
    { part: 'rails', count: 10990, until: 'Listening on', say: { en: 'Puma is loading Rails', ja: 'Puma が Rails を読み込んでいます', zh: 'Puma 正在加载 Rails' } },
    { part: 'app', count: 11360, say: { en: 'Asking Rails for the first page', ja: '最初のページを Rails に頼んでいます', zh: '正在向 Rails 请求首页' } }
  ],
  parts: [
    { id: 'screen', name: { en: 'Screen', ja: '画面', zh: '画面' }, about: { en: 'Clicks and forms reach Rails', ja: 'クリックもフォームも Rails に届く', zh: '点击和表单都会送达 Rails' }, colors: ['#ffffff', '#d5d0e2', '#c1bbd2'] },
    { id: 'app', name: { en: 'Talks app + SQLite', ja: '発表一覧アプリ + SQLite', zh: '演讲列表 + SQLite' }, about: { en: 'Data is kept in an SQLite file', ja: 'データは SQLite のファイルに保存', zh: '数据保存在 SQLite 文件中' }, logos: [[icon(sqlite, '#003B57'), 25, 25, 50]], colors: ['#e8f3f9', '#1b6d94', '#0f4f70'] },
    { id: 'rails', name: 'Rails 8.1 + Puma', about: { en: 'The gems; answers over HTTP', ja: 'gem 一式。HTTP で応答', zh: '全部 gem，通过 HTTP 响应' }, logos: [[rails, 6, 24, 52], [puma, 64, 34, 32]], colors: ['#f7eef0', '#e02a2b', '#b80001'] },
    { id: 'ruby', name: 'Ruby 3.4', about: { en: 'The official image, as it is', ja: '公式イメージのまま', zh: '官方镜像，未作改动' }, logos: [[icon(ruby, '#CC342D'), 24, 24, 52]], colors: ['#fbe9e6', '#d9534a', '#b3261f'] },
    { id: 'linux', name: 'Alpine Linux', about: { en: 'Its files for arm64', ja: 'arm64 用のファイル一式', zh: 'arm64 版的全部文件' }, logos: [[icon(alpine, '#0D597F'), 24, 24, 52]], colors: ['#e6f0f5', '#2a7299', '#0d597f'] },
    { id: 'nautra', name: 'Nautra', about: { en: 'Translates arm64 code to Wasm', ja: 'arm64 の命令を Wasm に変換', zh: '把 arm64 指令转换为 Wasm' }, logos: [[nautra, 21, 21, 58]], colors: ['#160f30', '#654ff0', '#3c1aa6'] }
  ]
};
