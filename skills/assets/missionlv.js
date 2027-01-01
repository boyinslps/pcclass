/* ============================================================
   電腦快手｜speed run 判定器 mission（規格 §9.3）｜made by 資訊老師黃博胤
   一個連續的模擬環境：Chrome（班級網站分頁＋「電腦快手搜尋」分頁）＋檔案總管＋工作列。
   下載、另存、上傳用同一份檔案（以檔案總管裡的為準，開視窗時現抄一份給它）。
   流程：下載並打開「報告說明.txt」→ 找指定動物的圖 → 另存到「圖片／自然報告」
         → 改檔名 → 回班級網站上傳。判定只看結果，順序不同也可以。
   params = { animals:['小貓','企鵝'], patterns:['{seat}號{animal}',…], folder:'自然報告',
              others:[干擾資料夾…], splitNames:[…5 段], seed?:固定題目（測試用） }
   照片沿用 D2 的 assets（照片出處見 speedrun/C90…/assets/credits.html）。
   ============================================================ */
(function () {
  'use strict';
  var C = window.Checkers = window.Checkers || {};
  var CLOCK = '2026-10-12T09:30:00', PIC = '圖片';
  var REPORT_NAME = '報告說明.txt';
  var PHOTO = /D2\/assets\/([^\/]+)_(\d+)(_s)?\.jpg$/;

  function rng(seed) {   // mulberry32
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // 照片檔的身分：從圖片網址看是哪種動物、是不是小圖（複製、改名、搬家都不會變）
  function photoOf(f) {
    var u = ''; try { u = decodeURIComponent((f && f.img) || ''); } catch (e) { /* 不是照片 */ }
    var m = PHOTO.exec(u);
    return m ? { animal: m[1], small: !!m[3] } : null;
  }
  function pretty(p) { return '「' + p.split('/').join('」裡的「') + '」'; }
  // 忽略全形、空白、前面的 0，用來說出「差在哪裡」
  function nname(s) { return String(s).replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); }).replace(/\s+/g, '').replace(/\d+/g, function (d) { return String(+d); }).toLowerCase(); }

  C.mission = function (el, params, ctx) {
    var esc = C.util.esc, who = C.util.who();
    var seed = params.seed != null ? +params.seed : Math.floor(Math.random() * 4294967296);
    var rand = rng(seed);
    function pick(a) { return a[Math.floor(rand() * a.length)]; }
    function take(a, n) { var pool = a.slice(), out = []; while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]); return out; }

    var animals = params.animals || ['小貓', '企鵝'];
    var animal = pick(animals), other = pick(animals.filter(function (a) { return a !== animal; }));
    var pattern = pick(params.patterns || ['{seat}號{animal}']);
    var folder = params.folder || '自然報告', DIR = PIC + '/' + folder;
    var fill = function (s, a, seat) { return s.replace('{seat}', seat).replace('{animal}', a); };
    var target = fill(pattern, animal, who.s) + '.jpg';
    var rule = pattern.indexOf('{seat}') === 0 ? '你的座號＋「號」＋動物名' : '動物名＋你的座號＋「號」';
    var REPORT = '自然報告說明\r\n\r\n' +
      '一、這次要找的動物：' + animal + '\r\n' +
      '二、到「電腦快手搜尋」找牠的圖片，要大張的照片。\r\n' +
      '三、照片存到「圖片」裡的「' + folder + '」資料夾。\r\n' +
      '四、檔名是：' + rule + '。\r\n' +
      '　　你是 ' + who.s + ' 號' + (who.guest ? '（沒有登入，用 1 號）' : '') + '，所以叫「' + target.replace(/\.jpg$/, '') + '」。\r\n' +
      '　　後面的 .jpg 要留著。\r\n' +
      '五、回班級網站按「上傳」，交這張照片。\r\n';

    var names = params.splitNames || ['看說明', '找圖片', '存圖片', '改檔名', '交出去'];
    var list = ['下載「' + REPORT_NAME + '」，打開來看', '找到說明指定動物的圖片', '把照片存到「圖片／' + folder + '」', '照說明改好檔名', '回班級網站，交出那張照片'];
    var cur = 0, dead = false, finished = false, read = false, searched = false, uploaded = false;
    var br = { open: true, min: false }, front = 'chrome', tab = 'class', peek = false, lastDl = null, lastImg = '', saveDir = '下載';
    var softT = null, checkT = null, ex = null;

    /* ---------- 畫面：任務列、檔案總管在下、兩個瀏覽器分頁在上 ---------- */
    var box = document.createElement('div');
    box.className = 'sim';
    box.style.cssText = 'display:flex;flex-direction:column;width:100%;height:100%;min-height:420px';
    box.innerHTML = '<div class="ck-tasks">' + list.map(function (t, k) { return '<div class="task" data-k="' + k + '"><span class="dot">' + (k + 1) + '</span><span>' + esc(t) + '</span></div>'; }).join('') + '</div>';
    var area = document.createElement('div'); area.style.cssText = 'flex:1;min-height:0;position:relative';
    var exBox = document.createElement('div'); exBox.style.cssText = 'position:absolute;inset:0';
    var mk = function () { var d = document.createElement('div'); d.style.cssText = 'position:absolute;left:0;top:0;right:0;bottom:48px'; return d; };
    var boxes = { class: mk(), search: mk() };
    area.appendChild(exBox); area.appendChild(boxes.class); area.appendChild(boxes.search); box.appendChild(area); el.appendChild(box);
    function paintTasks() { [].forEach.call(box.querySelectorAll('.task'), function (d, k) { d.classList.toggle('done', k < cur); d.classList.toggle('now', k === cur); d.classList.toggle('is-now', k === cur); }); }
    function soft(text, ms) {
      if (finished) return;
      ctx.hint(text);
      clearTimeout(softT);
      softT = setTimeout(function () { if (!dead && !finished) ctx.hint(''); }, ms || 3000);
    }
    function unused() { soft('這裡用不到這個。'); }
    function miss(text) { clearTimeout(softT); ctx.miss(text); }

    /* ---------- 檔案總管（所有檔案的正本） ---------- */
    var junk = [
      { name: '午餐菜單.txt', size: 1800, date: '2026-09-21T12:03:00', text: '星期一　咖哩飯\r\n星期二　肉燥麵' },
      { name: '直笛練習曲.mp3', size: 3100003, date: '2026-10-02T13:11:00' },
      { name: '社團報名表.zip', size: 45118, date: '2026-09-29T09:47:00' },
      { name: '班級通訊.pdf', size: 184320, date: '2026-10-08T10:20:00' },
      { name: '作業單.docx', size: 23552, date: '2026-10-07T14:05:00' },
      { name: '讀書心得.txt', size: 640, date: '2026-10-06T10:00:00', text: '這本書很好看。' }
    ];
    var downloads = take(junk, 3);
    var root = (window.KQ && KQ.root) || '../';
    var assets = root + 'D2/assets/';
    // 資料夾裡原本就有「別人交過的」照片（另一種動物），交錯了會被指出來
    var mates = take([2, 3, 5, 8, 11, 12, 15, 18, 21, 24].filter(function (n) { return n !== +who.s; }), 2);
    var old = mates.map(function (seat, k) {
      var n = 1 + Math.floor(rand() * 16);
      return { name: fill(pattern, other, seat) + '.jpg', size: 90000 + n * 3000, date: '2026-10-0' + (5 + k) + 'T10:1' + k + ':00', img: assets + encodeURIComponent(other) + '_' + n + '.jpg' };
    });
    var others = take(params.others || ['自然照片', '社會報告', '自然作業', '校外教學'], 2);
    var folders = { 桌面: [], 文件: [], 音樂: [], 影片: [], '本機磁碟 (C:)': [] };
    folders[PIC] = [folder].concat(others).map(function (n) { return { name: n, folder: true, date: '2026-10-02T09:00:00' }; });
    folders[DIR] = old;
    ex = window.ExplorerSim.create(exBox, {
      files: downloads, folders: folders, menu: 'classic', clock: CLOCK, home: '常用', closed: true, recent: downloads.slice(0, 2), blurCommit: true,
      on: function (ev, d) { if (!dead && ex) onEx(ev, d); }
    });
    // 檔案總管裡現在所有的檔案和資料夾（編號是照順序給的 f1、f2…，刪掉的查不到）
    function scan() {
      var out = [];
      for (var i = 1; i <= 1500; i++) {
        var f = ex.file('f' + i), dir = f && ex.folderOf('f' + i);
        if (f && dir && dir !== '常用') out.push({ f: f, dir: dir });
      }
      return out;
    }
    // 給「另存新檔」「開啟」視窗看的一份：和檔案總管一模一樣
    function dialogFs() {
      var fs = { 桌面: [], 下載: [], 文件: [], 圖片: [], 音樂: [], 影片: [], '本機磁碟 (C:)': [] };
      scan().forEach(function (x) {
        (fs[x.dir] = fs[x.dir] || []).push({ name: x.f.name, folder: x.f.dir, size: x.f.size, date: x.f.date });
        if (x.f.dir) fs[x.dir + '/' + x.f.name] = fs[x.dir + '/' + x.f.name] || [];
      });
      return fs;
    }
    function unique(name, dir) {
      var n = name, i = 0, dot = name.lastIndexOf('.');
      while (ex.byName(n, dir)) n = name.slice(0, dot) + ' (' + (++i) + ')' + name.slice(dot);
      return n;
    }

    /* ---------- 判定 ---------- */
    function good(f) { var p = photoOf(f); return !!p && !f.dir && p.animal === animal && !p.small; }
    function inDir() { return scan().filter(function (x) { return x.dir === DIR && good(x.f); }); }
    function advance() {
      if (dead || finished) return;
      var files = inDir(), saved = files.length > 0;
      var conds = [read, searched || saved, saved, files.some(function (x) { return x.f.name.toLowerCase() === target.toLowerCase(); }), uploaded];
      while (cur < conds.length && conds[cur]) { var i = cur++; paintTasks(); if (ctx.split) ctx.split(i, names[i]); }
      if (cur >= conds.length) { finished = true; clearTimeout(softT); ctx.hint(''); ctx.pass(); }
    }
    // 檔案總管的事件是在動作做到一半時送出的，做完再判定
    function later() { clearTimeout(checkT); checkT = setTimeout(function () { var was = cur; advance(); if (cur > was && !finished) ctx.hint(''); }, 0); }
    var NOREAD = '先到班級網站下載「' + REPORT_NAME + '」，打開看要做什麼。';
    // 這張照片為什麼不能用（可以用回傳空字串）
    function wrongPhoto(f) {
      var p = photoOf(f);
      if (!p) return '這不是你找到的動物照片。';
      if (p.animal !== animal) return '這是「' + esc(p.animal) + '」的照片，說明要的是「' + esc(animal) + '」。';
      if (p.small) return '這是小圖。要先點圖看大圖，再另存大張的。';
      return '';
    }
    function renamed(id, from, to) {
      var f = ex.file(id);
      if (!f) return;
      if (f.dir || !photoOf(f)) return miss('改到別的東西了。按 Ctrl＋Z 改回來。');
      if (!read) return soft(NOREAD, 5000);
      var why = wrongPhoto(f);
      if (why) return miss(why + '改到它的話，按 Ctrl＋Z 改回來。');
      if (to.toLowerCase() === target.toLowerCase()) return ctx.hint('');
      var w = nname(target), g = nname(to), e = '.jpg', stem = w.slice(0, -e.length);
      if (g === w) return miss('名字裡有全形字、空格或多了 0。要剛好是「' + esc(target) + '」。');
      if (g === w + e) return miss('多了一個 .jpg。後面本來就有，只要改前面。');
      if (g === stem) return miss('後面的 .jpg 不見了！改名時 .jpg 要留著。');
      miss('現在叫「' + esc(to) + '」，和說明的檔名不一樣。再看一次說明。');
    }
    function isReport(f) { return !!f && !f.dir && f.text === REPORT; }
    function onEx(ev, d) {
      if (ev === 'change' && peek && ex.state().app == null) return endPeek();
      if (ev === 'taskbar') { endPeek(); return taskbar(d.app); }
      if (ev === 'open') { if (isReport(ex.file(d.id))) { read = true; if (!peek) ctx.hint(''); } later(); return; }
      if (finished) return;
      if (ev === 'close') { if (!d.min) soft('視窗關掉了。要用再點下面工作列的檔案總管。'); if (front === 'explorer') { front = 'chrome'; layout(); } }
      else if (ev === 'rename') renamed(d.id, d.from, d.to);
      else if (ev === 'delete') miss('「' + esc(d.name) + '」被刪掉了。按 Ctrl＋Z 拿回來。');
      else if (ev === 'move') {
        if (read && d.to !== DIR && d.ids.some(function (id) { var f = ex.file(id); return f && good(f); })) miss('照片搬到' + pretty(d.to) + '了，說明要放在別的地方。可以按 Ctrl＋Z。');
      } else if (ev === 'dialog') {
        if (d.type === 'ext') miss('後面的副檔名不能改。按「否」，再改一次。');
        else soft('已經有一樣名字的檔案。按「否」，再看清楚。', 4000);
      } else if (ev === 'invalid') miss('檔名不能用 \\ / : * ? " &lt; &gt; | 這些符號。');
      else if (ev === 'unused') unused();
      later();
    }

    /* ---------- 兩個視窗、兩個分頁 ---------- */
    function shown() { return br.open && !br.min && front === 'chrome'; }
    function layout() {
      ['class', 'search'].forEach(function (k) {
        var s = boxes[k].style;
        s.display = shown() ? '' : 'none';
        s.visibility = k === tab ? '' : 'hidden';
        s.zIndex = k === tab ? 3 : 2;
      });
      ex.setBrowser({ running: br.open, active: shown() });
    }
    function endPeek() {
      if (!peek) return;
      peek = false; exBox.style.zIndex = ''; exBox.style.pointerEvents = '';
      ex.endTop();
    }
    // 點下載泡泡裡的檔案：和真的一樣直接打開（打開說明也算看過）
    function openFromBubble() {
      var f = lastDl && ex.byName(lastDl.name, lastDl.dir);
      if (!f || finished) return;
      peek = true; exBox.style.zIndex = 5; exBox.style.pointerEvents = 'none';
      ex.openOnTop(f.id);
    }
    ex.shadow.addEventListener('pointerdown', function (e) { if (peek && !e.target.closest('.app,.task')) endPeek(); }, true);
    function taskbar(app) {
      if (app === 'explorer') {
        var vis = ex.state().open;
        if (front === 'explorer' && vis) { ex.closeWindow(true); return; }
        front = 'explorer';
        layout();
        if (!vis) ex.openWindow();
      } else if (!br.open) {
        br.open = true; br.min = false; front = 'chrome'; ctx.hint('');
      } else if (shown()) {
        br.min = true; hidden();
      } else { br.min = false; front = 'chrome'; ctx.hint(''); }
      layout();
    }
    function hidden() { front = 'explorer'; soft('瀏覽器縮起來了。點下面工作列的瀏覽器圖示叫回來。', 4000); }

    var wins = {}, g = null;
    var SITE_ICON = '<svg width="16" height="16" viewBox="0 0 16 16"><rect width="16" height="16" rx="3" fill="#1f7a4d"/></svg>';
    var FIND_ICON = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="#2563eb" stroke-width="2"><circle cx="6.500" cy="6.500" r="4.500"/><path d="m10 10 4.500 4.500"/></svg>';
    function tabs(k) { wins[k].setTabs([{ id: 'class', title: '自然作業 - 晴天國小', icon: SITE_ICON }, { id: 'search', title: '電腦快手搜尋', icon: FIND_ICON }], k); }
    function toTab(k) { if (k === tab || !wins[k]) return; wins[tab].closeMenu(); wins[tab].closeBubble(); tab = k; layout(); }
    function onWin(k) {
      return function (ev, d) {
        if (dead) return;
        if (ev === 'tab') toTab(d);
        else if (ev === 'unused' && d === '最小化') { br.min = true; hidden(); layout(); }
        else if (ev === 'unused' && d === '關閉視窗') { br.open = false; wins[k].closeMenu(); wins[k].closeDialog(); wins[k].closeBubble(); hidden(); layout(); }
        else if (ev === 'openfile') openFromBubble();
        else if (k === 'search' && g && ev === 'back') g.back();
        else if (k === 'search' && g && ev === 'forward') g.forward();
        else if (k === 'search' && g && ev === 'reload') g.reload();
        else if (k === 'search' && g && ev === 'omnibox') g.omnibox(d);
        else if (ev === 'unused' || ev === 'tabclose' || ev === 'omnibox' || ev === 'reload') unused();
      };
    }
    ['class', 'search'].forEach(function (k) {
      var w = wins[k] = window.ChromeSim.create(boxes[k], { on: onWin(k) });
      // 存檔視窗的「新增資料夾」這次用不到
      w.root.addEventListener('click', function (e) {
        if (e.target.closest && e.target.closest('[data-kq="dlg:new"]')) { e.stopPropagation(); soft('資料夾已經有了，不用新增。'); }
      }, true);
    });

    /* ---------- 班級網站 ---------- */
    var cwin = wins.class;
    tabs('class');
    cwin.setURL('www.sunny-school.example/class/nature');
    cwin.setNav(false, false);
    cwin.page.innerHTML = '<style>.kqweb{font:16px/1.8 "Microsoft JhengHei",sans-serif;color:#202124;background:#fff;min-height:100%;user-select:none}' +
      '.kqweb header{display:flex;align-items:center;gap:28px;height:52px;padding:0 40px;background:#1f7a4d;color:#fff;font-size:14px}.kqweb header b{font-size:21px}' +
      '.kqweb main{max-width:760px;margin:0 auto;padding:18px 40px}.kqweb h1{font-size:26px;margin:0 0 4px}.kqweb .by{font-size:13px;color:#70757a;margin-bottom:12px}' +
      '.kqweb button{padding:10px 28px;background:#1d4e89;color:#fff;border:0;border-radius:6px;font:700 18px "Microsoft JhengHei",sans-serif;cursor:pointer}' +
      '.kqweb .drop{margin-top:18px;border:2px dashed #94a3b8;border-radius:10px;padding:18px;text-align:center}.kqweb .st{margin-top:10px;font-size:18px}</style>' +
      '<div class="kqweb"><header><b>晴天國小</b><span>班級公告</span><span>作業繳交</span></header><main><h1>自然作業：動物照片報告</h1><div class="by">自然老師・2026/10/12</div>' +
      '<p>要做什麼都寫在說明裡。</p><button type="button" data-kq="dl">下載 ' + REPORT_NAME + '</button>' +
      '<div class="drop">做好的照片交到這裡<br><button type="button" data-kq="upload">上傳</button><div class="st" data-kq="status">尚未繳交</div></div></main></div>';
    var statusEl = cwin.page.querySelector('.st'), upBtn = cwin.page.querySelector('[data-kq=upload]');
    cwin.page.querySelector('[data-kq=dl]').addEventListener('click', function () {
      if (finished) return;
      var name = unique(REPORT_NAME, '下載'), size = new Blob([REPORT]).size;
      ex.addFile('下載', { name: name, text: REPORT, size: size, date: CLOCK });
      lastDl = { name: name, dir: '下載' };
      cwin.download({ name: name, size: size + ' B' });
    });
    function upload(name, path) {
      var f = ex.byName(name, path);
      if (!f || finished) return;
      var why = !read ? NOREAD : wrongPhoto(f);
      if (!why && path !== DIR) why = '這個檔案在' + pretty(path) + '。照片要先放到' + pretty(DIR) + '，再從那裡交。';
      if (!why && name.toLowerCase() !== target.toLowerCase()) why = '你交的檔名是「' + esc(name) + '」，和說明的不一樣。';
      if (why) { statusEl.textContent = '沒有交成功'; miss(why); return; }
      uploaded = true; upBtn.disabled = true; upBtn.style.background = '#64748b';
      statusEl.textContent = '已上傳：' + name + '　繳交成功！';
      advance();
    }
    upBtn.addEventListener('click', function () {
      if (finished) return;
      cwin.openDialog({ fs: dialogFs(), dir: '下載', onPick: upload, onCancel: function () { soft('按到「取消」了，還沒交。'); } });
    });

    /* ---------- 搜尋網站 ---------- */
    var swin = wins.search;
    tabs('search');
    // 右鍵按的是哪一張圖（要在搜尋網站開選單之前記下來）
    swin.root.addEventListener('contextmenu', function (e) {
      var t = e.composedPath()[0];
      if (!t || !t.closest || t.closest('.menu,.dlg')) return;
      var img = t.closest('img') || (t.closest('[data-kq=big]') && t.closest('[data-kq=big]').querySelector('img')) || t.querySelector('img');
      lastImg = img ? img.getAttribute('src') : '';
    }, true);
    // 搜尋網站叫的是「另存新檔」：換成可以逛資料夾、和檔案總管同一份檔案的版本
    var saveAs = swin.saveDialog;
    swin.saveDialog = function (o) {
      var src = lastImg, fs = dialogFs();
      if (!fs[saveDir]) saveDir = '下載';
      saveAs({
        name: unique(o.name, saveDir), fs: fs, dir: saveDir,
        onSave: function (name, path) { store(name, path, src); },
        onCancel: function () { soft('按到「取消」了，圖片沒有存。'); }
      });
    };
    function store(name, path, src) {
      var had = ex.byName(name, path), p = photoOf({ img: src }), kb = p && !p.small ? 96 : 14;
      if (had && !had.dir) { had.img = src; had.size = kb * 1024; had.text = ''; }
      else ex.addFile(path, { name: name, size: kb * 1024, date: CLOCK, img: src });
      saveDir = path; lastDl = { name: name, dir: path };
      swin.download({ name: name, size: kb + ' KB' });
      if (!read) soft(NOREAD, 5000);
      else {
        var why = wrongPhoto({ img: src });
        if (why) miss(why);
        else if (path !== DIR) miss('存到' + pretty(path) + '了，不是說明要的資料夾。可以搬過去，或再存一次。');
        else ctx.hint('');
      }
      advance();
    }
    g = window.GoogleSim.create(swin, {
      assets: assets,
      on: function (ev, d) {
        if (dead || finished) return;
        if (ev === 'ad') miss('那是廣告。');
        else if (ev === 'search') {
          if (!d.key) soft('這裡找不到，看看字有沒有打錯。', 4000);
          else if (d.key === animal) { searched = true; ctx.hint(''); advance(); }
          else if (read) miss('說明要找的是「' + esc(animal) + '」。');
          else soft(NOREAD, 5000);
        } else if (ev === 'pick') unused();
      }
    });

    if (who.guest) checkT = setTimeout(function () { if (!dead) ctx.hint('你現在沒有登入，座號用 1 號。'); }, 50);
    layout(); paintTasks();

    return {
      wide: true,
      destroy: function () { dead = true; clearTimeout(softT); clearTimeout(checkT); g.destroy(); ex.destroy(); cwin.destroy(); swin.destroy(); box.remove(); },
      state: function () { return { cur: cur, total: list.length, tasks: list, done: cur >= list.length }; },
      ready: function () { return !!swin.page.querySelector('.g > *'); },
      // 給測試用
      question: { seed: seed, animal: animal, other: other, filename: target, dir: DIR, rule: rule },
      ex: ex, classWin: cwin, searchWin: swin,
      tab: function () { return tab; },
      front: function () { return shown() ? 'chrome' : ex.state().open ? 'explorer' : ''; }
    };
  };
})();
