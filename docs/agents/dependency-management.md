# 依存管理

- 固定復元は `bun run deps`（lock 欠落・破損を拒否し、`[run] bun=true` で postinstall も Bun 実行）。通常の `bun install` 直接実行へ戻さない。ローカルでは `bun audit` で監査する。警告を除外・成功扱いにしない。
- Dependabot の通常更新 PR は維持し、Dependency validation と Verify で検証する（自動マージは両方の成功が条件。`dependabot-auto-merge.yml` の `REQUIRED_WORKFLOWS`）。手動実行は `mode=pr`（既定、`pr`・`base`・`head` 必須で本人性・最新 SHA・merge parents を検査）と `mode=main`（PR 入力を空にし既定ブランチを選ぶ。run-name `dependency-main-validation sha=...`）。
- 暫定修正: minimatch は 11.0.13 以降、multimatch は named import 対応の 8 系へ override。ESLint 設定の ESM 経路は @eslint/eslintrc@3.3.7 と @eslint/config-array@0.21.2 の最小 import patch。web-ext の Windows パス除外は 10.10.0 で公式に修正されたため patch を持たない（`bun run test:dependencies` が実 OS のパスで確認する）。
- 脆弱性対応の override: node-forge・css-what・cross-spawn・semver・node-gyp・parse5・domutils。依存元の指定範囲が追いついた更新では要否を再確認する。node-gyp は ttf2woff2 の指定（11 系）を超える 13 系（tar 8 系）を使う。
- domutils 4.1.2 は、addons-linter の cheerio 1.2.0 が使う css-select 5 系・cheerio-select 向けに、4 系で消えた再 export を `patches/domutils@4.1.2.patch` で補う。cheerio が domutils 4 系へ対応したら override と patch を外す。
- deepmerge 4.3.1（CVE-2026-93753）は公式修正版が未公開のため `patches/deepmerge@4.3.1.patch`（Bun の patchedDependencies）で `__proto__` 経由の汚染を防ぐ。`bun run test:dependencies` で検証し、公式修正版の採用時に要否を再確認する。
