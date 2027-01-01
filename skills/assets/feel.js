/* ============================================================
   電腦快手｜手感與回饋（window.Feel）｜made by 資訊老師黃博胤
   特效都畫在自己的固定定位覆蓋層（不擋滑鼠、不進模擬畫面）。
   晃動只動外框的 transform，播完自動歸零；學生按住滑鼠或正在打字時不晃。
   ============================================================ */
(function () {
  'use strict';
  if (window.Feel) return;
  var F = window.Feel = {};
  var mq = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var reduced = function () { return !!mq.matches; };

  var combo = 0, lite = false, layer = null, shakes = [], run = null;
  var down = false, typedAt = 0, keyAt = 0, point = null, lastMiss = 0;
  var stat = { bursts: 0, shakes: 0, frameShakes: 0, sounds: 0, skippedShake: '' };
  F._stat = stat;

  /* ---------- 覆蓋層 ---------- */
  function box() {
    if (!layer || !layer.isConnected) {
      layer = document.createElement('div');
      layer.className = 'feel-layer'; layer.setAttribute('aria-hidden', 'true');
      document.body.appendChild(layer);
    }
    return layer;
  }
  function put(cls, x, y, text) {
    var n = document.createElement('i');
    n.className = cls; n.style.left = x + 'px'; n.style.top = y + 'px';
    if (text) n.textContent = text;
    box().appendChild(n);
    return n;
  }
  function fade(node, frames, opt) {
    var a = node.animate(frames, opt);
    a.onfinish = a.oncancel = function () { node.remove(); };
    return a;
  }

  /* ---------- 學生的動作（含模擬畫面的 iframe） ---------- */
  // iframe 裡的座標換成本頁座標
  function toTop(x, y, win) {
    while (win && win !== window) {
      var f = null;
      try { f = win.frameElement; } catch (e) { break; }
      if (!f) break;
      var r = f.getBoundingClientRect(), s = f.offsetWidth ? r.width / f.offsetWidth : 1;
      x = r.left + x * s; y = r.top + y * s;
      win = f.ownerDocument.defaultView;
    }
    return { x: x, y: y };
  }
  function editable(n) { return !!n && (n.isContentEditable || /^(INPUT|TEXTAREA)$/.test(n.nodeName)); }
  var hooked = new WeakSet();
  function hook(doc) {
    if (!doc || hooked.has(doc)) return;
    hooked.add(doc);
    var on = function (n, fn) { doc.addEventListener(n, fn, { capture: true, passive: true }); };
    on('pointerdown', function () { down = true; stopShakes(); });
    on('pointerup', function (e) { down = false; var p = toTop(e.clientX, e.clientY, doc.defaultView); point = { x: p.x, y: p.y, t: Date.now() }; });
    on('contextmenu', function () { down = false; });
    on('pointercancel', function () { down = false; });
    on('dragstart', function () { down = true; });
    on('dragend', function () { down = false; });
    on('drop', function () { down = false; });
    on('keydown', function (e) {
      keyAt = Date.now();
      var t = e.composedPath ? e.composedPath()[0] : e.target;
      if (editable(t) && !e.ctrlKey && (e.key.length === 1 || e.key === 'Backspace' || e.key === 'Delete' || e.key === 'Process')) typedAt = keyAt;
    });
    on('input', function () { typedAt = Date.now(); });
  }
  hook(document);
  function hookFrame(f) { try { hook(f.contentDocument); } catch (e) { /* 別的網域 */ } }
  document.addEventListener('load', function (e) { if (e.target && e.target.nodeName === 'IFRAME') hookFrame(e.target); }, true);
  window.addEventListener('blur', function () { down = false; });

  /* ---------- 掉幀就減量 ---------- */
  var probing = false;
  function probe() {
    if (probing || document.hidden) return;
    probing = true;
    var n = 0, t0 = 0;
    requestAnimationFrame(function step(t) {
      if (!t0) t0 = t;
      if (++n < 8) return requestAnimationFrame(step);
      lite = (t - t0) / 7 > 30; probing = false;
    });
  }

  /* ---------- 音效（WebAudio 合成，預設關） ---------- */
  var KEY = 'kq_sound', ac = null, on = false;
  try { on = localStorage.getItem(KEY) === '1'; } catch (e) { /* 忽略 */ }
  function tone(freq, at, dur, type, vol, to) {
    if (!on) return;
    try {
      var C = window.AudioContext || window.webkitAudioContext;
      if (!C) return;
      ac = ac || new C();
      if (ac.state === 'suspended') ac.resume();
      var t = ac.currentTime + (at || 0), o = ac.createOscillator(), g = ac.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
      if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol || 0.08, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(ac.destination);
      o.start(t); o.stop(t + dur + 0.02);
      stat.sounds++;
      return o;
    } catch (e) { /* 沒有音效也能玩 */ }
  }
  var SPEAKER = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5v5h4l5 4v-13l-5 4z"/>';
  function soundInner() {
    return SPEAKER + (on ? '<path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>' : '<path d="M17 9.5l5 5M22 9.5l-5 5"/>') + '</svg><span>音效' + (on ? '開' : '關') + '</span>';
  }
  F.soundHTML = function () { return '<button type="button" class="sb-sound" aria-pressed="' + on + '">' + soundInner() + '</button>'; };
  // 按喇叭鈕不搶走打字框的游標
  document.addEventListener('mousedown', function (e) { if (e.target.closest && e.target.closest('.sb-sound')) e.preventDefault(); }, true);
  document.addEventListener('click', function (e) {
    if (!e.target.closest || !e.target.closest('.sb-sound')) return;
    on = !on;
    try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (err) { /* 忽略 */ }
    [].forEach.call(document.querySelectorAll('.sb-sound'), function (b) { b.innerHTML = soundInner(); b.setAttribute('aria-pressed', on); });
    tone(880, 0, 0.09, 'triangle', 0.08);
  });

  /* ---------- 晃動 ---------- */
  function stopShakes() { shakes.splice(0).forEach(function (a) { a.cancel(); }); }
  // 外框裡有 position:fixed 的東西時，外框一動它們會跑位，改晃一圈外框線
  function hasFixed(root) {
    var all = root.querySelectorAll('*');
    for (var i = 0; i < all.length; i++) {
      if (getComputedStyle(all[i]).position === 'fixed') return true;
      if (all[i].shadowRoot && hasFixed(all[i].shadowRoot)) return true;
    }
    return false;
  }
  function shake(frame, amp, ms, down2, color) {
    if (!frame || !frame.isConnected || reduced() || !frame.animate) return;
    if (down) { stat.skippedShake = 'down'; return; }
    if (Date.now() - typedAt < 700) { stat.skippedShake = 'typing'; return; }
    stopShakes();
    var y = down2 ? amp * 0.6 : 0;
    var k = [[0, 0], [-1, 1], [0.85, -0.5], [-0.55, 0.3], [0.3, -0.15], [0, 0]].map(function (p) { return { transform: 'translate(' + (p[0] * amp).toFixed(1) + 'px,' + (p[1] * y).toFixed(1) + 'px)' }; });
    var a;
    if (hasFixed(frame)) {
      var r = frame.getBoundingClientRect(), n = put('feel-edge', r.left, r.top);
      n.style.width = r.width + 'px'; n.style.height = r.height + 'px'; n.style.borderColor = color || '#A62B27';
      a = fade(n, k, { duration: ms });
      stat.frameShakes++;
    } else {
      a = frame.animate(k, { duration: ms, composite: 'add' });
    }
    stat.shakes++;
    shakes.push(a);
  }

  /* ---------- 做對的爆點 ---------- */
  function rectOf(t) {
    if (!t) return null;
    var r = t.getBoundingClientRect ? t.getBoundingClientRect() : t;
    if (!r || (!r.width && !r.height)) return null;
    var node = t.nodeType ? t : t.startContainer;
    var win = node && node.ownerDocument && node.ownerDocument.defaultView;
    var a = toTop(r.left, r.top, win), b = toTop(r.left + r.width, r.top + r.height, win);
    return { left: a.x, top: a.y, width: b.x - a.x, height: b.y - a.y };
  }
  // 沒給目標：用學生剛剛點的地方；剛用鍵盤就用打字框或選取的字
  function guess() {
    var now = Date.now();
    if (keyAt > (point ? point.t : 0) && now - keyAt < 4000) {
      var el = document.activeElement, doc = document;
      while (el && el.nodeName === 'IFRAME') { try { doc = el.contentDocument; el = doc.activeElement; } catch (e) { break; } }
      while (el && el.shadowRoot && el.shadowRoot.activeElement) el = el.shadowRoot.activeElement;
      var sel = doc.getSelection && doc.getSelection();
      if (sel && sel.rangeCount && !sel.isCollapsed) { var s = rectOf(sel.getRangeAt(0)); if (s) return s; }
      if (el && el !== doc.body) { var r = rectOf(el); if (r && r.height < 200) return r; }
    }
    return point && now - point.t < 4000 ? { left: point.x, top: point.y, width: 0, height: 0 } : null;
  }
  function burst(r) {
    if (!r || reduced()) return;
    probe();
    stat.bursts++;
    var x = r.left + Math.min(r.width / 2, 160), y = r.top + r.height / 2;
    x = Math.max(16, Math.min(x, innerWidth - 16)); y = Math.max(16, Math.min(y, innerHeight - 16));
    fade(put('feel-ring', x, y), [{ transform: 'scale(.3)', opacity: 1 }, { transform: 'scale(1.5)', opacity: 0 }], { duration: 380, easing: 'ease-out' });
    var n = lite ? 3 : Math.min(6 + Math.floor(combo / 3), 9);
    for (var i = 0; i < n; i++) {
      var ang = (i / n) * Math.PI * 2 - Math.PI / 2, d = 30 + (i % 2) * 8;
      fade(put('feel-bit' + (i % 2 ? ' is-gold' : ''), x, y),
        [{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: 'translate(' + (Math.cos(ang) * d).toFixed(1) + 'px,' + (Math.sin(ang) * d).toFixed(1) + 'px) scale(.4)', opacity: 0 }],
        { duration: 400, easing: 'cubic-bezier(.2,.7,.4,1)' });
    }
  }
  var chip = null;
  function showCombo(r) {
    if (chip) { chip.remove(); chip = null; }
    if (combo < 3 || !r) return;
    var x = Math.max(8, Math.min(r.left + Math.min(r.width / 2, 160) + 22, innerWidth - 110)), y = Math.max(8, r.top - 30);
    chip = put('feel-combo', x, y, '連續 ' + combo);
    var still = reduced();
    fade(chip, [{ opacity: still ? 1 : 0, transform: still ? 'none' : 'scale(.7)' }, { opacity: 1, transform: 'none', offset: 0.15 }, { opacity: 1, transform: 'none', offset: 0.8 }, { opacity: 0 }], { duration: 900, easing: 'ease-out' });
  }
  function good() {
    combo++;
    var f = 620 * Math.pow(2, Math.min(combo - 1, 7) / 12);
    tone(f, 0, 0.08, 'triangle', 0.07); tone(f * 1.5, 0.05, 0.09, 'triangle', 0.05);
  }

  F.step = function (target) {
    good();
    var r = rectOf(target) || guess();
    burst(r); showCombo(r);
  };
  F.miss = function (frame) {
    combo = 0;
    if (chip) { chip.remove(); chip = null; }
    if (Date.now() - lastMiss < 400) return;   // 同一次做錯只晃一下
    lastMiss = Date.now();
    shake(frame, 6, 200, false);
    tone(210, 0, 0.14, 'sine', 0.09, 150);
  };
  F.split = function (frame, row) {
    good();
    if (row && row.classList) {
      row.classList.remove('feel-split'); void row.offsetWidth; row.classList.add('feel-split');
    }
    shake(frame, 3, 160, false, '#1C6B42');
  };
  F.reset = function () {
    combo = 0; lastMiss = 0; chip = null;
    if (run) run.skip(true);
    stopShakes();
    if (layer) layer.textContent = '';
    [].forEach.call(document.querySelectorAll('iframe'), hookFrame);
  };

  /* ---------- 結算：衝擊 → 秒數 → 星星 → 彩帶（全長 2.2 秒內） ---------- */
  function confetti() {
    var colors = ['#FFD76A', '#FFF8EC'], n = lite ? 12 : 24;
    for (var i = 0; i < n; i++) {
      var x = innerWidth * (0.2 + 0.6 * (i + 0.5) / n), c = put('feel-paper', x, -12);
      c.style.background = colors[i % 2];
      fade(c, [{ transform: 'translate(0,0) rotate(0deg)', opacity: 1 }, { transform: 'translate(' + (((i * 37) % 80) - 40) + 'px,' + (innerHeight * (0.35 + ((i * 17) % 30) / 100)) + 'px) rotate(' + (200 + (i * 53) % 300) + 'deg)', opacity: 0 }],
        { duration: 440, delay: (i % 6) * 10, easing: 'cubic-bezier(.3,.3,.7,1)', fill: 'backwards' });
    }
  }
  F.result = function (o) {
    o = o || {};
    if (run) run.skip(true);
    var stars = o.starsEl ? [].slice.call(o.starsEl.querySelectorAll('.star.is-on')) : [];
    if (o.stars != null) stars = stars.slice(0, o.stars);
    var timeEl = o.timeEl && o.ms != null && window.KQ ? o.timeEl : null, fmt = o.fmt || (window.KQ && window.KQ.fmt);
    var timers = [], anims = [], notes = [], raf = 0, ended = false;
    var me = run = {
      skip: function (silent) {
        if (ended) return;
        ended = true;
        timers.forEach(clearTimeout); cancelAnimationFrame(raf);
        anims.forEach(function (a) { try { a.finish(); } catch (e) { /* 已經結束 */ } });
        // 結算畫面用 CSS 排時間的部分（分段條、名次）一起跳到最後
        if (o.root && o.root.getAnimations) o.root.getAnimations({ subtree: true }).forEach(function (a) { try { a.finish(); } catch (e) { /* 已經結束 */ } });
        notes.forEach(function (n) { try { n.stop(); } catch (e) { /* 已經結束 */ } });
        stopShakes();
        if (timeEl) timeEl.textContent = fmt(o.ms);
        stars.forEach(function (s) { s.classList.remove('feel-wait'); });
        if (silent === true && layer) layer.textContent = '';
        unbind();
        if (run === me) run = null;
      },
      get done() { return ended; }
    };
    // 只負責跳到最後：不擋事件，那一下按到按鈕照樣算
    function onSkip(e) { if (!e.repeat) me.skip(); }
    function unbind() { document.removeEventListener('keydown', onSkip, true); document.removeEventListener('pointerdown', onSkip, true); }
    if (reduced()) { me.skip(); tone(660, 0, 0.12, 'triangle', 0.07); tone(990, 0.1, 0.18, 'triangle', 0.07); return me; }
    document.addEventListener('keydown', onSkip, true);
    document.addEventListener('pointerdown', onSkip, true);
    probe();
    var later = function (ms, fn) { timers.push(setTimeout(fn, ms)); };
    var note = function (f, at, d, type, v, to) { var n = tone(f, at, d, type, v, to); if (n) notes.push(n); };

    stars.forEach(function (s) { s.classList.add('feel-wait'); });
    if (timeEl) timeEl.textContent = fmt(0);
    shake(o.frame, 9, 300, true, '#1C6B42');
    note(150, 0, 0.18, 'sine', 0.14, 80);

    later(200, function () {
      if (!timeEl) return;
      var t0 = performance.now();
      (function count(now) {
        var p = Math.max(0, Math.min(((now || performance.now()) - t0) / 650, 1));
        timeEl.textContent = fmt(o.ms * (1 - Math.pow(1 - p, 3)));
        if (p < 1 && !ended) raf = requestAnimationFrame(count);
      })();
    });
    stars.forEach(function (s, i) {
      later(850 + i * 230, function () {
        s.classList.remove('feel-wait');
        if (!s.animate) return;
        anims.push(s.animate([{ transform: 'scale(2.2) rotate(-18deg)', opacity: 0 }, { transform: 'scale(.9)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }], { duration: 240, easing: 'ease-in' }));
        later(170, function () { burst(rectOf(s)); });
        note(523 * Math.pow(2, i * 4 / 12), 0.15, 0.14, 'triangle', 0.09);
      });
    });
    var end = stars.length ? 850 + (stars.length - 1) * 230 + 260 : 900;
    if (o.record) {
      later(end, function () { confetti(); [659, 784, 1047].forEach(function (f, i) { note(f, i * 0.07, 0.2, 'triangle', 0.07); }); });
      end += 500;
    }
    later(end, function () { ended = true; unbind(); if (run === me) run = null; });
    return me;
  };
})();
