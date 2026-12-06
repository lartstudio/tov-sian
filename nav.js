/* 토브 시안 — 화면 아래 버튼: 시안 목록 · 모바일/PC 보기 전환 */
(function () {
  var KEY = 'tovView', pref = null;
  try { pref = localStorage.getItem(KEY); } catch (e) {}
  var small = Math.min(screen.width, screen.height) < 700;
  var inFrame = window.self !== window.top;
  var isView = /(^|\/)view\.html$/.test(location.pathname);
  var file = location.pathname.split('/').pop() || 'index.html';
  var mode = pref === 'm' || pref === 'pc' ? pref : (small ? 'm' : 'pc');
  if (inFrame) return;
  if (small && mode === 'pc') {
    var vp = document.querySelector('meta[name=viewport]');
    if (vp) vp.setAttribute('content', 'width=1360');
  }
  if (!small && mode === 'm' && !isView) { location.replace('view.html?p=' + encodeURIComponent(file)); return; }
  function save(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }
  function go(v) {
    if (v === mode) return;
    save(v);
    if (small) { location.reload(); return; }
    if (v === 'm') location.href = 'view.html?p=' + encodeURIComponent(file);
    else {
      var cur = 'index.html', fr = document.getElementById('tovFrame');
      try { cur = fr.contentWindow.location.pathname.split('/').pop() || cur; } catch (e) {}
      location.href = cur;
    }
  }
  function bar() {
    var big = small && mode === 'pc', k = big ? 3.2 : 1;
    var box = document.createElement('div');
    box.setAttribute('style', 'position:fixed;right:' + 12 * k + 'px;bottom:' + 12 * k + 'px;z-index:99;display:flex;gap:' + 6 * k + 'px;font:300 ' + 11 * k + 'px/1 "Noto Sans KR",system-ui,sans-serif;letter-spacing:.04em');
    function pill(label, on, act, name) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = label; if (name) b.setAttribute('aria-label', name);
      if (on !== null) b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.setAttribute('style', 'min-height:' + 40 * k + 'px;padding:0 ' + 14 * k + 'px;border:1px solid rgba(255,255,255,.35);border-radius:' + 20 * k + 'px;cursor:pointer;font:inherit;letter-spacing:inherit;background:' + (on ? '#f2f2f0' : 'rgba(22,22,22,.84)') + ';color:' + (on ? '#161616' : '#f2f2f0'));
      b.onclick = act; box.appendChild(b); return b;
    }
    if (file !== 'index.html' || isView) pill('← 시안 목록', null, function () {
      var fr = document.getElementById('tovFrame'); if (fr) fr.src = 'index.html'; else location.href = 'index.html';
    });
    pill('모바일', mode === 'm', function () { go('m'); }, '모바일 화면으로 보기');
    pill('PC', mode === 'pc', function () { go('pc'); }, 'PC 화면으로 보기');
    document.body.appendChild(box);
  }
  if (document.body) bar(); else document.addEventListener('DOMContentLoaded', bar);
})();
