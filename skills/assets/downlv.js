/* ============================================================
   電腦快手｜C1 下載檔案、D1 另存圖片（判定器 download＋小步驟）｜made by 資訊老師黃博胤
   網頁在模擬的 Chrome（chromesim.js），檔案在模擬的檔案總管（explorersim.js），
   最下面的 Windows 11 工作列切換兩個視窗。
   params = { site:'school'|'gallery', item:{file, label, text} 或 {file, photo, alt, more:[…]},
              clock, tasks:[{say, check:{type:'saved'|'opened'}, steps:[{say, do, target, done…}]}] }
   判定：真的按下載／另存到「下載」；打開的要是剛剛下載的那個檔案（多一個 (1) 的副本也算）。
   ============================================================ */
(function () {
  'use strict';
  var C = window.Checkers = window.Checkers || {};
  var Guide = window.Guide = window.Guide || {};
  Guide.steps = Guide.steps || {};
  var DIR = '下載';
  function pause(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function esc(s) { return C.util.esc(s); }
  function orig(n) { return String(n).replace(/ ?[(（]\d+[)）](?=\.[^.]*$)/, '').toLowerCase(); }

  var IMG_MENU = [{ label: '在新分頁中開啟圖片' }, { label: '另存圖片...' }, { label: '複製圖片' }, { label: '複製圖片網址' }, { label: '為這張圖片建立 QR 圖碼', icon: 'qr' }, { label: '使用 Google 智慧鏡頭搜尋這張圖片', icon: 'lens' }, '-', { label: '檢查' }];
  var PAGE_MENU = [{ label: '返回' }, { label: '下一頁' }, { label: '重新載入' }, '-', { label: '另存新檔...' }, { label: '列印...' }, '-', { label: '檢視網頁原始碼' }, { label: '檢查' }];

  /* ---------- 練習用的網頁（虛構的學校和網站，網址用保留網域） ---------- */
  function photo(name, small) { return ((window.KQ && KQ.root) || '../') + 'D2/assets/' + encodeURIComponent(name) + (small ? '_s' : '') + '.jpg'; }
  var BASE = '.kqweb{font:16px/1.8 "Microsoft JhengHei",sans-serif;color:#202124;background:#fff;min-height:100%;user-select:none}' +
    '.kqweb header{display:flex;align-items:center;gap:28px;height:52px;padding:0 40px;color:#fff;font-size:14px;white-space:nowrap}.kqweb header b{font-size:21px}' +
    '.kqweb main{display:flex;gap:36px;padding:14px 40px 30px;max-width:1180px;margin:0 auto}.kqweb article{flex:1;min-width:0}.kqweb h1{font-size:26px;line-height:1.4;margin:0 0 4px}' +
    '.kqweb .by{font-size:13px;color:#70757a;margin-bottom:8px}.kqweb p{margin:0 0 10px}.kqweb figure{margin:0 0 10px}.kqweb figcaption{font-size:13px;color:#70757a}' +
    '.kqweb aside{width:220px;flex:none}.kqweb aside h2{font-size:16px;margin:0 0 8px;border-bottom:3px solid #c9c9c9}.kqweb aside li{margin:0 0 6px 18px;font-size:14px}' +
    '.kqweb footer{padding:14px 40px;background:#f1f3f4;font-size:13px;color:#5f6368}';
  function head(name, color, nav) {
    return '<header style="background:' + color + '"><b>' + name + '</b>' + nav.map(function (n) { return '<span>' + n + '</span>'; }).join('') + '</header>';
  }
  var SITES = {
    school: {
      url: 'www.sunny-school.example/class/notice', title: '班級公告 - 晴天國小', color: '#1f7a4d',
      html: function (it) {
        return '<style>' + BASE + '.kqweb .get{display:inline-block;margin:6px 0 14px;padding:10px 24px;background:#1d4e89;color:#fff;border:0;border-radius:6px;font:700 17px "Microsoft JhengHei",sans-serif;cursor:pointer}.kqweb table{border-collapse:collapse;font-size:14px}.kqweb td{border-bottom:1px solid #e3e3e3;padding:6px 26px 6px 0}</style>' +
          '<div class="kqweb">' + head('晴天國小', '#1f7a4d', ['學校首頁', '班級公告', '行事曆', '學習資源']) +
          '<main><article><h1>班級公告</h1><div class="by">導師室・2026/10/12</div>' +
          '<p>' + it.note + '</p><button type="button" class="get" data-kq="dl">' + esc(it.label) + '</button>' +
          '<table><tr><td>2026/10/08</td><td>下星期三戶外教學，記得帶水壺</td></tr><tr><td>2026/10/05</td><td>圖書館借的書請在月底前歸還</td></tr><tr><td>2026/10/01</td><td>運動會大隊接力開始練習</td></tr></table></article>' +
          '<aside><h2>本週提醒</h2><ul><li>星期一穿運動服</li><li>星期四有閱讀課</li><li>午餐後記得刷牙</li></ul></aside></main>' +
          '<footer>© 晴天國小　本站是練習用的網站</footer></div>';
      }
    },
    gallery: {
      url: 'www.photo-diary.example/album', title: '照片日記', color: '#9a3412',
      html: function (it) {
        return '<style>' + BASE + '</style><div class="kqweb">' + head('照片日記', '#9a3412', ['首頁', '最新照片', '動物', '風景']) +
          '<main><article><h1>' + esc(it.alt) + '</h1><div class="by">照片日記編輯室・2026/10/05</div>' +
          '<figure><img data-kq="img" src="' + photo(it.photo) + '" alt="' + esc(it.alt) + '" style="display:block;width:100%;aspect-ratio:11/5;object-fit:cover;object-position:' + (it.pos || '50% 50%') + '"><figcaption>' + esc(it.alt) + '</figcaption></figure>' +
          [it.note].concat(it.text || []).map(function (t) { return '<p>' + t + '</p>'; }).join('') + '</article><aside><h2>你可能想看</h2>' +
          it.more.map(function (m, i) { return '<figure><img data-kq="pic' + i + '" src="' + photo(m[0], true) + '" alt="' + esc(m[1]) + '" style="display:block;width:220px;height:146px;object-fit:cover"><figcaption>' + esc(m[1]) + '</figcaption></figure>'; }).join('') +
          '</aside></main><footer>© 照片日記　本站是練習用的網站</footer></div>';
      }
    }
  };

  C.download = function (el, params, ctx) {
    var site = SITES[params.site], it = params.item, pic = !!it.photo, tasks = params.tasks, list = tasks.map(function (t) { return t.say; });
    var clock = params.clock || '2026-10-12T09:30:00';
    var cur = 0, dead = false, finished = false, saved = false, opened = false, dlgOk = false, unusedT = null;
    var got = {}, br = { open: true, min: false }, front = 'chrome', ex = null, win = null, lastId = null, peek = false;

    var box = document.createElement('div');
    box.className = 'sim';
    box.style.cssText = 'display:flex;flex-direction:column;width:100%;height:100%';
    if (ctx.mode === 'race') box.innerHTML = '<div class="ck-tasks">' + list.map(function (t, k) { return '<div class="task" data-k="' + k + '"><span class="dot">' + (k + 1) + '</span><span>' + esc(t) + '</span></div>'; }).join('') + '</div>';
    var area = document.createElement('div'); area.style.cssText = 'flex:1;min-height:0;position:relative';
    var exBox = document.createElement('div'); exBox.style.cssText = 'position:absolute;inset:0';
    var crBox = document.createElement('div'); crBox.style.cssText = 'position:absolute;left:0;top:0;right:0;bottom:48px;z-index:2';
    area.appendChild(exBox); area.appendChild(crBox); box.appendChild(area); el.appendChild(box);
    function paintTasks() { [].forEach.call(box.querySelectorAll('.task'), function (d, k) { d.classList.toggle('done', k < cur); d.classList.toggle('now', k === cur); d.classList.toggle('is-now', k === cur); }); }
    function soft(text, ms) {
      if (finished) return;
      ctx.hint(text);
      clearTimeout(unusedT);
      unusedT = setTimeout(function () { if (!dead && !finished) ctx.hint(''); }, ms || 3000);
    }
    function unused() { soft('這一關用不到這個。'); }

    /* ---------- 檔案總管 ---------- */
    var old = [
      { name: '午餐菜單.txt', size: 1800, date: '2026-09-21T12:03:00', text: '星期一　咖哩飯\n星期二　肉燥麵' },
      { name: '直笛練習曲.mp3', size: 3100003, date: '2026-10-02T13:11:00' },
      { name: '社團報名表.zip', size: 45118, date: '2026-09-29T09:47:00' }
    ];
    var folders = { 桌面: [], 文件: [{ name: '讀書心得.txt', size: 640, date: '2026-10-06T10:00:00', text: '這本書很好看。' }], 圖片: [], 音樂: [], 影片: [], '本機磁碟 (C:)': [] };
    ex = window.ExplorerSim.create(exBox, {
      files: old, folders: folders, clock: clock, home: '常用', closed: true, recent: old.slice(0, 2),
      readonly: ctx.mode === 'learn',
      on: function (ev, d) { if (!dead && ex) onEx(ev, d); }
    });
    // 點下載泡泡裡的檔案：和真的一樣直接打開，但不算完成
    function openFromBubble() {
      if (!lastId || finished) return;
      peek = true; exBox.style.zIndex = 3; exBox.style.pointerEvents = 'none';
      ex.openOnTop(lastId);
      soft('這次到下載資料夾裡打開它。', 5000);
    }
    function endPeek() {
      if (!peek) return;
      peek = false; exBox.style.zIndex = ''; exBox.style.pointerEvents = '';
      ex.endTop();
    }
    // 打開檔案時總管那一層蓋在上面（點擊到不了 crBox）：點檔案視窗和工作列以外的地方＝回到瀏覽器
    ex.shadow.addEventListener('pointerdown', function (e) { if (peek && !e.target.closest('.app,.task')) endPeek(); }, true);
    function onEx(ev, d) {
      if (ev === 'change' && peek && ex.state().app == null) return endPeek();
      if (ev === 'open' && peek) return;
      if (ev === 'taskbar') { endPeek(); return taskbar(d.app); }
      if (ev === 'close') { if (front === 'explorer') front = 'chrome'; layout(); }
      else if (ev === 'delete') ctx.miss('檔案被刪掉了。按「重來」再做一次。');
      else if (ev === 'unused') unused();
      else if (ev === 'open') {
        var f = ex.file(d.id);
        if (got[d.id] && f && (pic || orig(f.name) === it.file.toLowerCase())) { opened = true; advance(); }
      }
    }

    /* ---------- 兩個視窗：誰在上面 ---------- */
    function shown() { return br.open && !br.min && front === 'chrome'; }
    function layout() {
      crBox.style.display = shown() ? '' : 'none';
      ex.setBrowser({ running: br.open, active: shown() });
    }
    function taskbar(app) {
      if (app === 'explorer') {
        var vis = ex.state().open;
        if (front === 'explorer' && vis) { ex.closeWindow(true); return; }
        front = 'explorer';
        layout();
        if (!vis) ex.openWindow();
      } else if (!br.open) {
        br.open = true; br.min = false; front = 'chrome'; load(); ctx.hint('');
      } else if (shown()) {
        br.min = true; hidden();
      } else { br.min = false; front = 'chrome'; ctx.hint(''); }
      layout();
    }
    // 瀏覽器被縮小或關掉
    function hidden() {
      front = 'explorer';
      if (!saved && !finished) ctx.miss('瀏覽器不見了。點下面工作列的瀏覽器圖示打開。');
    }

    /* ---------- Chrome 和網頁 ---------- */
    win = window.ChromeSim.create(crBox, {
      on: function (ev, d) {
        if (dead) return;
        if (ev === 'unused' && d === '最小化') { br.min = true; hidden(); layout(); }
        else if (ev === 'unused' && (d === '關閉視窗' || d === '關閉分頁')) { br.open = false; win.closeMenu(); win.closeDialog(); win.closeBubble(); hidden(); layout(); }
        else if (ev === 'openfile') openFromBubble();
        else if (ev === 'unused' || ev === 'omnibox' || ev === 'reload') unused();
      }
    });
    function load() {
      win.setURL(site.url);
      win.setTitle(site.title, '<svg width="16" height="16" viewBox="0 0 16 16"><rect width="16" height="16" rx="3" fill="' + site.color + '"/></svg>');
      win.setNav(false, false);
      win.page.innerHTML = site.html(it);
    }
    load();
    function unique(name, dir) {
      var n = name, i = 0, dot = name.lastIndexOf('.');
      while (ex.byName(n, dir)) n = name.slice(0, dot) + ' (' + (++i) + ')' + name.slice(dot);
      return n;
    }
    win.page.addEventListener('click', function (e) {
      if (finished || pic || !e.target.closest('[data-kq=dl]')) return;
      var name = unique(it.file, DIR), size = new Blob([it.text]).size;
      lastId = ex.addFile(DIR, { name: name, text: it.text, size: size, date: clock }); got[lastId] = true;
      win.download({ name: name, size: size + ' B' });
      saved = true; ctx.hint(''); advance();
    });

    // 右鍵：圖片才有「另存圖片...」
    win.page.addEventListener('contextmenu', function (e) {
      e.preventDefault();
      if (finished) return;
      var f = win.frame.getBoundingClientRect(), img = e.target.closest('img');
      var which = !img ? 'page' : img.getAttribute('data-kq') === 'img' ? 'main' : 'other';
      var info = { which: which, url: img && img.getAttribute('src') };
      win.menu(img ? IMG_MENU : PAGE_MENU, e.clientX - f.left, e.clientY - f.top, function (m) { pick(m.label, info); }, info);
    });
    function bad() { return '這是旁邊的小圖。要存的是大張的「' + esc(it.alt) + '」。'; }
    function pick(label, info) {
      if (label !== '另存圖片...') {
        if (info.which === 'page') return unused();
        return ctx.miss(label === '複製圖片' ? '你選到「複製圖片」了。再按一次右鍵，選「另存圖片...」。' : '這一關用不到這個。再按一次右鍵，選「另存圖片...」。');
      }
      var main = info.which === 'main';
      var base = main ? it.file : 'small-picture.jpg';
      var files = {};
      ['桌面', DIR, '文件', '圖片', '音樂', '影片', '本機磁碟 (C:)'].forEach(function (k) { files[k] = []; });
      Object.keys(got).forEach(function (id) {
        var x = ex.file(id), dir = x && ex.folderOf(id);
        if (x && files[dir]) files[dir].push({ name: x.name, size: x.size, date: x.date });
      });
      dlgOk = main;
      win.saveDialog({
        name: unique(base, DIR), fs: files, dir: DIR,
        onSave: function (name, path) { store(name, path, info); },
        onCancel: function () { if (main) ctx.miss('按到「取消」了，圖片沒有存。再按一次右鍵。'); }
      });
      if (!main) ctx.miss(bad() + '先按「取消」。');
    }
    function store(name, path, info) {
      var main = info.which === 'main', had = ex.byName(name, path), id = had && had.id;
      if (!id) id = ex.addFile(path, { name: name, size: main ? 98304 : 14336, date: clock, img: info.url });
      lastId = id;
      win.download({ name: name, size: (main ? 96 : 14) + ' KB' });
      if (!main) return ctx.miss(bad() + '再存一次。');
      got[id] = true;
      if (path !== DIR) return ctx.miss('存到「' + esc(path.split('/').join('」裡的「')) + '」了。再按一次右鍵，這次要存到「下載」。');
      saved = true; ctx.hint(''); advance();
    }

    function advance() {
      while (cur < tasks.length) {
        if (!(tasks[cur].check.type === 'saved' ? saved : opened)) break;
        var i = cur++; paintTasks();
        if (ctx.split) ctx.split(i, list[i]);
      }
      if (cur >= tasks.length && !finished) { finished = true; ctx.hint(''); ctx.pass(); }
    }
    layout(); paintTasks();

    function fileId(name) {
      var id = null;
      Object.keys(got).forEach(function (k) { var f = ex.file(k); if (f && ex.folderOf(k) === DIR && (pic || orig(f.name) === name.toLowerCase())) id = k; });
      var f2 = !id && ex.byName(name, DIR);
      return id || (f2 && f2.id);
    }
    return {
      // 競速頁：用寬版（模擬畫面填滿）
      wide: true,
      destroy: function () { dead = true; clearTimeout(unusedT); ex.destroy(); win.destroy(); },
      state: function () { return { cur: cur, total: list.length, tasks: list, done: cur >= list.length }; },
      ready: function () { return true; },
      ex: ex, win: win,
      // 給引導、示範和測試用
      front: function () { return shown() ? 'chrome' : ex.state().open ? 'explorer' : ''; },
      menuReady: function () { var m = win.menuInfo(); return !!m && m.which === 'main' && !!win.find('ctx:另存圖片...'); },
      dialog: function () { return win.dialogOpen() && dlgOk; },
      taskbar: taskbar,
      fileId: fileId,
      locate: function (t) {
        var m = /^(web|ctx|kq|explorer|taskbar):(.*)$/.exec(t) || [], kind = m[1], v = m[2], n;
        if (kind === 'taskbar') return ex.find(t);
        if (kind === 'explorer') {
          if (this.front() !== 'explorer') return ex.find('taskbar:explorer');
          if (v.indexOf('item:') === 0) { var id = fileId(v.slice(5)); return id && ex.find('item:' + id); }
          return ex.find(v);
        }
        if (!shown()) return ex.find('taskbar:chrome');
        n = win.find(kind === 'ctx' ? t : v);
        return n && n.getClientRects().length ? n : null;
      }
    };
  };

  /* ---------- 小步驟 ---------- */
  Guide.steps.download = function (el, params, api) {
    var H = api.handle, out = [];
    var COND = {
      menu: function () { return H.menuReady(); },
      dialog: function () { return H.dialog(); },
      explorer: function () { return H.front() === 'explorer'; },
      at: function (v) { return H.front() === 'explorer' && H.ex.state().folder === v; }
    };
    params.tasks.forEach(function (t, k) {
      var T = function () { return api.state().cur > k; };
      t.steps.forEach(function (s, j) {
        var target = function () { return H.locate(s.target); };
        var later = t.steps.slice(j + 1);
        var step = { say: s.say, short: s.short, why: s.why, back: s.back };
        step.done = function () {
          if (T()) return true;
          return [s].concat(later).some(function (x) {
            return !!x.done && Object.keys(x.done).every(function (key) { return COND[key](x.done[key]); });
          });
        };
        step.ghost = function (g) {
          g.frame(target);
          return g.move(target, { cursor: 'arrow' }).then(function () { return s.do === 'web-ctx' ? g.rightClick() : s.do === 'dblclick' ? g.dblclick() : g.click(); });
        };
        step.apply = function () {
          if (s.do === 'web-ctx') {
            var img = H.locate(s.target), r = img.getBoundingClientRect();
            img.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + Math.min(r.height / 2, 120) }));
          } else if (s.target === 'taskbar:explorer') H.taskbar('explorer');
          else if (s.target.indexOf('explorer:nav:') === 0) H.ex.go(s.target.split(':')[2]);
          else if (s.target.indexOf('explorer:item:') === 0) H.ex.open(H.fileId(s.target.slice(14)));
          else { var n = H.locate(s.target); if (n && n.click) n.click(); else console.warn('示範步驟沒做成：' + s.say); }
          return pause(650);
        };
        out.push(step);
      });
    });
    return out;
  };
})();

/* ============================================================
   電腦快手｜C7 上傳檔案（判定器 upload＋小步驟）｜made by 資訊老師黃博胤
   班級網站按「上傳」→ Windows「開啟」視窗（chromesim.js 的 openDialog）→ 找到資料夾 → 選檔 → 開啟。
   params = { dir:'圖片/自然作業', file:'石虎觀察.jpg', fs:{路徑:[{name, folder?, size?}]}, homework:'作業名稱', tasks:[找資料夾, 上傳] }
   判定：上傳的檔名和所在資料夾都對。選錯可以再按「上傳」重選。
   ============================================================ */
(function () {
  'use strict';
  var C = window.Checkers = window.Checkers || {}, Guide = window.Guide = window.Guide || {};
  Guide.steps = Guide.steps || {};
  function esc(s) { return window.ChromeSim.esc(s); }
  function pause(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function pretty(p) { return '「' + p.split('/').join('」裡的「') + '」'; }

  C.upload = function (el, p, ctx) {
    var list = p.tasks, dir = p.dir, parts = dir.split('/');
    var cur = 0, dead = false, finished = false, dlg = null, poll = null;
    var box = document.createElement('div');
    box.className = 'sim';
    box.style.cssText = 'display:flex;flex-direction:column;width:100%;height:100%;min-height:420px';
    if (ctx.mode === 'race') box.innerHTML = '<div class="ck-tasks" style="padding:0 12px">' + list.map(function (t, k) { return '<div class="task" data-k="' + k + '"><span class="dot">' + (k + 1) + '</span><span>' + esc(t) + '</span></div>'; }).join('') + '</div>';
    var area = document.createElement('div'); area.style.cssText = 'flex:1;min-height:0;position:relative';
    box.appendChild(area); el.appendChild(box);
    function paint() { [].forEach.call(box.querySelectorAll('.task'), function (d, k) { d.classList.toggle('done', k < cur); d.classList.toggle('now', k === cur); d.classList.toggle('is-now', k === cur); }); }
    var files = JSON.parse(JSON.stringify(p.fs));
    var win = window.ChromeSim.create(area, { on: function (ev) { if (!dead && (ev === 'unused' || ev === 'omnibox' || ev === 'reload')) ctx.hint('這一關用不到這個。'); } });
    win.setURL('www.sunny-school.example/homework');
    win.setTitle('作業繳交 - 晴天國小', '<svg width="16" height="16" viewBox="0 0 16 16"><rect width="16" height="16" rx="3" fill="#1f7a4d"/></svg>');
    win.setNav(false, false);
    win.page.innerHTML = '<style>.kqweb{font:16px/1.8 "Microsoft JhengHei",sans-serif;color:#202124;background:#fff;min-height:100%;user-select:none}' +
      '.kqweb header{display:flex;align-items:center;gap:28px;height:52px;padding:0 40px;background:#1f7a4d;color:#fff;font-size:14px}.kqweb header b{font-size:21px}' +
      '.kqweb main{max-width:760px;margin:0 auto;padding:18px 40px}.kqweb h1{font-size:26px;margin:0 0 8px}.kqweb .ask{font-size:20px;margin:0 0 16px}.kqweb .drop{border:2px dashed #94a3b8;border-radius:10px;padding:22px;text-align:center}' +
      '.kqweb .up{padding:10px 34px;background:#1d4e89;color:#fff;border:0;border-radius:6px;font:700 19px "Microsoft JhengHei",sans-serif;cursor:pointer}.kqweb .st{margin-top:12px;font-size:18px}</style>' +
      '<div class="kqweb"><header><b>晴天國小</b><span>作業繳交</span></header><main><h1>' + esc(p.homework) + '</h1>' +
      '<p class="ask">請交：' + pretty(dir) + '裡的「<b>' + esc(p.file) + '</b>」</p><div class="drop"><button type="button" class="up" data-kq="upload">上傳</button><div class="st" data-kq="status">尚未上傳</div></div></main></div>';
    var statusEl = win.page.querySelector('.st'), upBtn = win.page.querySelector('.up');
    function found() {
      if (cur === 0) { cur = 1; paint(); if (ctx.split) ctx.split(0, list[0]); }
    }
    function open() {
      if (finished) return;
      win.openDialog({
        fs: files, dir: '下載',
        onOpen: function (api) { dlg = api; },
        onPick: pick,
        onCancel: function () { dlg = null; ctx.hint('按到「取消」了。再按一次「上傳」。'); }
      });
    }
    function pick(name, path) {
      dlg = null;
      if (path === dir) found();
      statusEl.textContent = '已上傳：' + name;
      if (path !== dir) { ctx.miss('這個檔案在' + pretty(path) + '，不是老師要的。再按「上傳」，到' + pretty(dir) + '找。'); return; }
      if (name !== p.file) { ctx.miss('你交的是「' + esc(name) + '」，老師要的是「' + esc(p.file) + '」。再按一次「上傳」。'); return; }
      finished = true; statusEl.textContent = '已上傳：' + name + '　繳交成功！'; upBtn.disabled = true; upBtn.style.background = '#64748b';
      cur = 2; paint(); ctx.hint(''); if (ctx.split) ctx.split(1, list[1]); ctx.pass();
    }
    upBtn.addEventListener('click', open);
    poll = setInterval(function () { if (!dead && win.dialogOpen() && dlg && dlg.path() === dir) found(); }, 100);
    paint();
    function selected() { var r = win.root.querySelector('.dlg .fr.sel'); return r ? r.getAttribute('data-name') : ''; }
    function row(n) { var x = win.find('dlg:item:' + n); if (x && x.scrollIntoView) { var r = x.getBoundingClientRect(), b = x.parentNode.getBoundingClientRect(); if (r.bottom > b.bottom || r.top < b.top) x.scrollIntoView({ block: 'nearest' }); } return x; }
    return {
      wide: true,
      destroy: function () { dead = true; clearInterval(poll); win.destroy(); },
      state: function () { return { cur: cur, total: 2, tasks: list, done: cur >= 2 }; },
      ready: function () { return true; },
      win: win,
      dialogAt: function () { return win.dialogOpen() && dlg ? dlg.path() : null; },
      chosen: function () { if (!win.dialogOpen()) return ''; var i = win.root.querySelector('.dlg .name'); return selected() || (i ? i.value : ''); },
      locate: function (t) {
        var m = /^item:(.*)$/.exec(t), n = m ? row(m[1]) : win.find(t);
        return n && n.getClientRects().length ? n : null;
      },
      demo: {
        upload: open,
        go: function (d) { if (dlg) dlg.go(d); },
        select: function () { var x = row(p.file); if (x) x.click(); },
        open: function () { var b = win.find('open'); if (b) b.click(); }
      }
    };
  };

  Guide.steps.upload = function (el, p, api) {
    var H = api.handle, st = function () { return api.state(); }, parts = p.dir.split('/'), T = function () { return st().cur >= 2; };
    var at = function (t) { return function () { return H.locate(t); }; };
    var inDir = function () { return H.dialogAt() === p.dir; };
    function step(say, short, target, done, how, apply, extra) {
      var s = { say: say, short: short, done: function () { return T() || done(); },
        ghost: function (g) { g.frame(at(target)); return g.move(at(target), { cursor: 'arrow' }).then(function () { return how === 'dbl' ? g.dblclick() : g.click(); }); },
        apply: function () { apply(); return pause(650); } };
      for (var k in extra) s[k] = extra[k];
      return s;
    }
    var gone = '視窗關掉了，再按一次「上傳」。';
    return [
      step('按網頁上的「上傳」', '按上傳', 'upload', function () { return H.dialogAt() !== null; }, 'left', H.demo.upload, { why: '會跳出「開啟」視窗，讓你挑檔案。' }),
      step('點左邊的「' + esc(parts[0]) + '」', '點' + parts[0], 'dlg:nav:' + parts[0], function () { var d = H.dialogAt(); return d !== null && (d === parts[0] || d.indexOf(parts[0] + '/') === 0); }, 'left', function () { H.demo.go(parts[0]); }, { back: gone }),
      step('快按兩下「' + esc(parts[1]) + '」資料夾', '打開資料夾', 'item:' + parts[1], inDir, 'dbl', function () { H.demo.go(p.dir); }, { back: gone }),
      step('點一下「' + esc(p.file) + '」', '選檔案', 'item:' + p.file, function () { return inDir() && H.chosen() === p.file; }, 'left', H.demo.select, { why: '看清楚名字，有些檔案長得很像。', back: gone }),
      step('按「開啟(O)」', '按開啟', 'open', function () { return false; }, 'left', H.demo.open, { back: gone })
    ];
  };
})();
