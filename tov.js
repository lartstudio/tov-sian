window.TOV_ASSETS = {"027a1ee1af2c7228c0adc6342c4d0e2d": "img/hero2.jpg", "070c09bed8e80a5a1bff7cc3c85771fb": "img/book.jpg", "08c5445e1628cc9501db666ba7010c7e": "img/orchid.jpg", "0a63cf0f269a29b86698839a53817776": "img/hero3.jpg", "1a65ea3f6eaa834371d6d2478d833fdf": "img/lamp.jpg", "2f935c05fb4736ca72dabcf73dc9e548": "img/hero1.jpg", "32a8e55b3165ad139c32d3cd88c62dea": "img/poster.jpg", "3a8d331b118feaf8f21e4f22ba05ae68": "img/logo.png", "3e5c80c7c7ba008a57f2d8ee209ace9c": "img/rings.jpg", "490bf77cf64ee60d3191225672428269": "img/flowers.jpg", "7cef903d0dbc561188456486a6d5f1f8": "img/exhibit.jpg", "831973d13ea40cba9202d4ac7791d2a4": "img/potter.jpg", "87651ca279c5d9f21479af1a06df9698": "img/lamps.jpg", "9c32903af77b1c63e5de88c79164146f": "img/table.jpg", "9cb1e1997ec30971b9f177181ce0535a": "img/vase.jpg", "a096f6d2dea3e5d6c3f6e6d0454071c4": "img/rack.jpg", "aa86e0f11c22a02a154aa345de7be196": "img/objet.jpg", "af72be49433c1836f801737023e43ccb": "img/cup.jpg", "b55bf6bf6e732b12fa222eb73e48683b": "img/room.jpg", "b9eaf5237f1e1c44f3fa5839f3bc4a29": "img/window.jpg", "c4529e1ed32e99e6bbd67892416e76f4": "img/exwall.jpg", "c82e57b9a42d2dfb95d97321ee730d8c": "img/hero4.jpg", "ca43086b60e547483143c091846d6a28": "img/band.jpg", "d990a620f3674c7576d601d883d431c8": "img/autumn.jpg", "df5f9be3cadfbc490bcdffee70376778": "img/workshop.jpg", "fe8b4ffeb4257d1f1ebb21c2a9f85384": "img/jar.jpg"};
/* 토브 시안 — 화면 그리기 도우미 */
(function () {
  var ASSETS = window.TOV_ASSETS || {}, BLOB = /\/_blob\/([0-9a-f]{32})/g;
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
      t[n] = fill(a.value, scope).replace(BLOB, function (m, id) { return ASSETS[id] || m; }); el.setAttribute(n, t[n]);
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
