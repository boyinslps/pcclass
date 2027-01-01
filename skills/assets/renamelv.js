/* ============================================================
   電腦快手｜檔案總管的判定器：rename（C2）、files（C3、C5、C6、F1）＋小步驟｜made by 資訊老師黃博胤
   畫面用 explorersim.js 的模擬檔案總管。
   params = { files:[…], menu:'win11'|'classic', clock,
              tasks:[{say, check:{from, to}, steps:[{say, do, target, done…}]}] }
   判定：要是「原本那個檔案」被改成目標名稱。
   ============================================================ */
(function () {
  'use strict';
  var C = window.Checkers = window.Checkers || {};
  var Guide = window.Guide = window.Guide || {};
  Guide.steps = Guide.steps || {};

  function fillIds(obj) {
    var w = C.util.who();
    return JSON.parse(JSON.stringify(obj).replace(/\{grade\}/g, w.g).replace(/\{class\}/g, w.c).replace(/\{seat\}/g, w.s));
  }
  // 改名比對：忽略全形數字、空白、前面的 0
  function nname(s) { return String(s).replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); }).replace(/\s+/g, '').replace(/\d+/g, function (d) { return String(+d); }).toLowerCase(); }
  function pause(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  C.rename = function (el, params, ctx) {
    var p = fillIds(params), esc = C.util.esc, dead = false, finished = false, cur = 0, unusedT = null;
    var list = p.tasks.map(function (t) { return t.say; });
    var box = document.createElement('div');
    box.className = 'sim';
    box.style.cssText = 'display:flex;flex-direction:column;width:100%;height:100%';
    // 競速頁沒有左欄，題目要寫在畫面上方
    if (ctx.mode === 'race') box.innerHTML = '<div class="ck-tasks">' + list.map(function (t, k) { return '<div class="task" data-k="' + k + '"><span class="dot">' + (k + 1) + '</span><span>' + esc(t) + '</span></div>'; }).join('') + '</div>';
    var area = document.createElement('div');
    area.style.cssText = 'flex:1;min-height:0;position:relative';
    box.appendChild(area); el.appendChild(box);

    var ex = window.ExplorerSim.create(area, {
      files: p.files, folders: p.folders, menu: p.menu, clock: p.clock,
      blurCommit: ctx.mode !== 'learn', readonly: ctx.mode === 'learn',
      on: function (ev, d) { if (!dead) on(ev, d); }
    });
    var ids = p.tasks.map(function (t) { var f = ex.byName(t.check.from); return f && f.id; });

    function ok(k) { var f = ex.file(ids[k]); return !!f && f.name.toLowerCase() === p.tasks[k].check.to.toLowerCase() && ex.state().files.some(function (x) { return x.id === ids[k]; }); }
    function paintTasks() {
      [].forEach.call(box.querySelectorAll('.task'), function (d, k) { d.classList.toggle('done', k < cur); d.classList.toggle('now', k === cur); d.classList.toggle('is-now', k === cur); });
    }
    function advance() {
      while (cur < p.tasks.length && ok(cur)) { var i = cur++; paintTasks(); if (ctx.split) ctx.split(i, list[i]); }
      if (cur >= p.tasks.length && !finished) { finished = true; ctx.hint(''); ctx.pass(); }
    }
    function renameMiss(t, got) {
      var want = t.check.to, w = nname(want), g = nname(got), e = (w.match(/\.[^.]+$/) || [''])[0];
      if (g === w) return ctx.miss('名字裡有全形字、空格或多了 0。改成剛好是「' + esc(want) + '」。');
      if (g === w + e) return ctx.miss('多了一個 ' + e + '。後面本來就有了，只要改前面的名字。');
      if (g === w.slice(0, -e.length)) return ctx.miss('後面的 ' + e + ' 不見了！改名時只改前面，' + e + ' 要留著。');
      if (g === nname(t.check.from)) return;
      ctx.miss('現在叫「' + esc(got) + '」，和「' + esc(want) + '」不一樣。再改一次。');
    }
    function soft(text, ms) {
      ctx.hint(text);
      clearTimeout(unusedT);
      unusedT = setTimeout(function () { if (!dead && !finished) ctx.hint(''); }, ms || 2500);
    }
    function on(ev, d) {
      if (finished) return;
      var t = p.tasks[cur];
      if (!t) return;
      if (ev === 'rename') {
        if (d.id !== ids[cur]) ctx.miss('改到別的檔案了。按 Ctrl＋Z 改回來，再改「' + esc(t.check.from) + '」。');
        else if (d.to !== t.check.to) renameMiss(t, d.to);
        advance();
      } else if (ev === 'undo') advance();
      else if (ev === 'dialog') {
        if (d.type === 'ext') ctx.miss('後面的副檔名不能改。按「否」，再改一次。');
        else ctx.miss('已經有一個叫這個名字的檔案。按「否」，再改一次。');
      } else if (ev === 'invalid') ctx.miss('檔名不能用 \\ / : * ? " &lt; &gt; | 這些符號。');
      else if (ev === 'delete') ctx.miss('檔案被刪掉了。按 Ctrl＋Z 拿回來。');
      else if (ev === 'close') ctx.miss('檔案總管不見了。點下面工作列的檔案總管圖示打開。');
      else if (ev === 'reopen') ctx.hint('');
      else if (ev === 'open') soft('這是打開檔案。看完按右上角的叉叉。', 4000);
      else if (ev === 'unused') soft('這一關用不到這個。');
    }
    if (C.util.who().guest) setTimeout(function () { if (!dead) ctx.hint('你現在沒有登入，檔名先用 4 年 1 班 1 號來練習。'); }, 50);
    paintTasks();

    return {
      // 競速頁用寬版（模擬畫面填滿）
      wide: true,
      destroy: function () { dead = true; clearTimeout(unusedT); ex.destroy(); },
      state: function () { return { cur: cur, total: list.length, tasks: list, done: cur >= list.length }; },
      ready: function () { return true; },
      ex: ex,
      target: function (k) { return ids[k || 0]; },
      locate: function (target) {
        var i = ids[Math.min(cur, ids.length - 1)];
        return ex.find(target === 'item' ? 'item:' + i : target);
      }
    };
  };

  /* ---------- 小步驟 ---------- */
  Guide.steps.rename = function (el, params, api) {
    var p = fillIds(params), H = api.handle, ex = H.ex, out = [];
    p.tasks.forEach(function (t, k) {
      var id = H.target(k);
      var T = function () { return api.state().cur > k; };
      var renaming = function () { var r = ex.state().renaming; return !!r && r.id === id; };
      var COND = {
        at: function (v) { var s = ex.state(); return s.open && s.folder === v; },
        menu: function (v) { var s = ex.state(); return s.menu && s.menuFor === id && !!ex.find('menu:' + v); },
        renaming: renaming,
        value: function (v) { return renaming() && ex.state().renaming.value === v; },
        menuOrRename: function () { return COND.menu('重新命名') || renaming(); }
      };
      var ext = (/\.[^.]*$/.exec(t.check.to) || [''])[0];
      function ensureRename() { if (!renaming()) ex.startRename(id); }
      t.steps.forEach(function (s, j) {
        var target = function () {
          var st = ex.state();
          // 檔案總管還開著、只是走到別的資料夾：指左邊的資料夾
          if (s.fallback && st.open) return H.locate('nav:下載');
          return H.locate(s.target);
        };
        var later = t.steps.slice(j + 1);
        var step = { say: s.say, short: s.short, why: s.why, back: s.back, fallback: s.fallback };
        step.done = function () {
          if (T()) return true;
          return [s].concat(later).some(function (x) {
            return !!x.done && Object.keys(x.done).every(function (key) { return COND[key](x.done[key]); });
          });
        };
        step.ghost = function (g) {
          if (s.do === 'key') return g.keys([s.key], { near: function () { return H.locate('rename'); } });
          g.frame(target);
          if (s.do === 'type') return g.move(target, { cursor: 'arrow', at: [0.8, 0.8] }).then(function () { return g.wait(1100); });
          return g.move(target, { cursor: 'arrow' }).then(function () { return s.do === 'rightclick' ? g.rightClick() : g.click(); });
        };
        step.apply = function () {
          if (s.do === 'rightclick') ex.openMenuOn(id);
          else if (s.do === 'click' && s.target === 'menu:重新命名') { if (!ex.state().menu) ex.openMenuOn(id); ex.pickMenu('重新命名'); }
          else if (s.do === 'click') ex.openWindow();
          else if (s.do === 'key') { if (!renaming()) { ensureRename(); ex.setRenameText(s.text || t.check.to); } ex.commit(); }
          else if (s.do === 'type') {
            ensureRename();
            var full = s.text + ext, n = 0;
            return (function next() {
              if (!renaming() || n >= s.text.length) { if (renaming()) ex.setRenameText(full); return pause(600); }
              n++; ex.setRenameText(s.text.slice(0, n) + ext);
              return pause(120).then(next);
            })();
          }
          return pause(650);
        };
        out.push(step);
      });
    });
    return out;
  };
  /* ============================================================
     通用檔案判定器 files（C3、C5、C6、F1）
     tasks[].check：
       {type:'newfolder', name}        下載裡多了一個這個名字的資料夾
       {type:'move', files, to}        原本那些檔案搬進 下載/to（不能多搬、不能用複製）
       {type:'select', files}          選起來的剛好是這幾個
       {type:'minimized'}／{type:'visible'}  視窗縮到工作列／叫回來
     判定只看檔案總管現在的狀態，用什麼做法都可以。
     ============================================================ */
  C.files = function (el, params, ctx) {
    var p = fillIds(params), esc = C.util.esc, dead = false, finished = false, cur = 0, softT = null, lastSel = [], naming = null;
    var list = p.tasks.map(function (t) { return t.say; });
    var box = document.createElement('div');
    box.className = 'sim';
    box.style.cssText = 'display:flex;flex-direction:column;width:100%;height:100%';
    if (ctx.mode === 'race') box.innerHTML = '<div class="ck-tasks">' + list.map(function (t, k) { return '<div class="task" data-k="' + k + '"><span class="dot">' + (k + 1) + '</span><span>' + esc(t) + '</span></div>'; }).join('') + '</div>';
    var area = document.createElement('div');
    area.style.cssText = 'flex:1;min-height:0;position:relative';
    box.appendChild(area); el.appendChild(box);
    var ex = window.ExplorerSim.create(area, {
      files: p.files, folders: p.folders, menu: p.menu, clock: p.clock, minimized: p.minimized,
      blurCommit: ctx.mode !== 'learn', readonly: ctx.mode === 'learn',
      on: function (ev, d) { if (!dead) on(ev, d); }
    });
    var first = ex.state().files.map(function (f) { return f.id; });
    function idOf(n) { var f = ex.byName(n, '下載'); return f && f.id; }
    var ids = {};
    p.files.forEach(function (f) { ids[f.name] = idOf(f.name); });
    function same(a, b) { return a.length === b.length && a.every(function (x) { return b.indexOf(x) >= 0; }); }
    function made(name) {
      return ex.state().files.filter(function (f) { return f.folder && first.indexOf(f.id) < 0 && nname(f.name) === nname(name); })[0];
    }
    // 搬進指定資料夾的（這一關開始後才搬的）
    function ok(k) {
      var c = p.tasks[k].check, s = ex.state();
      if (c.type === 'newfolder') return !!made(c.name) && !s.renaming;
      if (c.type === 'minimized') return s.min;
      if (c.type === 'visible') return s.open;
      if (c.type === 'select') return s.open && same(s.selection, c.files.map(function (n) { return ids[n]; }));
      var want = [];
      p.tasks.slice(0, k + 1).forEach(function (t) { if (t.check.type === 'move' && t.check.to === c.to) want = want.concat(t.check.files); });
      var all = [];
      p.tasks.forEach(function (t) { if (t.check.type === 'move' && t.check.to === c.to) all = all.concat(t.check.files); });
      var inside = p.files.filter(function (f) { return ex.folderOf(ids[f.name]) === '下載/' + c.to; }).map(function (f) { return f.name; });
      return want.every(function (n) { return inside.indexOf(n) >= 0; }) && inside.every(function (n) { return all.indexOf(n) >= 0; });
    }
    function paintTasks() {
      [].forEach.call(box.querySelectorAll('.task'), function (d, k) { d.classList.toggle('done', k < cur); d.classList.toggle('now', k === cur); d.classList.toggle('is-now', k === cur); });
    }
    function advance() {
      while (cur < p.tasks.length && ok(cur)) { var i = cur++; paintTasks(); if (ctx.split) ctx.split(i, list[i]); }
      if (cur >= p.tasks.length && !finished) { finished = true; ctx.hint(''); ctx.pass(); }
    }
    function soft(text, ms) {
      ctx.hint(text); clearTimeout(softT);
      softT = setTimeout(function () { if (!dead && !finished) ctx.hint(''); }, ms || 2500);
    }
    function nameOf(id) { var f = ex.file(id); return f ? f.name : ''; }
    function on(ev, d) {
      if (finished) return;
      var t = p.tasks[cur]; if (!t) return;
      var c = t.check;
      if (ev === 'newfolder') naming = d.id;
      else if (ev === 'change' && naming && !ex.state().renaming) {
        // 名字沒改就按了 Enter：不會有改名事件
        if (c.type === 'newfolder' && /^新增資料夾/.test(nameOf(naming))) ctx.miss('名字要是「' + esc(c.name) + '」。在資料夾上按右鍵，點「重新命名(M)」再改。');
        naming = null;
      }
      if (ev === 'move') {
        var bad = c.type === 'move' && d.to !== '下載/' + c.to;
        var extra = c.type === 'move' && d.ids.map(nameOf).filter(function (n) { return !p.tasks.some(function (x) { return x.check.type === 'move' && x.check.files.indexOf(n) >= 0; }); })[0];
        if (bad) ctx.miss('搬到「' + esc(d.to.split('/').pop()) + '」了。按 Ctrl＋Z 拿回來，要搬進「' + esc(c.to) + '」。');
        else if (extra) ctx.miss('「' + esc(extra) + '」不用搬。按 Ctrl＋Z 拿回來。');
      } else if (ev === 'copy') ctx.miss('這是「複製」，原本的檔案沒有搬走。按 Ctrl＋Z，改用拖曳或「剪下」。');
      else if (ev === 'delete') ctx.miss('檔案被刪掉了。按 Ctrl＋Z 拿回來。');
      else if (ev === 'rename' && c.type === 'newfolder' && first.indexOf(d.id) >= 0) ctx.miss('這是改到原本的東西。按 Ctrl＋Z，再新增一個資料夾。');
      else if (ev === 'rename' && c.type === 'newfolder' && nname(d.to) !== nname(c.name)) ctx.miss('名字要是「' + esc(c.name) + '」。在資料夾上按右鍵，點「重新命名(M)」再改。');
      else if (ev === 'rename' && c.type !== 'newfolder') ctx.miss('改到名字了。按 Ctrl＋Z 改回來。');
      else if (ev === 'newfolder' && c.type !== 'newfolder') ctx.miss('不用新增資料夾。按 Ctrl＋Z 收回。');
      else if (ev === 'select' && c.type === 'select') {
        var want = c.files.map(function (n) { return ids[n]; });
        var wrong = d.ids.filter(function (x) { return want.indexOf(x) < 0; })[0];
        if (c.files.length > 1 && !d.ctrl && !d.shift && lastSel.length > 1) ctx.miss('剛剛選的不見了。點第二個以後，要按住 Ctrl。');
        else if (wrong && d.ids.length > 1) ctx.miss('「' + esc(nameOf(wrong)) + '」不用選。按住 Ctrl 再點它一次，就會取消。');
        else if (wrong) ctx.miss('這是「' + esc(nameOf(wrong)) + '」，不是題目要的。');
        lastSel = d.ids;
      } else if (ev === 'close') {
        if (!d.min) ctx.miss(c.type === 'minimized' ? '叉叉是關掉視窗。點工作列打開，再按「－」縮小。' : '視窗被關掉了。點下面工作列的檔案總管圖示打開。');
        else if (c.type !== 'minimized') soft('視窗縮到下面了。點工作列的檔案總管叫回來。', 4000);
      } else if (ev === 'reopen') ctx.hint('');
      else if (ev === 'open') soft('這是打開檔案。看完按右上角的叉叉。', 4000);
      else if (ev === 'unused') soft('這一關用不到這個。');
      // 事件是在動作做到一半時送出的，做完再判定
      setTimeout(function () { if (!dead && !finished) advance(); }, 0);
    }
    paintTasks();
    return {
      wide: true,
      destroy: function () { dead = true; clearTimeout(softT); ex.destroy(); },
      state: function () { return { cur: cur, total: list.length, tasks: list, done: cur >= list.length }; },
      ready: function () { return true; },
      ex: ex,
      id: function (n) { return ids[n]; },
      made: made,
      poke: function () { setTimeout(function () { if (!dead && !finished) advance(); }, 0); },
      // target 例：item:檔名、folder:資料夾名、blank、menu:新增、rename、taskbar:explorer、win:min
      locate: function (target) {
        var m = /^item:(.*)$/.exec(target);
        return ex.find(m ? 'item:' + ids[m[1]] : target);
      }
    };
  };

  Guide.steps.files = function (el, params, api) {
    var p = fillIds(params), H = api.handle, ex = H.ex, out = [];
    function S() { return ex.state(); }
    p.tasks.forEach(function (t, k) {
      var T = function () { return api.state().cur > k; };
      var c = t.check;
      var newId = function () { var r = S().renaming; return r && !p.files.some(function (f) { return H.id(f.name) === r.id; }) ? r.id : null; };
      var picked = function () {
        var want = (c.files || []).map(H.id), sel = S().selection;
        return sel.every(function (x) { return want.indexOf(x) >= 0; }) ? sel.length : 0;
      };
      var nextPick = function () { var sel = S().selection; return (c.files || []).filter(function (n) { return sel.indexOf(H.id(n)) < 0; })[0] || c.files[c.files.length - 1]; };
      var inside = function (n) { return ex.folderOf(H.id(n)) === '下載/' + c.to; };
      var dragging = function (n) { return S().dragging === H.id(n); };
      var COND = {
        at: function (v) { var s = S(); return s.open && s.folder === v; },
        newmenu: function () { var s = S(); return s.menu && !s.menuFor && !!(ex.find('menu:新增') || ex.find('menu:資料夾')); },
        submenu: function () { return !!ex.find('menu:資料夾'); },
        renaming: function () { return !!newId() || !!H.made(c.name); },
        value: function (v) { var r = S().renaming; return (!!newId() && r.value === v) || !!H.made(v); },
        minimized: function () { return S().min; },
        visible: function () { return S().open; },
        picked: function (v) { return picked() >= v; },
        pressing: function (v) { return S().pressing === H.id(v) || inside(v); },
        over: function (v) { return inside(v) || dragging(v) && S().over === '下載/' + c.to; },
        moved: inside
      };
      t.steps.forEach(function (s, j) {
        var later = t.steps.slice(j + 1);
        var name = function () { return s.pick ? nextPick() : s.item; };
        var target = function () {
          var st = S();
          if (st.open && st.folder !== '下載') return H.locate('nav:下載');
          return H.locate(s.pick ? 'item:' + nextPick() : s.target);
        };
        var step = { why: s.why, back: s.back, fallback: s.fallback };
        ['say', 'short'].forEach(function (key) {
          Object.defineProperty(step, key, { enumerable: true, get: function () { return s.pick ? String(s[key]).split('{name}').join(C.util.esc(nextPick())) : s[key]; } });
        });
        step.done = function () {
          if (T()) return true;
          return [s].concat(s.strict ? [] : later).some(function (x) {
            return !!x.done && Object.keys(x.done).every(function (key) { return COND[key](x.done[key]); });
          });
        };
        step.ghost = function (g) {
          if (s.do === 'key') return g.keys([s.key], { near: function () { return H.locate('rename'); } });
          if (s.do === 'drag' || s.do === 'drop') {
            var from = function () { return H.locate('item:' + s.item); }, to = function () { return H.locate('folder:' + c.to); };
            g.frame(from); g.frame(to);
            return g.drag(from, to, { carry: s.item });
          }
          g.frame(target);
          if (s.do === 'press') return g.hold(target);
          if (s.do === 'type') return g.move(target, { cursor: 'arrow', at: [0.8, 0.8] }).then(function () { return g.wait(1100); });
          if (s.do === 'ctrlclick') g.keys(['Ctrl'], { near: target, hold: true });
          return g.move(target, { cursor: 'arrow' }).then(function () { return s.do === 'rightclick' ? g.rightClick() : g.click(); });
        };
        step.apply = function () {
          if (s.do === 'rightclick') ex.openBlankMenu();
          else if (s.do === 'click' && s.target === 'menu:新增') { if (!S().menu) ex.openBlankMenu(); ex.pickMenu('新增'); }
          else if (s.do === 'click' && s.target === 'menu:資料夾') { if (!ex.find('menu:資料夾')) { ex.openBlankMenu(); ex.pickMenu('新增'); } ex.pickMenu('資料夾'); }
          else if (s.do === 'click' && s.target === 'win:min') ex.closeWindow(true);
          else if (s.do === 'click' && s.target === 'taskbar:explorer') ex.openWindow();
          else if (s.do === 'click') ex.select(H.id(name()));
          else if (s.do === 'ctrlclick') ex.toggle(H.id(name()));
          else if (s.do === 'key') ex.commit();
          else if (s.do === 'drag' || s.do === 'drop') { if (s.do === 'drop') ex.move([H.id(s.item)], '下載/' + c.to); }
          else if (s.do === 'type') {
            if (!newId()) ex.newFolder();
            var n = 0;
            return (function next() {
              if (!S().renaming || n >= s.text.length) return pause(600);
              n++; ex.setRenameText(s.text.slice(0, n));
              return pause(120).then(next);
            })();
          }
          // apply 不經過滑鼠，手動觸發一次判定
          if (H.poke) H.poke();
          return pause(650);
        };
        out.push(step);
      });
    });
    return out;
  };
})();
