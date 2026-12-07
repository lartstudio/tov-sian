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

/* 토브 — 먹 번짐 배경 + 붓 커서
   배경: 아주 옅은 먹빛이 천천히 흐르고, 마우스가 지나간 자리는 살짝 번지며, 스크롤하면 종이가 밀리듯 느리게 따라온다.
   커서: 마우스로 움직이면 마른 붓 획이 남았다 사라지고, 빠르게 그으면 가늘어지며 가루가 떨어진다. 손가락은 누른 자리에 가루만 조금. */
(function () {
  if (window.__tovInk) return; window.__tovInk = true;
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia && matchMedia('(pointer: fine)').matches;
  var INK = fine ? 0.11 : 0.15; // 먹 진하기: 바탕보다 어둡게 가라앉는 정도. 폰은 화면이 작아 조금 더 진하게
  var css = document.createElement('style');
  css.textContent = [
    'html,body{background:#16171a}',
    '.pg{background:transparent!important;position:relative;z-index:1}',
    'header[style*="sticky"]{background:rgba(22,23,26,.35)!important;-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}',
    '.tv-ink{position:fixed;inset:0;width:100%;height:100%;z-index:0;pointer-events:none}',
    '.tv-brush{position:fixed;inset:0;width:100%;height:100%;z-index:40;pointer-events:none}'
  ].join('\n');
  document.head.appendChild(css);

  // 마우스 자취 (배경 번짐과 붓이 함께 씀)
  var trail = [], mx = -1, my = -1;

  /* ---------- 1) 먹 번짐 배경 (WebGL) ---------- */
  function ink() {
    var cv = document.createElement('canvas'); cv.className = 'tv-ink'; cv.setAttribute('aria-hidden', 'true');
    var gl = cv.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
    if (!gl) return;
    document.body.insertBefore(cv, document.body.firstChild);
    var vs = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
    var fs = [
      'precision mediump float;',
      'uniform vec2 R;uniform float T,S,A;uniform vec3 M[6];',
      'float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
      'float n(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),u.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),u.x),u.y);}',
      'float fb(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}',
      'void main(){',
      ' vec2 uv=gl_FragCoord.xy/R.y; vec2 q=uv*1.35+vec2(0.,S*.00035);',
      ' float t=T*.018;',
      ' vec2 w=vec2(fb(q+vec2(t,-t*.6)),fb(q+vec2(5.2-t*.4,1.3+t)));',
      ' float v=fb(q+1.8*w+vec2(0.,t*.3));',
      ' float m=0.;',
      ' for(int i=0;i<6;i++){vec3 k=M[i];if(k.z>0.){vec2 d=(gl_FragCoord.xy-k.xy)/R.y;m+=k.z*exp(-dot(d,d)*60.);}}',
      ' v=v+m*.9*(0.6+0.4*fb(q*3.+t));',
      ' vec3 base=vec3(.0863,.0902,.098);',
      ' float ink=smoothstep(.5,.92,v);',
      ' float edge=smoothstep(.42,.52,v)*(1.-smoothstep(.52,.66,v));',
      ' float g=(h(gl_FragCoord.xy+T)-.5)*.012;',
      ' vec3 col=base*(1.-ink*A*5.5)+vec3(.86,.85,.82)*edge*A*.22+g;',
      ' gl_FragColor=vec4(col,1.);',
      '}'
    ].join('\n');
    function sh(t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return gl.getShaderParameter(o, gl.COMPILE_STATUS) ? o : null; }
    var a = sh(gl.VERTEX_SHADER, vs), b = sh(gl.FRAGMENT_SHADER, fs);
    if (!a || !b) { cv.remove(); return; }
    var pr = gl.createProgram(); gl.attachShader(pr, a); gl.attachShader(pr, b); gl.linkProgram(pr); gl.useProgram(pr);
    var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var uR = gl.getUniformLocation(pr, 'R'), uT = gl.getUniformLocation(pr, 'T'), uS = gl.getUniformLocation(pr, 'S'), uA = gl.getUniformLocation(pr, 'A'), uM = gl.getUniformLocation(pr, 'M');
    var SC = fine ? 0.33 : 0.22, W = 0,  // 폰은 더 낮은 해상도로 그려 가볍게
      H = 0, t0 = performance.now(), last = 0, sy = scrollY, blot = [];
    function size() { W = Math.max(1, Math.round(innerWidth * SC)); H = Math.max(1, Math.round(innerHeight * SC)); cv.width = W; cv.height = H; gl.viewport(0, 0, W, H); }
    size(); addEventListener('resize', size);
    addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      var now = performance.now(), l = blot[blot.length - 1];
      if (!l || Math.hypot(e.clientX - l.x, e.clientY - l.y) > 40) { blot.push({ x: e.clientX, y: e.clientY, t: now }); if (blot.length > 6) blot.shift(); }
    }, { passive: true });
    addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse') return;
      blot.push({ x: e.clientX, y: e.clientY, t: performance.now() }); if (blot.length > 6) blot.shift();
    }, { passive: true });
    // 배터리 아끼기: 움직임이 있으면 초당 30번, 3초 가만히 있으면 10번, 첫 화면 아래에서 가만히 있으면 5번
    var act = performance.now();
    ['pointermove', 'pointerdown', 'scroll', 'touchmove', 'keydown'].forEach(function (ev) { addEventListener(ev, function () { act = performance.now(); }, { passive: true }); });
    function gap(now) { if (now - act < 3000) return 33; return scrollY > innerHeight ? 200 : 100; }
    function frame(now) {
      if (!document.hidden && now - last > gap(now)) {
        last = now; sy += (scrollY - sy) * 0.08;
        var m = new Float32Array(18);
        for (var i = 0; i < blot.length; i++) { var k = blot[i], age = (now - k.t) / 2600; m[i * 3] = k.x * SC; m[i * 3 + 1] = (innerHeight - k.y) * SC; m[i * 3 + 2] = age < 1 ? Math.sin(Math.min(age * 6, 1) * 1.5708) * (1 - age) : 0; }
        gl.uniform2f(uR, W, H); gl.uniform1f(uT, (now - t0) / 1000); gl.uniform1f(uS, sy); gl.uniform1f(uA, INK); gl.uniform3fv(uM, m);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      if (!calm) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  /* ---------- 2) 가루 커서 (2D) — 붓 획은 쓰지 않고 가루만 ---------- */
  function brush() {
    var cv = document.createElement('canvas'); cv.className = 'tv-brush'; cv.setAttribute('aria-hidden', 'true');
    var c = cv.getContext('2d'); if (!c) return;
    document.body.appendChild(cv);
    var dpr = Math.min(devicePixelRatio || 1, 2), W = 0, H = 0, dust = [], run = false, lx = 0, ly = 0, lt = 0;
    function size() { W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; c.setTransform(dpr, 0, 0, dpr, 0, 0); }
    size(); addEventListener('resize', size);
    var LIFE = 650, BR = [[-1.6, .45], [-.7, .8], [0, 1], [.8, .7], [1.7, .4]]; // 붓털 5가닥 (옆 간격, 진하기)
    function wake() { if (!run) { run = true; requestAnimationFrame(draw); } }
    function grain(x, y, k) {
      for (var i = 0; i < k; i++) dust.push({ x: x + (Math.random() - .5) * 4, y: y + (Math.random() - .5) * 4, vx: (Math.random() - .5) * .6, vy: Math.random() * .4, r: .5 + Math.random() * .9, t: performance.now(), l: 900 + Math.random() * 900 });
      if (dust.length > 260) dust.splice(0, dust.length - 260);
    }
    var acc = 0;
    addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      var now = performance.now(), x = e.clientX, y = e.clientY;
      if (lt && now - lt < 80) {
        var d = Math.hypot(x - lx, y - ly); acc += d;
        // 9px 움직일 때마다 가루 한 톨 — 움직인 길을 따라 고르게 흘린다
        while (acc > 9) { acc -= 9; var k = 1 - acc / Math.max(d, 1); grain(lx + (x - lx) * k, ly + (y - ly) * k, 1); }
      }
      lx = x; ly = y; lt = now; wake();
    }, { passive: true });
    addEventListener('pointerdown', function (e) { grain(e.clientX, e.clientY, e.pointerType === 'mouse' ? 6 : 12); wake(); }, { passive: true });
    function draw(now) {
      c.clearRect(0, 0, W, H);
      while (trail.length && now - trail[0].t > LIFE) trail.shift();
      for (var i = 1; i < 0; i++) { // 붓 획은 쓰지 않음 (가루만)
        var a = trail[i - 1], b = trail[i]; if (b.s) continue;
        var f = 1 - (now - b.t) / LIFE, nx = -(b.y - a.y), ny = b.x - a.x, nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
        for (var k = 0; k < BR.length; k++) {
          var off = BR[k][0] * b.w * .55, dry = (k === 0 || k === 4) && f < .6 ? 0 : 1; // 끝 붓털은 먼저 마른다
          c.strokeStyle = 'rgba(214,212,206,' + (f * f * .5 * BR[k][1] * dry).toFixed(3) + ')';
          c.lineWidth = Math.max(.5, b.w * .5 * (.5 + .5 * f));
          c.beginPath(); c.moveTo(a.x + nx * off, a.y + ny * off); c.lineTo(b.x + nx * off, b.y + ny * off); c.stroke();
        }
      }
      for (var j = dust.length - 1; j >= 0; j--) {
        var p = dust[j], age = (now - p.t) / p.l;
        if (age >= 1) { dust.splice(j, 1); continue; }
        p.vy += .018; p.vx *= .985; p.x += p.vx; p.y += p.vy;
        c.fillStyle = 'rgba(228,230,234,' + ((1 - age) * .7).toFixed(3) + ')';
        c.fillRect(p.x, p.y, p.r, p.r);
      }
      if (trail.length || dust.length) requestAnimationFrame(draw); else { run = false; c.clearRect(0, 0, W, H); }
    }
  }

  function go() { if (calm) return; ink(); brush(); } // 먹 배경은 PC·폰 모두 (폰은 낮은 해상도)
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
