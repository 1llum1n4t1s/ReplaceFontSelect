(() => {
  // デバッグログ: 本番では no-op に差し替えて文字列生成コストを排除
  const DEBUG = false;
  const log = DEBUG ? console.debug.bind(console) : () => {};

  // data-replace-font 属性の定数
  const RFS_ATTR = 'replaceFont';
  const RFS_SELECTOR = 'data-replace-font';
  const RFS_PRESET = 'preset';
  const RFS_FALLBACK = 'fallback';
  const PRESET_STYLE_SELECTOR = `style[${RFS_SELECTOR}="${RFS_PRESET}"]`;
  const RFS_DYNAMIC = 'dynamic';

  // タイムアウト定数
  const CSS_FETCH_TIMEOUT_MS = 5000;

  // Shadow DOM 初期スキャンのチャンクサイズ
  const SHADOW_SCAN_CHUNK_SIZE = 200;

  // 動的フォント検出: Next.js next/font や PostCSS modules 等の自動生成 family 名
  // 例: __Inter_abc123, __Inter_Fallback_abc123
  const DYNAMIC_FONT_PATTERN = /^__[A-Za-z][A-Za-z0-9_]*_[a-f0-9]{4,}$/;
  // mono 系と判定するキーワード
  const MONO_KEYWORD_PATTERN = /mono|code|menlo|consolas|courier|monaco|jetbrains|inconsolata|iosevka|cascadia/i;

  // 同じ rule のファミリー名を監視の再実行間でも再利用する。
  const _fontFamilyCache = new WeakMap();

  // 拡張機能のベースURL取得。取得できない場合は誤った URL を組み立てず処理を止める。
  const getExtensionBaseURL = () => {
    try {
      const url = chrome.runtime.getURL('');
      if (url && url.includes('://')) return url;
    } catch (e) {
      log('[フォント置換] runtime.getURL failed:', e.message);
    }
    return null;
  };

  const BASE_URL = getExtensionBaseURL();
  if (!BASE_URL) return;
  // isolated world で一度だけ初期化する。宣言的 content script と background の起動後補填が同じ文書で
  // 両方走っても二重初期化しない。BASE_URL が取れない場合は何も始めていないので、このガードより前に
  // 返し、補填側が後から再試行できるようにする。補填プローブもこのフラグで初期化済みか判定する。
  if (globalThis.__replaceFontPreloadStarted === true) return;
  globalThis.__replaceFontPreloadStarted = true;
  const FONT_BASE_URL = `${BASE_URL}src/fonts/`;
  const CSS_BASE_URL = `${BASE_URL}src/css/`;
  const TEMPLATE_CSS_URL = `${CSS_BASE_URL}replacefont-extension.css`;
  const youtubeTarget = globalThis.__replaceFontYouTubeTarget === true;
  const blobUrls = new Set();
  const isOwnFontUrl = (url) => youtubeTarget ? blobUrls.has(url) : url.startsWith(FONT_BASE_URL);
  let youtubeCSS = null;
  let youtubeUrls = null;
  let youtubeHeadReady = false;
  let youtubeDiagnosticShown = false;
  let youtubeFailureCode = 'settings_load';
  function reportYouTubeFailure(code, afterInjection = false) {
    if (youtubeDiagnosticShown) return;
    youtubeDiagnosticShown = true;
    const message = afterInjection
      ? '[フォント置換] YouTube 用フォントが部分的に適用されました。ページを再読み込みしてください。'
      : '[フォント置換] YouTube 用フォントを準備できませんでした。元の表示を維持します。';
    console.warn(message, code);
  }

  // ── 状態管理 ──
  const fixedCSSCache = new Map();
  let sharedStyleSheetPromise = null;
  let placeholderMap = null;

  // 選択されたフォント情報（設定読み込み後にセットされる）
  let selectedBodyFont = null;
  let selectedMonoFont = null;
  let selectedBodyFontWeight = null;
  let fontConfig = [];
  let settingsReady = false;
  let prebuiltCSSRegistered = false;
  let siteExcluded = false;
  const pendingRoots = new Set();

  // このページに適用した状態。null は未確定（読込中・適用できなかった）。
  // 無効・除外のページでも答えるため、disposers では解除しない。
  let appliedSignature = null;
  if (window === window.top) {
    try {
      chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
        if (message?.type === PAGE_STATE_MESSAGE) sendResponse({ state: appliedSignature });
      });
    } catch (_) {}
  }

  // MAIN world の inject.js へ除外確定を伝えるイベント名（inject.js の FLAG_KEY と同じ固定接頭辞）。
  const SITE_EXCLUDED_EVENT = '__rfs_7d42f8c1_site_excluded__';

  /**
   * 置換除外リストに一致するか、このフレーム自身の URL で判定する。
   * （content script は match_about_blank 等を指定していないため、about:blank / srcdoc / blob:
   *   のフレームでは実行されず、祖先 URL を辿る必要はない。）
   */
  function isSiteExcluded(rules) {
    if (typeof SiteExclusions === 'undefined') return false;
    return SiteExclusions.matches(location.href, rules);
  }

  // このページの設定の印。preset の data-rfs-preset と一致するものだけを有効な preset とみなす。
  let presetSignature = null;
  // 設定変更直後の読み込みで古い preset が残っていた。fallback を入れた後に外す。
  let stalePresetPending = false;

  // default / notosans が同居する場合に他方の CSS を扱わないよう、自身の拡張 URL を含むものだけを返す。
  function ownPresetStyles() {
    return Array.from(document.querySelectorAll(PRESET_STYLE_SELECTOR))
      .filter((style) => (style.textContent || '').includes(BASE_URL));
  }

  function validPresetStyle() {
    return ownPresetStyles().find((style) => style.dataset.rfsPreset === presetSignature) || null;
  }

  // この拡張の preset JS が document_start で同期注入した <style> を外し、closed ShadowRoot へ
  // 採用済みのシートも inject.js に入れ替えさせる。
  function releaseOwnPresets(styles) {
    for (const style of styles) {
      try { style.remove(); } catch (_) {}
    }
    try { window.dispatchEvent(new CustomEvent(SITE_EXCLUDED_EVENT, { detail: BASE_URL })); } catch (_) {}
  }

  // 無効・除外の確定時は自身の preset をすべて外す。
  const releaseOwnCSS = () => releaseOwnPresets(ownPresetStyles());

  function releaseStalePresets() {
    if (settingsLoadFailed) return;
    const stale = ownPresetStyles().filter((style) => style.dataset.rfsPreset !== presetSignature);
    if (stale.length) releaseOwnPresets(stale);
    if (stalePresetPending) {
      stalePresetPending = false;
      appliedSignature = presetSignature;
    }
  }

  // ページ離脱時のクリーンアップ関数（MutationObserver / Listener 等のリーク防止）
  const disposers = [];
  let disposed = false;
  const releaseBlobUrls = () => {
    for (const url of blobUrls) URL.revokeObjectURL(url);
    blobUrls.clear();
  };
  const runDisposers = (preserveBlobUrls = false) => {
    if (disposed) return;
    disposed = true;
    pendingRoots.clear();
    for (const dispose of disposers) {
      try { dispose(); } catch (e) {}
    }
    disposers.length = 0;
    if (!preserveBlobUrls) releaseBlobUrls();
  };
  const preserveBlobUrlsUntilPagehide = () => {
    const releaseOnPagehide = (e) => {
      if (e.persisted) return;
      window.removeEventListener('pagehide', releaseOnPagehide);
      releaseBlobUrls();
    };
    window.addEventListener('pagehide', releaseOnPagehide);
  };
  // bfcache 入場 (persisted: true) では破棄しない。content script は bfcache 復元時に
  // 再注入されないため、ここで observer と復帰用 pageshow を外すと戻る/進むの後に
  // 監視が二度と復活しない。各 observer は自前の pagehide/pageshow ペアで待避・復帰する。
  const onPagehideDispose = (e) => {
    if (e && e.persisted) return;
    runDisposers();
  };
  const onPagehideCacheClear = (e) => {
    if (!e.persisted) return;
    // bfcache 復帰時: キャッシュを破棄して再構築に備える
    fixedCSSCache.clear();
    sharedStyleSheetPromise = null;
    placeholderMap = null;
  };
  window.addEventListener('pagehide', onPagehideCacheClear);
  window.addEventListener('pagehide', onPagehideDispose);
  // disposers 自身の cleanup（onPagehideDispose が複数回呼ばれるのを防ぐ）
  disposers.push(() => {
    window.removeEventListener('pagehide', onPagehideCacheClear);
    window.removeEventListener('pagehide', onPagehideDispose);
  });

  // storage を読めず既定値で動いている。既定値と違う preset を古いとはみなさない。
  let settingsLoadFailed = false;

  /**
   * chrome.storage.local からフォント設定を読み込む（値は必ず storage 準拠）
   * getDefaultSettings は font-config.js 定義のグローバルを使用
   */
  function loadFontSettings() {
    const defaults = getDefaultSettings();
    const presetKey = FONT_REGISTRY.presetRegisteredKey;

    let getPromise;
    try {
      getPromise = chrome.storage.local.get([FONT_REGISTRY.storageKey, presetKey, FONT_REGISTRY.siteExclusionsKey]);
    } catch (e) {
      log('[フォント置換] 設定読み込み例外:', e && e.message);
      if (youtubeTarget) return Promise.reject(e);
      settingsLoadFailed = true;
      return Promise.resolve(defaults);
    }

    // タイムアウトで defaults を採用すると enabled:false のユーザーにも置換が走る。
    // setupStyleSheetMonitor がサイト側 @font-face を deleteRule した後では事後撤去でも
    // 元に戻せないため、時間では打ち切らず、enabled の判定は必ず storage の実値で行う。
    // 待ち続けた場合の最悪ケースは「そのページで置換が効かない」だけで、リロードで回復する。
    return getPromise.then((result) => {
      const stored = result[FONT_REGISTRY.storageKey] || {};
      prebuiltCSSRegistered = !youtubeTarget && result[presetKey] === true;
      siteExcluded = isSiteExcluded(result[FONT_REGISTRY.siteExclusionsKey]);
      return mergeFontSettings(stored);
    }, (e) => {
      log('[フォント置換] 設定読み込み失敗:', e && e.message);
      if (youtubeTarget) throw e;
      settingsLoadFailed = true;
      return defaults;
    });
  }

  function buildFontConfig(bodyFontInfo, monoFontInfo, bodyFontWeight) {
    const bodyWoff2 = getBodyWoff2(bodyFontInfo, bodyFontWeight);
    const entry = (weight, info, face, fontWeight, index, file) => {
      const fontUrl = youtubeUrls?.[index] || `${FONT_BASE_URL}${file}`;
      return {
        weight, fontFamily: info.name, fontWeight, fontUrl,
        ...fontFaceSource(info, face, info === bodyFontInfo ? bodyFontWeight : undefined, fontUrl)
      };
    };
    return [
      entry('Regular', bodyFontInfo, 'Regular', bodyFontWeight, 0, bodyWoff2),
      entry('Bold', bodyFontInfo, 'Bold', 'bold', 1, bodyFontInfo.woff2Bold),
      entry('MonoRegular', monoFontInfo, 'Regular', '400', 2, monoFontInfo.woff2Regular),
      entry('MonoBold', monoFontInfo, 'Bold', 'bold', 3, monoFontInfo.woff2Bold)
    ];
  }

  /**
   * プレースホルダーを map の値へ置換する。map に無いトークンは元のまま残す。
   * fallback 経路と YouTube の Blob 経路で同じ解決規則を使うための共通処理。
   */
  function resolvePlaceholders(text, map) {
    return text.replace(new RegExp(PLACEHOLDER_REGEX_SOURCE, 'g'), match =>
      Object.prototype.hasOwnProperty.call(map, match) ? map[match] : match
    );
  }

  /**
   * CSSテキスト内のプレースホルダーを置換する（フォールバック用）
   * font-config.js の buildPlaceholderMap を単一ソースとして使用
   */
  function replaceFontPlaceholders(text) {
    if (!selectedBodyFont || !selectedMonoFont) return text;
    if (!placeholderMap) {
      placeholderMap = buildPlaceholderMap(selectedBodyFont, selectedMonoFont, selectedBodyFontWeight, BASE_URL);
    }
    return resolvePlaceholders(text, placeholderMap);
  }

  /**
   * CSS テキストを取得する（引数なし、クロージャ変数を直接参照）
   */
  function getCSSText() {
    if (youtubeTarget) return Promise.resolve(youtubeCSS);
    const cacheKey = prebuiltCSSRegistered ? 'preset' : 'template';
    if (fixedCSSCache.has(cacheKey)) return fixedCSSCache.get(cacheKey);

    const promise = (async () => {
      try {
        if (prebuiltCSSRegistered) {
          return validPresetStyle()?.textContent ?? null;
        }
        // フォールバック: テンプレートCSS
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), CSS_FETCH_TIMEOUT_MS);
        const response = await fetch(TEMPLATE_CSS_URL, { signal: controller.signal });
        clearTimeout(timeoutId);
        if (!response.ok) return null;
        const text = await response.text();
        return replaceFontPlaceholders(text);
      } catch (e) {
        log('[フォント置換] テンプレートCSS取得失敗:', e && e.message);
        return null;
      }
    })();
    fixedCSSCache.set(cacheKey, promise);
    // 失敗をキャッシュに残さない（次回再試行可能にする）。await なしで失敗する分岐もあるため、set の後で外す。
    promise.then((text) => {
      if (text === null && fixedCSSCache.get(cacheKey) === promise) fixedCSSCache.delete(cacheKey);
    });
    return promise;
  }

  /**
   * 共有 CSSStyleSheet を取得（adoptedStyleSheets 用、Shadow DOM 向け）
   */
  function getSharedStyleSheet() {
    if (sharedStyleSheetPromise) return sharedStyleSheetPromise;
    sharedStyleSheetPromise = (async () => {
      const cssText = await getCSSText();
      if (!cssText) { sharedStyleSheetPromise = null; return null; }
      try {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync(cssText);
        return sheet;
      } catch (e) {
        log('[フォント置換] 共有 CSSStyleSheet 構築失敗:', e && e.message);
        sharedStyleSheetPromise = null;
        return null;
      }
    })();
    return sharedStyleSheetPromise;
  }

  // ── Shadow DOM 対応 ──
  // inject.js は有効時だけ background.js が MAIN world / document_start へ動的登録する。
  // host 要素に data-rfs-shadow="" 属性が一時的に付くのを attributeFilter 付き
  // MutationObserver で直接検知する (MutationRecord.target が host そのもの)。
  // 旧実装はイベント受信ごとに document.querySelectorAll('[data-rfs-shadow]') で
  // 全 DOM を走査していた (O(DOM要素数)/回)。属性監視なら O(新規shadow数) で済む。
  // ※ 切断状態の host への属性付与は mutation が飛ばないが、接続時に
  //   setupShadowDOMObserver (childList 監視) → findShadowRoots が回収する (従来と同じ経路)。

  const SHADOW_HOST_ATTR = 'data-rfs-shadow';
  const cleanupShadowHostMarker = (el) => {
    if (!el.hasAttribute || !el.hasAttribute(SHADOW_HOST_ATTR)) return;
    // 同じ通知を受けた別 variant の observer に先に読ませる。
    queueMicrotask(() => {
      try { el.removeAttribute(SHADOW_HOST_ATTR); } catch (_) {}
    });
  };
  const SHADOW_HOST_OBSERVE = { attributes: true, attributeFilter: [SHADOW_HOST_ATTR], subtree: true };
  const processShadowHost = (el) => {
    // 別 variant が先に属性を削除しても、mutation の対象から root を処理する。
    cleanupShadowHostMarker(el);
    if (el.shadowRoot) visitShadowRoot(el.shadowRoot);
  };
  const shadowHostObserver = new MutationObserver((records) => {
    for (const record of records) processShadowHost(record.target);
  });
  // document を observe すれば documentElement 出現前 (document_start 直後) でも登録できる
  shadowHostObserver.observe(document, SHADOW_HOST_OBSERVE);
  disposers.push(() => shadowHostObserver.disconnect());

  // (P0-2) microtask coalescing: 連続 mutation を 1 microtask に集約して findShadowRoots の重複走査を抑止。
  // 同じ tick で複数 mutations が来ても、 microtask 1 つに集めて batch 処理する。
  const pendingNodes = new Set();
  let shadowFlushScheduled = false;
  const flushPendingNodes = () => {
    shadowFlushScheduled = false;
    const nodes = Array.from(pendingNodes);
    pendingNodes.clear();
    const visited = nodes.length > 1 ? new WeakSet() : null;
    for (const node of nodes) {
      if (!node.isConnected) continue;
      findShadowRoots(node, visited);
    }
  };
  // document と、見つけた open ShadowRoot の子孫追加を監視する。
  const shadowTreeObserver = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (node.nodeType !== Node.ELEMENT_NODE) continue;
        if (!node.shadowRoot && !node.firstElementChild) continue;
        pendingNodes.add(node);
      }
    }
    if (pendingNodes.size && !shadowFlushScheduled) {
      shadowFlushScheduled = true;
      queueMicrotask(flushPendingNodes);
    }
  });
  disposers.push(() => shadowTreeObserver.disconnect());

  // 走査・監視した root。強参照で溜めない。
  const visitedShadowRoots = new WeakSet();

  // CSS を注入し、root の中の追加と open host を監視・走査する。監視は注入の成否や保留に関係なく行う。
  // rescan は全走査用で、登録済みの root にも入り直して監視を張り直す。
  function visitShadowRoot(root, rescan = false) {
    if (disposed) return;
    // 注入は訪問済みでも呼ぶ。切断中に保留から外れた root や、CSS の取得に失敗した root を拾い直す。
    injectCSS(root);
    if (!rescan && visitedShadowRoots.has(root)) return;
    visitedShadowRoots.add(root);
    shadowHostObserver.observe(root, SHADOW_HOST_OBSERVE);
    shadowTreeObserver.observe(root, { childList: true, subtree: true });
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
    let currentNode;
    while ((currentNode = walker.nextNode())) visitElement(currentNode, rescan);
  }

  function visitElement(el, rescan = false) {
    // 切断状態で attachShadow された host は属性 mutation が観測できないため、接続時にここで属性を回収する
    cleanupShadowHostMarker(el);
    if (el.isConnected && el.shadowRoot) visitShadowRoot(el.shadowRoot, rescan);
  }

  /**
   * 指定したルート（ShadowRoot / document.head）に CSS を注入する
   */
  async function injectCSS(root) {
    if (!root) return;
    if (disposed) return; // 無効化確定 / ページ破棄後は pendingRoots に溜めない (ShadowRoot 参照リーク防止)
    if (root._replaceFontApplied || root._replaceFontInProgress) return;
    if (youtubeTarget && !youtubeHeadReady) {
      pendingRoots.add(root);
      return;
    }
    if (!settingsReady) {
      pendingRoots.add(root);
      return;
    }

    if (root === document.head && prebuiltCSSRegistered) {
      if (validPresetStyle()) {
        root._replaceFontApplied = true;
        releaseStalePresets();
        setupStyleSheetMonitor();
        return;
      }
      log('[フォント置換] プリセットCSS登録済みだがDOMに未反映。フォールバック注入実行');
      prebuiltCSSRegistered = false;
    }

    root._replaceFontInProgress = true;

    try {
      if (root instanceof ShadowRoot) {
        const sheet = await getSharedStyleSheet();
        if (disposed) return;
        if (sheet) {
          try {
            root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
            root._replaceFontApplied = true;
            return;
          } catch (e) {
            log('[フォント置換] adoptedStyleSheets 採用失敗、style 注入へフォールバック:', e && e.message);
          }
        }
      }

      const cssText = await getCSSText();
      if (disposed) return;
      if (!cssText) {
        root._replaceFontRetryCount = (root._replaceFontRetryCount || 0) + 1;
        if (root._replaceFontRetryCount >= 3) root._replaceFontApplied = true;
        return;
      }
      const style = document.createElement('style');
      // XML 文書の要素は dataset を持たず、CSS も適用できない。
      if (!style.dataset) return;
      style.textContent = cssText;
      style.dataset[RFS_ATTR] = RFS_FALLBACK;
      root.appendChild(style);
      root._replaceFontApplied = true;

      if (root === document.head) {
        releaseStalePresets();
        setupStyleSheetMonitor();
      }
    } catch (e) {
      log('[フォント置換] CSS注入失敗:', e && e.message);
    } finally {
      root._replaceFontInProgress = false;
    }
  }

  function findShadowRoots(node, visited) {
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    if (visited?.has(node)) return;
    visited?.add(node);
    visitElement(node);
    // 同じbatchで走査済みのsubtreeは、最初の処理順を保ったまま除外する。
    const filter = visited ? {
      acceptNode(element) {
        if (visited.has(element)) return NodeFilter.FILTER_REJECT;
        visited.add(element);
        return NodeFilter.FILTER_ACCEPT;
      }
    } : null;
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_ELEMENT, filter);
    let currentNode;
    while ((currentNode = walker.nextNode())) visitElement(currentNode);
  }

  function setupShadowDOMObserver() {
    shadowTreeObserver.observe(document.documentElement, { childList: true, subtree: true });

    let scanAborted = false;
    let pendingIdleHandle = null;

    function scheduleChunk(fn) {
      pendingIdleHandle = requestIdleCallback(fn, { timeout: 100 });
    }

    function cancelPendingChunk() {
      if (pendingIdleHandle == null) return;
      try { cancelIdleCallback(pendingIdleHandle); } catch (e) {}
      pendingIdleHandle = null;
    }

    function runInitialScan() {
      scanAborted = false;
      cancelPendingChunk();
      const walker = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_ELEMENT);
      function processChunks() {
        pendingIdleHandle = null;
        if (scanAborted || !document.documentElement?.isConnected) return;
        let count = 0;
        let currentNode;
        while (count < SHADOW_SCAN_CHUNK_SIZE && (currentNode = walker.nextNode())) {
          visitElement(currentNode, true);
          count++;
        }
        if (count === SHADOW_SCAN_CHUNK_SIZE) scheduleChunk(processChunks);
      }
      processChunks();
    }

    const onPagehide = () => {
      scanAborted = true;
      cancelPendingChunk();
      shadowTreeObserver.disconnect();
    };
    const onPageshow = (e) => {
      if (!e.persisted) return;
      scanAborted = false;
      shadowTreeObserver.observe(document.documentElement, { childList: true, subtree: true });
      runInitialScan();
    };
    window.addEventListener('pagehide', onPagehide);
    window.addEventListener('pageshow', onPageshow);
    // 分割して受信した宣言的 shadow root は、host より後の内容に通知が無いので読込完了時に走査し直す。
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', runInitialScan, { once: true });
    }
    disposers.push(() => {
      scanAborted = true;
      cancelPendingChunk();
      document.removeEventListener('DOMContentLoaded', runInitialScan);
      window.removeEventListener('pagehide', onPagehide);
      window.removeEventListener('pageshow', onPageshow);
    });
    runInitialScan();
  }

  // ── フォント preload ──

  let preloadInjected = false;

  function createPreloadTag() {
    if (preloadInjected) return;
    // (P1-3) preload は top frame のみで実施。 iframe では top frame の HTTP キャッシュが効くので preload は重複コスト。
    if (window !== window.top) {
      preloadInjected = true;
      return;
    }
    const root = document.head || document.documentElement;
    if (!root) return;
    const fragment = document.createDocumentFragment();
    for (const config of fontConfig) {
      if (!config.fontUrl || !isOwnFontUrl(config.fontUrl)) continue;
      // (P1-3) 本文 Regular の woff2 のみ preload。 Bold / Mono は font-display:swap 任せで FOUT 許容。
      // 起動クリティカルパスで preload が効くのは「最初に表示される本文文字」 で、 Bold / Mono は CSS parse 後の遅延ロードでも体感差が小さい。
      if (config.weight !== 'Regular') continue;
      const preloadTag = document.createElement('link');
      preloadTag.rel = 'preload';
      preloadTag.as = 'font';
      preloadTag.type = 'font/woff2';
      preloadTag.href = config.fontUrl;
      preloadTag.crossOrigin = 'anonymous';
      fragment.appendChild(preloadTag);
    }
    try {
      root.appendChild(fragment);
      preloadInjected = true;
    } catch (e) {}
  }

  function setupFontForceLoad() {
    // サブフレームでは top frame の HTTP キャッシュが効くため重複 FontFace 生成は不要
    if (window !== window.top) return;
    for (const config of fontConfig) {
      // JS の face は CSS の style を移して face が作り直されても残り、ちらつきを防ぐ。
      // 単一の weight は、同名のサイト face に勝つための指定。
      // 等幅を省くと、競合する CSS が足されるたびに code の幅が変わる。
      if (!isOwnFontUrl(config.fontUrl)) continue;
      try {
        // JS で足した face は CSS の face より優先されるので、軸指定は CSS と同じにする。
        // src は同梱フォントだけにし、OS に入っている別の版で描画しない。CSP で読めなければ CSS の local() が使われる。
        const fontFace = new FontFace(config.fontFamily, `url("${config.fontUrl}")`, {
          display: 'swap', weight: config.fontWeight,
          ...(config.variationSettings && { variationSettings: config.variationSettings })
        });
        fontFace.load().then(loaded => {
          if (!disposed && document.fonts) document.fonts.add(loaded);
        }).catch(() => {});
      } catch (e) {}
    }
  }

  // ── 動的フォント検出 (Next.js next/font / Perplexity pplx 等) ──
  // ビルド時に列挙した GOTHIC/MONO FAMILIES に含まれない、ハッシュ付き家族名を
  // document.fonts から検出してランタイム @font-face を注入する。

  const dynamicFontsInjected = new Set();
  const dynamicFontStyles = [];

  // 監視が動いている間は、検出した動的 family を競合 @font-face の対象にも加える。
  let addCompetingFamilies = null;
  // face が読み込まれたら、サイトのスクリプトが足した競合 face と、読めないシートの上書きを確認し直す。
  let recheckLoadedFaces = null;

  // 本文/等幅それぞれの Regular・Bold の src と軸指定。
  function dynamicFamilySources(name) {
    const offset = MONO_KEYWORD_PATTERN.test(name) ? 2 : 0;
    return { regular: fontConfig[offset], bold: fontConfig[offset + 1] };
  }

  function fontFaceRule(family, source, descriptors) {
    const variation = source.variationSettings ? `font-variation-settings:${source.variationSettings};` : '';
    return `@font-face{font-family:"${family}";src:${source.src};${descriptors}${variation}font-display:swap}`;
  }

  function buildDynamicRuleSet(families) {
    if (!selectedBodyFont || !selectedMonoFont) return '';
    const rules = [];
    for (const name of families) {
      const safeName = String(name).replace(/"/g, '');
      const { regular, bold } = dynamicFamilySources(name);
      rules.push(
        fontFaceRule(safeName, regular, 'font-weight:100 599;'),
        fontFaceRule(safeName, bold, 'font-weight:600 900;')
      );
    }
    return rules.join('');
  }

  const isDynamicTextFamily = (name) => DYNAMIC_FONT_PATTERN.test(name) && !isIconFontName(name);

  // 追記ごとに style を分ける。同じ style へ足すと全 face が作り直され、読み込み済みの上書きが一時的に外れる。
  function appendDynamicCSS(css) {
    const style = document.createElement('style');
    if (!style.dataset) return;
    style.dataset[RFS_ATTR] = RFS_DYNAMIC;
    style.textContent = css;
    dynamicFontStyles.push(style);
    (document.head || document.documentElement).appendChild(style);
  }

  function injectDynamicFonts(newFamilies) {
    if (!newFamilies.length) return;
    const css = buildDynamicRuleSet(newFamilies);
    if (!css) return;
    appendDynamicCSS(css);
    addCompetingFamilies?.(newFamilies);
  }

  // (P0-1) document.fonts.size キャッシュで「同じ size のままなら scan skip」 を実現。
  // 連続発火 (loadingdone を burst で受ける Next.js 系サイト等) で同じ Set を何度も舐めるコストを削減する。
  let lastScannedFontsSize = -1;

  function scanDynamicFontFamilies() {
    if (disposed || !document.fonts || !selectedBodyFont) return;
    // (P0-1) document.fonts.size が前回と同じなら短絡: 既知の family しか含まれていないので scan 不要
    const currentSize = document.fonts.size;
    if (currentSize === lastScannedFontsSize) return;
    lastScannedFontsSize = currentSize;
    const added = [];
    for (const ff of document.fonts) {
      const familyRaw = ff.family || '';
      // (P0-1) 早期 reject: 動的 family は必ず '__' で始まるので、 接頭辞チェックで正規表現テストを回避
      if (familyRaw.charCodeAt(0) !== 0x22 /* " */
        && familyRaw.charCodeAt(0) !== 0x27 /* ' */
        && familyRaw.charCodeAt(0) !== 0x5F /* _ */) continue;
      const name = familyRaw.replace(/['"]/g, '');
      if (name.charCodeAt(0) !== 0x5F || name.charCodeAt(1) !== 0x5F) continue;
      if (!isDynamicTextFamily(name)) continue;
      if (dynamicFontsInjected.has(name)) continue;
      dynamicFontsInjected.add(name);
      added.push(name);
    }
    if (added.length) {
      log('[フォント置換] 動的フォント検出:', added);
      injectDynamicFonts(added);
    }
  }

  // (P0-1) requestIdleCallback ベースの debounce で loadingdone burst を 1 回にまとめる。
  // ride-out: idle で発火、 cap 200ms で確実に呼び出し。
  let _scanIdleHandle = null;
  function scheduleScan() {
    if (disposed || _scanIdleHandle !== null) return;
    _scanIdleHandle = requestIdleCallback(() => {
      _scanIdleHandle = null;
      scanDynamicFontFamilies();
    }, { timeout: 200 });
  }

  function setupDynamicFontWatcher() {
    if (!document.fonts) return;
    // 初回スキャン (現在ロード済みの font から)
    scanDynamicFontFamilies();
    // document.fonts.ready 完了後に再スキャン
    try {
      document.fonts.ready.then(() => scanDynamicFontFamilies()).catch(() => {});
    } catch (e) {}
    // 後から追加される FontFace を拾う (P0-1: debounce で連続発火を 1 回にまとめる)
    // 件数が同じまま @font-face が入れ替わっても見逃さないよう、今回読み込まれた face だけを同期的に確認し、
    // 未注入の動的 family があれば件数キャッシュを無効化する (document.fonts 全体は反復しない)。
    const hasUninjectedDynamicFace = (event) => {
      try {
        const faces = event && event.fontfaces;
        if (!faces) return true;
        for (const ff of faces) {
          const name = String(ff.family || '').replace(/['"]/g, '');
          if (name.charCodeAt(0) === 0x5F && name.charCodeAt(1) === 0x5F
            && isDynamicTextFamily(name) && !dynamicFontsInjected.has(name)) return true;
        }
        return false;
      } catch (e) { return true; }
    };
    const onLoadingDone = (event) => {
      if (hasUninjectedDynamicFace(event)) lastScannedFontsSize = -1;
      scheduleScan();
      recheckLoadedFaces?.();
    };
    try {
      document.fonts.addEventListener('loadingdone', onLoadingDone);
    } catch (e) {}
    disposers.push(() => {
      try { document.fonts.removeEventListener('loadingdone', onLoadingDone); } catch (e) {}
      if (_scanIdleHandle !== null) {
        cancelIdleCallback(_scanIdleHandle);
        _scanIdleHandle = null;
      }
    });
  }

  // ── 競合 @font-face 無効化 ──

  let styleSheetMonitorActive = false;

  function setupStyleSheetMonitor() {
    if (styleSheetMonitorActive || !document.head) return;
    styleSheetMonitorActive = true;

    function getFontFamilyName(rule) {
      const cached = _fontFamilyCache.get(rule);
      if (cached !== undefined) return cached;
      const name = rule.style.getPropertyValue('font-family').replace(/['"]/g, '').trim().toLowerCase();
      _fontFamilyCache.set(rule, name);
      return name;
    }

    // 置換先 (= 削除してはいけない) フォント名の小文字 Set を構築
    function getReplacementNameSet() {
      const set = new Set();
      if (selectedBodyFont) set.add(selectedBodyFont.name.toLowerCase());
      if (selectedMonoFont) set.add(selectedMonoFont.name.toLowerCase());
      return set;
    }

    function buildTargetFamiliesFromRegistry(replacement, targetFamilies) {
      // 空のときのフォールバック: FONT_REGISTRY から name を直接構築
      if (typeof FONT_REGISTRY === 'undefined') return;
      for (const key of Object.keys(FONT_REGISTRY.body || {})) {
        const name = FONT_REGISTRY.body[key].name.toLowerCase();
        if (!replacement.has(name)) targetFamilies.add(name);
      }
      for (const key of Object.keys(FONT_REGISTRY.mono || {})) {
        const name = FONT_REGISTRY.mono[key].name.toLowerCase();
        if (!replacement.has(name)) targetFamilies.add(name);
      }
    }

    // family ごとの自前 @font-face の src と軸指定（読めないシートの上書きに流用する）。
    const familySources = new Map();

    function collectTargetFamilies(rules, replacementNames, targetFamilies) {
      if (!rules) return;
      for (const rule of rules) {
        if (rule.type !== CSSRule.FONT_FACE_RULE) continue;
        const family = getFontFamilyName(rule);
        if (!family || replacementNames.has(family)) continue;
        targetFamilies.add(family);
        const weight = rule.style.getPropertyValue('font-weight');
        const face = weight === '100 599' ? 'regular' : weight === '600 900' ? 'bold' : null;
        const src = rule.style.getPropertyValue('src');
        if (!face || !src) continue;
        const sources = familySources.get(family) || {};
        // 別 variant が同居する場合は、自身の URL を持つ src を優先する。
        if (!sources[face] || src.includes(BASE_URL)) {
          sources[face] = { src, variationSettings: rule.style.getPropertyValue('font-variation-settings') };
        }
        familySources.set(family, sources);
      }
    }

    function collectTargetFamiliesFromExtensionText(extStyles, replacementNames, targetFamilies) {
      if (typeof CSSStyleSheet !== 'function') return;
      for (const node of extStyles) {
        if (!node.textContent) continue;
        try {
          // node.sheet.cssRules が参照できない環境でも、拡張機能自身が生成した CSS 文字列は
          // Constructable Stylesheet へ再パースできる。FONT_REGISTRY の置換先名だけに
          // 退化させず、Chirp などの source alias をすべて回収する。
          const parsed = new CSSStyleSheet();
          parsed.replaceSync(node.textContent);
          collectTargetFamilies(parsed.cssRules, replacementNames, targetFamilies);
        } catch (e) {}
      }
    }

    // 置換対象フォントファミリーを「拡張機能のCSS」から収集
    const targetFamilies = new Set();
    const replacementNames = getReplacementNameSet();
    const extStyles = document.querySelectorAll(
      `style[${RFS_SELECTOR}="${RFS_PRESET}"], style[${RFS_SELECTOR}="${RFS_FALLBACK}"]`
    );
    try {

      // 拡張機能が定義した @font-face のファミリー名を収集
      // 属性値で 'preset' か 'fallback' を指定して <style data-replace-font="dynamic"> を除外
      for (const node of extStyles) {
        const sheet = node.sheet;
        if (!sheet) continue;
        try {
          collectTargetFamilies(sheet.cssRules, replacementNames, targetFamilies);
        } catch (e) {}
      }
    } catch (e) {
      log('[フォント置換] 置換対象フォント一覧の構築に失敗:', e.message);
    }

    // cssRules 参照に失敗しても、拡張機能自身の CSS テキストから source alias を再構築する。
    if (targetFamilies.size === 0) {
      collectTargetFamiliesFromExtensionText(extStyles, replacementNames, targetFamilies);
    }

    // CSS の再パースも使えない古い環境だけ FONT_REGISTRY を最終フォールバックにする。
    if (targetFamilies.size === 0) {
      buildTargetFamiliesFromRegistry(replacementNames, targetFamilies);
    }

    if (targetFamilies.size === 0) {
      return;
    }

    let styleReorderPending = false;
    let unreadableSheetSeen = false;
    let processedSheets = new WeakSet();
    const overriddenFaces = new Set();
    const registryNames = new Set([FONT_REGISTRY.body, FONT_REGISTRY.mono]
      .flatMap((fonts) => Object.values(fonts).map((font) => font.name.toLowerCase())));

    function addDynamicTarget(name) {
      const family = name.toLowerCase();
      targetFamilies.add(family);
      familySources.set(family, dynamicFamilySources(name));
    }
    for (const name of dynamicFontsInjected) addDynamicTarget(name);

    // 読めないシートの face は削除できない。範囲指定の自前 face は単一 weight の face に負けるため、
    // 同じ記述子の @font-face を後ろに足して勝たせる。600 をまたぐ範囲と italic は対象外。
    // 同じ記述子は1回だけ足す。拡張の style の cssRules は読まない（Firefox では他 variant の分が例外になる）。
    function overrideUnreadableFaces() {
      if (!document.fonts) return;
      let css = '';
      for (const face of document.fonts) {
        const family = String(face.family).replace(/['"]/g, '').trim();
        const key = family.toLowerCase();
        if (!targetFamilies.has(key) || face.style !== 'normal') continue;
        // 範囲指定の自前 face 自体は対象外。
        if (face.weight === '100 599' || face.weight === '600 900') continue;
        const weights = String(face.weight).split(' ')
          .map((value) => value === 'normal' ? 400 : value === 'bold' ? 700 : Number(value));
        const low = weights[0];
        const high = weights[weights.length - 1];
        const source = familySources.get(key)?.[high < 600 ? 'regular' : low >= 600 ? 'bold' : ''];
        if (!source) continue;
        const descriptors = `font-weight:${weights.join(' ')};font-style:normal;font-stretch:${face.stretch};`;
        if (overriddenFaces.has(`${key}|${descriptors}`)) continue;
        overriddenFaces.add(`${key}|${descriptors}`);
        css += fontFaceRule(family, source, descriptors);
      }
      if (css) appendDynamicCSS(css);
    }

    const styleNodeSelector = 'style, link[rel~="stylesheet" i], link[as="style" i]';
    let styleObserver = null;
    // media="print" で読み込んで後から all に切り替える CSS は、属性の変更で初めて有効になる。
    const STYLE_OBSERVE = { childList: true, subtree: true, attributes: true, attributeFilter: ['media'] };

    function onStylePagehide() {
      styleObserver?.disconnect();
    }
    function onStylePageshow(e) {
      if (!disposed && e.persisted && document.documentElement) {
        styleObserver?.observe(document.documentElement, STYLE_OBSERVE);
        for (const node of document.querySelectorAll(styleNodeSelector)) {
          processStyleNode(node);
        }
        runInitialScan();
      }
    }
    // 監視の途中で例外が起きても、登録済みの listener や observer を解除できるよう先に登録する。
    // style/link の読み込み完了（style 内の @import を含む）。要素ごとに listener を持たず capture で受ける。
    // load は親シートの処理済み印を外して確認し直す。
    function onStyleLoad(event) {
      const node = event.target;
      if (disposed || (node?.localName !== 'style' && node?.localName !== 'link')) return;
      if (!node.matches(styleNodeSelector) || node.dataset?.[RFS_ATTR] || !node.sheet) return;
      processedSheets.delete(node.sheet);
      neutralizeCompetingFontFaces(node.sheet);
    }
    disposers.push(() => {
      addCompetingFamilies = null;
      recheckLoadedFaces = null;
      try { document.removeEventListener('load', onStyleLoad, true); } catch (e) {}
      try { styleObserver?.disconnect(); } catch (e) {}
      try { document.removeEventListener('DOMContentLoaded', runInitialScan); } catch (e) {}
      try { window.removeEventListener('pagehide', onStylePagehide); } catch (e) {}
      try { window.removeEventListener('pageshow', onStylePageshow); } catch (e) {}
    });

    // 初回・遅延ロードのどちらでも、読めない競合 CSS には後勝ちで対応する。
    // 同じターンの失敗はまとめ、自分の style 移動は下の observer で除外する。
    function scheduleExtensionStyleReorder() {
      unreadableSheetSeen = true;
      if (disposed || styleReorderPending) return;
      styleReorderPending = true;
      queueMicrotask(() => {
        styleReorderPending = false;
        if (disposed) return;
        // 上書きに失敗しても、並べ替えは行う。
        try { overrideUnreadableFaces(); } catch (e) {
          log('[フォント置換] 読めない CSS の上書きに失敗:', e.message);
        }
        let lastSiteStyle = null;
        for (const node of document.querySelectorAll(styleNodeSelector)) {
          if (!node.dataset?.[RFS_ATTR]) lastSiteStyle = node;
        }
        if (!lastSiteStyle) return;
        for (const extStyle of [...extStyles, ...dynamicFontStyles]) {
          if (!extStyle.isConnected) continue;
          if (lastSiteStyle.compareDocumentPosition(extStyle) & Node.DOCUMENT_POSITION_PRECEDING) {
            // body 内の CSS より後ろにする場合は、サイトの部品内へ移さず
            // documentElement 直下へ置く（preset の初期注入先としても使用）。
            const parent = document.head?.contains(lastSiteStyle) ? document.head : document.documentElement;
            parent.appendChild(extStyle);
          }
        }
      });
    }

    // @layer / @media などの子規則は、それを所有するグループから削除する。
    // @import の参照先も同じ対象だが、読めないシートは既存の後勝ち対策に任せる。
    function neutralizeFontFaceRules(owner, visited = new WeakSet()) {
      if (visited.has(owner)) return true;
      visited.add(owner);
      try {
        const rules = owner.cssRules;
        if (!rules) return true;
        let readable = true;
        for (let i = rules.length - 1; i >= 0; i--) {
          const rule = rules[i];
          if (rule.type === CSSRule.FONT_FACE_RULE) {
            if (targetFamilies.has(getFontFamilyName(rule))) {
              owner.deleteRule(i);
            }
          } else if (rule.type === CSSRule.IMPORT_RULE) {
            if (!rule.styleSheet || !neutralizeFontFaceRules(rule.styleSheet, visited)) readable = false;
          } else if (rule.cssRules && !neutralizeFontFaceRules(rule, visited)) {
            readable = false;
          }
        }
        return readable;
      } catch (e) {
        return false;
      }
    }

    function neutralizeCompetingFontFaces(sheet) {
      if (!sheet) return true;
      if (processedSheets.has(sheet)) return true;
      const readable = neutralizeFontFaceRules(sheet);
      if (readable) processedSheets.add(sheet);
      else scheduleExtensionStyleReorder();
      return readable;
    }

    function scanAdoptedStyleSheets() {
      for (const sheet of document.adoptedStyleSheets || []) {
        neutralizeCompetingFontFaces(sheet);
      }
    }

    // サイトのスクリプトが document.fonts へ足した競合 face を、読めるシートの @font-face と同じく外す。
    // CSS 由来の face は delete() の対象にならない。選択肢の書体名は、同居する他 variant の先読み face なので残す。
    function removeScriptFaces() {
      if (disposed || !document.fonts) return;
      for (const face of [...document.fonts]) {
        const family = String(face.family).replace(/['"]/g, '').trim().toLowerCase();
        if (!targetFamilies.has(family) || registryNames.has(family)) continue;
        try { document.fonts.delete(face); } catch (e) {}
      }
    }

    function processStyleNode(node) {
      if (node.dataset && node.dataset[RFS_ATTR]) return false;
      if (node.sheet) neutralizeCompetingFontFaces(node.sheet);
      return true;
    }

    function processStyleSubtree(node) {
      if (node.nodeType !== Node.ELEMENT_NODE) return false;
      let foundStyle = node.matches(styleNodeSelector) && processStyleNode(node);
      if (!node.firstElementChild) return foundStyle;
      for (const child of node.querySelectorAll(styleNodeSelector)) {
        foundStyle = processStyleNode(child) || foundStyle;
      }
      return foundStyle;
    }

    // monitor の起動前に追加済みの全 style/link を処理する。
    // link の sheet が未ロードなら load の capture で処理するため、件数 cap は不要。
    document.addEventListener('load', onStyleLoad, true);
    for (const node of document.querySelectorAll(styleNodeSelector)) {
      processStyleNode(node);
    }

    // (P2-1) 初回走査は targetFamilies 構築の直後ではなく DOMContentLoaded まで遅延する 2-tier 戦略。
    // document_start 時点の `document.styleSheets` は通常空〜数枚で初回走査の体感メリットが薄い一方、 大規模サイトでは
    // ロード中シートを早期 access すると CPU を奪うため、 ready 段階に揃ってから 1 回だけ走査する方が効率的。
    // styleObserver は直後に documentElement 全体へ設置し、ready より前の後続シートも捕捉する。
    function runInitialScan() {
      if (disposed) return;
      for (const sheet of document.styleSheets) {
        if (!sheet.ownerNode?.dataset?.[RFS_ATTR]) {
          neutralizeCompetingFontFaces(sheet);
        }
      }
      scanAdoptedStyleSheets();
      removeScriptFaces();
    }
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', runInitialScan, { once: true });
    } else {
      runInitialScan();
    }

    styleObserver = new MutationObserver((mutations) => {
      let foundStyle = false;
      for (const mutation of mutations) {
        if (mutation.type === 'attributes') onStyleLoad(mutation);
        for (const node of mutation.addedNodes) {
          foundStyle = processStyleSubtree(node) || foundStyle;
        }
      }
      // 採用だけではDOM mutationが出ないため、初回・復帰時とstyle/link追加時に確認する。
      // 通常の本文DOM更新ではシート一覧を走査しない。
      if (foundStyle) scanAdoptedStyleSheets();
    });

    styleObserver.observe(document.documentElement, STYLE_OBSERVE);
    window.addEventListener('pagehide', onStylePagehide);
    window.addEventListener('pageshow', onStylePageshow);

    // 画面幅の変化などで有効になった face は DOM の変化を伴わず、読み込みの完了で分かる。
    recheckLoadedFaces = () => {
      removeScriptFaces();
      if (unreadableSheetSeen) scheduleExtensionStyleReorder();
    };

    // 後から検出した動的 family も、読めるシートから削除し、読めないシートは上書きする。
    addCompetingFamilies = (names) => {
      for (const name of names) addDynamicTarget(name);
      processedSheets = new WeakSet();
      runInitialScan();
    };
  }

  function flushPendingRoots() {
    if (pendingRoots.size === 0) return;
    const roots = [...pendingRoots];
    pendingRoots.clear();
    for (const root of roots) {
      // 切断済み ShadowRoot はスキップ（保持しつづけると GC 阻害）
      if (root instanceof ShadowRoot && !root.host?.isConnected) continue;
      injectCSS(root);
    }
  }

  // ── 初期化 ──

  // document_start 時点でまだ存在しない DOM ノードの出現を待って callback を 1 回だけ実行する。
  // 既に存在すれば即実行して null を返し、待機した場合は MutationObserver を返す (呼び出し側で disposers 登録)。
  function whenNodeReady(getNode, observeTarget, callback) {
    if (getNode()) {
      callback();
      return null;
    }
    const observer = new MutationObserver(() => {
      if (getNode()) {
        observer.disconnect();
        callback();
      }
    });
    observer.observe(observeTarget, { childList: true });
    return observer;
  }

  // IIFE スコープのクロージャ変数で二重初期化を防ぐ（DOM 属性は使わない）
  let initialized = false;

  function requestYouTubeAssets(settings) {
    return new Promise((resolve, reject) => {
      try {
        chrome.runtime.sendMessage({
          type: 'replace-font-youtube-assets', bodyFont: settings.bodyFont,
          monoFont: settings.monoFont, bodyFontWeight: settings.bodyFontWeight
        }, response => {
          const error = chrome.runtime.lastError;
          if (error) reject(new Error(error.message));
          else resolve(response);
        });
      } catch (error) { reject(error); }
    });
  }

  class YouTubeProbeTimeout extends Error {}

  function probePageFontLoad(url, head) {
    return new Promise((resolve, reject) => {
      const link = document.createElement('link');
      link.rel = 'preload';
      link.as = 'font';
      link.type = 'font/woff2';
      link.crossOrigin = 'anonymous';
      link.href = url;
      let finished = false;
      const finish = (error) => {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        link.onload = null;
        link.onerror = null;
        link.remove();
        if (error) reject(error); else resolve();
      };
      const timer = setTimeout(() => finish(new YouTubeProbeTimeout('page font preload timeout')), CSS_FETCH_TIMEOUT_MS);
      link.onload = () => finish();
      link.onerror = () => finish(new Error('page font preload failed'));
      disposers.push(() => finish(new Error('page disposed')));
      try { head.appendChild(link); } catch (error) { finish(error); }
    });
  }

  async function prepareYouTubeAssets(settings, head) {
    youtubeFailureCode = 'asset_message';
    const response = await requestYouTubeAssets(settings);
    if (disposed) return false;
    if (response?.error) {
      youtubeFailureCode = 'asset_background';
      throw new Error('asset request failed');
    }
    youtubeFailureCode = 'asset_response';
    const expected = [getBodyWoff2(selectedBodyFont, selectedBodyFontWeight), selectedBodyFont.woff2Bold,
      selectedMonoFont.woff2Regular, selectedMonoFont.woff2Bold];
    if (!response || !Array.isArray(response.names) ||
        response.names.length !== expected.length || response.names.some((name, i) => name !== expected[i]) ||
        typeof response.css !== 'string' || !response.data) throw new Error('invalid asset response');
    const byName = new Map();
    for (const name of new Set(expected)) {
      youtubeFailureCode = 'asset_response';
      const encoded = response.data[name];
      if (typeof encoded !== 'string' || encoded.length > 8 * 1024 * 1024) throw new Error('invalid font');
      youtubeFailureCode = 'asset_decode';
      let bytes = null;
      if (typeof Uint8Array.fromBase64 === 'function') {
        try { bytes = Uint8Array.fromBase64(encoded); } catch (_) {}
      }
      if (!bytes) {
        // 未対応ブラウザや復号方式の差異がある場合は従来の経路を使う。
        const binary = atob(encoded);
        if (!binary.length || binary.length > 6 * 1024 * 1024) throw new Error('invalid font size');
        bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      }
      if (!bytes.length || bytes.length > 6 * 1024 * 1024) throw new Error('invalid font size');
      const url = URL.createObjectURL(new Blob([bytes], { type: 'font/woff2' }));
      blobUrls.add(url);
      byName.set(name, url);
    }
    youtubeUrls = expected.map(name => byName.get(name));
    // FontFace.load はページの font-src に従う。使えない場合は CSS 注入前に止める。
    let timeout;
    youtubeFailureCode = 'font_probe';
    try {
      await Promise.race([
        Promise.all([...blobUrls].flatMap((url, i) => [
          new FontFace(`__rfs_probe_${i}`, `url("${url}")`).load(),
          probePageFontLoad(url, head)
        ])),
        new Promise((_, reject) => { timeout = setTimeout(() => reject(new YouTubeProbeTimeout('font load timeout')), CSS_FETCH_TIMEOUT_MS); })
      ]);
    } catch (error) {
      if (error instanceof YouTubeProbeTimeout) youtubeFailureCode = 'font_probe_timeout';
      throw error;
    } finally { clearTimeout(timeout); }
    if (disposed) return false;
    youtubeFailureCode = 'stylesheet';
    const marker = '__RFS_BLOB_BASE__/';
    const map = buildPlaceholderMap(selectedBodyFont, selectedMonoFont, selectedBodyFontWeight, marker);
    let css = resolvePlaceholders(response.css, map);
    for (const [name, url] of byName) css = css.split(`${marker}src/fonts/${name}`).join(url);
    if (css.includes(marker) || css.includes('__REPLACE_FONT_BASE__') || /(?:chrome|moz)-extension:\/\//.test(css)) {
      throw new Error('unresolved font URL');
    }
    youtubeCSS = css;
    return true;
  }

  async function initialize() {
    if (disposed || initialized) return;
    initialized = true;
    log('[フォント置換] 初期化開始', location.href.substring(0, 80));

    let youtubeDeadline = null;
    let onYouTubeSettingsChanged = null;
    if (youtubeTarget) {
      youtubeDeadline = setTimeout(() => {
        if (!disposed) reportYouTubeFailure('deadline');
        runDisposers();
      }, 15000);
      onYouTubeSettingsChanged = (changes, area) => {
        if (area !== 'local' || !changes[FONT_REGISTRY.storageKey]) return;
        pendingRoots.clear();
        runDisposers();
      };
      chrome.storage.onChanged.addListener(onYouTubeSettingsChanged);
      disposers.push(() => {
        clearTimeout(youtubeDeadline);
        chrome.storage.onChanged.removeListener(onYouTubeSettingsChanged);
      });
    }
    setupShadowDOMObserver();

    let settings;
    try { settings = await loadFontSettings(); } catch (_) {
      if (youtubeTarget && !disposed) reportYouTubeFailure('settings_load');
      runDisposers();
      return;
    }
    if (disposed) return;
    log('[フォント置換] 設定読み込み完了:', settings, 'プリセットモード:', prebuiltCSSRegistered);

    if (settings.enabled && siteExcluded) {
      // 置換除外リストに一致: 無効時と同じく監視を畳み、注入済みの preset も外す。
      // サイト側 @font-face の削除（setupStyleSheetMonitor）より前なので、元の表示へ完全に戻る。
      releaseOwnCSS();
      appliedSignature = pageFontSignature(settings, true);
      runDisposers();
      return;
    }

    if (!settings.enabled) {
      appliedSignature = pageFontSignature(settings, false);
      // 登録解除前に読み込んだページには preset が残るので外す（読込失敗時の既定値は enabled）。
      releaseOwnCSS();
      pendingRoots.clear();
      // 無効時は監視自体を畳む (shadowHostObserver / shadow DOM observer)。
      // 残すと injectCSS が新規 ShadowRoot を pendingRoots に溜め続け GC を阻害する。
      runDisposers();
      return;
    }

    const registry = (typeof FONT_REGISTRY !== 'undefined') ? FONT_REGISTRY : null;
    const bodyFontInfo = registry?.body?.[settings.bodyFont] || null;
    const monoFontInfo = registry?.mono?.[settings.monoFont] || null;

    if (!bodyFontInfo || !monoFontInfo) {
      pendingRoots.clear();
      runDisposers();
      return;
    }
    selectedBodyFont = bodyFontInfo;
    selectedMonoFont = monoFontInfo;
    selectedBodyFontWeight = settings.bodyFontWeight;

    if (youtubeTarget) {
      let youtubeStyleApplied = false;
      try {
        const head = await new Promise(resolve => {
          const watcher = whenNodeReady(() => document.head, document.documentElement, () => resolve(document.head));
          if (watcher) disposers.push(() => { watcher.disconnect(); resolve(null); });
        });
        if (disposed || !head) return;
        if (!await prepareYouTubeAssets(settings, head) || disposed) return;
        youtubeFailureCode = 'settings_load';
        const latest = await loadFontSettings();
        if (disposed) return;
        // 準備中に除外リストへ入った場合は、CSS を入れずサイトの @font-face も残す。
        if (latest.enabled && siteExcluded) {
          appliedSignature = pageFontSignature(latest, true);
          pendingRoots.clear();
          runDisposers();
          return;
        }
        if (!latest.enabled || latest.bodyFont !== settings.bodyFont ||
            latest.monoFont !== settings.monoFont || latest.bodyFontWeight !== settings.bodyFontWeight) {
          pendingRoots.clear();
          runDisposers();
          return;
        }
        prebuiltCSSRegistered = false;
        youtubeFailureCode = 'stylesheet';
        fontConfig = buildFontConfig(selectedBodyFont, selectedMonoFont, selectedBodyFontWeight);
        settingsReady = true;
        const style = document.createElement('style');
        style.textContent = youtubeCSS;
        style.dataset[RFS_ATTR] = RFS_FALLBACK;
        head.appendChild(style);
        if (!style.sheet) {
          style.remove();
          throw new Error('style blocked');
        }
        youtubeStyleApplied = true;
        appliedSignature = pageFontSignature(settings, false);
        youtubeFailureCode = 'post_injection';
        head._replaceFontApplied = true;
        youtubeHeadReady = true;
        clearTimeout(youtubeDeadline);
        chrome.storage.onChanged.removeListener(onYouTubeSettingsChanged);
        setupStyleSheetMonitor();
        flushPendingRoots();
        setupFontForceLoad();
        setupDynamicFontWatcher();
        createPreloadTag();
        return;
      } catch (_) {
        if (!disposed) reportYouTubeFailure(youtubeFailureCode, youtubeStyleApplied);
        pendingRoots.clear();
        if (youtubeStyleApplied) preserveBlobUrlsUntilPagehide();
        runDisposers(youtubeStyleApplied);
        return;
      }
    }

    fontConfig = buildFontConfig(selectedBodyFont, selectedMonoFont, selectedBodyFontWeight);
    settingsReady = true;
    presetSignature = pageFontSignature(settings, false);
    stalePresetPending = !settingsLoadFailed &&
      ownPresetStyles().some((style) => style.dataset.rfsPreset !== presetSignature);
    if (stalePresetPending) {
      // 古い preset は fallback を入れるまで残し、適用状態は入れ替えが済むまで未確定にする。
      prebuiltCSSRegistered = false;
    } else {
      appliedSignature = presetSignature;
    }

    // CSS を適用できない文書（SVG/XML）には head が無いため、フォントの読み込みもここで行う。
    const performInjections = () => {
      const head = document.head;
      if (!head || disposed) return;
      injectCSS(head);
      createPreloadTag();
      setupFontForceLoad();
    };

    const injectionWatcher = whenNodeReady(() => document.head, document.documentElement, performInjections);
    if (injectionWatcher) disposers.push(() => injectionWatcher.disconnect());

    flushPendingRoots();
    setupDynamicFontWatcher();

    log(`[フォント置換] 初期化完了: body=${selectedBodyFont.name} (weight=${selectedBodyFontWeight}), mono=${selectedMonoFont.name}, preset=${prebuiltCSSRegistered}`);
  }

  // documentElement 待機中もページ破棄時には監視を解除する。
  const initializationWatcher = whenNodeReady(() => document.documentElement, document, initialize);
  if (initializationWatcher) disposers.push(() => initializationWatcher.disconnect());
})();
