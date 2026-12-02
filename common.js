// 現場アプリ共通（遺構管理台帳）：Androidの戻る・アプリ内の確認表示・ホーム画面アプリ（土層台帳の common.js と同じ内容）
(function(){ const st=document.createElement('style'); st.textContent=`/* ===== アプリ内の確認・通知（ブラウザ標準のダイアログは使わない） ===== */
#uiDlg{display:none;position:fixed;inset:0;z-index:3000;background:rgba(10,25,40,.55);align-items:center;justify-content:center;padding:16px}
#uiDlg.open{display:flex}
#uiDlg .ui-card{background:#fff;border-radius:12px;max-width:420px;width:100%;padding:18px 16px 12px;box-shadow:0 10px 30px rgba(0,0,0,.25)}
#uiDlg .ui-msg{font-size:15px;line-height:1.6;color:#213041;white-space:pre-wrap;margin-bottom:12px}
#uiDlg .ui-in{width:100%;padding:10px;border:1px solid #b7c6d6;border-radius:8px;font-size:16px;margin-bottom:12px}
#uiDlg .ui-btns{display:flex;gap:8px;justify-content:flex-end}
#uiDlg .ui-btns button{border:none;border-radius:8px;padding:10px 18px;font-size:15px;font-weight:700;cursor:pointer}
#uiDlg .ui-cancel{background:#e8edf3;color:#213041}
#uiDlg .ui-ok{background:#2c5f8a;color:#fff}
#uiDlg .ui-ok.danger{background:#e74c3c}
#uiToast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%) translateY(20px);z-index:3100;background:rgba(21,42,62,.94);color:#fff;font-size:14px;line-height:1.5;padding:10px 16px;border-radius:10px;max-width:min(560px,92vw);white-space:pre-wrap;opacity:0;pointer-events:none;transition:opacity .2s,transform .2s}
#uiToast.show{opacity:1;transform:translateX(-50%) translateY(0)}
`; document.head.appendChild(st); })();
// ===== Android の「戻る」でアプリを離れないように =====
//   全画面の画面（朱書き・注記表・写真ビューア）を開くたびに履歴を1つ積み、
//   戻る操作ではその画面だけを閉じる。iPad・PCでも同じ動きで問題なし。
const BackNav = (() => {
  const stack = []; let ignore = 0;
  window.addEventListener('popstate', () => {
    if (ignore > 0) { ignore--; return; }
    const f = stack.pop(); if (f) f();
  });
  return {
    push(fn) { stack.push(fn); try { history.pushState({ dosoModal: stack.length }, ''); } catch(_) {} },
    done() { if (stack.length) { stack.pop(); ignore++; history.back(); } }
  };
})();
// ===== アプリ内の確認・入力・通知 =====
//   ブラウザの alert / confirm / prompt は Android で「〇〇.github.io の内容」と
//   出て警告のように見えるため、すべてアプリ内の表示に置き換える。
const UI = (() => {
  let dlg = null, toastEl = null, toastTimer = null;
  function ensure() {
    if (dlg) return;
    dlg = document.createElement('div'); dlg.id = 'uiDlg';
    dlg.innerHTML = '<div class="ui-card"><div class="ui-msg"></div><input class="ui-in"><div class="ui-btns"><button class="ui-cancel">キャンセル</button><button class="ui-ok">OK</button></div></div>';
    document.body.appendChild(dlg);
    toastEl = document.createElement('div'); toastEl.id = 'uiToast'; document.body.appendChild(toastEl);
  }
  function dialog(msg, o) {
    ensure(); o = o || {};
    return new Promise(res => {
      const m = dlg.querySelector('.ui-msg'), inp = dlg.querySelector('.ui-in'),
            ok = dlg.querySelector('.ui-ok'), cc = dlg.querySelector('.ui-cancel');
      m.textContent = msg;
      inp.style.display = o.input ? '' : 'none'; inp.value = o.def || '';
      ok.textContent = o.okText || 'OK'; ok.classList.toggle('danger', !!o.danger);
      cc.style.display = o.noCancel ? 'none' : ''; cc.textContent = o.cancelText || 'キャンセル';
      dlg.classList.add('open');
      if (o.input) setTimeout(() => { inp.focus(); inp.select(); }, 50);
      const done = v => { dlg.classList.remove('open'); ok.onclick = cc.onclick = inp.onkeydown = null; res(v); };
      ok.onclick = () => done(o.input ? inp.value : true);
      cc.onclick = () => done(o.input ? null : false);
      inp.onkeydown = e => { if (e.key === 'Enter') ok.onclick(); };
    });
  }
  return {
    confirm: (msg, o) => dialog(msg, Object.assign({}, o)),
    prompt: (msg, def) => dialog(msg, { input: true, def }),
    toast(msg) {
      ensure(); toastEl.textContent = String(msg); toastEl.classList.add('show');
      clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600);
    }
  };
})();
window.alert = msg => UI.toast(msg);   // 通知はすべて画面下に短く出すだけ

// ===== ホーム画面に置けるアプリ（PWA）として動かす =====
//   オフライン（電波のない現場）でも起動できるよう、サービスワーカーでアプリ本体を端末に保存する。
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
// 端末の空き容量が少ないときにデータが消されないよう、永続保存を要求（Android Chrome で有効）
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(()=>{});
