// 拡張機能を headless の Chrome for Testing へ実際に読み込み、固定ページのフォントが置換されることを確かめて撮影する。
// 使い方（リポジトリ直下。先に対象の variant をビルドする）:
//   bun --no-env-file .claude/skills/run-replacefontselect/driver.mjs [出力先フォルダー]
// 外部へは通信しない（名前解決を止め、ページは webstore/fixtures/reading.html を返す）。
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

// ---- 設定 ----
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const NAME = "replacefontselect";
const EXT_DIR = REPO;
const VIEWPORT = { width: 400, height: 600 };
const PAGE_URL = "https://blog.example.jp/articles/reading";

async function intercept(page) {
  await page.setRequestInterception(true);
  page.on("request", (req) => {
    if (!req.url().startsWith("http")) return req.continue();
    if (req.url() === PAGE_URL) {
      return req.respond({ status: 200, contentType: "text/html; charset=utf-8", body: fs.readFileSync(path.join(REPO, "webstore/fixtures/reading.html"), "utf8") });
    }
    req.respond({ status: 200, headers: { "Access-Control-Allow-Origin": "*" }, contentType: "text/plain", body: "" });
  });
}

async function prepare({ page }) {
  await intercept(page);
}

// 本文 (p) と等幅 (pre) の描画に実際に使われたフォント名
async function usedFonts(page) {
  const cdp = await page.createCDPSession();
  await cdp.send("DOM.enable");
  await cdp.send("CSS.enable");
  const { root } = await cdp.send("DOM.getDocument");
  const result = {};
  for (const selector of ["p", "pre"]) {
    const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector });
    const { fonts } = await cdp.send("CSS.getPlatformFontsForNode", { nodeId });
    result[selector] = fonts.sort((a, b) => b.glyphCount - a.glyphCount)[0];
  }
  await cdp.detach();
  return result;
}

// ---- 代表操作（失敗は例外にする） ----
async function operate({ browser, page, shot }) {
  const variant = /"name":\s*"(\w+)"/.exec(fs.readFileSync(path.join(REPO, "src/content/variant.js"), "utf8"))[1];
  console.log(`variant: ${variant}`);
  const article = await browser.newPage();
  await article.setViewport({ width: 560, height: 480 });
  await intercept(article);
  const render = async (label) => {
    await article.bringToFront();
    await article.goto(PAGE_URL, { waitUntil: "load" });
    await article.evaluate(() => document.fonts.ready);
    await new Promise((r) => setTimeout(r, 1500)); // 置換と書体の読み込みを待つ
    const f = await usedFonts(article);
    console.log(`${label}: 本文=${f.p.familyName}（拡張の書体=${f.p.isCustomFont}） 等幅=${f.pre.familyName}（${f.pre.isCustomFont}）`);
    return f;
  };
  const savedSettings = () => page.evaluate(async () => (await chrome.storage.local.get("fontSettings")).fontSettings);

  await page.waitForSelector("#enabled-toggle");
  await new Promise((r) => setTimeout(r, 500));
  if (variant === "default") {
    const before = await render("既定の書体");
    await page.bringToFront();
    await page.select("#body-font", "zen-kaku-gothic-new");
    await new Promise((r) => setTimeout(r, 500));
    if ((await savedSettings())?.bodyFont !== "zen-kaku-gothic-new") throw new Error("本文フォントの選択が保存されていません");
    await shot("popup");
    const after = await render("本文を Zen Kaku Gothic New に変更後");
    if (!before.p.isCustomFont || !after.p.isCustomFont || before.p.familyName === after.p.familyName) throw new Error("本文の書体が切り替わっていません");
  } else {
    const on = await render("有効");
    await page.bringToFront();
    await page.$eval("#enabled-toggle", (e) => e.click());
    await new Promise((r) => setTimeout(r, 500));
    if ((await savedSettings())?.enabled !== false) throw new Error("無効化が保存されていません");
    await shot("popup");
    const off = await render("無効化後");
    if (!on.p.isCustomFont || off.p.isCustomFont) throw new Error("有効・無効で書体が変わっていません");
    await page.bringToFront();
    await page.$eval("#enabled-toggle", (e) => e.click());
    await new Promise((r) => setTimeout(r, 500));
    await render("再び有効化");
  }
  await article.bringToFront();
  const file = path.join(path.resolve(process.argv[2] ?? path.join(os.tmpdir(), `run-${NAME}`)), "article.png");
  await article.screenshot({ path: file });
  console.log(`撮影: ${file}`);
}

// ---- ここから下は共通 ----
const outDir = path.resolve(process.argv[2] ?? path.join(os.tmpdir(), `run-${NAME}`));
fs.mkdirSync(outDir, { recursive: true });
const requireRepo = createRequire(path.join(REPO, "package.json"));
const mod = await import(pathToFileURL(requireRepo.resolve("puppeteer")).href);
const puppeteer = mod.default ?? mod;

// Windows アカウントのロック防止: 起動前に Local State を書く（省かない）
const profile = fs.mkdtempSync(path.join(outDir, "profile-"));
fs.writeFileSync(path.join(profile, "Local State"), JSON.stringify({
  password_manager: { os_password_blank: false, os_password_last_changed: "9223372036854775000" },
}));

const errors = [];
const watch = (source, label) => {
  source.on("console", (m) => { if (m.type() === "error") errors.push(`[${label}] ${m.text()}`); });
  source.on("pageerror", (e) => errors.push(`[${label}] ${e.message}`));
  source.on("error", (e) => errors.push(`[${label}] ${e.message}`));
};

let browser;
try {
  browser = await puppeteer.launch({
    headless: true, pipe: true, enableExtensions: true, userDataDir: profile,
    args: ["--host-resolver-rules=MAP * ~NOTFOUND"],
  });
  console.log(`起動: ${await browser.version()} PID ${browser.process()?.pid}`);
  const installed = await browser.installExtension(EXT_DIR);
  const id = installed.id ?? installed;
  const manifest = JSON.parse(fs.readFileSync(path.join(EXT_DIR, "manifest.json"), "utf8"));
  console.log(`読み込み: 拡張 ID ${id} v${manifest.version}`);

  const swTarget = await browser.waitForTarget(
    (t) => t.type() === "service_worker" && t.url().startsWith(`chrome-extension://${id}/`), { timeout: 10000 });
  const worker = await swTarget.worker();
  watch(worker, "service_worker");

  const page = await browser.newPage();
  watch(page, "page");
  await page.setViewport(VIEWPORT);
  await prepare({ page, worker, swTarget });
  await page.goto(`chrome-extension://${id}/${manifest.action.default_popup}`, { waitUntil: "load" });
  const shot = async (label) => {
    const file = path.join(outDir, `${label}.png`);
    await page.screenshot({ path: file });
    console.log(`撮影: ${file}`);
  };
  await operate({ browser, page, id, shot });
} finally {
  await browser?.close(); // この driver が起動した Chrome だけが終了する
  fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
if (errors.length) {
  console.error(`コンソールエラー ${errors.length} 件:\n${errors.join("\n")}`);
  process.exit(1);
}
console.log("OK（コンソールエラーなし）");
