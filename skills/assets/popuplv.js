/* ============================================================
   電腦快手｜E3 處理彈出視窗（Checkers.popup）｜made by 資訊老師黃博胤
   整個畫在模擬瀏覽器裡：網站自己跳的視窗（Cookie、廣告、訂閱、假中獎）疊在網頁上，
   通知權限是瀏覽器的泡泡。廣告和店名都是虛構的。
   ============================================================ */
(function () {
  'use strict';
  var C = window.Checkers = window.Checkers || {};
  function esc(s) { return window.ChromeSim.esc(s); }

  var GIFT = '<svg width="56" height="56" viewBox="0 0 56 56" aria-hidden="true" style="margin:0 auto"><rect x="6" y="24" width="44" height="28" rx="3" fill="#d93025"/><rect x="3" y="15" width="50" height="11" rx="3" fill="#ea4335"/><path d="M24 15h8v37h-8z" fill="#fbbc04"/><path d="M28 15C20 15 15 12 16 7s9-3 12 8c3-11 11-13 12-8s-4 8-12 8z" fill="none" stroke="#fbbc04" stroke-width="4"/></svg>';

  var POPS = {
    cookie: {
      name: 'Cookie 同意視窗', hint: 'Cookie 是網站記下你看過什麼，只選必要的。',
      html: function () { return '<div class="pp-cookie"><div class="t"><b>這個網站使用 Cookie</b>我們和合作夥伴會使用 Cookie 記錄你的瀏覽情形，用來提供廣告與分析。</div><button type="button" class="pp-blue" data-bad="全部接受">全部接受</button><button type="button" class="pp-line" data-ok>只接受必要的</button></div>'; },
      bad: { '全部接受': '按「全部接受」，廣告商會記錄你看了什麼。要按「只接受必要的」。' }
    },
    notify: {
      name: '通知視窗', hint: '不認識的網站想傳通知給你，按「封鎖」。',
      bad: { '允許': '按了「允許」，這個網站會一直跳通知給你，很多是廣告或詐騙。要按「封鎖」。', '叉叉': '先別關掉。看清楚它要什麼，按「封鎖」。' }
    },
    ad: {
      name: '廣告視窗', hint: '大大的按鈕是陷阱。要按角落的小「×」關掉。',
      html: function (o) {
        var left = o.shuffle && Math.random() < .5;
        return '<div class="pp-mask"><div class="pp pp-ad"><img class="pic" src="' + window.KQWeb.photo('小貓', 6, true) + '" alt="廣告圖片" style="object-fit:cover"><span class="pp-tag">廣告</span>' +
          '<span class="pp-x' + (left ? ' l' : '') + '" data-ok' + (o.adWait ? ' hidden' : '') + ' title="關閉">×</span>' + (o.adWait ? '<span class="pp-wait">' + o.adWait + ' 秒後可以關閉</span>' : '') +
          '<h3>超萌養貓大作戰</h3><p>限時免費，現在下載就送寶物</p><button type="button" data-bad="下載" class="pp-big">立即免費下載</button><button type="button" data-bad="關閉廣告" class="pp-fake">關閉廣告</button></div></div>';
      },
      bad: { '下載': '這是廣告按鈕！按了會跑到別的網站，還可能下載奇怪的程式。要按角落的小「×」關掉。', '關閉廣告': '這個「關閉廣告」是假的，按了一樣會跳到廣告網站。要按角落的小 ×。' }
    },
    prize: {
      name: '假中獎視窗', hint: '「恭喜中獎」幾乎都是騙人的。按「關閉」。',
      html: function () { return '<div class="pp-mask"><div class="pp pp-prize">' + GIFT + '<h3>恭喜你中獎了！</h3><p>你是今天第 <b>1,000,000</b> 位訪客，可以領一台平板電腦！</p><p class="red">只剩 <span class="pp-sec">59</span> 秒，快領取！</p><div class="row"><button type="button" data-bad="領獎" class="pp-big">立即領獎</button><button type="button" data-ok class="pp-line">關閉</button></div></div></div>'; },
      bad: { '領獎': '這種「中獎」是詐騙，會要你填資料、電話或付錢。要按「關閉」。' }
    },
    subscribe: {
      name: '訂閱視窗', hint: '不需要的東西不要留 Email。按「不用了，謝謝」。',
      html: function () { return '<div class="pp-mask"><div class="pp pp-sub"><h3>訂閱我們的電子報！</h3><p>輸入 Email 就送你 100 元折價券</p><input data-bad-input aria-label="Email" placeholder="你的 Email" autocomplete="off"><button type="button" data-bad="訂閱" class="pp-blue">訂閱</button><a data-ok class="pp-no" tabindex="0">不用了，謝謝</a></div></div>'; },
      bad: { '訂閱': '不需要的東西不要留 Email，留了會收到很多廣告信。要按「不用了，謝謝」。' }
    }
  };
  C.popups = POPS;

  C.popup = function (el, p, ctx) {
    var list = (p.popups || []).slice(), help = ctx.mode === 'practice' || ctx.mode === 'learn';
    if (p.shuffle) list.sort(function () { return Math.random() - .5; });
    var pg = p.page || {}, kind = pg.kind || 'dict', url = pg.url || 'dict.example.tw';
    var tasks = list.map(function (k, n) { return help ? '關掉「' + POPS[k].name + '」' : '安全地關掉第 ' + (n + 1) + ' 個跳出來的視窗'; });
    var cur = 0, i = 0, showing = -1, timers = [], dead = false;

    var win = window.KQWeb.open(el, {
      on: function (ev) {
        if (dead || ctx.mode === 'learn') return;
        if (ev === 'unused' && showing >= 0) ctx.miss('不用按瀏覽器的按鈕，也不用關掉分頁。處理跳出來的視窗就好。');
      }
    });
    win.setURL(url);
    win.setTitle(pg.tab || '小學生線上字典', window.ChromeSim.GLOBE);
    win.setProfile('icon');
    win.setNav(false, false);
    win.page.innerHTML = window.KQWeb.pages[kind]({});
    var layer = document.createElement('div');
    layer.className = 'fb-layer';
    win.view.appendChild(layer);

    function later(f, ms) { var id = setTimeout(f, ms); timers.push(id); return id; }
    function every(f, ms) { var id = setInterval(f, ms); timers.push(id); return id; }
    function clear() { timers.splice(0).forEach(function (id) { clearTimeout(id); clearInterval(id); }); }

    function showNext() {
      if (dead) return;
      layer.innerHTML = '';
      win.setNotify(null);
      if (i >= list.length) { ctx.hint(''); ctx.pass(); return; }
      var k = list[i];
      showing = i;
      if (k === 'notify') { win.setNotify('ask', 'https://' + url.split('/')[0]); return; }
      layer.innerHTML = POPS[k].html({ shuffle: p.shuffle, adWait: p.adWait || 0 });
      var x = layer.querySelector('.pp-x[hidden]');
      if (x) {
        var n = p.adWait, w = layer.querySelector('.pp-wait'), t = every(function () {
          n--;
          if (n > 0) w.textContent = n + ' 秒後可以關閉';
          else { clearInterval(t); w.remove(); x.hidden = false; }
        }, 1000);
      }
      var sec = layer.querySelector('.pp-sec');
      if (sec) { var s = 59; every(function () { s = s > 1 ? s - 1 : 59; sec.textContent = s; }, 1000); }
    }

    function click(e) {
      var t = e.target.closest('[data-ok],[data-bad]');
      if (!t || showing < 0) return;
      e.preventDefault();
      var k = list[i];
      if (t.hasAttribute('data-ok')) {
        clear(); layer.innerHTML = ''; showing = -1;
        win.setNotify(k === 'notify' ? 'blocked' : null);
        i++; cur++;
        if (ctx.split) ctx.split(cur - 1, tasks[cur - 1]);
        ctx.hint('');
        if (ctx.mode !== 'learn') later(showNext, 700);
        return;
      }
      ctx.miss(POPS[k].bad[t.getAttribute('data-bad')] || '這個按鈕不對。');
    }
    win.root.addEventListener('click', click);
    win.root.addEventListener('focusin', function (e) { if (e.target.hasAttribute && e.target.hasAttribute('data-bad-input')) ctx.miss('先停一下！不需要的東西，不要在跳出來的視窗裡填資料。'); });
    // 「學」由步驟叫出視窗，指令和視窗才會同時換
    if (ctx.mode !== 'learn') later(showNext, 600);

    return {
      win: win,
      find: function (sel) { return win.root.querySelector(sel); },
      show: function () { if (showing < 0 && i < list.length) showNext(); },
      destroy: function () { dead = true; clear(); win.destroy(); },
      state: function () { return { cur: cur, total: list.length, tasks: tasks, done: cur >= list.length, list: list, showing: showing }; }
    };
  };
})();

/* ============================================================
   電腦快手｜B5 複製圖片（copyImage）、E6 回到上一頁（navBack）＋小步驟
   都畫在模擬的 Chrome（chromesim.js）裡。網站和文件都是虛構的。
   ============================================================ */
(function () {
  'use strict';
  var C = window.Checkers = window.Checkers || {}, Guide = window.Guide = window.Guide || {};
  Guide.steps = Guide.steps || {};
  function esc(s) { return window.ChromeSim.esc(s); }
  function pause(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function photo(name, small) { return ((window.KQ && KQ.root) || '../') + 'D2/assets/' + encodeURIComponent(name) + (small ? '_s' : '') + '.jpg'; }
  function fav(color) { return '<svg width="16" height="16" viewBox="0 0 16 16"><rect width="16" height="16" rx="3" fill="' + color + '"/></svg>'; }
  var BASE = '.kqweb{font:16px/1.8 "Microsoft JhengHei",sans-serif;color:#202124;background:#fff;min-height:100%;user-select:none}' +
    '.kqweb header{display:flex;align-items:center;gap:28px;height:52px;padding:0 40px;color:#fff;font-size:14px;white-space:nowrap}.kqweb header b{font-size:21px}' +
    '.kqweb main{max-width:900px;margin:0 auto;padding:14px 40px 30px}.kqweb h1{font-size:26px;line-height:1.4;margin:0 0 6px}.kqweb p{margin:0 0 10px}' +
    '.kqweb figure{margin:0 0 10px}.kqweb figcaption{font-size:13px;color:#70757a}.kqweb a{color:#1a0dab;text-decoration:underline;cursor:pointer}';
  function head(name, color, extra) { return '<header style="background:' + color + '"><b>' + name + '</b>' + (extra || '') + '</header>'; }
  function raceList(box, ctx, list) {
    if (ctx.mode !== 'race') return;
    box.innerHTML = '<div class="ck-tasks" style="padding:0 12px">' + list.map(function (t, k) { return '<div class="task" data-k="' + k + '"><span class="dot">' + (k + 1) + '</span><span>' + esc(t) + '</span></div>'; }).join('') + '</div>';
  }
  function shell(el, ctx, list) {
    var box = document.createElement('div');
    box.className = 'sim';
    box.style.cssText = 'display:flex;flex-direction:column;width:100%;height:100%;min-height:420px';
    raceList(box, ctx, list);
    var area = document.createElement('div'); area.style.cssText = 'flex:1;min-height:0;position:relative';
    box.appendChild(area); el.appendChild(box);
    return { box: box, area: area, paint: function (cur) { [].forEach.call(box.querySelectorAll('.task'), function (d, k) { d.classList.toggle('done', k < cur); d.classList.toggle('now', k === cur); d.classList.toggle('is-now', k === cur); }); } };
  }
  function visibleNode(n) { return n && n.getClientRects().length ? n : null; }

  /* ---------- B5 複製圖片 ----------
     params = { photo:'照片檔名', alt, other:'小圖檔名', otherAlt, topic, tasks:[複製, 貼上] }
     判定：文件裡貼到的是那張大圖（用右鍵「複製圖片」拿到的）。 */
  var IMG_MENU = [{ label: '在新分頁中開啟圖片' }, { label: '另存圖片...' }, { label: '複製圖片' }, { label: '複製圖片網址' }, { label: '為這張圖片建立 QR 圖碼', icon: 'qr' }, { label: '使用 Google 智慧鏡頭搜尋這張圖片', icon: 'lens' }, '-', { label: '檢查' }];
  var PAGE_MENU = [{ label: '返回' }, { label: '下一頁' }, { label: '重新載入' }, '-', { label: '另存新檔...' }, { label: '列印...' }, '-', { label: '檢視網頁原始碼' }, { label: '檢查' }];
  var DOC_MENU = [{ label: '剪下' }, { label: '複製' }, { label: '貼上' }, { label: '貼上並符合樣式' }, '-', { label: '全選' }, '-', { label: '檢查' }];

  C.copyImage = function (el, p, ctx) {
    var list = p.tasks, S = shell(el, ctx, list);
    var cur = 0, dead = false, finished = false, clip = null, tab = 'web', offs = [];
    var win = window.ChromeSim.create(S.area, { on: function (ev, d) {
      if (dead) return;
      if (ev === 'tab') show(d);
      else if (ev === 'tabclose' || ev === 'unused' || ev === 'omnibox' || ev === 'reload') ctx.hint('這一關用不到這個。');
    } });
    function tabs() { win.setTabs([{ id: 'web', title: p.topic + '照片 - 動物相簿', icon: fav('#9a3412') }, { id: 'doc', title: '班級文件 - 動物報告', icon: fav('#0f766e') }], tab); }
    win.page.innerHTML = '<style>' + BASE + '.kqdoc header{background:#0f766e}.kqdoc .paper{max-width:640px;margin:16px auto 16px max(16px,calc(50% - 500px));background:#fff;border:1px solid #cbd5e1;box-shadow:0 1px 6px rgba(0,0,0,.12);padding:22px 36px 30px;outline:0;cursor:text}' +
      '.kqdoc{background:#eef2f6}.kqdoc .slot{display:flex;align-items:center;justify-content:center;min-height:190px;border:2px dashed #0f766e;border-radius:8px;color:#475063;background:#f0fdfa;text-align:center;padding:8px;word-break:break-all;user-select:none}' +
      '.kqdoc .slot img{max-width:100%;max-height:220px;display:block}.kqdoc .slot.has{border-style:solid;border-width:1px;background:#fff}</style>' +
      '<div class="kqweb" data-pane="web">' + head('動物相簿', '#9a3412') + '<main><h1>' + esc(p.alt) + '</h1>' +
      '<figure><img data-kq="img" src="' + photo(p.photo) + '" alt="' + esc(p.alt) + '" style="display:block;width:100%;max-width:560px;aspect-ratio:16/9;object-fit:cover"><figcaption>' + esc(p.alt) + '</figcaption></figure>' +
      '<p>這張照片可以放進班級的動物報告裡。</p>' +
      '<figure><img data-kq="pic1" src="' + photo(p.other, true) + '" alt="' + esc(p.otherAlt) + '" style="display:block;width:220px;height:146px;object-fit:cover"><figcaption>另一張：' + esc(p.otherAlt) + '</figcaption></figure></main></div>' +
      '<div class="kqweb kqdoc" data-pane="doc" style="display:none">' + head('班級文件', '#0f766e', '<span>動物報告</span>') +
      '<div class="paper" data-kq="paper" contenteditable="true" spellcheck="false"><h1>我們的動物報告：' + esc(p.topic) + '</h1><p>下面放一張' + esc(p.topic) + '的照片。</p><div class="slot" data-kq="slot" contenteditable="false">照片貼在這裡</div></div></div>';
    var webPane = win.page.querySelector('[data-pane=web]'), docPane = win.page.querySelector('[data-pane=doc]');
    var paper = docPane.querySelector('.paper'), slot = docPane.querySelector('.slot');
    function show(id) {
      tab = id; tabs();
      webPane.style.display = id === 'web' ? '' : 'none'; docPane.style.display = id === 'doc' ? '' : 'none';
      win.setURL(id === 'web' ? 'www.animal-album.example/photo' : 'docs.class-room.example/report');
      win.page.scrollTop = 0; win.closeMenu();
    }
    win.setNav(false, false); show('web');
    ['beforeinput', 'drop', 'cut'].forEach(function (n) { paper.addEventListener(n, function (e) { e.preventDefault(); }); });
    paper.addEventListener('paste', function (e) { e.preventDefault(); paste(); });
    function advance() {
      if (finished) return;
      if (cur === 0 && clip && clip.type === 'image' && clip.main) { cur = 1; S.paint(cur); if (ctx.split) ctx.split(0, list[0]); }
    }
    function copy(what) {
      clip = what; ctx.hint('');
      if (what.type === 'url') ctx.miss('你選到「複製圖片網址」，那只是一串網址。再按一次右鍵，選「複製圖片」。');
      else if (what.type === 'image' && !what.main) ctx.miss('這是旁邊的小圖。要複製的是大張的「' + esc(p.alt) + '」。');
      advance();
    }
    function paste() {
      if (finished) return;
      if (!clip) { ctx.miss('還沒有複製到東西。回到照片分頁，在大張照片上按右鍵。'); return; }
      slot.classList.add('has');
      if (clip.type !== 'image') {
        slot.textContent = clip.text;
        ctx.miss('貼上的是文字，不是圖片。回照片分頁，在照片上按右鍵，選「複製圖片」。');
        return;
      }
      slot.innerHTML = '<img src="' + clip.src + '" alt="貼上的圖片">';
      if (!clip.main) { ctx.miss('貼錯圖了。要的是大張的「' + esc(p.alt) + '」。'); return; }
      finished = true; cur = 2; S.paint(cur); ctx.hint(''); if (ctx.split) ctx.split(1, list[1]); ctx.pass();
    }
    win.page.addEventListener('contextmenu', function (e) {
      e.preventDefault();
      if (finished) return;
      var f = win.frame.getBoundingClientRect(), img = e.target.closest('img');
      var which = tab === 'doc' ? 'doc' : !img ? 'page' : img.getAttribute('data-kq') === 'img' ? 'main' : 'other';
      if (tab === 'doc') paper.focus({ preventScroll: true });
      var info = { which: which, url: img && img.getAttribute('src') };
      win.menu(tab === 'doc' ? DOC_MENU : img ? IMG_MENU : PAGE_MENU, e.clientX - f.left, e.clientY - f.top, function (it) {
        if (info.which === 'doc') return /^貼上/.test(it.label) ? paste() : ctx.hint('這一關用不到這個。');
        if (info.which === 'page') return ctx.hint('要在照片上面按右鍵。');
        if (it.label === '複製圖片') copy({ type: 'image', src: info.url, main: info.which === 'main' });
        else if (it.label === '複製圖片網址') copy({ type: 'url', text: 'https://www.animal-album.example/' + info.url.split('/').pop() });
        else ctx.miss(it.label === '另存圖片...' ? '「另存圖片」是存成檔案。再按一次右鍵，選「複製圖片」。' : '這一關用不到這個。再按一次右鍵，選「複製圖片」。');
      }, info);
    });
    // Ctrl＋C／Ctrl＋V：用模擬的剪貼簿，不碰電腦真的剪貼簿
    function key(e) {
      if (!(e.ctrlKey || e.metaKey) || finished) return;
      var k = e.key.toLowerCase(), path = e.composedPath();
      if (k === 'v') {
        if (path.indexOf(paper) >= 0) { e.preventDefault(); paste(); }
        else if (tab === 'doc') { e.preventDefault(); ctx.hint('先在文件裡點一下，再按 <kbd>Ctrl</kbd>＋<kbd>V</kbd>。'); }
      } else if (k === 'c' && tab === 'web' && path.indexOf(win.el) < 0) ctx.hint('在照片上按右鍵，選「複製圖片」。');
    }
    document.addEventListener('keydown', key); offs.push(function () { document.removeEventListener('keydown', key); });
    S.paint(0);
    return {
      wide: true,
      destroy: function () { dead = true; offs.forEach(function (f) { f(); }); win.destroy(); },
      state: function () { return { cur: cur, total: 2, tasks: list, done: cur >= 2 }; },
      ready: function () { return true; },
      win: win,
      copied: function () { return !!clip && clip.type === 'image' && !!clip.main; },
      tab: function () { return tab; },
      menuReady: function () { var m = win.menuInfo(); return !!m && m.which === 'main'; },
      focused: function () { return win.root.activeElement === paper; },
      demo: {
        ctx: function () { var img = win.find('img'), r = img.getBoundingClientRect(); img.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + Math.min(r.height / 2, 120) })); },
        copy: function () { var b = win.find('ctx:複製圖片'); if (b) b.click(); },
        tab: function () { show('doc'); },
        focus: function () { paper.focus({ preventScroll: true }); },
        paste: paste
      },
      locate: function (t) { return visibleNode(win.find(t)); }
    };
  };

  Guide.steps.copyImage = function (el, p, api) {
    var H = api.handle, st = function () { return api.state(); }, T = function () { return st().cur >= 2; };
    var at = function (id) { return function () { return H.locate(id); }; };
    function step(say, short, id, done, how, apply, extra) {
      var s = { say: say, short: short, done: function () { return T() || done(); },
        ghost: function (g) { g.frame(at(id)); return g.move(at(id), { cursor: 'arrow' }).then(function () { return how === 'right' ? g.rightClick() : g.click(); }); },
        apply: function () { apply(); return pause(650); } };
      for (var k in extra) s[k] = extra[k];
      return s;
    }
    var copied = function () { return st().cur >= 1 && H.copied(); };
    return [
      step('在大張照片上按右鍵', '按右鍵', 'img', function () { return copied() || H.menuReady(); }, 'right', H.demo.ctx, { why: '會跑出一個選單。' }),
      step('點「複製圖片」', '複製圖片', 'ctx:複製圖片', copied, 'left', H.demo.copy, { why: '畫面沒有變化，但電腦記住了這張圖。', back: '選單關掉了，在照片上再按一次右鍵。' }),
      step('點上面的「班級文件」分頁', '切到文件', 'tab:doc', function () { return copied() && H.tab() === 'doc'; }, 'left', H.demo.tab, {}),
      step('點一下文件裡「照片貼在這裡」下面的白紙', '點文件', 'paper', function () { return copied() && H.tab() === 'doc' && H.focused(); }, 'left', H.demo.focus, {}),
      {
        say: '按住 <kbd>Ctrl</kbd>，再按 <kbd>V</kbd>', short: '貼上', why: 'V 是「貼上」。', back: '游標不在文件裡了，先點一下文件。',
        done: T,
        ghost: function (g) { g.frame(at('slot')); return g.keys(['Ctrl', 'V'], { near: at('slot') }); },
        apply: function () { H.demo.paste(); return pause(400); }
      }
    ];
  };

  /* ---------- E6 回到上一頁 ----------
     params = { target:'要看的動物', animals:[[名稱, 照片檔名, 介紹]…], tasks:[點連結, 上一頁, 下一頁] }
     判定：打開目標網頁 → 用瀏覽器的上一頁（或 Alt＋←）回到清單 → 用下一頁（或 Alt＋→）再回來。 */
  C.navBack = function (el, p, ctx) {
    var list = p.tasks, S = shell(el, ctx, list);
    var cur = 0, dead = false, finished = false, hist = ['home'], idx = 0, offs = [];
    var win = window.ChromeSim.create(S.area, { on: function (ev) {
      if (dead) return;
      if (ev === 'back') go(-1);
      else if (ev === 'forward') go(1);
      else if (ev === 'unused' || ev === 'omnibox' || ev === 'reload') ctx.hint('這一關用不到這個。');
    } });
    var info = {}; p.animals.forEach(function (a) { info[a[0]] = a; });
    function render() {
      var id = hist[idx], a = info[id];
      win.page.innerHTML = '<style>' + BASE + '.kqweb ul{margin:0;padding:0;list-style:none}.kqweb li{margin:0 0 14px;font-size:22px}</style><div class="kqweb">' + head('動物小百科', '#166534') +
        (a ? '<main><p><a data-kq="home" data-go="home">回首頁</a></p><h1>' + esc(a[0]) + '</h1><figure><img src="' + photo(a[1], true) + '" alt="' + esc(a[0]) + '" style="display:block;width:420px;max-width:100%;height:240px;object-fit:cover"><figcaption>' + esc(a[0]) + '</figcaption></figure><p>' + esc(a[2]) + '</p></main>'
          : '<main><h1>動物清單</h1><p>點一個名字，看牠的介紹。</p><ul>' + p.animals.map(function (x, i) { return '<li><a data-kq="link' + i + '" data-go="' + esc(x[0]) + '">' + esc(x[0]) + '</a></li>'; }).join('') + '</ul></main>') + '</div>';
      win.page.scrollTop = 0;
      win.setURL('www.animal-wiki.example/' + (a ? 'animal/' + p.animals.indexOf(a) : ''));
      win.setTitle((a ? a[0] : '動物清單') + ' - 動物小百科', fav('#166534'));
      win.setNav(idx > 0, idx < hist.length - 1);
    }
    function advance() {
      var i = cur++; S.paint(cur); if (ctx.split) ctx.split(i, list[i]); ctx.hint('');
      if (cur >= list.length) { finished = true; ctx.pass(); }
    }
    function go(d) {
      if (finished || idx + d < 0 || idx + d >= hist.length) return;
      idx += d; render(); win.load(250);
      var here = hist[idx];
      if (cur === 1 && d < 0 && here === 'home') advance();
      else if (cur === 2 && d > 0 && here === p.target) advance();
    }
    function visit(id) { hist = hist.slice(0, idx + 1); hist.push(id); idx++; render(); win.load(250); }
    win.page.addEventListener('click', function (e) {
      var a = e.target.closest('[data-go]'); if (!a || finished) return;
      var id = a.getAttribute('data-go');
      if (id === 'home') { ctx.miss('這是網頁裡的「回首頁」連結。這一關要按左上角的「上一頁」箭頭。'); return; }
      if (cur === 2) { ctx.miss('點連結也看得到，但這一關要按左上角的「下一頁」箭頭。'); return; }
      visit(id);
      if (cur === 0) { if (id === p.target) advance(); else ctx.miss('這是「' + esc(id) + '」。按上一頁回去，點「' + esc(p.target) + '」。'); }
    });
    // Alt＋← → 和滑鼠側邊鍵：不能讓真的瀏覽器離開本站
    function key(e) {
      if (!e.altKey || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
      e.preventDefault(); go(e.key === 'ArrowLeft' ? -1 : 1);
    }
    function side(e) { if (e.button !== 3 && e.button !== 4) return; e.preventDefault(); if (e.type === 'mouseup') go(e.button === 3 ? -1 : 1); }
    document.addEventListener('keydown', key, true); offs.push(function () { document.removeEventListener('keydown', key, true); });
    ['mousedown', 'mouseup'].forEach(function (n) { window.addEventListener(n, side, true); offs.push(function () { window.removeEventListener(n, side, true); }); });
    render(); S.paint(0);
    var link = 'link' + p.animals.map(function (a) { return a[0]; }).indexOf(p.target);
    return {
      wide: true,
      destroy: function () { dead = true; offs.forEach(function (f) { f(); }); win.destroy(); },
      state: function () { return { cur: cur, total: list.length, tasks: list, done: cur >= list.length, page: hist[idx] }; },
      ready: function () { return true; },
      win: win, linkId: link,
      locate: function (t) { return t === 'back' || t === 'fwd' ? win.root.querySelector('.nb.' + t) : visibleNode(win.find(t)); },
      demo: {
        open: function () { visit(p.target); advance(); },
        back: function () { go(-1); },
        forward: function () { go(1); }
      }
    };
  };

  Guide.steps.navBack = function (el, p, api) {
    var H = api.handle, st = function () { return api.state(); };
    function step(n, say, short, id, apply, extra) {
      var at = function () { return H.locate(id); };
      var s = { say: say, short: short, done: function () { return st().cur > n; },
        ghost: function (g) { g.frame(at); return g.move(at, { cursor: 'arrow' }).then(function () { return g.click(); }); },
        apply: function () { apply(); return pause(700); } };
      for (var k in extra) s[k] = extra[k];
      return s;
    }
    return [
      step(0, '點藍色的「' + esc(p.target) + '」', '點連結', H.linkId, H.demo.open, {}),
      step(1, '按左上角的「上一頁」箭頭', '上一頁', 'back', H.demo.back, { why: '會回到剛剛看的清單。也可以按 Alt＋←。' }),
      step(2, '按旁邊的「下一頁」箭頭', '下一頁', 'fwd', H.demo.forward, { why: '又回到剛剛的網頁。' })
    ];
  };
})();
