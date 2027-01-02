const WORDS = {
  'zh-Hant': ['3D 畫面中斷', '正在等待瀏覽器恢復 3D 畫面。', '恢復等候逾時。你可以用低畫質重新載入。', '以安全畫質重載', '返回觀測塔'],
  'zh-Hans': ['3D 画面中断', '正在等待浏览器恢复 3D 画面。', '恢复等待超时。你可以用低画质重新加载。', '以安全画质重载', '返回观测塔'],
  ja: ['3D 表示が中断しました', 'ブラウザーの復旧を待っています。', '復旧がタイムアウトしました。低画質で再読み込みできます。', '低画質で再読み込み', '観測塔に戻る'],
  en: ['3D display interrupted', 'Waiting for the browser to restore 3D graphics.', 'Recovery timed out. You can reload with reduced graphics.', 'Reload with safe graphics', 'Return to the tower'],
};

function wordsFor(lang) {
  if (/^zh-(hans|cn|sg)\b/i.test(lang)) return WORDS['zh-Hans'];
  if (/^ja\b/i.test(lang)) return WORDS.ja;
  if (/^en\b/i.test(lang)) return WORDS.en;
  return WORDS['zh-Hant'];
}

export function createRecoveryUi(doc, reload, lobby) {
  let dialog;
  let message;
  let previousFocus;
  const [title, waiting, timedOut, retryLabel, lobbyLabel] = wordsFor(doc?.documentElement?.lang);

  function show(failed) {
    if (!doc?.body) return;
    if (!dialog) {
      previousFocus = doc.activeElement;
      dialog = doc.createElement('dialog');
      dialog.dataset.gfxRecovery = '';
      dialog.setAttribute('aria-label', title);
      dialog.style.cssText = 'box-sizing:border-box;width:min(30rem,calc(100% - 2rem));max-height:90%;padding:1.25rem;border:1px solid #92c7e8;border-radius:.75rem;background:#111f30;color:#f1f7fe;font:1rem/1.55 system-ui,sans-serif;z-index:2147483647';
      dialog.addEventListener('cancel', (event) => event.preventDefault());
      const heading = doc.createElement('h2');
      heading.textContent = title;
      message = doc.createElement('p');
      message.setAttribute('role', 'status');
      const actions = doc.createElement('div');
      actions.style.cssText = 'display:flex;flex-wrap:wrap;gap:.75rem';
      for (const [label, action] of [[retryLabel, reload], [lobbyLabel, lobby]]) {
        const button = doc.createElement('button');
        button.type = 'button';
        button.style.cssText = 'padding:.45rem .75rem;font:inherit;cursor:pointer';
        button.textContent = label;
        button.addEventListener('click', action);
        actions.append(button);
      }
      dialog.append(heading, message, actions);
      message.textContent = failed ? timedOut : waiting;
      doc.body.append(dialog);
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
      return;
    }
    message.textContent = failed ? timedOut : waiting;
  }

  function hide(restoreFocus = false) {
    if (!dialog) return;
    dialog.close?.();
    dialog.remove();
    dialog = null;
    message = null;
    if (restoreFocus && previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    previousFocus = null;
  }

  return { show, hide };
}
