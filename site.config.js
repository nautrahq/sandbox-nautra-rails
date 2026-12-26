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
    { part: 'ruby', count: 9960, until: 'Booting Puma', say: 'Ruby を起動しています' },
    { part: 'rails', count: 10990, until: 'Listening on', say: 'Puma が Rails を読み込んでいます' },
    { part: 'app', count: 11360, say: '最初のページを Rails に頼んでいます' }
  ],
  parts: [
    { id: 'screen', name: '画面', about: 'クリックもフォームも Rails に届く', colors: ['#ffffff', '#d5d0e2', '#c1bbd2'] },
    { id: 'app', name: '発表一覧アプリ + SQLite', about: 'データは SQLite のファイルに保存', logos: [[icon(sqlite, '#003B57'), 25, 25, 50]], colors: ['#e8f3f9', '#1b6d94', '#0f4f70'] },
    { id: 'rails', name: 'Rails 8.1 + Puma', about: 'gem 一式。HTTP で応答', logos: [[rails, 6, 24, 52], [puma, 64, 34, 32]], colors: ['#f7eef0', '#e02a2b', '#b80001'] },
    { id: 'ruby', name: 'Ruby 3.4', about: '公式イメージのまま', logos: [[icon(ruby, '#CC342D'), 24, 24, 52]], colors: ['#fbe9e6', '#d9534a', '#b3261f'] },
    { id: 'linux', name: 'Alpine Linux', about: 'arm64 用のファイル一式', logos: [[icon(alpine, '#0D597F'), 24, 24, 52]], colors: ['#e6f0f5', '#2a7299', '#0d597f'] },
    { id: 'nautra', name: 'Nautra', about: 'arm64 の命令を Wasm に変換', logos: [[nautra, 21, 21, 58]], colors: ['#160f30', '#654ff0', '#3c1aa6'] }
  ]
};
