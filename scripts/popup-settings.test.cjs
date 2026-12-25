// popup の保存まわり（src/popup/popup.js）を、模擬 DOM と chrome.* で検証する。
// 実行: bun test ./scripts/popup-settings.test.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');

const SOURCES = ['../src/content/font-config.js', '../src/popup/popup.js']
  .map((file) => fs.readFileSync(path.join(__dirname, file), 'utf8'));

function fakeElement() {
  const listeners = {};
  return {
    value: '', checked: false, disabled: false, hidden: false, textContent: '', style: {}, dataset: {},
    classList: { add() {}, remove() {}, toggle() {} },
    appendChild() {}, focus() {}, setAttribute() {},
    addEventListener(type, listener) { listeners[type] = listener; },
    fire(type) { return listeners[type]?.({}); }
  };
}

const flushTasks = () => new Promise((resolve) => setImmediate(resolve));

// set はテストが解決するまで保留する（完了順を指定するため）。autoSet なら即時に反映する
async function openPopup({
  data = {}, failGet = () => false, autoSet = false,
  sendMessage = async () => { throw new Error('no content script'); }
} = {}) {
  const elements = new Map();
  const byId = (id) => {
    if (!elements.has(id)) elements.set(id, fakeElement());
    return elements.get(id);
  };
  const writes = [];
  const reloads = [];
  let onStorageChanged = () => {};
  const windowElement = fakeElement();
  let ready;
  const context = vm.createContext({
    URL, setTimeout, clearTimeout,
    window: windowElement,
    document: {
      body: fakeElement(),
      activeElement: null,
      getElementById: byId,
      querySelector: () => null,
      querySelectorAll: () => [],
      createElement: fakeElement,
      addEventListener: (_type, listener) => { ready = listener; }
    },
    Localizer: {
      applyDocumentLang() {}, localizeDocument() {}, mountLanguageSelect() {}, ensureFresh: async () => {},
      t: (key) => key
    },
    chrome: {
      runtime: { getManifest: () => ({ version: '0' }) },
      tabs: {
        query: async () => [{ id: 1, url: 'https://new.example/page' }],
        sendMessage,
        reload: async (id) => { reloads.push(id); }
      },
      storage: {
        onChanged: { addListener: (listener) => { onStorageChanged = listener; } },
        local: {
          get: async (key) => {
            if (failGet(key)) throw new Error('read failed');
            return structuredClone({ [key]: data[key] });
          },
          set: (items) => new Promise((resolve, reject) => {
            const write = {
              items: structuredClone(items),
              resolve: () => { Object.assign(data, structuredClone(items)); resolve(); },
              reject: () => reject(new Error('write failed'))
            };
            writes.push(write);
            if (autoSet) write.resolve();
          })
        }
      }
    }
  });
  for (const source of SOURCES) vm.runInContext(source, context);
  await ready();
  return {
    data, writes, reloads, byId, window: windowElement,
    // 入力欄へフォーカスを置く（保存の完了で入力欄が書き換わらない）
    focusInput() { context.document.activeElement = byId('site-exclusions'); },
    // 他の経路（別の popup など）が保存値を書き換えた
    writeElsewhere(key, value) {
      data[key] = value;
      onStorageChanged({ [key]: { newValue: structuredClone(value) } }, 'local');
    },
    change(id, value) {
      byId(id).value = value;
      byId(id).fire('change');
    }
  };
}

test('保存の完了前に前の値へ戻しても、戻した値を書き込む', async () => {
  const popup = await openPopup();
  popup.change('body-weight', '500');
  popup.writes[0].resolve();
  await flushTasks();
  popup.change('body-weight', '400');
  popup.change('body-weight', '500');
  assert.deepEqual(popup.writes.map((w) => w.items.fontSettings.bodyFontWeight), ['500', '400', '500']);
});

test('保存に失敗した後で元の値へ戻すと、書き直して失敗表示を消す', async () => {
  const popup = await openPopup();
  popup.change('body-weight', '500');
  popup.writes[0].resolve();
  await flushTasks();
  popup.change('body-weight', '400');
  popup.writes[1].reject();
  await flushTasks();
  assert.equal(popup.byId('save-notice-text').textContent, 'popupSaveFailed');
  popup.change('body-weight', '500');
  assert.equal(popup.writes.length, 3);
  popup.writes[2].resolve();
  await flushTasks();
  assert.equal(popup.byId('save-notice-text').textContent, 'popupSaveNotice');
});

test('古い保存の成功が後から届いても、最新の失敗表示を消さない', async () => {
  const popup = await openPopup();
  popup.change('body-weight', '500');
  popup.change('body-weight', '400');
  popup.writes[1].reject();
  await flushTasks();
  popup.writes[0].resolve();
  await flushTasks();
  assert.equal(popup.byId('save-notice-text').textContent, 'popupSaveFailed');
});

test('除外リストの初回読み込みに失敗したら、操作させず何も書き込まない', async () => {
  const popup = await openPopup({ failGet: (key) => key === 'siteExclusions', autoSet: true });
  const input = popup.byId('site-exclusions');
  assert.equal(popup.byId('exclusions-save-state').textContent, 'popupLoadFailed');
  assert.equal(input.disabled, true);
  assert.equal(popup.byId('exclusions-add-current').disabled, true);
  input.value = 'typed.example';
  popup.window.fire('pagehide');
  input.fire('blur');
  await popup.byId('exclusions-add-current').fire('click');
  await flushTasks();
  assert.equal(popup.writes.length, 0);
});

const rules = (count) => Array.from({ length: count }, (_, i) => `h${i}.example`);

test('上限の500件で現在のサイトを追加すると、成功ではなく上限を表示する', async () => {
  const popup = await openPopup({ data: { siteExclusions: rules(500) }, autoSet: true });
  await popup.byId('exclusions-add-current').fire('click');
  assert.equal(popup.byId('exclusions-save-state').textContent, 'exclusionsLimitReached');
  assert.deepEqual(popup.data.siteExclusions, rules(500));
  assert.equal(popup.byId('site-exclusions').value, rules(500).join('\n'));
});

test('他の経路の追加で上限に達して捨てられた場合も、入力欄を保存値と一致させる', async () => {
  const popup = await openPopup({ data: { siteExclusions: rules(499) }, autoSet: true });
  popup.data.siteExclusions = rules(500);
  await popup.byId('exclusions-add-current').fire('click');
  assert.equal(popup.byId('exclusions-save-state').textContent, 'exclusionsLimitReached');
  assert.equal(popup.byId('site-exclusions').value, rules(500).join('\n'));
});

const noticeText = (popup) => popup.byId('save-notice-text').textContent;

// ページの適用状態の応答を、テストが選んだ時点で返す
function deferredResponse() {
  let respond;
  const response = new Promise((resolve) => { respond = () => resolve({ state: 'other' }); });
  return { sendMessage: () => response, respond };
}

test('保存失敗の表示中は除外の変化で案内に置き換えず、次の保存の成功で案内にする', async () => {
  const popup = await openPopup();
  popup.change('body-weight', '500');
  popup.writes[0].reject();
  await flushTasks();
  popup.byId('site-exclusions').value = 'new.example';
  popup.byId('site-exclusions').fire('blur');
  await flushTasks();
  popup.writes[1].resolve();
  await flushTasks();
  assert.equal(noticeText(popup), 'popupSaveFailed');
  popup.change('body-weight', '400');
  popup.writes[2].resolve();
  await flushTasks();
  assert.equal(noticeText(popup), 'popupSaveNotice');
});

test('除外の解除に失敗した表示は、遅れたページ応答で消さず、解除の成功で案内にする', async () => {
  const page = deferredResponse();
  const popup = await openPopup({ data: { siteExclusions: ['new.example'] }, sendMessage: page.sendMessage });
  const remove = async (settle) => {
    const clicked = popup.byId('site-excluded-action').fire('click');
    await flushTasks();
    popup.writes.at(-1)[settle]();
    await clicked;
  };
  await remove('reject');
  page.respond();
  await flushTasks();
  assert.equal(noticeText(popup), 'popupSaveFailed');
  await remove('resolve');
  assert.equal(noticeText(popup), 'popupSaveNotice');
});

test('手入力が上限を超えて切り捨てられたら、保存しましたではなく上限を表示する', async () => {
  const popup = await openPopup({ autoSet: true });
  popup.byId('site-exclusions').value = rules(501).join('\n');
  popup.byId('site-exclusions').fire('blur');
  await flushTasks();
  assert.equal(popup.byId('exclusions-save-state').textContent, 'exclusionsLimitReached');
  assert.deepEqual(popup.data.siteExclusions, rules(500));
});

test('他の経路の追加との合流で手入力の規則が落ちたら、上限を表示する', async () => {
  const popup = await openPopup({ data: { siteExclusions: rules(499) }, autoSet: true });
  popup.data.siteExclusions = rules(500);
  popup.byId('site-exclusions').value = [...rules(499), 'typed.example'].join('\n');
  popup.byId('site-exclusions').fire('blur');
  await flushTasks();
  assert.equal(popup.byId('exclusions-save-state').textContent, 'exclusionsLimitReached');
});

const type = (popup, value) => {
  const input = popup.byId('site-exclusions');
  input.value = value;
  input.fire('input');
  input.fire('blur');
};
const state = (popup) => popup.byId('exclusions-save-state').textContent;

test('現在のサイトを追加の前段の保存が失敗した後、再読み込みは保存し直す', async () => {
  const popup = await openPopup();
  const added = popup.byId('exclusions-add-current').fire('click');
  await flushTasks();
  popup.writes[0].reject();
  await added;
  const reloaded = popup.byId('reload-tab').fire('click');
  await flushTasks();
  popup.writes[1]?.resolve();
  await reloaded;
  assert.equal(popup.reloads.length, 1);
});

test('上限の状態で途中の行に足しても、末尾の既存規則を消さない', async () => {
  const popup = await openPopup({ data: { siteExclusions: rules(500) }, autoSet: true });
  type(popup, ['typed.example', ...rules(500)].join('\n'));
  await flushTasks();
  assert.deepEqual(popup.data.siteExclusions, rules(500));
  assert.equal(state(popup), 'exclusionsLimitReached');
});

test('規則が落ちた表示は、次の入力まで追加の成功表示で上書きしない', async () => {
  const stored = [...rules(499), 'new.example'];
  const popup = await openPopup({ data: { siteExclusions: stored }, autoSet: true });
  type(popup, [...stored, 'typed.example'].join('\n'));
  await flushTasks();
  await popup.byId('exclusions-add-current').fire('click');
  assert.equal(state(popup), 'exclusionsLimitReached');
  type(popup, rules(3).join('\n'));
  await flushTasks();
  assert.equal(state(popup), 'exclusionsSaved');
});

test('保存の途中で閉じても、読み直した他経路の規則を巻き戻さない', async () => {
  const popup = await openPopup();
  popup.data.siteExclusions = ['ext.example'];
  type(popup, 'a.example');
  await flushTasks();
  popup.window.fire('pagehide');
  assert.deepEqual(popup.writes.at(-1).items.siteExclusions, ['ext.example', 'a.example']);
});

test('他経路の書き込みは入力欄を変えずに取り込み、閉じるときの書き込みに残す', async () => {
  const popup = await openPopup();
  popup.writeElsewhere('siteExclusions', ['ext.example']);
  assert.equal(popup.byId('site-exclusions').value, '');
  popup.byId('site-exclusions').value = 'a.example';
  popup.window.fire('pagehide');
  assert.deepEqual(popup.writes.at(-1).items.siteExclusions, ['ext.example', 'a.example']);
});

test('書き込み中に入力を取り消して閉じたら、取り消しを書く', async () => {
  const popup = await openPopup();
  type(popup, 'a.example');
  await flushTasks();
  popup.byId('site-exclusions').value = '';
  popup.window.fire('pagehide');
  assert.deepEqual(popup.writes.at(-1).items.siteExclusions, []);
});

test('書き込み中に次の入力をしたら、古い保存の上限表示を持ち越さない', async () => {
  const popup = await openPopup({ data: { siteExclusions: rules(500) } });
  type(popup, [...rules(500), 'd.example'].join('\n'));
  await flushTasks();
  type(popup, rules(500).join('\n'));
  popup.writes[0].resolve();
  await flushTasks();
  assert.equal(state(popup), 'exclusionsSaving');
  popup.writes[1].resolve();
  await flushTasks();
  assert.equal(state(popup), 'exclusionsSaved');
});

test('上限表示の後にサイトの除外を解除したら、上限表示を残さない', async () => {
  const popup = await openPopup({ data: { siteExclusions: [...rules(499), 'new.example'] }, autoSet: true });
  type(popup, [...rules(499), 'new.example', 'd.example'].join('\n'));
  await flushTasks();
  assert.equal(state(popup), 'exclusionsLimitReached');
  await popup.byId('site-excluded-action').fire('click');
  assert.equal(state(popup), 'exclusionsSaved');
});

test('上限で落ちる規則の書き込み中に空きを作って閉じたら、その規則を書く', async () => {
  const popup = await openPopup({ data: { siteExclusions: rules(500) } });
  type(popup, [...rules(500), 'd.example'].join('\n'));
  await flushTasks();
  popup.byId('site-exclusions').value = [...rules(499), 'd.example'].join('\n');
  popup.window.fire('pagehide');
  assert.deepEqual(popup.writes.at(-1).items.siteExclusions, [...rules(499), 'd.example']);
});

test('解除は、他経路で足されて入力欄に無い規則も保存値から除く', async () => {
  const popup = await openPopup({ autoSet: true });
  popup.focusInput();
  popup.data.siteExclusions = ['new.example'];
  type(popup, 'a.example');
  await flushTasks();
  assert.equal(popup.byId('site-exclusions').value, 'a.example');
  await popup.byId('site-excluded-action').fire('click');
  assert.deepEqual(popup.data.siteExclusions, ['a.example']);
});

test('追加の処理中に他経路が対象サイトを消しても、満杯でなければ上限を表示しない', async () => {
  const popup = await openPopup({ data: { siteExclusions: ['new.example'] }, autoSet: true });
  popup.focusInput();
  const added = popup.byId('exclusions-add-current').fire('click');
  popup.writeElsewhere('siteExclusions', []);
  await added;
  assert.notEqual(state(popup), 'exclusionsLimitReached');
  assert.deepEqual(popup.data.siteExclusions, []);
});
