---
name: run-replacefontselect
description: ReplaceFontSelect（目に優しいフォント置換 / NotoSansへ置換するやつの Chrome 拡張機能、default と notosans の2 variant）の起動・実行・ビルド・テスト・スクリーンショット・動作確認を行う。拡張機能を読み込んでフォント置換を確かめたい、ポップアップを撮りたいときに使う。
---

# ReplaceFontSelect の起動と動作確認

variant をビルドするとリポジトリのルートがその拡張機能になる（生成物は `.gitignore` 対象）。`.claude/skills/run-replacefontselect/driver.mjs` が headless の Chrome for Testing へ読み込む。コマンドはすべてリポジトリ直下で実行する。

## 準備

`package.json` の `packageManager` と同じ版の Bun が必要。

```bash
bun --no-env-file run deps
```

## ビルドと実行（エージェント用）

notosans を先、default を後に実行する（作業ツリーの生成物を default で終えるため）。

```bash
bun --no-env-file --bun run build:notosans
bun --no-env-file .claude/skills/run-replacefontselect/driver.mjs
bun --no-env-file --bun run build:default
bun --no-env-file .claude/skills/run-replacefontselect/driver.mjs
```

- driver は `src/content/variant.js` を読み、固定ページ（`webstore/fixtures/reading.html`）で実際に描画された書体を確かめる。default は本文フォントの選択を変え、notosans は有効・無効を切り替える。
- 成功すると `OK（コンソールエラーなし）`、終了コード 0。
- 画像は `%TEMP%\run-replacefontselect\` の `popup.png` と `article.png`（第1引数で出力先を変えられる。次の実行で上書き）。開いて目で確かめる。
- Chrome と専用プロファイルは driver が片付ける。外部には通信しない。

## テスト

```bash
bun --no-env-file --bun run test:exclusions
```

## 落とし穴

- `manifest.json`・`_locales/` などは最後にビルドした variant のもの。別の variant を確かめる前に必ずビルドし直す。
