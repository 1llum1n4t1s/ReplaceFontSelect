// 実ブラウザで Shadow 初期化と遅延 CSS の競合を検証する。
// 実行: bun test ./scripts/verify-style-injection.cjs
// chrome.storage/runtime はローカル fixture。CSSOM・フォント描画は実ブラウザを使用する。
const assert = require('node:assert/strict');
const { before, after, test } = require('node:test');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
let browser, origin, cdn, userDataDir, removeSeededProfile;
const servers = [];

async function serve() {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/site.css') {
      // CSS 自体には CORS を許可せず、CSSOM の SecurityError を再現する。
      res.setHeader('Content-Type', 'text/css');
      res.end(['Chirp', '__Inter_abc123', '__materialSymbols_abc123'].map(family =>
        `@font-face { font-family: ${family}; src: url(/src/fonts/MPLUSRounded1c-Regular.woff2); font-weight: 400; }`).join(''));
    } else if (url.pathname === '/extra.css') {
      // family 指定があれば競合する face、無ければ face の無いシート。どちらも CORS 非許可。
      res.setHeader('Content-Type', 'text/css');
      const family = url.searchParams.get('family');
      const weights = (url.searchParams.get('weights') || '400').split(',');
      const faces = family ? weights.map(weight => `@font-face { font-family: "${family}"; src: url(/src/fonts/MPLUSRounded1c-Regular.woff2); font-weight: ${weight}; }`).join('') : '.none { color: red; }';
      const force = url.searchParams.get('force');
      res.end(force ? `${faces} :root p { font-family: "${force}" !important; }` : faces);
    } else if (url.pathname === '/own.css') {
      res.setHeader('Content-Type', 'text/css');
      res.end('@font-face { font-family: Chirp; src: url(/src/fonts/MPLUSRounded1c-Regular.woff2); }');
    } else if (url.pathname === '/split-shadow') {
      splitShadowPage(res);
    } else if (/^\/src\/(content|css)\/[\w.-]+$/.test(url.pathname)) {
      res.setHeader('Content-Type', url.pathname.endsWith('.js') ? 'text/javascript' : 'text/css');
      res.end(fs.readFileSync(path.join(root, url.pathname)));
    } else if (/^\/src\/fonts\/[\w-]+\.woff2$/.test(url.pathname)) {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Content-Type', 'font/woff2');
      res.end(fs.readFileSync(path.join(root, url.pathname)));
    } else {
      res.setHeader('Content-Type', 'text/html');
      res.end('<!doctype html><html><head><meta charset="utf-8"></head><body><span id="probe" style="font:400 20px Chirp">日本語ABC</span><span id="dynamic" style="font:400 20px __Inter_abc123">日本語ABC</span><span id="symbols" style="font:400 20px __materialSymbols_abc123">日本語ABC</span></body></html>');
    }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  servers.push(server);
  return `http://127.0.0.1:${server.address().port}`;
}

// 宣言的 shadow root の途中で配信を区切り、読込中に内側の host が届く状況を作る。
function splitShadowPage(res) {
  res.setHeader('Content-Type', 'text/html');
  res.write(`<!doctype html><html><head><meta charset="utf-8">
<style data-replace-font="preset" data-rfs-preset="ibm-plex-sans-jp/400/udev-gothic-jpdoc">:host { --rfs-test: applied; } /* http://${res.req.headers.host}/ */</style>
<script>window.chrome = { runtime: { getURL: p => location.origin + '/' + p }, storage: { local: { get: async () => ({ prebuiltCSSRegistered: true }) } } };</script>
<script src="/src/content/inject.js"></script><script src="/src/content/font-config.js"></script><script src="/src/content/preload-fonts.js"></script>
</head><body><div id="outer"><template shadowrootmode="open"><span>a</span>`);
  setTimeout(() => res.end('<div id="inner"><template shadowrootmode="open"><span>b</span></template></div></template></div></body></html>'), 500);
}

before(async () => {
  // fallback と preset の実出力を使う検証のため、生成物を現在のソースから作り直す。
  execFileSync(process.execPath, [path.join(root, 'scripts/generate-css.js')], { stdio: 'ignore' });
  origin = await serve();
  cdn = await serve();
  const { default: puppeteer } = await import('puppeteer');
  // Windows アカウントのロック防止（必須）: userDataDir 未指定だと新規プロファイルごとに空パスワード確認（LogonUser 失敗）が走るため、
  // シード済みの一時プロファイルを渡し、終了時に片付ける。理由は scripts/chrome-profile-seed.mjs を参照。
  const seed = await import('./chrome-profile-seed.mjs');
  removeSeededProfile = seed.removeSeededProfile;
  userDataDir = seed.createSeededProfile('rfs-style-injection');
  browser = await puppeteer.launch({ headless: true, userDataDir });
  console.log('検証環境:', await browser.version(), root);
});

after(async () => {
  await browser?.close();
  removeSeededProfile?.(userDataDir);
  await Promise.all(servers.map(server => new Promise(resolve => server.close(resolve))));
});

async function extensionStyle(page) {
  await page.evaluate(base => {
    const style = document.createElement('style');
    style.dataset.replaceFont = 'preset';
    // 実際の preset と同じく、既定設定の印と範囲指定の face を持たせる。
    style.dataset.rfsPreset = 'ibm-plex-sans-jp/400/udev-gothic-jpdoc';
    style.textContent = `@font-face { font-family: Chirp; src: url("${base}/src/fonts/NotoSansJP-Regular.woff2"); font-weight: 100 599; } :host { --rfs-test: applied; }`;
    document.head.append(style);
  }, origin);
}

async function monitor(page, stored = { prebuiltCSSRegistered: true }) {
  await page.evaluate(({ base, stored }) => {
    window.chrome = {
      runtime: { id: 'local-test', getURL: p => `${base}/${p}`, onMessage: { addListener: fn => { window.askState = () => { let state; fn({ type: 'replace-font-page-state' }, null, r => { state = r.state; }); return state; }; } } },
      storage: { local: { get: async () => { if (!stored) throw new Error('storage'); return stored; } } }
    };
  }, { base: origin, stored });
  await page.addScriptTag({ path: path.join(root, 'src/content/font-config.js') });
  await page.addScriptTag({ path: path.join(root, 'src/content/preload-fonts.js') });
  await page.waitForFunction(() => document.head._replaceFontApplied);
}

async function siteStyle(page, imported = false, parent = 'head') {
  return page.evaluate(async ({ cdn, imported, parent }) => {
    const node = document.createElement(imported ? 'style' : 'link');
    if (imported) node.textContent = `@import url("${cdn}/site.css");`;
    else { node.rel = 'stylesheet'; node.href = `${cdn}/site.css`; }
    const loaded = new Promise((resolve, reject) => {
      node.onload = resolve; node.onerror = () => reject(new Error('CSS 読み込み失敗'));
    });
    node.id = 'site-style';
    document[parent].append(node);
    await loaded;
    const sheet = imported ? node.sheet.cssRules[0].styleSheet : node.sheet;
    try { void sheet.cssRules; return false; } catch (error) { return error.name === 'SecurityError'; }
  }, { cdn, imported, parent });
}

async function renderedFonts(page, selector = '#probe', family = 'Chirp') {
  await page.evaluate(async family => { await document.fonts.load(`400 20px ${family}`, '日本語ABC'); }, family);
  const session = await page.createCDPSession();
  try {
    await session.send('DOM.enable');
    await session.send('CSS.enable');
    const { root: doc } = await session.send('DOM.getDocument');
    const { nodeId } = await session.send('DOM.querySelector', { nodeId: doc.nodeId, selector });
    const { fonts } = await session.send('CSS.getPlatformFontsForNode', { nodeId });
    return fonts.filter(font => font.glyphCount > 0).map(font => font.familyName);
  } finally { await session.detach(); }
}

// Chrome の起動と描画待ちを含むため、bun の既定の期限（5秒）では遅い環境で足りない。
const BROWSER_TEST = { timeout: 30000 };

for (const [delayedCSS, fallback, mode] of [[false, false, 'closed'], [true, false, 'closed'], [false, true, 'closed'], [false, false, 'open']]) {
  test(`G1: ${mode} Shadow の同期初期化後に CSS が残る (CSS後着=${delayedCSS}, fallback=${fallback})`, BROWSER_TEST, async () => {
    const page = await browser.newPage();
    try {
      await page.goto(origin);
      if (!delayedCSS) await extensionStyle(page);
      if (mode === 'open') await monitor(page);
      if (fallback) await page.evaluate(() => {
        const descriptor = Object.getOwnPropertyDescriptor(ShadowRoot.prototype, 'adoptedStyleSheets');
        Object.defineProperty(ShadowRoot.prototype, 'adoptedStyleSheets', {
          ...descriptor, set() { throw new Error('adopt が拒否される環境'); }
        });
      });
      await page.addScriptTag({ path: path.join(root, 'src/content/inject.js') });
      await page.evaluate(({ fallback, mode }) => {
        const host = document.createElement('div');
        document.body.append(host);
        window.testRoot = host.attachShadow({ mode });
        const siteSheet = new CSSStyleSheet();
        siteSheet.replaceSync(':host { --site-test: retained; }');
        if (!fallback) testRoot.adoptedStyleSheets = [siteSheet];
        testRoot.innerHTML = '<style>:host { --site-test: retained; }</style><span>日本語</span>';
      }, { fallback, mode });
      if (delayedCSS) await extensionStyle(page);
      const actual = await page.evaluate(() => ({
        extension: getComputedStyle(testRoot.host).getPropertyValue('--rfs-test').trim(),
        site: getComputedStyle(testRoot.host).getPropertyValue('--site-test').trim(),
        count: testRoot.adoptedStyleSheets.length
      }));
      assert.deepEqual(actual, { extension: 'applied', site: 'retained', count: fallback ? 0 : 2 });
    } finally { await page.close(); }
  });
}

test('G1: ページ破棄後は遅延した closed Shadow 注入を実行しない', BROWSER_TEST, async () => {
  const page = await browser.newPage();
  try {
    await page.goto(origin);
    await extensionStyle(page);
    await page.addScriptTag({ path: path.join(root, 'src/content/inject.js') });
    await page.evaluate(() => {
      const host = document.createElement('div');
      document.body.append(host);
      window.testRoot = host.attachShadow({ mode: 'closed' });
      window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: false }));
    });
    assert.equal(await page.evaluate(() => testRoot.adoptedStyleSheets.length), 0);
  } finally { await page.close(); }
});

// match pattern へ変換できない規則（ホスト glob）は、preset が同期注入された後に実行時判定で外す。
for (const [rule, coexist] of [['127.0.0.*', false], ['127.0.0.1/', false], ['127.0.0.*', true]]) {
  test(`G3: 除外リストに一致したページでは preset と closed Shadow の CSS を外し、サイトのフォントを残す (${rule}, 別variant同居=${coexist})`, BROWSER_TEST, async () => {
    const page = await browser.newPage();
    try {
      await page.goto(origin);
      await extensionStyle(page);
      assert.equal(await siteStyle(page), true);
      // 同居する別 variant の preset（別の拡張 URL）は除外対象外なので残る
      if (coexist) await page.evaluate(() => {
        const other = document.createElement('style');
        other.dataset.replaceFont = 'preset';
        other.textContent = ':host { --rfs-other: kept; } /* chrome-extension://other-variant/ */';
        // closed root は最後の style を使うので、自身の preset が後ろになる順にする。
        document.head.prepend(other);
      });
      await page.addScriptTag({ path: path.join(root, 'src/content/inject.js') });
      await page.evaluate(() => {
        const host = document.createElement('div');
        document.body.append(host);
        window.testRoot = host.attachShadow({ mode: 'closed' });
      });
      await page.waitForFunction(() => getComputedStyle(testRoot.host).getPropertyValue('--rfs-test').trim() === 'applied');
      await page.evaluate(({ base, rule }) => {
        window.chrome = {
          runtime: { id: 'local-test', getURL: p => `${base}/${p}` },
          storage: { local: { get: async () => ({ prebuiltCSSRegistered: true, siteExclusions: ['other.example', rule] }) } }
        };
      }, { base: origin, rule });
      await page.addScriptTag({ path: path.join(root, 'src/content/font-config.js') });
      await page.addScriptTag({ path: path.join(root, 'src/content/preload-fonts.js') });
      await page.waitForFunction(() => !Array.from(document.querySelectorAll('style[data-replace-font]')).some(s => s.textContent.includes('NotoSansJP')));
      const actual = await page.evaluate(async () => {
        await new Promise(resolve => setTimeout(resolve, 100));
        // 除外確定後に作られた closed root にも注入しない
        const late = document.createElement('div');
        document.body.append(late);
        const lateRoot = late.attachShadow({ mode: 'closed' });
        await new Promise(resolve => setTimeout(resolve, 50));
        return {
          styles: document.querySelectorAll('style[data-replace-font]').length,
          closed: getComputedStyle(testRoot.host).getPropertyValue('--rfs-test').trim(),
          lateAdopted: lateRoot.adoptedStyleSheets.length,
          lateOther: lateRoot.adoptedStyleSheets.some(sheet => Array.from(sheet.cssRules).some(r => r.cssText.includes('--rfs-other'))),
          applied: document.head._replaceFontApplied === true
        };
      });
      assert.deepEqual(actual, coexist
        ? { styles: 1, closed: '', lateAdopted: 1, lateOther: true, applied: false }
        : { styles: 0, closed: '', lateAdopted: 0, lateOther: false, applied: false });
      if (!coexist) {
        // 他方の variant の CSS が後から現れたら、除外で空にした root と待機中の root に入る
        await page.evaluate(() => {
          const other = document.createElement('style');
          other.dataset.replaceFont = 'preset';
          other.textContent = ':host { --rfs-other: kept; }';
          document.head.append(other);
        });
        await page.waitForFunction(() => getComputedStyle(testRoot.host).getPropertyValue('--rfs-other').trim() === 'kept', { timeout: 3000 });
        await page.evaluate(() => document.querySelector('style[data-replace-font]').remove());
      }
      let fonts = await renderedFonts(page);
      // サイトの face の読み込み中は OS の書体で一時的に描画されるため、落ち着くまで待つ。
      for (let i = 0; i < 10 && !fonts.some(name => name.includes('Rounded')); i++) {
        await new Promise(resolve => setTimeout(resolve, 100));
        fonts = await renderedFonts(page);
      }
      console.log(rule, '除外ページの描画フォント:', fonts);
      assert.ok(fonts.some(name => name.includes('Rounded')), JSON.stringify(fonts));
      assert.ok(!fonts.includes('Noto Sans JP Thin'), JSON.stringify(fonts));
    } finally { await page.close(); }
  });
}

// document.fonts.size が同じまま @font-face が入れ替わっても、新しい動的 family を見逃さない。
test('G4: 件数が同じまま入れ替わった動的 family にも置換が割り当てられる', BROWSER_TEST, async () => {
  const page = await browser.newPage();
  try {
    await page.goto(origin);
    await monitor(page);
    // replace を指定すると、その family の face を同じ同期区間で外して件数を変えずに入れ替える
    const addFace = (family, replace) => page.evaluate(async ({ family, base, replace }) => {
      if (replace) {
        document.getElementById(`face-${replace}`).remove();
        document.getElementById(`use-${replace}`).remove();
      }
      const style = document.createElement('style');
      style.id = `face-${family}`;
      style.textContent = `@font-face { font-family: ${family}; src: url("${base}/src/fonts/MPLUSRounded1c-Regular.woff2"); }`;
      document.head.append(style);
      const span = document.createElement('span');
      span.id = `use-${family}`;
      span.style.fontFamily = family;
      span.textContent = '日本語ABC';
      document.body.append(span);
      // 入替直後（拡張が置換を足す前）の件数
      const sizeAtSwap = document.fonts.size;
      await document.fonts.load(`16px ${family}`, '日本語ABC');
      return sizeAtSwap;
    }, { family, base: origin, replace });
    const dynamicCss = () => page.evaluate(() => Array.from(document.querySelectorAll('style[data-replace-font="dynamic"]')).map(s => s.textContent).join(''));
    const settle = () => page.evaluate(() => new Promise(resolve => setTimeout(resolve, 700)));

    await addFace('__Old_abc123');
    await page.waitForFunction(() => document.querySelector('style[data-replace-font="dynamic"]')?.textContent.includes('__Old_abc123'), { timeout: 5000 });
    await settle();
    // 動的でない face を読み込み、件数が落ち着いた状態の走査を1回挟んで件数キャッシュを確定させる
    await addFace('Settled');
    await settle();
    const sizeBefore = await page.evaluate(() => document.fonts.size);

    // 検出済みの family はサイトの face を削除するので、件数は動的でない face と入れ替えて保つ
    const sizeAfter = await addFace('__New_def456', 'Settled');
    assert.equal(sizeAfter, sizeBefore, '入替前後で document.fonts.size が等しい前提');
    await settle();
    assert.ok((await dynamicCss()).includes('__New_def456'), '入れ替わった新しい動的 family に置換が割り当てられていない');
  } finally { await page.close(); }
});

for (const mode of ['initial', 'late-link', 'late-import', 'late-body-link', 'bfcache']) {
  test(`G2: 読めない CSS より拡張フォントが優先される (${mode})`, BROWSER_TEST, async () => {
    const page = await browser.newPage();
    try {
      await page.goto(origin);
      await extensionStyle(page);
      if (mode === 'initial') assert.equal(await siteStyle(page), true);
      await monitor(page);
      await page.evaluate(() => {
        window.extensionMoves = 0;
        new MutationObserver(records => {
          for (const record of records) for (const node of record.addedNodes) {
            if (node.dataset?.replaceFont === 'preset') extensionMoves++;
          }
        }).observe(document.documentElement, { subtree: true, childList: true });
      });
      if (mode === 'bfcache') await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })));
      if (mode !== 'initial') assert.equal(await siteStyle(page, mode === 'late-import', mode === 'late-body-link' ? 'body' : 'head'), true);
      if (mode === 'bfcache') await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
      if (mode === 'initial') {
        const forced = await page.evaluate(() => new Promise(resolve => setTimeout(() => resolve(Array.from(document.fonts)
          .filter(f => /IBM Plex Sans JP|UDEV/.test(f.family)).map(f => f.weight)), 1500)));
        // JS の face は単一の weight で持ち、同名のサイト face に勝つ
        assert.deepEqual(forced.sort(), ['400', '400', 'bold', 'bold']);
      }
      let actual = await renderedFonts(page);
      // 動的 family の追加で face が足される間は一時的に別の face で描画されるため、落ち着くまで待つ。
      for (let i = 0; i < 10 && !actual.includes('Noto Sans JP Thin'); i++) {
        await new Promise(resolve => setTimeout(resolve, 100));
        actual = await renderedFonts(page);
      }
      console.log(mode, '実際の描画フォント:', actual);
      if (mode === 'initial') {
        // 読めない CSS の動的 family も置換される
        await page.waitForFunction(() => Array.from(document.fonts).some(f => f.family.includes('IBM Plex') && f.status === 'loaded'));
        const dynamic = await renderedFonts(page, '#dynamic', '__Inter_abc123');
        assert.ok(dynamic.some(name => name.includes('IBM Plex Sans JP')), JSON.stringify(dynamic));
        // アイコンフォントの動的 family は置換しない
        const symbols = await renderedFonts(page, '#symbols', '__materialSymbols_abc123');
        assert.ok(symbols.every(name => name.includes('Rounded')), JSON.stringify(symbols));
      }
      // 同梱 Regular の内部 family 名は Noto Sans JP Thin。
      assert.ok(actual.includes('Noto Sans JP Thin'), JSON.stringify(actual));
      assert.ok(!actual.some(name => name.includes('Rounded')), JSON.stringify(actual));
      const moves = await page.evaluate(async () => {
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const before = extensionMoves;
        for (let i = 0; i < 50; i++) document.body.append(document.createElement('div'));
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        return { before, after: extensionMoves };
      });
      assert.ok(moves.before <= 3, JSON.stringify(moves));
      assert.equal(moves.after, moves.before, '通常の DOM 更新で CSS を再移動しない');
    } finally { await page.close(); }
  });
}

test('G2: 読み込み済みの link の参照先が変わっても、競合 @font-face を削除する', BROWSER_TEST, async () => {
  const page = await browser.newPage();
  try {
    await page.goto(origin);
    await extensionStyle(page);
    await monitor(page);
    const rules = async url => page.evaluate(async url => {
      let link = document.getElementById('own');
      const added = !link;
      if (added) { link = document.createElement('link'); link.id = 'own'; link.rel = 'stylesheet'; }
      const loaded = new Promise(resolve => link.addEventListener('load', resolve, { once: true }));
      link.href = url;
      if (added) document.head.append(link);
      await loaded;
      await new Promise(resolve => setTimeout(resolve, 100));
      return link.sheet.cssRules.length;
    }, url);
    assert.equal(await rules('/own.css?1'), 0);
    assert.equal(await rules('/own.css?2'), 0);
  } finally { await page.close(); }
});

test('G1: 入れ子の open Shadow（分割受信の宣言的 root・closed root の中を含む）にも注入する', BROWSER_TEST, async () => {
  const page = await browser.newPage();
  try {
    await page.goto(`${origin}/split-shadow`);
    const applied = () => page.evaluate(async () => {
      // 変数は祖先の host から継承するため、root 自身が CSS を採用したかで判定する
      const value = host => host.shadowRoot.adoptedStyleSheets.length;
      const nest = (parent) => {
        const host = document.createElement('div');
        parent.append(host);
        const shadow = host.attachShadow({ mode: 'open' });
        shadow.innerHTML = '<span>c</span>';
        return host;
      };
      const outer = document.getElementById('outer').shadowRoot;
      const late = nest(outer);
      const closedHost = document.createElement('div');
      document.body.append(closedHost);
      const inClosed = nest(closedHost.attachShadow({ mode: 'closed' }));
      await new Promise(resolve => setTimeout(resolve, 200));
      return { declarative: value(outer.getElementById('inner')), late: value(late), inClosed: value(inClosed) };
    });
    assert.deepEqual(await applied(), { declarative: 1, late: 1, inClosed: 1 });
  } finally { await page.close(); }
});

for (const scenario of ['stale', 'other-only', 'load-failed', 'stale-with-other']) {
  test(`G5: 自身の有効な preset が無ければ fallback を使い、他 variant の preset は残す (${scenario})`, BROWSER_TEST, async () => {
    const page = await browser.newPage();
    try {
      await page.goto(origin);
      await page.evaluate(({ base, scenario }) => {
        const add = (mark, css) => {
          const style = document.createElement('style');
          style.dataset.replaceFont = 'preset';
          style.dataset.rfsPreset = mark;
          style.textContent = css;
          document.head.append(style);
        };
        // 設定変更直後の読み込み: 自身の古い preset が残っている
        if (scenario !== 'other-only') add('noto-sans-jp/400/udev-gothic-jpdoc', `:host { --rfs-test: stale; } /* ${base}/ */`);
        else add('ibm-plex-sans-jp/400/udev-gothic-jpdoc', ':host { --rfs-other: kept; } /* chrome-extension://other-variant/ */');
        // 同居: closed root は後ろにある他方の CSS を採用した状態になる
        if (scenario === 'stale-with-other') add('noto-sans-jp/400/udev-gothic-jpdoc', ':host { --rfs-test: other; } /* chrome-extension://other-variant/ */');
        const realFetch = window.fetch;
        window.fetch = (url, init) => String(url).endsWith('replacefont-extension.css')
          ? Promise.resolve(new Response(':host { --rfs-test: fallback; } /* __REPLACE_FONT_BASE__ */')) : realFetch(url, init);
      }, { base: origin, scenario });
      await page.addScriptTag({ path: path.join(root, 'src/content/inject.js') });
      const createRoot = () => page.evaluate(() => {
        const host = document.createElement('div');
        document.body.append(host);
        window.testRoot = host.attachShadow({ mode: 'closed' });
      });
      // 古い preset を採用済みの root は入れ替える。他 variant だけの場合は後から作る root を確かめる。
      if (scenario !== 'other-only') await createRoot();
      await monitor(page, scenario === 'load-failed' ? null : undefined);
      if (scenario === 'other-only') await createRoot();
      await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 200)));
      const actual = await page.evaluate(() => ({
        styles: Array.from(document.querySelectorAll('style[data-replace-font]')).map(s => s.dataset.replaceFont).sort(),
        closed: getComputedStyle(testRoot.host).getPropertyValue('--rfs-test').trim(),
        state: askState()
      }));
      assert.deepEqual(actual, {
        styles: scenario === 'stale' ? ['fallback'] : ['fallback', 'preset'],
        // 設定を読めないときは、既定値と違う preset を古いとはみなさず残す
        closed: scenario === 'load-failed' ? 'stale' : 'fallback',
        state: 'ibm-plex-sans-jp/400/udev-gothic-jpdoc'
      });
    } finally { await page.close(); }
  });
}

// 可変フォント1ファイルの M PLUS 2 で、本文 500 が実際に太く描画されることを画素の濃さで判定する。
for (const preset of [true, false]) {
  test(`G6: 本文の太さ 500 は 400 より太く描画される (${preset ? 'preset' : 'fallback'})`, BROWSER_TEST, async () => {
    const ink = async weight => {
      const page = await browser.newPage();
      try {
        await page.goto(origin);
        const stored = { prebuiltCSSRegistered: preset, fontSettings: { bodyFont: 'm-plus-2', bodyFontWeight: weight } };
        if (preset) {
          await page.evaluate(base => { window.chrome = { runtime: { getURL: p => `${base}/${p}` } }; }, origin);
          await page.addScriptTag({ path: path.join(root, `src/css/preset-m-plus-2-udev-gothic-jpdoc-w${weight}.js`) });
        }
        await monitor(page, stored);
        return await page.evaluate(async () => {
          // JS で先読みした face が加わった後の描画を測る
          await new Promise(resolve => setTimeout(resolve, 1000));
          const result = {};
          for (const family of ['Chirp', '"M PLUS 2"']) {
            await document.fonts.load(`400 48px ${family}`, '日本語ABC');
            const canvas = document.createElement('canvas');
            canvas.width = 400; canvas.height = 80;
            const context = canvas.getContext('2d');
            context.font = `400 48px ${family}`;
            context.fillText('日本語ABC', 0, 60);
            result[family] = context.getImageData(0, 0, 400, 80).data.reduce((sum, value, i) => i % 4 === 3 ? sum + value : sum, 0);
          }
          return result;
        });
      } finally { await page.close(); }
    };
    const regular = await ink('400');
    const medium = await ink('500');
    console.log('描画の濃さ:', preset ? 'preset' : 'fallback', regular, medium);
    for (const family of Object.keys(regular)) assert.ok(medium[family] > regular[family] * 1.04, family);
  });
}

test('G7: YouTube の準備中に除外された場合は CSS を入れず、サイトの @font-face を残す', BROWSER_TEST, async () => {
  const page = await browser.newPage();
  try {
    await page.goto(origin);
    await page.evaluate(base => {
      const site = document.createElement('style');
      site.id = 'site';
      site.textContent = '@font-face { font-family: Chirp; src: local("Arial"); }';
      document.head.append(site);
      let reads = 0;
      window.__replaceFontYouTubeTarget = true;
      window.chrome = {
        runtime: {
          getURL: p => `${base}/${p}`,
          onMessage: { addListener: fn => { window.askState = () => { let state; fn({ type: 'replace-font-page-state' }, null, r => { state = r.state; }); return state; }; } },
          sendMessage: async (message, respond) => {
            const names = ['IBMPlexSansJP-Regular', 'IBMPlexSansJP-Bold', 'UDEVGothicJPDOC-Regular', 'UDEVGothicJPDOC-Bold'].map(n => `${n}.woff2`);
            const data = {};
            for (const name of names) {
              const blob = await (await fetch(`${base}/src/fonts/${name}`)).blob();
              data[name] = await new Promise(resolve => {
                const reader = new FileReader();
                reader.onload = () => resolve(reader.result.split(',')[1]);
                reader.readAsDataURL(blob);
              });
            }
            respond({ names, data, css: '@font-face { font-family: Chirp; src: url(__REPLACE_FONT_BASE__src/fonts/__BODY_WOFF2_REGULAR__); }' });
          }
        },
        // 準備を始めた後の再読込で、除外リストに入っている
        storage: {
          local: { get: async () => (++reads > 1 ? { siteExclusions: ['127.0.0.1'] } : {}) },
          onChanged: { addListener() {}, removeListener() {} }
        }
      };
    }, origin);
    await page.addScriptTag({ path: path.join(root, 'src/content/font-config.js') });
    await page.addScriptTag({ path: path.join(root, 'src/content/preload-fonts.js') });
    await page.waitForFunction(() => askState() !== null, { timeout: 10000 });
    assert.deepEqual(await page.evaluate(() => ({
      state: askState(),
      extension: document.querySelectorAll('style[data-replace-font]').length,
      site: document.getElementById('site').sheet.cssRules.length
    })), { state: 'off', extension: 0, site: 1 });
  } finally { await page.close(); }
});

// 読めない CSS が足されても、置換済みの本文・太字・等幅の幅を変えない。
test('G8: 読めない CSS を足しても本文・太字・等幅の幅が変わらない', BROWSER_TEST, async () => {
  const page = await browser.newPage();
  try {
    await page.goto(origin);
    await page.evaluate(base => {
      document.body.innerHTML = '<p><span id="r">日本語の本文ABC iIlWM 0123</span> <b><span id="b">日本語の太字ABC iIlWM 0123</span></b></p><pre><code><span id="m">const iIlWM = "日本語" 0123</span></code></pre>';
      window.chrome = { runtime: { getURL: p => `${base}/${p}` } };
    }, origin);
    await page.addScriptTag({ path: path.join(root, 'src/css/preset-ibm-plex-sans-jp-plemoljp-w400.js') });
    await monitor(page, { prebuiltCSSRegistered: true, fontSettings: { monoFont: 'plemoljp' } });
    await page.evaluate(async () => { await new Promise(resolve => setTimeout(resolve, 1000)); await document.fonts.ready; });
    const add = query => page.evaluate(async url => {
      const elements = ['r', 'b', 'm'].map(id => document.getElementById(id));
      const widths = () => elements.map(element => element.getBoundingClientRect().width);
      const initial = widths();
      const changed = new Set();
      const sample = () => widths().forEach((width, i) => { if (Math.abs(width - initial[i]) > 0.01) changed.add(i); });
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = url;
      await new Promise(resolve => { link.onload = resolve; document.head.append(link); });
      for (let i = 0; i < 10; i++) {
        sample();
        await new Promise(resolve => setTimeout(resolve, 0));
        sample();
        await new Promise(resolve => requestAnimationFrame(resolve));
      }
      return [...changed];
    }, `${cdn}/extra.css?${query}`);
    for (let i = 0; i < 3; i++) assert.deepEqual(await add(`n=${i}`), [], '競合なし');
    for (const family of ['Arial', 'Helvetica', 'Roboto']) assert.deepEqual(await add(`family=${family}`), [], family);
    // 競合する face が無くても、同じ詳細度の !important には後勝ちする
    await add('family=SiteOnly&force=SiteOnly');
    const forced = await renderedFonts(page, '#r', 'SiteOnly');
    assert.ok(forced.length && !forced.some(name => name.includes('Rounded')), JSON.stringify(forced));
  } finally { await page.close(); }
});

// 設定の読込前に見つかった host が、読込中に切断されて後で戻る場合。
test('G1: 読込前に見つけて切断された open host は、再接続したら注入する', BROWSER_TEST, async () => {
  const page = await browser.newPage();
  try {
    await page.goto(origin);
    await extensionStyle(page);
    await page.evaluate(base => {
      const host = document.createElement('div');
      document.body.append(host);
      host.attachShadow({ mode: 'open' });
      window.testHost = host;
      window.chrome = {
        runtime: { getURL: p => `${base}/${p}` },
        storage: { local: { get: () => new Promise(resolve => { window.loadSettings = () => resolve({ prebuiltCSSRegistered: true }); }) } }
      };
    }, origin);
    await page.addScriptTag({ path: path.join(root, 'src/content/font-config.js') });
    await page.addScriptTag({ path: path.join(root, 'src/content/preload-fonts.js') });
    await page.evaluate(() => { testHost.remove(); loadSettings(); });
    await page.waitForFunction(() => document.head._replaceFontApplied);
    await page.evaluate(() => document.body.append(testHost));
    await page.waitForFunction(() => testHost.shadowRoot.adoptedStyleSheets.length === 1, { timeout: 3000 });
  } finally { await page.close(); }
});

// Google Fonts の標準形のように、サイトが置換先と同名の face を持つ場合。
for (const readable of [true, false]) {
  test(`G9: 置換先と同名のサイトの @font-face より拡張フォントが優先される (CSS が読める=${readable})`, BROWSER_TEST, async () => {
    const page = await browser.newPage();
    try {
      await page.goto(origin);
      await page.evaluate(base => {
        document.body.innerHTML = '<p>日本語ABC</p><p><b>日本語ABC</b></p><h2>日本語ABC</h2>';
        window.chrome = { runtime: { getURL: p => `${base}/${p}` } };
      }, origin);
      await page.addScriptTag({ path: path.join(root, 'src/css/preset-ibm-plex-sans-jp-udev-gothic-jpdoc-w400.js') });
      await monitor(page);
      await page.evaluate(async url => {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = url;
        await new Promise(resolve => { link.onload = resolve; document.head.append(link); });
        await new Promise(resolve => setTimeout(resolve, 1000));
      }, `${readable ? origin : cdn}/extra.css?family=IBM%20Plex%20Sans%20JP&weights=400,700`);
      for (const selector of ['p', 'b', 'h2']) {
        const fonts = await renderedFonts(page, selector, '"IBM Plex Sans JP"');
        assert.ok(fonts.length && !fonts.some(name => name.includes('Rounded')), `${selector}: ${JSON.stringify(fonts)}`);
      }
    } finally { await page.close(); }
  });
}

for (const media of ['print', '(min-width: 1000px)']) {
  test(`検出済みの別名 family を、後から有効になる読めない CSS が足しても置換する (${media})`, BROWSER_TEST, async () => {
    const page = await browser.newPage();
    try {
      await page.goto(origin);
      await extensionStyle(page);
      assert.equal(await siteStyle(page), true);
      await monitor(page);
      await page.waitForFunction(() => document.querySelector('style[data-replace-font="dynamic"]')?.textContent.includes('__Inter_abc123'));
      await page.setViewport({ width: 800, height: 600 });
      await page.evaluate(async ({ url, media }) => {
        document.querySelector('#dynamic').style.fontWeight = '500';
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.media = media;
        link.href = url;
        await new Promise((resolve, reject) => { link.onload = resolve; link.onerror = reject; document.head.append(link); });
        await new Promise(resolve => setTimeout(resolve, 1000));
      }, { url: `${cdn}/extra.css?family=__Inter_abc123&weights=500`, media });
      if (media === 'print') await page.evaluate(() => { document.querySelector('link[media="print"]').media = 'all'; });
      else await page.setViewport({ width: 1200, height: 600 });
      await new Promise(resolve => setTimeout(resolve, 1500));
      const fonts = await renderedFonts(page, '#dynamic', '__Inter_abc123');
      assert.ok(fonts.length && !fonts.some(name => name.includes('Rounded')), JSON.stringify(fonts));
    } finally { await page.close(); }
  });
}

for (const when of ['before', 'after']) {
  test(`サイトがスクリプトで足した競合 face より拡張フォントが優先される (${when})`, BROWSER_TEST, async () => {
    const page = await browser.newPage();
    try {
      await page.goto(origin);
      const add = () => page.evaluate(async () => {
        for (const [family, weight] of [['Chirp', '400'], ['Chirp', '100 599'], ['SiteOnly', '400'], ['Noto Sans JP', '400']]) {
          const face = new FontFace(family, 'url(/src/fonts/MPLUSRounded1c-Regular.woff2)', { weight });
          document.fonts.add(face);
          await face.load();
        }
      });
      if (when === 'before') await add();
      await page.evaluate(base => {
        document.querySelector('#probe').style.setProperty('font-family', 'Chirp', 'important');
        window.chrome = { runtime: { getURL: p => `${base}/${p}` } };
      }, origin);
      await page.addScriptTag({ path: path.join(root, 'src/css/preset-ibm-plex-sans-jp-udev-gothic-jpdoc-w400.js') });
      await monitor(page);
      if (when === 'after') await add();
      await new Promise(resolve => setTimeout(resolve, 1000));
      const fonts = await renderedFonts(page);
      assert.ok(fonts.length && !fonts.some(name => name.includes('Rounded')), JSON.stringify(fonts));
      // 置換対象でない family と、同居する他 variant の先読み face にあたる書体名は残す
      const kept = await page.evaluate(() => ['SiteOnly', 'Noto Sans JP'].map(name => Array.from(document.fonts)
        .some(face => face.family.replace(/"/g, '') === name && face.weight === '400')));
      assert.deepEqual(kept, [true, true]);
    } finally { await page.close(); }
  });
}

test('next/font の名前からアイコンフォントを判別し、一般の書体名には当てない', () => {
  const { isIconFontName } = require('../src/content/font-config.js');
  const table = {
    materialSymbols: true, lucide: true, fa: true, faSolid: true, fa_brands: true, faRegular: true, faLight: true,
    faThin: true, faDuotone: true, fontAwesome: true, lineAwesome: true, flaticon: true, iconoir: true, icon2: true, icons8: true, octicon: true, octicons: true,
    devicon: true, devicons: true, ionicon: true, ionicons: true,
    Silicon: false, lexicon: false, Rubicon: false, Iconsolata: false, Inter: false, fascinate: false, fabric: false
  };
  const actual = Object.fromEntries(Object.keys(table).map(name => [name, isIconFontName(`__${name}_abc123`)]));
  assert.deepEqual(actual, table);
});
