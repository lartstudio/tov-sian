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
