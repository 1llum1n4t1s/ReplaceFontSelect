// <html lang> を同期で表示言語へ合わせる（module script のサポートフッターより先に実行する）
Localizer.applyDocumentLang();

// ポップアップ初期化
document.addEventListener('DOMContentLoaded', async () => {
  // 保存済みの UI 言語を待ち、更新後に辞書が古ければ作り直してから文言を置換する
  await Localizer.ready;
  await Localizer.ensureFresh();
  Localizer.localizeDocument();
  // 言語切替（保存は storage.local。変更後は再読み込みで反映）
  Localizer.mountLanguageSelect(document.getElementById('uiLanguage'));

  // font-config.js の読み込みに失敗した場合はサイレントクラッシュさせず、
  // UIで可視化して再インストールを促す
  if (typeof FONT_REGISTRY === 'undefined') {
    // 文言は textContent で入れる（innerHTML へ翻訳文を渡さない）
    document.body.textContent = '';
    const errorBox = document.createElement('div');
    errorBox.style.cssText = 'padding:16px;color:#c00;font:14px system-ui,sans-serif';
    errorBox.textContent = Localizer.t('popupConfigLoadError', undefined, '⚠️ Failed to load the font settings file. Please reinstall the extension.');
    document.body.appendChild(errorBox);
    return;
  }

  // ローカルプレビュー（拡張機能コンテキスト外）でも見た目を確認できるよう例外を握る
  let manifest = { version: 'preview' };
  try { manifest = chrome.runtime.getManifest(); } catch (_) {}
  const versionElement = document.getElementById('version');
  if (versionElement && manifest.version) {
    versionElement.textContent = `v${manifest.version}`;
  }

  // バリアント設定で見た目（data-variant）を切り替える。
  // タイトル・説明文は _locales の popupTitle / popupDescription（variant ごとに生成）を data-i18n で表示する。
  if (typeof VARIANT !== 'undefined' && VARIANT) {
    document.body.dataset.variant = VARIANT.name || 'default';
  } else {
    document.body.dataset.variant = 'default';
  }

  const enabledToggle = document.getElementById('enabled-toggle');
  const statusDot = document.getElementById('status-dot');
  const statusText = document.getElementById('status-text');
  const settingsSection = document.getElementById('settings-section');
  const bodyFontSelect = document.getElementById('body-font');
  const bodyWeightSelect = document.getElementById('body-weight');
  const monoFontSelect = document.getElementById('mono-font');
  const siteBox = document.getElementById('site-excluded');
  const siteRule = document.getElementById('site-excluded-rule');
  const siteAction = document.getElementById('site-excluded-action');
  const notice = createReloadNotice(() => enabledToggle);
  const { storageKey } = FONT_REGISTRY;

  // VARIANT.showFontSelector=false の場合は Typography UI を完全非表示。
  const variantShowsFontSelector = (typeof VARIANT === 'undefined' || !VARIANT) ? true : VARIANT.showFontSelector !== false;
  if (settingsSection) settingsSection.hidden = !variantShowsFontSelector;

  // ドロップダウンの選択肢を FONT_REGISTRY から動的生成
  function populateSelect(selectEl, registry) {
    for (const [key, font] of Object.entries(registry)) {
      const option = document.createElement('option');
      option.value = key;
      option.textContent = font.name;
      selectEl.appendChild(option);
    }
  }
  populateSelect(bodyFontSelect, FONT_REGISTRY.body);
  populateSelect(monoFontSelect, FONT_REGISTRY.mono);

  // 実物見本: 選択中のフォントの woff2 を FontFace で読み込み、見本の font-family を即時に更新する。
  // 読み込みに失敗しても fallback の書体で表示を続ける。固定版（フォント選択なし）では設定ごと非表示。
  const bodySample = document.getElementById('body-sample');
  const monoSample = document.getElementById('mono-sample');
  const loadedFaces = new Set();
  function applySample(sampleEl, info, file, weight) {
    if (!sampleEl || !info || !file) return;
    const family = `pv-${file.replace(/\.woff2$/, '')}`;
    sampleEl.style.fontFamily = `"${family}", "${info.name}", ${info.fallback}`;
    sampleEl.style.fontWeight = weight;
    if (typeof FontFace === 'undefined' || !document.fonts || loadedFaces.has(file)) return;
    loadedFaces.add(file);
    const face = new FontFace(family, `url("../fonts/${file}")`, { weight });
    face.load().then(() => document.fonts.add(face)).catch(() => loadedFaces.delete(file));
  }
  function updateSamples() {
    if (!variantShowsFontSelector) return;
    const body = FONT_REGISTRY.body[bodyFontSelect.value];
    if (body) {
      const medium = bodyWeightSelect.value === '500';
      applySample(bodySample, body, getBodyWoff2(body, bodyWeightSelect.value), medium ? '500' : '400');
    }
    const mono = FONT_REGISTRY.mono[monoFontSelect.value];
    if (mono) applySample(monoSample, mono, mono.woff2Regular, '400');
  }

  // いまのタブに当たる除外規則。null は除外されていない（または URL を取得できない）。
  let siteState = null;

  function renderStatus() {
    const enabled = enabledToggle.checked;
    const excluded = enabled && siteState !== null;
    statusDot.className = enabled && !excluded ? 'dot active' : 'dot inactive';
    statusText.textContent = !enabled
      ? Localizer.t('statusInactive', undefined, 'Disabled')
      : excluded
        ? Localizer.t('popupSiteExcluded', undefined, 'Excluded on this site')
        : Localizer.t('statusActive', undefined, 'Active');
    siteBox.hidden = !excluded;
    if (!excluded) return;
    siteRule.textContent = siteState.rule;
    // 組込みの除外は利用者が解除できないので、操作を出さない
    siteAction.hidden = Boolean(siteState.builtIn);
    siteAction.textContent = siteState.removable
      ? Localizer.t('popupRemoveExclusion', undefined, 'Remove exclusion')
      : Localizer.t('popupOpenExclusions', undefined, 'Open exclusions');
  }

  function updateToggleUI(enabled) {
    enabledToggle.checked = enabled;
    renderStatus();
    settingsSection.classList.toggle('disabled', !enabled);
    bodyFontSelect.disabled = !enabled;
    bodyWeightSelect.disabled = !enabled;
    monoFontSelect.disabled = !enabled;
  }

  function applySettingsToUI(settings) {
    updateToggleUI(settings.enabled);
    bodyFontSelect.value = settings.bodyFont;
    bodyWeightSelect.value = settings.bodyFontWeight;
    monoFontSelect.value = settings.monoFont;
    updateSamples();
  }

  // 保存済みの設定。保存に失敗した間は UI の値と異なる。
  let storedSettings = getDefaultSettings();
  // 現在の設定を読み込んでUIに反映
  let loadError = null;
  try {
    const result = await chrome.storage.local.get(storageKey);
    storedSettings = mergeFontSettings(result[storageKey] || {});
  } catch (e) {
    loadError = e;
  }
  applySettingsToUI(storedSettings);
  // 読み込めないまま操作すると保存済みの設定を既定値で上書きするので、変更させない
  if (loadError) {
    for (const control of [enabledToggle, bodyFontSelect, bodyWeightSelect, monoFontSelect]) control.disabled = true;
    notice.showError(Localizer.t('popupLoadFailed', [loadError.message], `⚠️ Failed to load settings: ${loadError.message}`));
  }

  // いまのページに適用されている状態。null は分からない（content script が応えないページなど）。
  let pageState = null;
  const savedSignature = () => pageFontSignature(storedSettings, siteState !== null);
  // 適用状態が分かれば保存済みの設定との差で案内を決める。分からなければ、この popup での変更を案内する。
  function syncNotice(changed) {
    // 読み込み失敗の表示を案内で上書きしない
    if (loadError) return;
    if (siteState?.builtIn) {
      // 組込みの除外サイトは、再読み込みしても置換されない
      notice.hidePending();
    } else if (pageState === null) {
      if (changed) notice.showPending();
    } else if (pageState !== savedSignature()) {
      notice.showPending();
    } else {
      notice.hidePending();
    }
  }

  let _lastSaved = null;

  async function saveSettings() {
    const raw = {
      enabled: enabledToggle.checked,
      bodyFont: bodyFontSelect.value,
      bodyFontWeight: bodyWeightSelect.value,
      monoFont: monoFontSelect.value
    };
    const settings = mergeFontSettings(raw);
    applySettingsToUI(settings);

    // 保存スキーマの正本 (FONT_REGISTRY.defaults) のキーで比較し、設定項目の追加時に比較漏れを起こさない。
    if (_lastSaved && Object.keys(FONT_REGISTRY.defaults).every(key => _lastSaved[key] === settings[key])) {
      return;
    }

    try {
      await chrome.storage.local.set({ [storageKey]: settings });
      _lastSaved = settings;
      storedSettings = settings;
      notice.hide();
      syncNotice(true);
    } catch (e) {
      notice.showError(Localizer.t('popupSaveFailed', [e.message], `⚠️ Failed to save: ${e.message}`));
    }
  }

  enabledToggle.addEventListener('change', saveSettings);
  bodyFontSelect.addEventListener('change', saveSettings);
  bodyWeightSelect.addEventListener('change', saveSettings);
  monoFontSelect.addEventListener('change', saveSettings);

  const switchTab = setupTabs();

  let tab = null;
  try {
    [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  } catch (_) {
    tab = null;
  }
  const site = typeof SiteExclusions === 'undefined' ? null : SiteExclusions.sitePattern(tab && tab.url);
  // 再読み込みできるのは http(s) のタブだけ
  if (site) notice.setTab(tab.id);

  // このサイトだけを指す規則なら解除できる。ワイルドカードや URL の規則は他のサイトにも
  // 影響するため、規則を見せて除外リストを開く。
  function findSiteState(rules) {
    if (!tab || !tab.url) return null;
    const builtIn = variantExcludeMatches().find(pattern => matchesMatchPattern(pattern, tab.url));
    if (builtIn) return { rule: builtIn, builtIn: true };
    const matching = rules.filter(rule => SiteExclusions.matches(tab.url, [rule]));
    if (!matching.length) return null;
    const other = matching.find(rule => rule.toLowerCase() !== site);
    return other ? { rule: other, removable: false } : { rule: matching[0], removable: true, matching };
  }

  let initialized = false;
  const exclusions = await setupSiteExclusions(FONT_REGISTRY.siteExclusionsKey, (rules) => {
    const wasExcluded = siteState !== null;
    siteState = findSiteState(rules);
    renderStatus();
    // 開いた後に除外の有無が変わったら、再読み込みで反映する
    if (initialized) syncNotice(wasExcluded !== (siteState !== null));
  });
  initialized = true;
  // 応答の遅いページで画面の準備を止めないよう、待たずに問い合わせる
  if (tab && tab.url) {
    (async () => {
      try {
        const response = await chrome.tabs.sendMessage(tab.id, { type: PAGE_STATE_MESSAGE }, { frameId: 0 });
        pageState = typeof response?.state === 'string' ? response.state : null;
      } catch (_) {
        return;
      }
      syncNotice(false);
    })();
  }
  if (!exclusions) return;
  notice.setBeforeReload(exclusions.flush);
  // 再読み込み後のページは、保存済みの設定が適用される
  notice.setAfterReload(() => {
    if (pageState !== null) pageState = savedSignature();
  });

  siteAction.addEventListener('click', async () => {
    if (!siteState) return;
    if (!siteState.removable) {
      switchTab('exclusions', true);
      return;
    }
    siteAction.disabled = true;
    const error = await exclusions.remove(siteState.matching);
    siteAction.disabled = false;
    if (error) notice.showError(error);
    else notice.focus();
  });
});

// ---- 再読み込みの案内 ----
// 変更は再読み込みで反映されるため、案内は再読み込みするまで出し続ける。
function createReloadNotice(fallbackFocus) {
  const box = document.getElementById('save-notice');
  const text = document.getElementById('save-notice-text');
  const button = document.getElementById('reload-tab');
  let tabId = null;
  let beforeReload = async () => null;
  let afterReload = () => {};
  let pending = false;

  function show(message, canReload) {
    pending = false;
    text.textContent = message;
    button.hidden = !canReload || tabId === null;
    box.classList.add('visible');
  }
  function showPending() {
    show(Localizer.t('popupSaveNotice', undefined, 'Reload the page to apply the changes.'), true);
    pending = true;
  }
  function hide() {
    const focused = document.activeElement === button;
    pending = false;
    text.textContent = '';
    button.hidden = true;
    box.classList.remove('visible');
    // ボタンが消えるので、キーボードのフォーカスを戻す
    if (focused) fallbackFocus().focus();
  }

  button.addEventListener('click', async () => {
    button.disabled = true;
    try {
      const error = await beforeReload();
      if (error) {
        show(error, false);
        // ボタンが消えるので、キーボードのフォーカスを戻す
        fallbackFocus().focus();
        return;
      }
      await chrome.tabs.reload(tabId);
      afterReload();
      hide();
      fallbackFocus().focus();
    } catch (_) {
      showPending();
    } finally {
      button.disabled = false;
    }
  });

  return {
    showPending,
    hide,
    hidePending: () => { if (pending) hide(); },
    showError: (message) => show(message, false),
    setTab: (id) => {
      tabId = id;
      if (pending) showPending();
    },
    setBeforeReload: (fn) => { beforeReload = fn; },
    setAfterReload: (fn) => { afterReload = fn; },
    focus: () => { (button.hidden ? fallbackFocus() : button).focus(); }
  };
}

// ---- タブ（設定 / 除外リスト） ----
function setupTabs() {
  const tabs = Array.from(document.querySelectorAll('.tab'));
  const ink = document.querySelector('.tab-ink');
  const moveInk = (tab) => {
    if (!ink || !tab) return;
    // left/width は動かさず transform だけで滑らせる（CSS 側は width:1px の基準片）
    ink.style.transform = `translateX(${tab.offsetLeft}px) scaleX(${tab.offsetWidth})`;
  };
  const switchTab = (name, focus = false) => {
    for (const tab of tabs) {
      const active = tab.dataset.tab === name;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
      tab.tabIndex = active ? 0 : -1;
      if (active) {
        moveInk(tab);
        if (focus) tab.focus();
      }
    }
    for (const pane of document.querySelectorAll('.pane')) {
      const active = pane.dataset.pane === name;
      pane.classList.toggle('is-active', active);
      pane.hidden = !active;
    }
  };
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => switchTab(tab.dataset.tab));
    // WAI-ARIA タブパターン: 左右・Home/End で移動して即時に切り替える
    tab.addEventListener('keydown', (e) => {
      let next = -1;
      if (e.key === 'ArrowRight') next = (index + 1) % tabs.length;
      else if (e.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = tabs.length - 1;
      if (next < 0) return;
      e.preventDefault();
      switchTab(tabs[next].dataset.tab, true);
    });
  });
  // Web フォントの読込で幅が変わってもインクの位置を合わせる
  moveInk(document.querySelector('.tab.is-active'));
  (async () => {
    try {
      await document.fonts?.ready;
      moveInk(document.querySelector('.tab.is-active'));
    } catch (_) {}
  })();
  return switchTab;
}

// ---- 置換除外リスト ----
// 入力は 450ms の debounce と blur で自動保存する。保存は「前回保存値との差分」を
// 最新の保存値へ適用し、他経路で同時に書かれた規則を巻き戻さない。
// onRules は保存済みの規則が確定するたびに呼ぶ。戻り値は他のペインから使う操作。
async function setupSiteExclusions(storageKey, onRules) {
  const input = document.getElementById('site-exclusions');
  const addButton = document.getElementById('exclusions-add-current');
  const saveState = document.getElementById('exclusions-save-state');
  if (!input || !addButton || !saveState || typeof SiteExclusions === 'undefined') return;
  const t = (key, fallback) => Localizer.t(key, undefined, fallback);

  // baseline は入力欄に見えている規則、stored は最後に読み書きした保存値
  let baseline = [];
  let stored = [];
  let saveTimer = null;
  let pendingSave = Promise.resolve(true);

  async function readStored() {
    const result = await chrome.storage.local.get(storageKey);
    return SiteExclusions.normalize(result[storageKey]);
  }

  try {
    baseline = await readStored();
  } catch (_) {
    baseline = [];
  }
  stored = baseline;
  input.value = baseline.join('\n');
  onRules(baseline);

  // 利用者が足した分と消した分だけを保存値へ反映する。入力欄に無い外部からの追加は残す
  function mergeRules(latest, submitted) {
    const before = new Set(baseline);
    const after = new Set(submitted);
    return SiteExclusions.normalize([
      ...latest.filter(rule => !before.has(rule) || after.has(rule)),
      ...submitted.filter(rule => !before.has(rule))
    ]);
  }

  async function doSave() {
    const submittedText = input.value;
    const submitted = SiteExclusions.normalize(submittedText);
    try {
      const next = mergeRules(await readStored(), submitted);
      await chrome.storage.local.set({ [storageKey]: next });
      stored = next;
      onRules(next);
      // blur 後だけ正規化済みの表示へ揃える。入力中はカーソル位置を動かさない。
      const show = document.activeElement !== input && input.value === submittedText;
      if (show) input.value = next.join('\n');
      baseline = show ? next : submitted;
      saveState.textContent = t('exclusionsSaved', 'Saved');
      return true;
    } catch (e) {
      saveState.textContent = Localizer.t('popupSaveFailed', [e && e.message], `⚠️ Failed to save: ${e && e.message}`);
      return false;
    }
  }

  function save() {
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
    // 保存を直列化し、前の保存の完了後に最新の入力で保存する
    pendingSave = (async (previous) => {
      await previous;
      return doSave();
    })(pendingSave);
    return pendingSave;
  }

  input.addEventListener('input', () => {
    saveState.textContent = t('exclusionsSaving', 'Saving…');
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(save, 450);
  });
  // 未保存のまま popup が閉じられた場合（debounce 中、または blur で始めた保存が読み直し待ちの間）:
  // 非同期の読み直しは完了しないため、入力値をその場で書く。
  window.addEventListener('pagehide', () => {
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
    const current = SiteExclusions.normalize(input.value);
    if (current.join('\n') === baseline.join('\n')) return;
    try { chrome.storage.local.set({ [storageKey]: mergeRules(stored, current) }); } catch (_) {}
  });
  input.addEventListener('blur', () => {
    // 未変更のまま focus を外しただけなら保存しない
    if (saveTimer || SiteExclusions.normalize(input.value).join('\n') !== baseline.join('\n')) save();
  });

  // 未保存の入力があれば確定する。失敗したらエラー文を返す。
  async function flush() {
    const dirty = saveTimer || SiteExclusions.normalize(input.value).join('\n') !== baseline.join('\n');
    const ok = await (dirty ? save() : pendingSave);
    return ok ? null : saveState.textContent;
  }

  // textarea の内容から規則を外して保存する。編集中の入力も一緒に確定する。
  async function remove(rules) {
    const drop = new Set(rules);
    input.value = SiteExclusions.normalize(input.value).filter(rule => !drop.has(rule)).join('\n');
    return await save() ? null : saveState.textContent;
  }

  addButton.addEventListener('click', async () => {
    addButton.disabled = true;
    try {
      // textarea の debounce 保存が残っていれば先に確定し、その結果へ追記する。
      await save();
      let tab;
      try {
        [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      } catch (_) {
        tab = null;
      }
      const site = SiteExclusions.sitePattern(tab && tab.url);
      if (!site) {
        saveState.textContent = t('exclusionsCurrentSiteUnavailable', 'This page cannot be added');
        return;
      }
      const current = SiteExclusions.normalize(input.value);
      if (!current.includes(site)) {
        input.value = SiteExclusions.normalize([...current, site]).join('\n');
        if (!await save()) return;
      }
      saveState.textContent = t('exclusionsCurrentSiteAdded', 'Current site added');
    } finally {
      addButton.disabled = false;
    }
  });

  return { flush, remove };
}
