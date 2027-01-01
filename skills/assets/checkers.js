/* ============================================================
   電腦快手｜判定器（checker）
   ------------------------------------------------------------
   Checkers[名稱](el, params, ctx) → { destroy(), state() }
     el     ：放關卡畫面的容器
     params ：level.json 裡 practice／challenge 的 params
     ctx.mode  'learn' | 'practice' | 'pass' | 'race'
     ctx.pass()  全部完成
     ctx.miss(t) 做錯一次；ctx.hint(t) 單純提示
     ctx.split(i, label) 完成第 i 個任務（競速分段用）
   state() → { cur, total, tasks:[說明 html], done, …各判定器自己的狀態 }
   原則：一定要偵測「真的做了那個動作」，不能只按一個「我完成了」。
   這個檔案只依賴 window.KQ（core.js），不依賴 level.js，競速頁也能用。
   ============================================================ */
(function () {
  'use strict';
  var C = window.Checkers = window.Checkers || {};

  function esc(s) {
    if (window.KQ && KQ.esc) return KQ.esc(s);
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function icon(n) { return '<svg class="ico" aria-hidden="true"><use href="#i-' + n + '"/></svg>'; }
  function norm(s) { return String(s || '').replace(/\s+/g, '').replace(/[，。、！？：；「」（）,.!?:;()"']/g, ''); }
  function who() {
    var s = window.KQ && KQ.session && KQ.session();
    if (s && !s.guest && s.g) return { g: s.g, c: s.c, s: s.s, guest: false };
    return { g: 4, c: 1, s: 1, guest: true };
  }
  // 這些字要讓學生看得到、但 Ctrl+F 找不到（找字關卡的題目文字）
  function kqw(s) { return '<span class="kq-w" data-w="' + esc(s) + '"></span>'; }
  (function () { var st = document.createElement('style'); st.textContent = '.kq-w::after{content:attr(data-w)}'; document.head.appendChild(st); })();
  // 句尾的標點少選或多選一個不算錯
  function noEnd(s) { return String(s || '').trim().replace(/[。．.！!？?，,、；;\s]+$/, ''); }
  C.util = { esc: esc, norm: norm, who: who, icon: icon, kqw: kqw, noEnd: noEnd };

  // 共用：任務清單＋進度＋分段
  function tasks(el, list, ctx) {
    var box = document.createElement('div');
    box.className = 'ck-tasks';
    box.innerHTML = list.map(function (t, k) { return '<div class="task" data-k="' + k + '"><span class="dot">' + (k + 1) + '</span><span>' + t + '</span></div>'; }).join('');
    el.appendChild(box);
    var T = {
      cur: 0, list: list,
      paint: function () {
        [].forEach.call(box.children, function (d, k) {
          d.classList.toggle('is-done', k < T.cur); d.classList.toggle('done', k < T.cur);
          d.classList.toggle('is-now', k === T.cur); d.classList.toggle('now', k === T.cur);
          if (k < T.cur) d.querySelector('.dot').innerHTML = icon('check');
        });
      },
      next: function () {
        var i = T.cur++;
        T.paint();
        if (ctx.split) ctx.split(i, list[i]);
        return T.cur >= list.length;
      },
      state: function (extra) {
        var o = { cur: T.cur, total: list.length, tasks: list, done: T.cur >= list.length };
        for (var k in extra) o[k] = extra[k];
        return o;
      }
    };
    T.paint();
    return T;
  }

  // 收集監聽器和計時器，destroy 一次清掉
  function bag() {
    var fns = [];
    return {
      on: function (t, ev, f, opt) { t.addEventListener(ev, f, opt); fns.push(function () { t.removeEventListener(ev, f, opt); }); },
      later: function (f, ms) { var id = setTimeout(f, ms); fns.push(function () { clearTimeout(id); }); return id; },
      every: function (f, ms) { var id = setInterval(f, ms); fns.push(function () { clearInterval(id); }); return id; },
      add: function (f) { fns.push(f); },
      destroy: function () { fns.splice(0).forEach(function (f) { try { f(); } catch (e) { /* 忽略 */ } }); }
    };
  }
  function isHelp(ctx) { return ctx.mode === 'practice' || ctx.mode === 'learn'; }
  function markTargets(passage, list) {
    var html = esc(passage);
    list.forEach(function (t) { if (t) html = html.replace(esc(t), '<mark>' + esc(t) + '</mark>'); });
    return html;
  }
  function selText() { var s = window.getSelection(); return s && !s.isCollapsed ? s.toString() : ''; }

  /* ---------- selectText：選取文字（拖選、雙擊選詞、Ctrl+A 全選） ---------- */
  C.selectText = function (el, p, ctx) {
    var B = bag(), help = isHelp(ctx);
    var T = tasks(el, p.tasks.map(function (t) { return t.say; }), ctx);
    var wrap = document.createElement('div');
    wrap.innerHTML = '<div class="passage" data-ck="passage">' + markTargets(p.passage, help ? p.tasks.map(function (t) { return t.kind === 'all' ? '' : t.target; }) : []) + '</div>' +
      (p.tasks.some(function (t) { return t.kind === 'all'; }) ? '<label class="lbl">框框<textarea class="field" data-ck="all" rows="3" spellcheck="false">' + esc(p.allText || p.passage) + '</textarea></label>' : '');
    el.appendChild(wrap);
    var passage = wrap.querySelector('[data-ck=passage]'), ta = wrap.querySelector('[data-ck=all]');
    var lastDbl = 0;
    B.on(passage, 'dblclick', function () { lastDbl = Date.now(); B.later(check, 30); });
    function check() {
      var t = p.tasks[T.cur]; if (!t) return;
      // @show A
      if (t.kind === 'all') {
        if (ta && document.activeElement === ta && ta.selectionStart === 0 && ta.selectionEnd === ta.value.length && ta.value.length > 0) ok();
        return;
      }
      var sel = window.getSelection(); if (!sel || sel.isCollapsed) return;
      if (!passage.contains(sel.anchorNode)) return;
      var got = sel.toString();
      if (norm(got) === norm(t.target)) {
      // @end
        if (t.kind === 'word' && Date.now() - lastDbl > 800) { ctx.hint('選對了！不過這一題要練「快速按兩下」：在單字上快速按兩下左鍵。'); return; }
        ok();
      } else if (got.length > 2 && t.kind === 'range') {
        var g = norm(got), w = norm(t.target);
        ctx.miss(g.indexOf(w) >= 0 ? '選太多了。從第一個字按住，拖到最後一個字就放開。' :
          w.indexOf(g) >= 0 ? '還沒選完整，要從第一個字一路拖到最後一個字。' : '選到別的字了，看清楚要選哪幾個字。');
      }
    }
    function ok() { ctx.hint(''); if (T.next()) ctx.pass(); }
    function onUp() { B.later(check, 20); }
    B.on(document, 'mouseup', onUp);   // 滑鼠常常在段落外面才放開
    if (ta) { B.on(ta, 'keyup', onUp); B.on(ta, 'select', onUp); }
    return { destroy: B.destroy, state: function () { return T.state(); } };
  };

  /* ---------- copyPaste：複製（或剪下）→ 貼上 ---------- */
  C.copyPaste = function (el, p, ctx) {
    var B = bag(), help = isHelp(ctx);
    var T = tasks(el, p.tasks.map(function (t) { return t.say || ((p.cut ? '剪下' : '複製') + '「' + esc(t.target) + '」，貼到「' + esc(t.label) + '」'); }), ctx);
    var wrap = document.createElement('div');
    wrap.innerHTML = (p.cut ? '<label class="lbl">' + esc(p.srcLabel || '原本的文字') + '<textarea class="field" data-ck="src" rows="2" spellcheck="false"></textarea></label>' : '<div class="passage" data-ck="passage">' + markTargets(p.passage, help ? p.tasks.map(function (t) { return t.target; }) : []) + '</div>') +
      p.tasks.map(function (t, k) { return '<label class="lbl">' + esc(t.label) + '<textarea class="field" data-ck="f' + k + '" rows="1" spellcheck="false"></textarea></label>'; }).join('');
    el.appendChild(wrap);
    var src = wrap.querySelector('[data-ck=src]'), cutDone = false, clip = '';
    if (src) {
      src.value = p.passage;
      B.on(src, 'cut', function () { cutDone = true; clip = src.value.substring(src.selectionStart, src.selectionEnd); });
      B.on(src, 'copy', function (e) { e.stopPropagation(); ctx.miss('這是「複製」，原本的字還在。這一關要用 Ctrl＋X 剪下。'); });
    } else {
      B.on(document, 'copy', function () {
        clip = selText();
        var t = p.tasks[T.cur];
        if (t && clip.trim() && noEnd(clip) !== noEnd(t.target) && clip.indexOf(noEnd(t.target)) >= 0) ctx.miss('多選了。只要選「' + esc(t.target) + '」，再複製一次。');
      });
    }
    var checks = [];
    p.tasks.forEach(function (t, k) {
      var f = wrap.querySelector('[data-ck=f' + k + ']'), pasted = false, tm = null;
      // 貼上會同時觸發 paste 和 input，合併成一次判定
      function later() { clearTimeout(tm); tm = B.later(check, 30); }
      B.on(f, 'paste', function () { pasted = true; later(); });
      B.on(f, 'input', later);
      checks[k] = check;
      var lastBad = '';
      // 練：照順序帶著做；過關和競速：每一格各自比對，先做哪一格都可以
      function check() {
        if (f.readOnly) return;
        var v = f.value.trim();
        if (!v) {   // 清空了：紅字跟著消失；別格還有錯的就再講一次
          lastBad = ''; ctx.hint('');
          p.tasks.forEach(function (x, j) { var o = wrap.querySelector('[data-ck=f' + j + ']'); if (j !== k && !o.readOnly && o.value.trim()) checks[j](); });
          return;
        }
        if (!pasted) { ctx.miss('要用「貼上」，不要自己打字。用 Ctrl＋V 貼上。'); f.value = ''; return; }
        if (noEnd(v) !== noEnd(t.target)) {
          clip = '';
          var other = p.tasks.filter(function (x) { return x !== t && noEnd(x.target) === noEnd(v); })[0];
          var left = lastBad && v.length > lastBad.length && v.indexOf(lastBad) >= 0;
          lastBad = v;
          ctx.miss(left ? '框框裡還有上次的字，先清掉再貼。'
            : other ? '貼錯框了。按 Ctrl＋Z 清掉，再貼到「' + esc(other.label) + '」。'
            : v.indexOf(noEnd(t.target)) >= 0 ? '多選了，按 Ctrl＋Z 再試一次。' : '貼上的字不對或少選了，按 Ctrl＋Z 再試一次。');
          return;
        }
        lastBad = '';
        if (src) {
          if (!cutDone || src.value.indexOf(noEnd(t.target)) >= 0) { ctx.miss('原本的地方還有這段字，這是「複製」不是「剪下」。按「重來」，改用 Ctrl＋X。'); return; }
          if (norm(src.value) !== norm(p.passage.replace(noEnd(t.target), ''))) { ctx.miss('多剪了別的字。按「重來」，只剪下「' + esc(t.target) + '」。'); return; }
        }
        if (help && T.cur !== k) { ctx.hint('這一格對了。再做「' + esc(p.tasks[T.cur].label) + '」。'); return; }
        ctx.hint(''); f.readOnly = true;
        clip = '';
        if (T.next()) ctx.pass();
        else if (help && checks[T.cur]) B.later(function () { checks[T.cur](); }, 0);
      }
    });
    return { destroy: B.destroy, state: function () { return T.state({ clip: clip }); } };
  };

  /* ---------- plainPaste：純文字貼上（Ctrl+Shift+V） ---------- */
  C.plainPaste = function (el, p, ctx) {
    var B = bag();
    var T = tasks(el, [p.say1 || '把上面彩色的那句話複製起來', p.say2 || '用「純文字貼上」貼到文件裡'], ctx);
    var wrap = document.createElement('div');
    wrap.innerHTML = '<div class="lbl">網頁上的資料</div><div class="rich" data-ck="rich">' + p.richHtml + '</div>' +
      '<div class="lbl">我的文件</div><div class="docbar">文件｜字型：預設　大小：16</div><div class="doc" data-ck="doc" contenteditable="true" spellcheck="false">' + p.docHtml + '</div>';
    el.appendChild(wrap);
    var doc = wrap.querySelector('[data-ck=doc]'), clip = '';
    [].forEach.call(doc.querySelectorAll('*'), function (n) { n.setAttribute('data-keep', '1'); });
    var slot0 = doc.querySelector('.slot');
    var base = norm(doc.textContent).length - (slot0 ? norm(slot0.textContent).length : 0);   // 文件原本的字數
    B.on(document, 'copy', function () {
      var s = selText();
      if (!s) return;
      clip = s;
      if (norm(s) === norm(p.target)) { if (T.cur === 0) T.next(); }
      else if (T.cur === 0) ctx.miss(norm(s).indexOf(norm(p.target)) >= 0 ? '多選了。只要選那一句話，再複製一次。' : '還沒選完整。要把整句話都選起來再複製。');
    });
    // 點進文件時把灰色「貼在這裡」拿掉，游標放在那一段最後面
    B.on(doc, 'focus', function () {
      var s = doc.querySelector('.slot'); if (!s) return;
      var par = s.parentNode; par.removeChild(s);
      B.later(function () { var r = document.createRange(); r.selectNodeContents(par); r.collapse(false); var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r); }, 0);
    });
    B.on(doc, 'paste', function () { B.later(check, 30); });
    function styled() {
      var bad = false;
      [].forEach.call(doc.querySelectorAll('*'), function (n) {
        if (n.hasAttribute('data-keep')) return;
        if (n.hasAttribute('style') || /^(B|STRONG|I|EM|U|FONT|H\d|SPAN|A|TABLE|IMG)$/.test(n.tagName)) bad = true;
      });
      return bad;
    }
    var FMT = '顏色和粗體也跟著貼過來了！先按 Ctrl＋Z 復原，再改按 Ctrl＋Shift＋V。';
    function check() {
      // @show B
      if (norm(doc.textContent).indexOf(norm(p.target)) < 0) {
        ctx.miss(styled() ? FMT : '貼進來的字不完整。按 Ctrl＋Z 復原，再把整句複製一次。');
        return;
      }
      if (styled()) { ctx.miss(FMT); return; }
      if (norm(doc.textContent).length !== base + norm(p.target).length) { ctx.miss('多貼了別的字，按 Ctrl＋Z 再試一次。'); return; }
      ctx.hint('');
      if (T.cur === 0) T.next();
      if (T.next()) { doc.contentEditable = 'false'; ctx.pass(); }
      // @end
    }
    return { destroy: B.destroy, state: function () { return T.state({ clip: clip }); } };
  };

  /* ---------- 分頁類共用 ---------- */
  function tabChannel(B, ctx) {
    if (!window.BroadcastChannel) { ctx.hint('這個瀏覽器太舊了，請改用新的瀏覽器。'); return null; }
    var ch = new BroadcastChannel('skillquest-tab');
    B.add(function () { ch.close(); });
    return ch;
  }
  function tabUrl(sid) { return ((window.KQ && KQ.root) || '../') + 'tab/#' + sid; }
  function newSid(pre) { return pre + Math.random().toString(36).slice(2, 8); }
  function linkHtml(sid, text) { return '<div class="passage"><a class="ck-link" href="' + tabUrl(sid) + '" target="_blank" rel="opener" data-ck="link">' + esc(text) + '</a></div>'; }
  function needCtrl(B, link, ctx) {
    B.on(link, 'click', function (e) {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      ctx.miss('直接點會蓋掉這一頁！要按住 Ctrl 不放，再點連結。');
    });
  }

  // 判斷另一個分頁是不是關掉了：分頁開著時握著一把鎖（tab.html），關掉時由瀏覽器收回，這裡才拿得到。
  // 不看「多久沒回應」：電腦忙的時候，開著的分頁也可能好幾秒不回話，會誤判。
  // 沒有鎖可用的瀏覽器就只靠 bye。
  function lockName(id) { return 'kq-tab-' + id; }
  function watchTab(B, tab, gone) {
    var on = true, ac = new AbortController();
    function stop() { on = false; ac.abort(); }
    if (tab.lock) navigator.locks.request(lockName(tab.id), { mode: 'shared', signal: ac.signal }, function () { if (on) { on = false; gone(); } }).catch(function () { /* 不等了 */ });
    B.add(stop);
    return { stop: stop };
  }

  /* ---------- tabPair：開新分頁 → 切過去看密碼 → 切回來輸入 →（關掉分頁） ---------- */
  C.tabPair = function (el, p, ctx) {
    var B = bag(), sid = newSid(ctx.mode), code = String(1000 + Math.floor(Math.random() * 9000));
    var steps = ['按住 <kbd>Ctrl</kbd> 點下面的連結，在新分頁打開', '切到新分頁，看密碼是多少', '切回這個分頁，把密碼打進框框'];
    if (p.closeTab) steps.push('把「密碼小卡」分頁關掉，按 <kbd>Ctrl</kbd>＋<kbd>W</kbd> 或按「×」關掉');
    var T = tasks(el, steps, ctx);
    var wrap = document.createElement('div');
    wrap.innerHTML = linkHtml(sid, p.linkText || '打開密碼小卡') +
      '<label class="lbl">密碼<input class="field ck-code" data-ck="code" inputmode="numeric" maxlength="4" autocomplete="off" disabled></label>';
    el.appendChild(wrap);
    var link = wrap.querySelector('[data-ck=link]'), inp = wrap.querySelector('[data-ck=code]');
    needCtrl(B, link, ctx);
    var ch = tabChannel(B, ctx), seen = false, typed = false, watch = null, opened = false, tab = null;
    var st = { destroy: B.destroy, state: function () { return T.state({ opened: opened, seen: seen, typed: typed }); } };
    if (!ch) return st;
    // 分頁被關掉時 bye 不一定送得出來，所以輸入密碼後另外等分頁的鎖放開
    function closed() { if (watch) watch.stop(); if (T.cur === 3) { T.next(); ctx.hint(''); ctx.pass(); } }
    function startPoll() { watch = watchTab(B, tab, closed); }
    ch.onmessage = function (e) {
      var d = e.data || {}; if (d.sid !== sid) return;
      if (d.type === 'hello') {
        opened = true; tab = { id: d.tab, lock: d.lock };
        ch.postMessage({ sid: sid, type: 'code', code: code, guide: ctx.mode === 'practice' });
        if (T.cur === 0) T.next();
      } else if (d.type === 'seen' && !seen) {
        seen = true; while (T.cur < 2) T.next(); inp.disabled = false;
      } else if (d.type === 'bye') {
        opened = false;
        if (!p.closeTab) return;
        if (!typed) { ctx.miss('密碼還沒打，就把分頁關掉了。按住 Ctrl 再點一次連結。'); seen = false; inp.disabled = true; return; }
        closed();
      }
    };
    // @show E
    B.on(inp, 'input', function () {
      var v = inp.value.replace(/\D/g, ''); if (v !== inp.value) inp.value = v;
      if (v.length < 4) return;
      if (v !== code) { ctx.miss('密碼不對，切過去再看一次。'); inp.value = ''; return; }
      typed = true; inp.disabled = true; T.next();
      if (!p.closeTab) { ctx.hint(''); ctx.pass(); }
      else startPoll();
    });
    // @end
    return st;
  };

  /* ---------- tabUrl：開新分頁 → 複製網址列 → 切回來貼上 ---------- */
  C.tabUrl = function (el, p, ctx) {
    var B = bag(), sid = newSid('u' + ctx.mode);
    var T = tasks(el, ['按住 <kbd>Ctrl</kbd> 點下面的連結，在新分頁打開', '到新分頁，點網址列，按 <kbd>Ctrl</kbd>＋<kbd>C</kbd> 複製', '切回這裡，把網址貼到框框'], ctx);
    var wrap = document.createElement('div');
    wrap.innerHTML = linkHtml(sid, p.linkText || '打開要複製網址的網頁') + '<label class="lbl">網址<textarea class="field" data-ck="url" rows="2" spellcheck="false"></textarea></label>';
    el.appendChild(wrap);
    var link = wrap.querySelector('[data-ck=link]'), f = wrap.querySelector('[data-ck=url]'), pasted = false, seen = false, back = false, away = false;
    needCtrl(B, link, ctx);
    var urlStep = 0;
    var st = { destroy: B.destroy, state: function () { return T.state({ seen: seen, back: back, urlStep: urlStep }); } };
    var ch = tabChannel(B, ctx);
    if (!ch) return st;
    ch.onmessage = function (e) {
      var d = e.data || {}; if (d.sid !== sid) return;
      if (d.type === 'hello') { ch.postMessage({ sid: sid, type: 'code', mode: 'url', guide: ctx.mode === 'practice' }); if (T.cur === 0) T.next(); }
      else if (d.type === 'seen') { seen = true; }
      else if (d.type === 'urlstep') { urlStep = d.n; }
    };
    B.on(document, 'visibilitychange', function () { if (document.visibilityState === 'hidden') away = true; else if (away && seen) back = true; });
    B.on(window, 'focus', function () { if (seen) back = true; });
    B.on(document, 'pointerdown', function () { if (seen) back = true; });   // 保險：能在這頁按滑鼠就是回來了
    var tm = null; function later() { clearTimeout(tm); tm = B.later(check, 30); }
    B.on(f, 'paste', function () { pasted = true; later(); });
    B.on(f, 'input', later);
    function clean(u) { try { u = decodeURI(u); } catch (x) { /* 忽略 */ } return u.trim().replace(/^https?:\/\//, '').replace(/\/$/, ''); }
    function check() {
      var v = f.value.trim(); if (!v) return;
      if (!pasted) { ctx.miss('網址要用複製貼上，自己打很容易打錯。'); f.value = ''; return; }
      if (!seen) { ctx.miss('要先按住 Ctrl 點連結打開分頁，到那一頁複製網址。'); pasted = false; f.value = ''; return; }
      if (clean(v) !== clean(link.href)) { ctx.miss(v.indexOf('#' + sid) < 0 ? '這不是那個分頁的網址。到新分頁點網址列，再複製一次。' : '網址不完整。點一下網址列讓它整個變藍，再複製。'); pasted = false; f.value = ''; return; }
      while (T.cur < 3) T.next(); f.readOnly = true; ctx.hint(''); ctx.pass();
    }
    return st;
  };

  /* ---------- tabReopen：開分頁 → 關掉 → Ctrl+Shift+T 救回來 ---------- */
  C.tabReopen = function (el, p, ctx) {
    var B = bag(), sid = newSid('r' + ctx.mode);
    var T = tasks(el, ['按住 <kbd>Ctrl</kbd> 點下面的連結，在新分頁打開', '切到那個分頁，把它關掉，按 <kbd>Ctrl</kbd>＋<kbd>W</kbd>', '關錯了！按 <kbd>Ctrl</kbd>＋<kbd>Shift</kbd>＋<kbd>T</kbd> 把它救回來'], ctx);
    var wrap = document.createElement('div');
    wrap.innerHTML = linkHtml(sid, p.linkText || '打開練習用的分頁');
    el.appendChild(wrap);
    var link = wrap.querySelector('[data-ck=link]'), seen = false, clicked = false;   // clicked：接下來出現的分頁是點連結開的
    needCtrl(B, link, ctx);
    B.on(link, 'click', function (e) { if (!e.defaultPrevented) clicked = true; });
    B.on(link, 'auxclick', function (e) { if (e.button === 1) clicked = true; });
    var st = { destroy: B.destroy, state: function () { return T.state({ seen: seen }); } };
    var ch = tabChannel(B, ctx);
    if (!ch) return st;
    var watch = null, tab = null, pending = null;   // pending：救回來的分頁已經出現，等舊分頁放開鎖
    function unwatch() { if (watch) watch.stop(); watch = null; }
    function closed() { unwatch(); seen = false; if (T.cur === 1) T.next(); if (pending) { pending = null; reopened(); } }
    function reopened() { ch.postMessage({ sid: sid, type: 'code', mode: 'back' }); T.next(); ctx.hint(''); ctx.pass(); }
    function askClose(t) {
      unwatch(); tab = t;
      ch.postMessage({ sid: sid, type: 'code', mode: 'close', guide: ctx.mode === 'practice' });
      watch = watchTab(B, tab, closed);
      if (T.cur === 0) T.next();
    }
    ch.onmessage = function (e) {
      var d = e.data || {}; if (d.sid !== sid) return;
      if (d.type === 'seen') { seen = true; return; }
      if (d.type === 'bye') { if (tab && d.tab === tab.id) closed(); return; }
      if (d.type !== 'hello') return;
      if (T.cur === 2) return reopened();
      var now = { id: d.tab, lock: d.lock }, byLink = clicked; clicked = false;
      if (T.cur !== 1 || !tab || !tab.lock || byLink) return askClose(now);
      // 沒點連結就出現的分頁是救回來的。舊分頁剛關掉，鎖可能還沒放開：等上面的 watch 呼叫 closed，不限時間
      pending = now;
      ch.postMessage({ sid: sid, type: 'code', mode: 'close', guide: ctx.mode === 'practice' });
    };
    return st;
  };

  /* ---------- keyTask：在文字框裡依序完成任務，可指定要用哪個快速鍵 ---------- */
  function comboOf(e) {
    var mod = e.ctrlKey || e.metaKey, parts = [];
    if (mod) parts.push('ctrl');
    if (e.shiftKey && (mod || e.altKey || e.key.length > 1)) parts.push('shift');
    if (e.altKey) parts.push('alt');
    parts.push(e.key.toLowerCase());
    return parts.join('+');
  }
  function keyLabel(c) { return c.split('+').map(function (k) { return '<kbd>' + (k.length === 1 ? k.toUpperCase() : k.charAt(0).toUpperCase() + k.slice(1)) + '</kbd>'; }).join('＋'); }
  C.keyTask = function (el, p, ctx) {
    var B = bag(), L = p.tasks;
    var T = tasks(el, L.map(function (t) { return t.say; }), ctx);
    var wrap = document.createElement('div');
    wrap.innerHTML = '<textarea class="field ck-big" data-ck="ta" rows="4" spellcheck="false" aria-label="打字的框框"></textarea>';
    el.appendChild(wrap);
    var ta = wrap.querySelector('[data-ck=ta]'); ta.value = p.text || '';
    var lastCombo = '', lastAt = 0, lastBad = '', shift = 0, shiftAlone = false;
    function bad(t) {
      var hit = null; (t.bad || p.bad || []).some(function (b) { if (new RegExp(b.re).test(ta.value)) { hit = b.msg; return true; } return false; });
      if (hit && hit !== lastBad) ctx.miss(hit);
      lastBad = hit || ''; return !!hit;
    }
    function met(c) {
      var v = ta.value;
      if (c.equals != null && v !== (c.equals === '@original' ? p.text : c.equals)) return false;
      if (c.contains != null && v.indexOf(c.contains) < 0) return false;
      if (c.notContains != null && v.indexOf(c.notContains) >= 0) return false;
      return true;
    }
    function check() {
      var t = L[T.cur]; if (!t) return;
      if (bad(t)) return;
      if (p.text && !ta.value.trim()) { ctx.miss('全部刪光了，按 Ctrl＋Z 找回來。'); return; }
      // 要刪掉某一句的題目：剩下的字要剛好是「原文少了那一句」
      var c = t.cond || {};
      if (p.text && c.notContains) {
        var rest = norm(p.text.replace(c.notContains, '')), now = norm(ta.value);
        if (now !== rest) { if (now.length < rest.length) ctx.miss('刪到別的字了，按 Ctrl＋Z 找回來。'); return; }
      }
      if (!met(c)) return;
      if (t.key) {
        var ok = t.key.split('|').indexOf(lastCombo) >= 0 && Date.now() - lastAt < 1500;
        if (!ok) { ctx.miss(t.miss || ('這一步要用 ' + keyLabel(t.key.split('|')[0]) + ' 完成。')); return; }
      }
      ctx.hint('');
      if (T.next()) { ta.readOnly = true; ctx.pass(); }
      else if (!L[T.cur].key) B.later(check, 20);   // 後面的字先打好了也算
    }
    B.on(ta, 'keydown', function (e) {
      if (e.key === 'Shift') shiftAlone = true; else { shiftAlone = false; }
      if (e.ctrlKey || e.metaKey || e.altKey || e.key.length > 1) { lastCombo = comboOf(e); lastAt = Date.now(); }
    });
    B.on(ta, 'keyup', function (e) { if (e.key === 'Shift' && shiftAlone) shift++; B.later(check, 10); });
    B.on(ta, 'input', function (e) { if (!e.isComposing) B.later(check, 10); });
    B.on(ta, 'compositionend', function () { B.later(check, 30); });
    return { destroy: B.destroy, state: function () { return T.state({ shift: shift }); } };
  };

  /* ---------- quiz：選擇題或分類題 ---------- */
  C.quiz = function (el, p, ctx) {
    var B = bag(), help = isHelp(ctx);
    var wrap = document.createElement('div');
    if (p.kind === 'bucket') {
      var T = tasks(el, p.items.map(function (it) { return '把「' + esc(it.t) + '」放到對的框框'; }), ctx);
      el.querySelector('.ck-tasks').hidden = true;
      el.appendChild(wrap);
      wrap.innerHTML = '<div class="qz-pool" data-ck="pool">' + p.items.map(function (it, k) { return '<span class="qz-item" tabindex="0" data-k="' + k + '">' + esc(it.t) + '</span>'; }).join('') + '</div>' +
        '<div class="qz-buckets">' + p.buckets.map(function (b, k) { return '<div class="qz-bucket" data-b="' + k + '"><b>' + esc(b) + '</b><div class="qz-in"></div></div>'; }).join('') + '</div>';
      var pick = null, drag = null, over = -1, placed = {};
      var sel = function (it) { [].forEach.call(wrap.querySelectorAll('.qz-item'), function (x) { x.classList.toggle('on', x === it); x.classList.toggle('is-on', x === it); }); pick = it; };
      var put = function (it, bk) {
        var I = p.items[+it.dataset.k];
        if (I.b !== +bk.dataset.b) { ctx.miss('「' + esc(I.t) + '」不是放這裡。' + (help && I.why ? esc(I.why) : '')); sel(null); return; }
        bk.querySelector('.qz-in').appendChild(it); it.classList.remove('on', 'is-on'); it.classList.add('ok', 'is-ok'); pick = null;
        placed[it.dataset.k] = true;
        ctx.hint(help && I.why ? '答對了！' + esc(I.why) : '');
        T.cur = Object.keys(placed).length;
        if (ctx.split) ctx.split(T.cur - 1, I.t);
        if (T.cur === p.items.length) ctx.pass();
      };
      var bucketAt = function (x, y) {
        var found = null;
        [].forEach.call(wrap.querySelectorAll('.qz-bucket'), function (b) { var r = b.getBoundingClientRect(); if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) found = b; });
        return found;
      };
      var ghost = null;
      var endDrag = function () { if (ghost) ghost.remove(); ghost = null; if (drag) drag.it.style.opacity = ''; drag = null; over = -1; [].forEach.call(wrap.querySelectorAll('.qz-bucket'), function (b) { b.classList.remove('on', 'is-on'); }); };
      B.on(wrap, 'pointerdown', function (e) {
        var it = e.target.closest('.qz-item'); if (!it || it.classList.contains('ok') || e.button !== 0) return;
        e.preventDefault();
        var r = it.getBoundingClientRect();
        drag = { it: it, x: e.clientX, y: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, moved: false, w: r.width };
      });
      B.on(document, 'pointermove', function (e) {
        if (!drag) return;
        if (!drag.moved && Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) < 5) return;
        if (!drag.moved) {
          drag.moved = true; sel(drag.it);
          ghost = drag.it.cloneNode(true); ghost.removeAttribute('data-k'); ghost.classList.add('ck-drag');
          ghost.style.cssText = 'position:fixed;z-index:60;pointer-events:none;margin:0;width:' + drag.w + 'px';
          wrap.appendChild(ghost); drag.it.style.opacity = '.35';
        }
        ghost.style.left = (e.clientX - drag.dx) + 'px'; ghost.style.top = (e.clientY - drag.dy) + 'px';
        var b = bucketAt(e.clientX, e.clientY); over = b ? +b.dataset.b : -1;
        [].forEach.call(wrap.querySelectorAll('.qz-bucket'), function (x) { x.classList.toggle('on', x === b); x.classList.toggle('is-on', x === b); });
      });
      B.on(document, 'pointerup', function (e) {
        if (!drag) return;
        var d = drag, b = bucketAt(e.clientX, e.clientY); endDrag();
        if (d.moved) { if (b) put(d.it, b); else sel(null); return; }
        sel(d.it);
        if (p.dragOnly) ctx.hint('要用拖曳：在它上面按住左鍵不放，移到框框上再放開。');
      });
      B.on(document, 'pointercancel', endDrag);
      B.on(wrap, 'click', function (e) { var bk = e.target.closest('.qz-bucket'); if (bk && pick && !p.dragOnly && !e.target.closest('.qz-item:not(.ok)')) put(pick, bk); });   // 框框裡已放好的卡片也算點框框
      B.on(wrap, 'keydown', function (e) { var it = e.target.closest('.qz-item'); if (it && !p.dragOnly && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); sel(it); } });
      return {
        destroy: B.destroy,
        state: function () { return T.state({ placed: placed, dragging: drag && drag.moved ? +drag.it.dataset.k : -1, over: over, picked: pick ? +pick.dataset.k : -1 }); },
        put: function (k) { var it = wrap.querySelector('.qz-item[data-k="' + k + '"]'); if (it && !placed[k]) put(it, wrap.querySelector('.qz-bucket[data-b="' + p.items[k].b + '"]')); },
        pick: function (k) { sel(wrap.querySelector('.qz-item[data-k="' + k + '"]')); }
      };
    }
    var Qs = p.questions, i = 0;
    var T2 = tasks(el, Qs.map(function (q) { return q.q; }), ctx);
    el.querySelector('.ck-tasks').hidden = true;
    el.appendChild(wrap);
    function show() {
      if (i >= Qs.length) { ctx.hint(''); ctx.pass(); return; }
      var q = Qs[i];
      wrap.innerHTML = '<div class="task now is-now"><span class="dot">' + (i + 1) + '</span><span>' + q.q + '</span></div><div class="qz-opts">' + q.options.map(function (o, k) { return '<button type="button" class="qz-opt" data-k="' + k + '">' + o + '</button>'; }).join('') + '</div>';
    }
    var lock = false;
    B.on(wrap, 'click', function (e) {
      var b = e.target.closest('.qz-opt'); if (!b || lock) return;
      var q = Qs[i];
      if (+b.dataset.k !== q.answer) { b.classList.add('no', 'is-bad'); ctx.miss(q.wrong || '再想想看。'); return; }
      lock = true;
      ctx.hint(help && q.why ? '答對了！' + q.why : ''); i++; T2.next(); B.later(function () { lock = false; show(); }, help && q.why ? 1400 : 300);
    });
    show();
    return { destroy: B.destroy, state: function () { return T2.state(); } };
  };

  /* ---------- reload：網頁卡住了 → 按 F5 ---------- */
  C.reload = function (el, p, ctx) {
    var B = bag(), key = 'sq-reload-' + ctx.mode, t0 = 0;
    try { t0 = +sessionStorage.getItem(key) || 0; } catch (e) { /* 忽略 */ }
    var nav = (performance.getEntriesByType && performance.getEntriesByType('navigation')[0]) || {};
    var T = tasks(el, [p.say || '這個網頁卡住了，一直轉圈圈。按重新整理讓它重新載入'], ctx);
    var st = { destroy: B.destroy, state: function () { return T.state(); } };
    // @show F
    if (t0 && Date.now() - t0 < 10 * 60 * 1000 && nav.type === 'reload') {
      try { sessionStorage.removeItem(key); } catch (e) { /* 忽略 */ }
      el.insertAdjacentHTML('beforeend', '<div class="passage ck-center"><b>重新整理成功，網頁正常了！</b></div>');
      B.later(function () { T.next(); ctx.pass(); }, 400);
      return st;
    }
    // @end
    try { sessionStorage.setItem(key, String(Date.now())); } catch (e) { /* 忽略 */ }
    el.insertAdjacentHTML('beforeend', '<div class="fb"><div class="fb-page ck-loading"><b>' + esc(p.tab || '班級網頁') + '</b><div class="spin"></div><p>載入中，請稍候……</p></div></div>');
    // 離開關卡或換模式時把記號清掉；重新整理（pagehide）時要留著
    var leaving = false;
    B.on(window, 'pagehide', function () { leaving = true; });
    B.add(function () { if (!leaving) { try { sessionStorage.removeItem(key); } catch (e) { /* 忽略 */ } } });
    return st;
  };

  /* ---------- zoom：網頁縮放（放大再用 Ctrl+0 還原） ---------- */
  C.zoom = function (el, p, ctx) {
    var B = bag(), base = window.devicePixelRatio, k0 = false, ctrl = false;
    var T = tasks(el, ['把網頁<b>放大</b>：按住 <kbd>Ctrl</kbd>，滑鼠滾輪往上轉', '按 <kbd>Ctrl</kbd>＋數字 <kbd>0</kbd> 變回原本大小'], ctx);
    el.insertAdjacentHTML('beforeend', '<div class="passage ck-small">這段字很小很小。看不清楚的時候，可以把網頁放大。放大之後記得變回原本大小，不然畫面會跑掉。</div>');
    function check() {
      var r = window.devicePixelRatio / base;
      if (T.cur === 0 && r >= (p.bigger || 1.2)) { T.next(); return; }
      if (T.cur === 1 && Math.abs(r - 1) < 0.02) {
        if (!k0) { ctx.miss('大小回來了，但這一關要練 Ctrl＋0。再放大一次，然後按 Ctrl＋0。'); T.cur = 0; T.paint(); return; }
        T.next(); ctx.hint(''); ctx.pass();
      }
    }
    B.on(document, 'keydown', function (e) {
      if (e.key === 'Control' || e.key === 'Meta') ctrl = true;
      if ((e.ctrlKey || e.metaKey) && (e.key === '0' || e.code === 'Digit0' || e.code === 'Numpad0')) { k0 = true; B.later(function () { k0 = false; }, 2500); B.later(check, 300); }
    });
    B.on(document, 'keyup', function (e) { if (e.key === 'Control' || e.key === 'Meta') ctrl = false; });
    B.on(window, 'blur', function () { ctrl = false; });
    B.on(window, 'resize', check);
    return { destroy: B.destroy, state: function () { return T.state({ ctrl: ctrl, ratio: window.devicePixelRatio / base }); } };
  };

  /* ---------- findWord：用 Ctrl+F 找字，回答出現幾次 ---------- */
  C.findWord = function (el, p, ctx) {
    var B = bag(), usedF = false, n = p.passage.split(p.word).length - 1;
    var T = tasks(el, ['按 <kbd>Ctrl</kbd>＋<kbd>F</kbd>，在搜尋框打「<b>' + kqw(p.word) + '</b>」', '看搜尋框旁邊的數字，回答下面的問題'], ctx);
    el.insertAdjacentHTML('beforeend', '<div class="passage ck-long">' + p.passage.split('\n').map(function (t) { return '<p>' + esc(t) + '</p>'; }).join('') + '</div>' +
      '<label class="lbl ck-ask">「' + kqw(p.word) + '」在文章裡出現幾次？<input class="field ck-num" data-ck="n" inputmode="numeric" maxlength="3" autocomplete="off"></label>');
    var inp = el.querySelector('[data-ck=n]'), tm = null;
    B.on(document, 'keydown', function (e) { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') { usedF = true; if (T.cur === 0) T.next(); } });
    B.on(inp, 'input', function () {
      var v = inp.value.replace(/\D/g, ''); if (v !== inp.value) inp.value = v;
      clearTimeout(tm); if (!v) return;
      tm = B.later(function () {
        if (!usedF) { ctx.miss('先按 Ctrl＋F 讓電腦幫你找，不要用眼睛一個一個數。'); inp.value = ''; return; }
        if (+v !== n) { ctx.miss('不對喔，再看一次搜尋框旁邊斜線後面的數字。'); inp.value = ''; return; }
        while (T.cur < 2) T.next(); inp.readOnly = true; ctx.hint(''); ctx.pass();
      }, 700);
    });
    return { destroy: B.destroy, state: function () { return T.state({ usedF: usedF }); } };
  };
})();

/* ============================================================
   A5 選取一大段（selectExtend）、F2 打字都變大寫（capsLock）＋小步驟
   ============================================================ */
(function () {
  'use strict';
  var C = window.Checkers, Guide = window.Guide = window.Guide || {};
  Guide.steps = Guide.steps || {};
  var esc = C.util.esc, norm = C.util.norm;
  function pause(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function oneTask(el, say, ctx) {
    var box = document.createElement('div');
    box.className = 'ck-tasks';
    box.innerHTML = '<div class="task now is-now"><span class="dot">1</span><span>' + say + '</span></div>';
    el.appendChild(box);
    return box;
  }

  /* ---------- A5：點開頭，按住 Shift 再點結尾 ----------
     params = { title, passage:[段落…], start:'開頭的字', end:'結尾的字' }
     判定：選到的範圍剛好是開頭到結尾（標點、空白不計），而且最後一下是 Shift＋點或 Shift＋方向鍵。 */
  C.selectExtend = function (el, p, ctx) {
    var help = ctx.mode === 'practice' || ctx.mode === 'learn';
    var say = '點「' + esc(p.start) + '」前面，按住 <kbd>Shift</kbd> 點「' + esc(p.end) + '」後面，整段選起來';
    oneTask(el, say, ctx);
    var wrap = document.createElement('div');
    var mark = function (t) {
      var h = esc(t);
      if (help) [p.start, p.end].forEach(function (w) { h = h.replace(esc(w), '<mark>' + esc(w) + '</mark>'); });
      return h;
    };
    wrap.innerHTML = '<div class="lbl">' + esc(p.title) + '</div>' +
      '<div class="passage" data-ck="passage" contenteditable="true" spellcheck="false" style="height:min(330px,calc(100vh - 340px));min-height:200px;overflow-y:auto;margin-top:4px;outline:0;cursor:text">' +
      p.passage.map(function (t) { return '<p style="margin:0 0 .5em">' + mark(t) + '</p>'; }).join('') + '</div>';
    el.appendChild(wrap);
    var box = wrap.querySelector('[data-ck=passage]');
    var all = box.textContent, s = all.indexOf(p.start), e = all.indexOf(p.end) + p.end.length;
    var cur = 0, dead = false, how = '', offs = [];
    function on(t, n, f) { t.addEventListener(n, f); offs.push(function () { t.removeEventListener(n, f); }); }
    ['beforeinput', 'paste', 'cut', 'drop', 'dragstart'].forEach(function (n) { on(box, n, function (ev) { ev.preventDefault(); }); });
    function offset(node, off) { var r = document.createRange(); r.selectNodeContents(box); r.setEnd(node, off); return r.toString().length; }
    function range() {
      var sel = window.getSelection();
      if (!sel || !sel.rangeCount || !box.contains(sel.anchorNode) || !box.contains(sel.focusNode)) return null;
      var r = sel.getRangeAt(0);
      return { a: offset(r.startContainer, r.startOffset), b: offset(r.endContainer, r.endOffset) };
    }
    function exact(r) { return !!r && r.b > r.a && norm(all.slice(r.a, r.b)) === norm(all.slice(s, e)) && Math.abs(r.a - s) <= 2; }
    function atStart() { var r = range(); return !!r && r.a === r.b && Math.abs(r.a - s) <= 1; }
    function check(fromMouse) {
      if (dead || cur) return;
      var r = range(); if (!r) return;
      if (r.a === r.b) {
        if (fromMouse && !atStart() && how === 'mouse') ctx.hint('要從「' + esc(p.start) + '」的最前面開始，在那裡點一下。');
        else if (fromMouse) ctx.hint('');
        return;
      }
      if (exact(r)) {
        if (how === 'shiftclick' || how === 'keys') { cur = 1; ctx.hint(''); if (ctx.split) ctx.split(0, say); ctx.pass(); return; }
        if (fromMouse) ctx.miss('拖曳也選得到，但這一關要練 Shift。先在開頭點一下，再按住 <kbd>Shift</kbd> 點結尾。');
        return;
      }
      if (!fromMouse) return;
      if (how !== 'shiftclick') ctx.miss('不用拖曳。在開頭點一下，再按住 <kbd>Shift</kbd> 點結尾。');
      else if (r.a > s + 1) ctx.miss('開頭不對，少選了前面的字。先在「' + esc(p.start) + '」前面點一下。');
      else if (r.a < s - 2) ctx.miss('開頭不對，多選了前面的字。先在「' + esc(p.start) + '」前面點一下。');
      else if (r.b < e - 1) ctx.miss('結尾還不到。按住 <kbd>Shift</kbd>，點「' + esc(p.end) + '」的後面。');
      else ctx.miss('選超過了。按住 <kbd>Shift</kbd>，改點「' + esc(p.end) + '」的後面。');
    }
    on(box, 'mousedown', function (ev) { if (ev.button === 0) how = ev.shiftKey ? 'shiftclick' : 'mouse'; });
    on(document, 'mouseup', function () { setTimeout(function () { check(true); }, 30); });
    on(box, 'keydown', function (ev) {
      if (ev.shiftKey && /^(Arrow|Home|End|Page)/.test(ev.key)) how = 'keys';
      else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'a') how = 'all';
    });
    on(box, 'keyup', function () { setTimeout(function () { check(false); }, 20); });
    function pos(i, tail) {   // 第 i 個字前面的位置；tail＝算在前一段的最後面（結尾用）
      var w = document.createTreeWalker(box, NodeFilter.SHOW_TEXT), n, acc = 0;
      while ((n = w.nextNode())) { if (i < acc + n.nodeValue.length || (tail && i === acc + n.nodeValue.length)) return { node: n, off: i - acc }; acc += n.nodeValue.length; }
      return null;
    }
    function caretRect(i, tail) {
      var at = pos(i, tail); if (!at) return null;
      var r = document.createRange(), back = at.off > 0 && at.off === at.node.nodeValue.length;
      r.setStart(at.node, back ? at.off - 1 : at.off); r.setEnd(at.node, back ? at.off : Math.min(at.node.nodeValue.length, at.off + 1));
      var c = r.getClientRects()[0]; if (!c) return null;
      return { left: back ? c.right - 2 : c.left, top: c.top, width: 3, height: c.height };
    }
    function visible() { var r = caretRect(e, true), b = box.getBoundingClientRect(); return !!r && r.top >= b.top - 2 && r.top + r.height <= b.bottom + 2; }
    return {
      destroy: function () { dead = true; offs.forEach(function (f) { f(); }); },
      state: function () { return { cur: cur, total: 1, tasks: [say], done: cur >= 1 }; },
      box: box, atStart: atStart, visible: visible,
      started: function () { var r = range(); return !!r && r.b > r.a && Math.abs(r.a - s) <= 1; },
      startRect: function () { return caretRect(s); },
      endRect: function () { return caretRect(e, true); },
      // 示範用
      demoStart: function () { box.focus({ preventScroll: true }); var a = pos(s); window.getSelection().collapse(a.node, a.off); },
      demoScroll: function () { var r = caretRect(e, true), b = box.getBoundingClientRect(); box.scrollTop += r.top - b.top - b.height * 0.6; },
      demoExtend: function () { var z = pos(e, true); window.getSelection().extend(z.node, z.off); how = 'shiftclick'; check(true); }
    };
  };

  Guide.steps.selectExtend = function (el, p, api) {
    var H = api.handle, T = function () { return api.state().cur >= 1; };
    return [
      {
        say: '在「' + esc(p.start) + '」的最前面，點一下', short: '點開頭',
        why: '點一下就好，不要拖。會看到一條閃爍的直線。',
        done: function () { return T() || H.atStart() || H.started(); },
        ghost: function (g) { g.frame(H.startRect); return g.move(H.startRect, { cursor: 'ibeam', at: 'center' }).then(function () { return g.click(); }); },
        apply: function () { H.demoStart(); return pause(300); }
      },
      {
        say: '往下捲，看到「' + esc(p.end) + '」', short: '往下捲',
        why: '把滑鼠放在文章上，再捲動。',
        done: function () { return T() || (H.visible() && (H.atStart() || H.started())); },
        ghost: function (g) { g.frame(H.box); return g.move(H.box, { cursor: 'arrow', at: [0.5, 0.6] }).then(function () { return g.wheel({ label: '往下捲' }); }); },
        apply: function () { H.demoScroll(); return pause(500); }
      },
      {
        say: '按住 <kbd>Shift</kbd>，點「' + esc(p.end) + '」的後面', short: 'Shift 點結尾',
        why: '中間的字會一次全部變藍色。',
        back: '開頭不見了。回到開頭再點一下。',
        done: T,
        ghost: function (g) { g.frame(H.endRect); return g.shiftClick(H.endRect, { cursor: 'ibeam', at: 'center' }); },
        apply: function () { H.demoExtend(); return pause(400); }
      }
    ];
  };

  /* ---------- F2：打字都變大寫 ----------
     params = { word:'要打的小寫單字', before:'剛剛打出來的大寫' }
     模擬的 Caps Lock 一開始是開的，打字框裡的英文大小寫由它決定（開著時按 Shift 反而變小寫，和 Windows 一樣）。
     按 Caps Lock 鍵切換。讀得到真的鍵盤燈還亮著時（原本沒開、被學生按開了），最後請學生再按一次關掉。 */
  var CAP_SVG = function () {
    return '<svg viewBox="0 0 250 100" width="250" height="100" role="img" aria-label="範例圖：鍵盤上的 Caps Lock 鍵和指示燈">' +
      '<rect x="4" y="4" width="242" height="92" rx="10" fill="#E3E8F0" stroke="#94A3B8"/>' +
      '<rect x="16" y="14" width="44" height="30" rx="5" fill="#FFF8EC" stroke="#94A3B8"/><text x="38" y="34" font-size="16" text-anchor="middle" fill="#1e293b">Tab</text>' +
      '<rect x="16" y="50" width="96" height="34" rx="5" fill="#FFF8EC" stroke="#C46A00" stroke-width="4"/><text x="22" y="72" font-size="16" fill="#1e293b">Caps Lock</text>' +
      '<circle cx="105" cy="57" r="4" fill="#22C55E"/>' +
      '<rect x="118" y="50" width="34" height="34" rx="5" fill="#FFF8EC" stroke="#94A3B8"/><text x="135" y="73" font-size="16" text-anchor="middle" fill="#1e293b">A</text>' +
      '<rect x="158" y="50" width="34" height="34" rx="5" fill="#FFF8EC" stroke="#94A3B8"/><text x="175" y="73" font-size="16" text-anchor="middle" fill="#1e293b">S</text>' +
      '<text x="140" y="32" font-size="16" fill="#1e293b">亮燈＝開著</text></svg>';
  };
  C.capsLock = function (el, p, ctx) {
    var say = '打出小寫的「' + esc(p.word) + '」';
    oneTask(el, say, ctx);
    var wrap = document.createElement('div');
    wrap.innerHTML = '<div class="lbl" style="margin-top:0">剛剛打「' + esc(p.word) + '」，出來的是 <b style="font-size:1.3em;letter-spacing:.1em;color:#B45309">' + esc(p.before) + '</b></div>' +
      '<label class="lbl">再打一次<input class="field ck-big" data-ck="in" autocomplete="off" autocapitalize="off" spellcheck="false" lang="en" maxlength="20"></label>' +
      '<div data-ck="led" role="status" style="margin:12px 0;padding:6px 14px;border-radius:10px;font-weight:700;text-align:center"></div>' +
      '<div style="text-align:center"><div style="font-size:16px;font-weight:700">範例圖：你的鍵盤</div>' + CAP_SVG() + '</div>';
    el.appendChild(wrap);
    var inp = wrap.querySelector('[data-ck=in]'), led = wrap.querySelector('[data-ck=led]');
    var caps = true, real = null, sync = false, cur = 0, dead = false, offs = [], timer = 0;
    function on(t, n, f, c) { t.addEventListener(n, f, c); offs.push(function () { t.removeEventListener(n, f, c); }); }
    function paint() {
      led.textContent = (caps ? 'Caps Lock：開著（打出大寫）' : 'Caps Lock：關了') + (real === true && !caps ? '　鍵盤的燈亮著，離開前按一下 CapsLock 關掉' : '');
      led.style.background = caps ? '#FFE9B8' : '#E0F7F3';
      led.style.border = '2px solid ' + (caps ? '#C46A00' : '#0F766E');
      led.style.color = '#1e293b';
    }
    function readReal(e) { if (e.getModifierState) { real = e.getModifierState('CapsLock'); paint(); } }
    function win() { cur = 1; sync = false; inp.readOnly = true; ctx.hint(''); if (ctx.split) ctx.split(0, say); ctx.pass(); }
    function check() {
      if (dead || cur) return;
      var v = inp.value;
      if (!v) return;
      if (v === p.word) {
        if (caps) { ctx.miss('字是小寫了，可是 Caps Lock 還開著。按一下 <kbd>CapsLock</kbd> 關掉。'); return; }
        if (real === true) { sync = true; ctx.hint('打對了！你鍵盤上的 Caps Lock 燈現在亮著，再按一下 <kbd>CapsLock</kbd> 關掉。'); return; }
        win(); return;
      }
      if (p.word.indexOf(v.toLowerCase()) !== 0) ctx.miss('打錯字了，刪掉再打「' + esc(p.word) + '」。');
      else if (v !== v.toLowerCase()) ctx.miss(caps ? '出來還是大寫。先按一下 <kbd>CapsLock</kbd> 關掉。' : '有大寫的字母。刪掉，不要按 Shift。');
    }
    function later() { clearTimeout(timer); timer = setTimeout(check, 30); }
    on(document, 'keydown', function (e) {
      if (e.key === 'CapsLock' || e.code === 'CapsLock') {
        if (e.repeat || cur) return;
        if (sync) return;   // 只是把真的鍵盤燈關掉，模擬的維持關閉
        caps = !caps; paint(); ctx.hint(''); later();
        return;
      }
      if (e.code && /^Key[A-Z]$/.test(e.code)) readReal(e);
    }, true);
    on(document, 'keyup', function (e) {
      if (e.key !== 'CapsLock' && e.code !== 'CapsLock') return;
      if (sync) { real = false; paint(); win(); } else readReal(e);
    }, true);
    on(document, 'mousedown', function (e) { if (e.getModifierState && e.getModifierState('CapsLock')) real = true; }, true);
    on(inp, 'keydown', function (e) {
      if (e.ctrlKey || e.metaKey || e.altKey || inp.readOnly) return;
      if (e.isComposing || e.keyCode === 229) { ctx.hint('現在是中文輸入。按一下 Shift 換成英文。'); return; }
      if (!/^[a-z]$/i.test(e.key)) return;
      e.preventDefault();
      var ch = caps !== e.shiftKey ? e.key.toUpperCase() : e.key.toLowerCase();
      var a = inp.selectionStart, b = inp.selectionEnd;
      if (inp.value.length - (b - a) < inp.maxLength) { inp.setRangeText(ch, a, b, 'end'); later(); }
    });
    on(inp, 'input', later);
    ['paste', 'drop'].forEach(function (n) { on(inp, n, function (e) { e.preventDefault(); ctx.hint('這一關要自己打字。'); }); });
    paint();
    return {
      destroy: function () {
        dead = true; clearTimeout(timer); offs.forEach(function (f) { f(); });
        if (real === true && window.KQ && KQ.toast) KQ.toast('你鍵盤的 Caps Lock 燈還亮著，按一下 CapsLock 關掉。');
      },
      state: function () { return { cur: cur, total: 1, tasks: [say], done: cur >= 1, caps: caps, sync: sync, real: real }; },
      input: inp, led: led,
      // 示範用
      demoCaps: function () { caps = false; paint(); },
      demoType: function () { inp.value = p.word; check(); }
    };
  };

  Guide.steps.capsLock = function (el, p, api) {
    var H = api.handle, st = function () { return api.state(); };
    var T = function () { return st().cur >= 1; };
    return [
      {
        say: '按一下 <kbd>CapsLock</kbd>，把大寫鎖定關掉', short: '關掉 Caps Lock',
        why: 'Caps Lock 在鍵盤左邊。開著的時候，打英文都是大寫。',
        back: 'Caps Lock 又開了，再按一下。',
        done: function () { return T() || !st().caps; },
        ghost: function (g) { return g.keys(['CapsLock'], { near: H.led }); },
        apply: function () { H.demoCaps(); return pause(500); }
      },
      {
        say: '點一下「再打一次」的框框', short: '點框框',
        done: function () { return T() || st().sync || document.activeElement === H.input || H.input.value === p.word; },
        ghost: function (g) { g.frame(H.input); return g.move(H.input).then(function () { return g.click(); }); },
        apply: function () { H.input.focus({ preventScroll: true }); return pause(200); }
      },
      {
        say: '打「' + esc(p.word) + '」', short: '打小寫',
        back: '游標不在框框裡了，先點一下框框。',
        done: function () { return T() || st().sync; },
        ghost: function (g) { g.frame(H.input); return g.wait(1500); },
        apply: function () { H.demoType(); return pause(400); }
      },
      {
        say: '你鍵盤的燈還亮著，再按一下 <kbd>CapsLock</kbd>', short: '關掉鍵盤燈',
        fallback: true, practiceOnly: true,
        done: function () { return !st().sync; },
        ghost: function (g) { return g.keys(['CapsLock'], { near: H.led }); },
        apply: function () { return Promise.resolve(); }
      }
    ];
  };
})();
