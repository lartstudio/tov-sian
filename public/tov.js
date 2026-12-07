/* 토브 시안 — 화면 그리기 도우미 */
(function () {
  var HOLE = /\{\{\s*([\w.$]+)\s*\}\}/g, FULL = /^\s*\{\{\s*([\w.$]+)\s*\}\}\s*$/;
  function look(path, scope) { var ks = path.split('.'), v = scope; for (var i = 0; i < ks.length; i++) { if (v == null) return undefined; v = v[ks[i]]; } return v; }
  function fill(str, scope) { return str.replace(HOLE, function (m, p) { var v = look(p, scope); return v == null ? '' : v; }); }
  function build(node, scope, parent) {
    if (node.nodeType === 3) { parent.appendChild(document.createTextNode(fill(node.nodeValue, scope))); return; }
    if (node.nodeType !== 1) return;
    var c, i;
    if (node.localName === 'sc-for') {
      var list = look((FULL.exec(node.getAttribute('list')) || [])[1] || '', scope) || [], as = node.getAttribute('as');
      for (i = 0; i < list.length; i++) { var s = Object.create(scope); s[as] = list[i]; for (c = node.firstChild; c; c = c.nextSibling) build(c, s, parent); }
      return;
    }
    var el = document.createElementNS(node.namespaceURI, node.localName), t = {}, h = null;
    for (i = 0; i < node.attributes.length; i++) {
      var a = node.attributes[i], n = a.name, m = FULL.exec(a.value);
      if (n === 'hint-placeholder-count') continue;
      if (n === 'ref') { el.__ref = m ? look(m[1], scope) : null; continue; }
      if (n.slice(0, 2) === 'on' && m) { var fn = look(m[1], scope); (h = h || {})[n.toLowerCase()] = fn; el[n.toLowerCase()] = fn || null; continue; }
      t[n] = fill(a.value, scope); el.setAttribute(n, t[n]);
    }
    el.__t = t; el.__h = h;
    for (c = node.firstChild; c; c = c.nextSibling) build(c, scope, el);
    parent.appendChild(el);
  }
  function morph(a, b) {
    var ta = a.__t || {}, tb = b.__t || {}, k;
    for (k in tb) if (ta[k] !== tb[k]) a.setAttribute(k, tb[k]);
    for (k in ta) if (!(k in tb)) a.removeAttribute(k);
    a.__t = tb;
    if (a.__h) for (k in a.__h) if (!b.__h || !(k in b.__h)) a[k] = null;
    if (b.__h) for (k in b.__h) a[k] = b.__h[k] || null;
    a.__h = b.__h; a.__ref = b.__ref;
    kids(a, b);
  }
  function kids(a, b) {
    var ac = Array.prototype.slice.call(a.childNodes), bc = Array.prototype.slice.call(b.childNodes), i, x, y;
    for (i = 0; i < bc.length; i++) {
      x = ac[i]; y = bc[i];
      if (!x) a.appendChild(y);
      else if (x.nodeType === 3 && y.nodeType === 3) { if (x.nodeValue !== y.nodeValue) x.nodeValue = y.nodeValue; }
      else if (x.nodeType === 1 && y.nodeType === 1 && x.localName === y.localName) morph(x, y);
      else a.replaceChild(y, x);
    }
    for (i = bc.length; i < ac.length; i++) a.removeChild(ac[i]);
  }
  function DCLogic() { this.state = {}; this.props = {}; }
  DCLogic.prototype.setState = function (o) {
    this.state = Object.assign({}, this.state, typeof o === 'function' ? o(this.state) : o);
    var self = this; if (self.__q) return; self.__q = true;
    Promise.resolve().then(function () { self.__q = false; self.__render(); });
  };
  window.DCLogic = DCLogic;
  window.tovBoot = function (Component, props) {
    var tpl = new DOMParser().parseFromString('<body>' + document.getElementById('tpl').textContent + '</body>', 'text/html').body;
    var mount = document.getElementById('app'), c = new Component(), first = true;
    c.props = props || {}; if (!c.state) c.state = {};
    c.__render = function () {
      var frag = document.createElement('div'), n;
      var vals = c.renderVals();
      for (n = tpl.firstChild; n; n = n.nextSibling) build(n, vals, frag);
      if (first) { while (frag.firstChild) mount.appendChild(frag.firstChild); } else kids(mount, frag);
      var all = mount.querySelectorAll('*');
      for (var i = 0; i < all.length; i++) if (all[i].__ref) all[i].__ref(all[i]);
      if (first) { first = false; if (c.componentDidMount) c.componentDidMount(); }
    };
    c.__render();
    return c;
  };
})();

/* 토브 — 데이터 불러오기와 공용 도우미 */
(function () {
  var cache = null;
  window.tovLoad = function () {
    if (!cache) cache = fetch('/api/site').then(function (r) { if (!r.ok) throw new Error('load'); return r.json(); });
    return cache;
  };
  window.tovImg = function (o) {
    if (!o || !o.key) return '';
    return o.key.indexOf('seed/') === 0 ? '/' + o.key : '/img/' + o.key;
  };
  window.tovWon = function (n) { return n == null || n === '' ? '' : Number(n).toLocaleString('ko-KR') + '원'; };
  window.tovJSON = function (v, d) { try { return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  window.tovSettings = function (S) {
    S = S || {};
    return Object.assign({}, S, {
      igShow: S.instagram_url ? 'inline' : 'none',
      bizLine: ['상호 ' + (S.biz_name || ''), '대표 ' + (S.biz_owner || ''), '사업자등록번호 ' + (S.biz_no || ''), '통신판매업신고 ' + (S.biz_mailorder || '')].join(' · ')
    });
  };
  window.tovPrice = function (p) { return p.status === 'soldout' ? '품절' : (p.price == null ? '가격 문의' : window.tovWon(p.price)); };
  window.tovEmpty = { settings: {}, categories: [], products: [], stories: [], projects: [] };
  window.tovQ = function (k) { return new URLSearchParams(location.search).get(k); };
})();

/* 토브 — 움직임 (조용하게: 스크롤에 따라 떠오름 · 사진 바뀔 때 스며듦 · 머리글 숨김 · 화면 전환 · 사진 크게 보기) */
(function () {
  if (window.__tovFx) return; window.__tovFx = true;
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var EASE = 'cubic-bezier(.2,.7,.2,1)';
  var css = document.createElement('style');
  css.textContent = [
    'html.fx-go body{opacity:0;transition:opacity .28s ease}',
    'body{transition:opacity .45s ease}',
    '.fx{opacity:0;transform:translateY(22px);transition:opacity 1.1s ' + EASE + ',transform 1.1s ' + EASE + '}',
    '.fx.fx-in{opacity:1;transform:none}',
    'a img{transition:filter .7s ease}',
    '@media (hover:hover){a:hover img{filter:brightness(1.08) contrast(1.04)}}',
    'button:active,a:active{opacity:.75}',
    'header.fx-hd{transition:transform .45s ' + EASE + '}',
    'header.fx-hd.fx-up{transform:translateY(-100%)}',
    'img[data-zoom]{cursor:zoom-in}',
    '.fx-lb{position:fixed;inset:0;z-index:50;background:rgba(10,10,11,.96);display:flex;align-items:center;justify-content:center;opacity:0;transition:opacity .35s ease;touch-action:none}',
    '.fx-lb.on{opacity:1}',
    '.fx-lb img{max-width:94vw;max-height:86vh;object-fit:contain;transition:transform .35s ' + EASE + ',opacity .25s ease;user-select:none;-webkit-user-drag:none}',
    '.fx-lb .fx-n{position:absolute;bottom:22px;left:0;right:0;text-align:center;color:#8d919b;font-size:12px;letter-spacing:.14em}',
    '.fx-lb .fx-x{position:absolute;top:10px;right:10px;width:48px;height:48px;border:0;background:none;color:#e4e6ea;font-size:26px;cursor:pointer}',
    '.fx-lb .fx-p,.fx-lb .fx-q{position:absolute;top:0;bottom:0;width:22%;border:0;background:none;cursor:pointer}',
    '.fx-lb .fx-p{left:0}.fx-lb .fx-q{right:0}',
    '@media (prefers-reduced-motion:reduce){.fx{opacity:1;transform:none;transition:none}body,html.fx-go body{transition:none}}'
  ].join('\n');
  document.head.appendChild(css);

  // 1) 스크롤하면 사진·제목·글이 아래에서 천천히 떠오름
  var SEL = 'main img, section img, h1, h2, h3, section p, figure';
  var io = ('IntersectionObserver' in window) ? new IntersectionObserver(function (es) {
    var n = 0;
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      var el = e.target; io.unobserve(el);
      el.style.transitionDelay = Math.min(n++ * 80, 320) + 'ms';
      el.classList.add('fx-in');
      setTimeout(function () { el.style.transitionDelay = ''; }, 1600);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }) : null;
  // 가로로 넘기는 줄(가려진 칸) 안의 것은 세로 스크롤로 보이지 않으므로 움직임에서 뺀다
  function clipped(el) { for (var a = el.parentElement; a && a !== document.body; a = a.parentElement) { var o = getComputedStyle(a).overflowX; if (o === 'hidden' || o === 'auto' || o === 'scroll') return true; } return false; }
  function skip(el) { return el.closest('header,footer,[data-nofx],.fx-lb') || el.closest('[style*="position: fixed"]') || el.closest('[style*="position: absolute"]') || clipped(el); }
  function scan(root) {
    if (calm || !io) return;
    var list = (root.matches && root.matches(SEL)) ? [root] : [];
    if (root.querySelectorAll) list = list.concat(Array.prototype.slice.call(root.querySelectorAll(SEL)));
    list.forEach(function (el) {
      if (el.__fx || skip(el)) return;
      el.__fx = true;
      var r = el.getBoundingClientRect();
      if (r.top < innerHeight * 0.9 && r.bottom > 0 && document.readyState !== 'loading' && performance.now() < 1500) return; // 첫 화면은 그대로
      el.classList.add('fx'); io.observe(el);
    });
  }
  // 2) 같은 자리의 사진이 바뀌면(종류 고르기 등) 스며들듯 나타남
  function soak(img) {
    if (calm || !img.animate) return;
    img.animate([{ opacity: 0.15 }, { opacity: 1 }], { duration: 650, easing: 'ease-out' });
  }
  var mo = new MutationObserver(function (ms) {
    ms.forEach(function (m) {
      if (m.type === 'childList') m.addedNodes.forEach(function (n) { if (n.nodeType === 1) scan(n); });
      else if (m.type === 'attributes' && m.target.localName === 'img' && m.attributeName === 'src' && m.oldValue && m.oldValue !== m.target.getAttribute('src')) soak(m.target);
    });
  });
  addEventListener('scroll', function () {
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) document.querySelectorAll('.fx:not(.fx-in)').forEach(function (el) { el.classList.add('fx-in'); });
  }, { passive: true });
  function start() {
    var app = document.getElementById('app') || document.body;
    scan(app);
    mo.observe(app, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'], attributeOldValue: true });
    headerFx();
  }

  // 3) 아래로 읽을 땐 머리글이 비켜 주고, 위로 올리면 다시 나타남 (붙어 있는 머리글만)
  function headerFx() {
    var last = scrollY, hd = null, ticking = false;
    function find() { var h = document.querySelector('header'); return h && getComputedStyle(h).position === 'sticky' ? h : null; }
    addEventListener('scroll', function () {
      if (ticking) return; ticking = true;
      requestAnimationFrame(function () {
        ticking = false;
        hd = hd && document.contains(hd) ? hd : find();
        if (!hd) return;
        hd.classList.add('fx-hd');
        var y = scrollY, d = y - last;
        if (y < 80 || d < -6) hd.classList.remove('fx-up');
        else if (d > 6) hd.classList.add('fx-up');
        last = y;
      });
    }, { passive: true });
  }

  // 4) 사이트 안 이동은 살짝 어두워졌다 넘어감
  document.addEventListener('click', function (e) {
    if (calm || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || a.target || a.hasAttribute('download')) return;
    var u = new URL(a.href, location.href);
    if (u.origin !== location.origin || u.pathname.indexOf('/admin') === 0) return;
    if (u.pathname === location.pathname && u.search === location.search) return; // 같은 화면 안 이동(#)은 그대로
    e.preventDefault();
    document.documentElement.classList.add('fx-go');
    setTimeout(function () { location.href = u.href; }, 260);
  });
  addEventListener('pageshow', function () { document.documentElement.classList.remove('fx-go'); });

  // 5) 물건 사진 크게 보기 — 넘기기(밀기·화살표 키), 닫기(×·Esc·바깥 누르기)
  document.addEventListener('click', function (e) {
    var img = e.target.closest && e.target.closest('img[data-zoom]');
    if (!img) return;
    e.preventDefault();
    var all = Array.prototype.slice.call(document.querySelectorAll('img[data-zoom]')), i = all.indexOf(img);
    open(all, i);
  });
  function open(all, i) {
    var lb = document.createElement('div'); lb.className = 'fx-lb'; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-label', '사진 크게 보기');
    var pic = document.createElement('img'), no = document.createElement('div'); no.className = 'fx-n';
    var x = document.createElement('button'); x.className = 'fx-x'; x.textContent = '×'; x.setAttribute('aria-label', '닫기');
    var p = document.createElement('button'); p.className = 'fx-p'; p.setAttribute('aria-label', '앞 사진');
    var q = document.createElement('button'); q.className = 'fx-q'; q.setAttribute('aria-label', '다음 사진');
    lb.append(pic, p, q, no, x); document.body.appendChild(lb);
    var prevOverflow = document.body.style.overflow; document.body.style.overflow = 'hidden';
    function show(k, dir) {
      i = (k + all.length) % all.length;
      pic.src = all[i].currentSrc || all[i].src; pic.alt = all[i].alt || '';
      no.textContent = all.length > 1 ? String(i + 1).padStart(2, '0') + ' / ' + String(all.length).padStart(2, '0') : '';
      p.style.display = q.style.display = all.length > 1 ? '' : 'none';
      if (dir && pic.animate && !calm) pic.animate([{ opacity: 0, transform: 'translateX(' + (dir * 40) + 'px)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: EASE });
    }
    function close() {
      lb.classList.remove('on'); document.removeEventListener('keydown', key);
      setTimeout(function () { lb.remove(); document.body.style.overflow = prevOverflow; }, calm ? 0 : 350);
    }
    function key(e) { if (e.key === 'Escape') close(); else if (e.key === 'ArrowLeft') show(i - 1, -1); else if (e.key === 'ArrowRight') show(i + 1, 1); }
    x.onclick = close; p.onclick = function () { show(i - 1, -1); }; q.onclick = function () { show(i + 1, 1); };
    lb.addEventListener('click', function (e) { if (e.target === lb) close(); });
    var sx = null, sy = 0;
    lb.addEventListener('pointerdown', function (e) { sx = e.clientX; sy = e.clientY; });
    lb.addEventListener('pointermove', function (e) { if (sx == null) return; pic.style.transform = 'translateX(' + (e.clientX - sx) * 0.6 + 'px)'; });
    lb.addEventListener('pointerup', function (e) {
      if (sx == null) return;
      var dx = e.clientX - sx, dy = e.clientY - sy; sx = null; pic.style.transform = '';
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) { if (dx < 0) show(i + 1, 1); else show(i - 1, -1); }
      else if (dy > 90) close();
    });
    lb.addEventListener('pointercancel', function () { sx = null; pic.style.transform = ''; });
    document.addEventListener('keydown', key);
    show(i, 0);
    requestAnimationFrame(function () { lb.classList.add('on'); x.focus(); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
