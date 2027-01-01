/* ============================================================
   電腦快手｜D4 把圖貼進影片（clipPaste）、D5 圖和字幕對齊（clipAlign）、
   C91 做一支動物影片（animalClip）（規格 §9.8）｜made by 資訊老師黃博胤
   一個模擬 Chrome：「我的影片」分頁（canvasim.js）＋「圖片搜尋」分頁。
   剪輯器怎麼反應全部讀 CanvaSim.CFG；這裡只管題目、搜圖和判定分段。
   照片在 levels/D4…/assets/（出處見 D4/assets/credits.html）。
   ============================================================ */
(function () {
  'use strict';
  var C = window.Checkers = window.Checkers || {}, Guide = window.Guide = window.Guide || {};
  Guide.steps = Guide.steps || {};
  function esc(s) { return window.ChromeSim.esc(s); }
  function pause(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function root() { return (window.KQ && KQ.root) || '../'; }
  function fav(color) { return '<svg width="16" height="16" viewBox="0 0 16 16"><rect width="16" height="16" rx="3" fill="' + color + '"/></svg>'; }

  /* ---------- 題庫：一句字幕配一張照片 ---------- */
  var PHOTOS = {
    o1: { f: '章魚_1', w: 960, h: 640, t: '躲在礁石間的章魚', k: ['章魚'] },
    o2: { f: '章魚_2', w: 960, h: 721, t: '舉著大螯的螃蟹', k: ['螃蟹'] },
    o3: { f: '章魚_3', w: 960, h: 640, t: '海裡游泳的鯊魚', k: ['鯊魚'] },
    p1: { f: '貓熊_1', w: 960, h: 720, t: '正在啃竹子的大貓熊', k: ['貓熊', '熊貓', '竹子'] },
    p2: { f: '貓熊_2', w: 960, h: 640, t: '爬到樹上的大貓熊', k: ['貓熊', '熊貓', '爬樹', '樹'] },
    p3: { f: '貓熊_3', w: 960, h: 720, t: '睡在一起的貓熊寶寶', k: ['貓熊', '熊貓', '寶寶'] }
  };
  var TOPICS = {
    章魚: [['o1', '章魚躲在石縫裡'], ['o2', '章魚愛抓螃蟹吃'], ['o3', '章魚最怕大鯊魚']],
    貓熊: [['p1', '貓熊最愛啃竹子'], ['p2', '貓熊會爬到樹上'], ['p3', '貓熊寶寶很小隻']]
  };
  // 搜尋結果裡的干擾圖：沿用 D2 的小貓、企鵝
  var OTHER = [['小貓', 1], ['企鵝', 2], ['小貓', 4], ['企鵝', 5], ['小貓', 9], ['企鵝', 8], ['小貓', 12], ['企鵝', 11]];
  function info(id) {
    if (PHOTOS[id]) {
      var p = PHOTOS[id], dir = root() + 'D4/assets/';
      return { id: id, tag: id, t: p.t, w: p.w, h: p.h, src: dir + encodeURIComponent(p.f) + '.jpg', small: dir + encodeURIComponent(p.f) + '_s.jpg' };
    }
    var a = id.split(':'), list = (window.KQ_PHOTOS || {})[a[0]] || [], q = list.filter(function (x) { return x.n === +a[1]; })[0] || {};
    var base = root() + 'D2/assets/' + encodeURIComponent(a[0]) + '_' + a[1];
    return { id: id, tag: 'x', t: q.t || a[0], w: 960, h: Math.round(960 * (q.r || 0.7)), src: base + '.jpg', small: base + '_s.jpg' };
  }
  // 關鍵字 → 照片。一張也沒對到就回空陣列
  function search(text) {
    var hit = Object.keys(PHOTOS).map(function (id) {
      return { id: id, n: PHOTOS[id].k.filter(function (k) { return text.indexOf(k) >= 0; }).length };
    }).filter(function (x) { return x.n; }).sort(function (a, b) { return b.n - a.n; }).map(function (x) { return x.id; });
    var other = OTHER.map(function (o) { return o[0] + ':' + o[1]; });
    if (!hit.length) return /貓|企鵝/.test(text) ? other : [];
    return hit.concat(other.slice(0, 9 - hit.length));
  }

  var IMG_MENU = [{ label: '在新分頁中開啟圖片' }, { label: '另存圖片...' }, { label: '複製圖片' }, { label: '複製圖片網址' }, { label: '使用 Google 智慧鏡頭搜尋這張圖片', icon: 'lens' }, '-', { label: '檢查' }];
  var CSS = '.cs{font:16px/1.6 "Microsoft JhengHei",sans-serif;color:#202124;background:#fff;min-height:100%;user-select:none;padding:18px 28px}' +
    '.cs form{display:flex;align-items:center;gap:16px;margin:0 0 16px}.cs form b{font-size:22px;color:#1d4e89;white-space:nowrap}' +
    '.cs input{width:460px;max-width:60%;height:44px;border:1px solid #dadce0;border-radius:22px;padding:0 20px;font:16px "Microsoft JhengHei",sans-serif;box-shadow:0 2px 8px rgba(31,31,31,.1);outline:0}' +
    '.cs .go{height:40px;padding:0 20px;border:0;border-radius:20px;background:#336ef3;color:#fff;font:700 15px "Microsoft JhengHei",sans-serif;cursor:pointer}' +
    '.cs .grid{display:flex;flex-wrap:wrap;gap:14px}.cs figure{margin:0;width:232px}.cs figure img{display:block;width:232px;height:164px;object-fit:cover;border-radius:14px;cursor:pointer}' +
    '.cs figcaption{font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.cs .none{color:#475063}';

  /* ---------- 兩個分頁的模擬視窗 ---------- */
  // o = { list:右側任務, state:剪輯器起始內容, start:'video'|'search', q:一開始就搜好的字, onEditor(事件,資料) }
  function stage(el, ctx, o) {
    var box = document.createElement('div');
    box.className = 'sim';
    box.style.cssText = 'display:flex;flex-direction:column;width:100%;height:100%;min-height:420px';
    if (ctx.mode === 'race') box.innerHTML = '<div class="ck-tasks" style="padding:0 12px">' + o.list.map(function (t, k) { return '<div class="task" data-k="' + k + '"><span class="dot">' + (k + 1) + '</span><span>' + esc(t) + '</span></div>'; }).join('') + '</div>';
    var area = document.createElement('div'); area.style.cssText = 'flex:1;min-height:0;position:relative';
    box.appendChild(area); el.appendChild(box);
    var S = { box: box, clip: null, tab: o.start || 'video', q: '', dead: false, finished: false };
    var win = S.win = window.ChromeSim.create(area, { on: function (ev, d) {
      if (S.dead) return;
      if (ev === 'tab') S.show(d);
      else if (ev === 'omnibox' && S.tab === 'search') S.search(d);
      else if (ev === 'tabclose' || ev === 'unused' || ev === 'omnibox' || ev === 'reload') ctx.hint('這一關用不到這個。');
    } });
    win.setNav(false, false);
    win.page.innerHTML = '<style>' + CSS + '</style><div class="cs"><form><b>圖片搜尋</b><input data-kq="box" aria-label="搜尋" autocomplete="off" spellcheck="false"><button type="submit" class="go" data-kq="go">搜尋</button></form><div class="grid"></div></div>';
    var page = win.page.querySelector('.cs'), input = page.querySelector('input'), grid = page.querySelector('.grid');
    var host = document.createElement('div');
    host.style.cssText = 'position:absolute;inset:0;z-index:1';
    win.view.appendChild(host);
    var ed = S.ed = window.CanvaSim.create(host, o.state, {
      clipboard: function () {
        if (!S.clip) ctx.hint('還沒有複製到圖片。到「圖片搜尋」在圖上按右鍵，選「複製圖片」。');
        return S.clip && S.clip.type === 'image' ? S.clip : null;
      },
      on: function (ev, d) {
        if (S.dead || S.finished) return;
        if (ev === 'unused') return ctx.hint('這裡用不到這個。');
        o.onEditor(ev, d);
      }
    });
    S.show = function (id) {
      S.tab = id;
      win.setTabs([{ id: 'video', title: '我的影片 - 影片編輯器', icon: fav('#7d2ae8') }, { id: 'search', title: '圖片搜尋', icon: fav('#1d4e89') }], id);
      host.style.display = id === 'video' ? '' : 'none';
      win.page.style.visibility = id === 'video' ? 'hidden' : '';
      win.setURL(id === 'video' ? 'design.video-studio.example/edit' : 'search.example/images' + (S.q ? '?q=' + S.q : ''));
      win.closeMenu();
      if (id === 'video') ed.render();
    };
    S.search = function (text) {
      text = String(text).trim();
      if (!text) return;
      S.q = text; input.value = text;
      var ids = search(text);
      grid.innerHTML = ids.length ? ids.map(function (id, k) {
        var p = info(id);
        return '<figure><img data-kq="pic' + k + '" data-id="' + id + '" src="' + p.small + '" alt="' + esc(p.t) + '"><figcaption>' + esc(p.t) + '</figcaption></figure>';
      }).join('') : '<p class="none">找不到和「' + esc(text) + '」相符的圖片。從字幕裡挑一個動物或東西的名字試試看。</p>';
      win.page.scrollTop = 0;
      S.show('search');
    };
    page.querySelector('form').addEventListener('submit', function (e) { e.preventDefault(); ctx.hint(''); S.search(input.value); });
    win.page.addEventListener('contextmenu', function (e) {
      if (e.target.matches('input')) return;
      e.preventDefault();
      var img = e.target.closest('img');
      if (!img) return ctx.hint('要在圖片上面按右鍵。');
      var f = win.frame.getBoundingClientRect(), p = info(img.getAttribute('data-id'));
      win.menu(IMG_MENU, e.clientX - f.left, e.clientY - f.top, function (it) {
        if (it.label === '複製圖片') { S.clip = { type: 'image', src: p.src, w: p.w, h: p.h, tag: p.tag }; ctx.hint(''); if (o.onCopy) o.onCopy(p); }
        else if (it.label === '複製圖片網址') { S.clip = { type: 'url' }; ctx.miss('那只是一串網址。再按一次右鍵，選「複製圖片」。'); }
        else ctx.hint('要選的是「複製圖片」。');
      }, { id: p.id });
    });
    if (o.q) S.search(o.q);
    S.show(o.start || 'video');
    S.paint = function (cur) { [].forEach.call(box.querySelectorAll('.task'), function (d, k) { d.classList.toggle('done', k < cur); d.classList.toggle('now', k === cur); d.classList.toggle('is-now', k === cur); }); };
    S.destroy = function () { S.dead = true; ed.destroy(); win.destroy(); box.remove(); };
    return S;
  }
  function subs(pairs) { return pairs.map(function (a, i) { return { id: 's' + (i + 1), tag: a[0], text: a[1], start: i * 5, dur: 5 }; }); }
  function handle(S, list, get, extra) {
    var h = { wide: true, win: S.win, editor: S.ed, stage: S, destroy: S.destroy, ready: function () { return true; },
      state: function () { return { cur: get(), total: list.length, tasks: list, done: get() >= list.length }; },
      locate: function (t) { var n = S.win.find(t); return n && n.getClientRects().length ? n : null; } };
    for (var k in extra) h[k] = extra[k];
    return h;
  }
  // 前進到最後一個成立的條件（只看結果，順序不同也可以）
  function stepper(S, ctx, list, names) {
    var cur = 0;
    S.paint(0);
    var f = function (conds) {
      while (!S.finished && cur < conds.length && conds[cur]) {
        var i = cur++; S.paint(cur); if (ctx.split) ctx.split(i, (names || list)[i]); ctx.hint('');
        if (cur >= list.length) { S.finished = true; ctx.pass(); }
      }
    };
    f.cur = function () { return cur; };
    return f;
  }

  /* ---------- D4 把圖貼進影片 ----------
     params = { topic:'章魚', n:第幾句(0 起), start:'search'|'video', q:一開始搜好的字, tasks:[複製, 貼上] } */
  C.clipPaste = function (el, p, ctx) {
    var pair = TOPICS[p.topic][p.n || 0], list = p.tasks, S, step;
    var copied = false;
    function check() {
      var pasted = S.ed.state().images.some(function (m) { return m.tag === pair[0]; });
      step([copied || pasted, pasted]);
    }
    S = stage(el, ctx, {
      list: list, state: { title: p.topic + '影片', panel: 'upload', uploads: [], subtitles: subs([pair]), images: [], playhead: 0 }, start: p.start, q: p.q,
      onCopy: function (ph) {
        if (ph.tag !== pair[0]) return ctx.miss('字幕是「' + esc(pair[1]) + '」，這張圖講的不是它。換一張。');
        copied = true; check();
      },
      onEditor: function (ev, d) {
        if (ev === 'paste' && d.tag !== pair[0]) ctx.miss('這張圖和字幕講的不一樣。按 Ctrl＋Z 拿掉，再去複製對的圖。');
        check();
      }
    });
    step = stepper(S, ctx, list);
    return handle(S, list, step.cur, {
      target: pair, copied: function () { return !!S.clip && S.clip.tag === pair[0]; },
      demo: {
        copy: function () { var ph = info(pair[0]); S.clip = { type: 'image', src: ph.src, w: ph.w, h: ph.h, tag: ph.tag }; S.win.closeMenu(); copied = true; check(); },
        menu: function () {
          var img = S.win.page.querySelector('img[data-id="' + pair[0] + '"]'); if (!img) return;
          var r = img.getBoundingClientRect();
          img.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }));
        },
        video: function () { S.show('video'); },
        paste: function () { S.ed.paste(S.clip); }
      }
    });
  };

  Guide.steps.clipPaste = function (el, p, api) {
    var H = api.handle, st = function () { return api.state(); }, S = H.stage, id = H.target[0];
    var img = function () { return S.win.page.querySelector('img[data-id="' + id + '"]'); };
    var done = function () { return st().done; };
    function click(at, right) { return function (g) { g.frame(at); return g.move(at, { cursor: 'arrow' }).then(function () { return right ? g.rightClick() : g.click(); }); }; }
    return [
      { say: '在符合字幕的圖片上按右鍵', short: '按右鍵', why: '先看字幕在講什麼，再挑圖。',
        done: function () { return done() || H.copied() || !!(S.win.menuInfo() || {}).id; }, ghost: click(img, true), apply: function () { H.demo.menu(); return pause(500); } },
      { say: '點「複製圖片」', short: '複製圖片', why: '畫面沒有變化，但電腦記住了這張圖。', back: '選單關掉了，在圖片上再按一次右鍵。',
        done: function () { return done() || H.copied(); }, ghost: click(function () { return H.locate('ctx:複製圖片'); }), apply: function () { H.demo.copy(); return pause(500); } },
      { say: '點上面的「我的影片」分頁', short: '切到影片',
        done: function () { return done() || (H.copied() && S.tab === 'video'); }, ghost: click(function () { return H.locate('tab:video'); }), apply: function () { H.demo.video(); return pause(600); } },
      { say: '按住 <kbd>Ctrl</kbd>，再按 <kbd>V</kbd>', short: '貼上', why: '圖會貼在播放線的位置。',
        done: done,
        ghost: function (g) { var at = function () { return S.ed.find('[data-ui="畫布"]'); }; g.frame(at); return g.keys(['Ctrl', 'V'], { near: at }); },
        apply: function () { H.demo.paste(); return pause(600); } }
    ];
  };

  /* ---------- D5 圖和字幕對齊 ----------
     params = { topic:'章魚', tasks:[拉長, 移動, 不蓋字幕] }。兩句字幕、兩張圖已經貼好但沒放好 */
  C.clipAlign = function (el, p, ctx) {
    var pairs = TOPICS[p.topic].slice(0, 2), list = p.tasks, S, step;
    var R = window.CanvaSim.RULE;
    function img(i, start, dur, y) {
      var ph = info(pairs[i][0]), w = 1080, h = Math.round(w * ph.h / ph.w);
      return { id: i ? 'b' : 'a', src: ph.src, tag: ph.tag, start: start, dur: dur, x: 0, y: y == null ? Math.round((1920 - h) / 2) : y, w: w, h: h, row: 0 };
    }
    var bad = img(1, 7, 5, 0);
    bad.y = 1920 - bad.h;   // 貼在最下面，蓋住字幕
    function one(id) { return S.ed.state().images.filter(function (m) { return m.id === id; })[0]; }
    function aligned(id, n) {
      var m = one(id), c = S.ed.state().subtitles.filter(function (x) { return x.id === 's' + n; })[0];
      return !!m && !!c && Math.abs(m.start - c.start) <= R.timeTol + 1e-6 && Math.abs(m.start + m.dur - c.start - c.dur) <= R.timeTol + 1e-6;
    }
    function clear() { var m = one('b'); return !!m && !(m.y + m.h > R.subTop && m.y < 1800) && m.y + m.h > 400; }
    function check() { step([aligned('a', 1), aligned('b', 2), clear()]); }
    S = stage(el, ctx, {
      list: list, state: { title: p.topic + '影片', panel: 'upload', uploads: [], subtitles: subs(pairs), images: [img(0, 0, 3), bad], playhead: 0 }, start: 'video',
      onEditor: function (ev) {
        if (ev === 'delete') ctx.miss('圖被刪掉了。按 Ctrl＋Z 拿回來。');
        if (ev === 'change') check();
      }
    });
    step = stepper(S, ctx, list);
    return handle(S, list, step.cur, {
      aligned: aligned, clear: clear,
      shown: function () { var m = one('b'), t = S.ed.state().playhead; return !!m && t >= m.start && t < m.start + m.dur; },
      demo: {
        set: function (id, patch) { var s = S.ed.state(); s.images.forEach(function (m) { if (m.id === id) for (var k in patch) m[k] = patch[k]; }); S.ed.render(s); check(); },
        seek: function (t) { S.ed.seek(t); }
      }
    });
  };

  Guide.steps.clipAlign = function (el, p, api) {
    var H = api.handle, st = function () { return api.state(); }, S = H.stage, PX = window.CanvaSim.PX;
    var find = function (sel) { return S.ed.find(sel); };
    var rect = function (sel) { var n = find(sel); return n && n.getBoundingClientRect(); };
    var point = function (x, y) { return { left: x - 3, top: y - 8, width: 6, height: 16 }; };
    function drag(from, to) { return function (g) { g.frame(from); return g.drag(from, to); }; }
    var done = function () { return st().done; };
    var handleA = function () { return find('[data-trim="r"][data-id="a"]'); };
    var endOne = function () { var r = rect('[data-clip="s1"]'), h = rect('[data-trim="r"][data-id="a"]'); return r && h && point(r.right, h.top + h.height / 2); };
    var clipB = function () { return find('[data-clip="b"]'); };
    var toTwo = function () { var r = rect('[data-clip="s2"]'), b = rect('[data-clip="b"]'); return r && b && point(r.left + b.width / 2, b.top + b.height / 2); };
    var ruler = function () { var r = rect('[data-clip="s2"]'); return r && point(r.left + PX, r.top - 26); };
    var pic = function () { return find('[data-img="b"]'); };
    var mid = function () { var r = rect('[data-ui="畫布"]'); return r && point(r.left + r.width / 2, r.top + r.height / 2); };
    var two = function () { return H.aligned('b', 2); };
    return [
      { say: '把第一張圖右邊的白色把手往右拖，對齊第一句的結尾', short: '拉長第一張', why: '圖要和那一句字幕一樣長。',
        done: function () { return done() || H.aligned('a', 1); }, ghost: drag(handleA, endOne), apply: function () { H.demo.set('a', { start: 0, dur: 5 }); return pause(600); } },
      { say: '把第二張圖往左拖，對齊第二句的開頭', short: '移動第二張', why: '靠近時會自己吸過去。',
        done: function () { return done() || two(); }, ghost: drag(clipB, toTwo), apply: function () { H.demo.set('b', { start: 5 }); return pause(600); } },
      { say: '點一下第二句上面的時間刻度', short: '看第二句', why: '播放線移過去，畫面才看得到第二張圖。',
        done: function () { return done() || H.shown(); },
        ghost: function (g) { g.frame(ruler); return g.move(ruler, { cursor: 'arrow' }).then(function () { return g.click(); }); },
        apply: function () { H.demo.seek(6); return pause(500); } },
      { say: '把畫面上的圖往上拖，不要蓋住字幕', short: '露出字幕',
        done: done, ghost: drag(pic, mid), apply: function () { var m = S.ed.state().images.filter(function (x) { return x.id === 'b'; })[0]; H.demo.set('b', { y: Math.round((1920 - m.h) / 2) }); return pause(600); } }
    ];
  };

  /* ---------- C91 做一支動物影片 ----------
     params = { topics:['章魚','貓熊'], splitNames:[5 段], seed?:固定題目（測試用） } */
  C.animalClip = function (el, p, ctx) {
    var seed = p.seed != null ? +p.seed : Math.floor(Math.random() * 4294967296);
    function rand() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
    var topics = p.topics || Object.keys(TOPICS), topic = topics[Math.floor(rand() * topics.length)];
    var pool = TOPICS[topic].slice(), pairs = [];
    while (pool.length) pairs.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
    var list = ['放好第一張圖', '放好第二張圖', '放好第三張圖', '每張圖和字幕對齊', '按播放，從頭看一遍'];
    var names = p.splitNames || ['第一張', '第二張', '第三張', '對齊', '播放'];
    var S, step, watched = false;
    function has(tag) { return S.ed.state().images.some(function (m) { return m.tag === tag; }); }
    function captions() { if (ctx.captions) ctx.captions(pairs.map(function (a) { return { text: a[1], done: has(a[0]) }; })); }
    function check() {
      var n = pairs.filter(function (a) { return has(a[0]); }).length, j = S.ed.judge();
      step([n >= 1, n >= 2, n >= 3, j.ok, j.ok && watched]);
      captions();
    }
    function why(j) {
      var bad = j.items.filter(function (i) { return !i.ok; })[0];
      return bad ? '第 ' + bad.id.slice(1) + ' 句：' + bad.say : '';
    }
    S = stage(el, ctx, {
      list: list, state: { title: topic + '影片', panel: 'upload', uploads: [], subtitles: subs(pairs), images: [], playhead: 0 }, start: 'video',
      onEditor: function (ev, d) {
        watched = false;
        if (ev === 'paste' && !pairs.some(function (a) { return a[0] === d.tag; })) ctx.miss('這張圖和三句字幕都不一樣。按 Ctrl＋Z 拿掉。');
        if (ev === 'played') {
          var j = S.ed.judge();
          if (!j.ok) ctx.miss(why(j));
          else if (!d.full) ctx.hint('要從頭看到最後。把播放線拉回 0 秒再按播放。');
          else watched = true;
        }
        check();
      }
    });
    step = stepper(S, ctx, list, names);
    captions();
    return handle(S, list, step.cur, { question: { topic: topic, pairs: pairs } });
  };
})();
