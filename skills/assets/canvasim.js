/* =====================================================================
   電腦快手｜模擬影片編輯器（window.CanvaSim）｜made by 資訊老師黃博胤
   版面與尺寸照老師電腦 1536×674 與 1366×570 的實拍（_參考圖/canva/，不可發布）。
   圖示全部自己畫；不放原廠標誌、不下載原廠素材。

   用法：var ed = CanvaSim.create(el, state, {clipboard, on, readonly});
     clipboard()：回傳剛複製的圖 {src, w, h, tag} 或 null（Ctrl+V 時呼叫）
     state.uploads：上傳面板的圖 [{src, w, h, tag}]，點一下插進主軌
     on(事件, 資料)：insert、detach、paste、change、select、delete、undo、redo、play、played、unused
   判定：CanvaSim.judge(ed.state())
   ===================================================================== */
(function () {
  'use strict';
  if (window.CanvaSim) return;

  var PX = 24;          // 時間軸 1 秒＝24px（實拍：0秒→10秒＝240px）

  /* ===== 編輯器的反應。「實拍」＝2026-12-31 在 1366×570 看過；其餘未比對 =====
     實拍：點上傳的圖→主軌、滿版裁切、5 秒、接在最後一段後面、選取、播放線停在結尾前；
     右鍵「分離圖片背景」→頁寬 80% 的元素；播放從播放線開始、播完停在結尾；畫布 10% 不上移。
     未比對：Ctrl+V 貼上、主軌片段拖曳與拉長（現在不能動，別寫進關卡步驟）、拉片段邊緣、畫布拖圖的對齊線、吸附距離、1366×657。 */
  var CFG = {
    pasteStart: 'playhead',   // 未比對。貼上的片段從哪裡開始：'playhead' 或 'zero'
    pasteDur: 5,              // 貼上的片段長度（秒）
    pasteBoxW: 1080,          // 貼上的圖最大寬高（畫布 1080×1920 的單位），等比縮放、置中
    pasteBoxH: 1440,
    pasteSelect: true,        // 貼上後是否自動選取
    overlap: 'newRow',        // 同一時間已經有圖：'newRow'（另起一排、疊在上面）
    insertDur: 5,             // 實拍：點上傳的圖插進主軌的長度
    detachW: 0.8,             // 實拍：分離背景後圖寬＝頁寬的幾倍
    snapPx: 8,                // 時間軸吸附距離（螢幕 px）
    canvasSnapPx: 6,          // 畫布置中吸附距離（螢幕 px）
    minDur: 0.5,              // 片段最短秒數
    step: 0.1,                // 時間的最小單位（秒）
    playEnd: 'stay',          // 播完：'stay' 停在最後、'rewind' 回到 0
    playFromStartAtEnd: true, // 停在最後時按播放，從頭播
    rowH: 32,                 // 每多一排圖片，時間軸往上長多少（含 1366×657 的縮放方式：畫布縮小、底部固定）
    tlBase: 225,              // 沒有圖片時的時間軸高度
    pageMinH: 100,            // 矮視窗時畫布最矮
    shortH: 640, shortTop: 98 // 實拍：矮視窗畫布上緣在 98（1366×570 剛好 10%），上面被文字工具列蓋住是正常的
  };
  /* ===== 判定的容許值（老師可調） ===== */
  var RULE = { timeTol: 0.5, subTop: 1630, minW: 300, visible: 0.6 };
  var T0 = 450;         // 時間軸 0 秒的 x
  var SUBY = 1690, SUBFS = 120;   // 字幕中心高度與字級（畫布單位，實拍）

  function s(d, w, h, o) {
    o = o || {};
    return '<svg width="' + (w || 24) + '" height="' + (h || 24) + '" viewBox="0 0 ' + (w || 24) + ' ' + (h || 24) + '" fill="' + (o.fill || 'none') + '" stroke="' + (o.stroke || 'currentColor') + '" stroke-width="' + (o.sw || 1.6) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  }
  var P = {
    home: '<path d="M4.500 10q0-1 .8-1.6l5.500-4.3q1.2-.9 2.4 0l5.500 4.300q.8.600.8 1.600v7.500q0 2-2 2h-11q-2 0-2-2z"/><rect x="10" y="12.500" width="4" height="4.500" rx="1.800"/>',
    pencil: '<path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3"/>',
    down: '<path d="m7 10 5 5 5-5"/>',
    cloudok: '<path d="M7 18a4 4 0 0 1-.6-8A6 6 0 0 1 18 9.5a4.3 4.3 0 0 1-.5 8.5z"/><path d="m9.5 13 2 2 3.5-3.5"/>',
    chart: '<path d="M4 20h16M7 17v-5M12 17V6M17 17v-8"/>',
    chat: '<path d="M12 4a8 8 0 1 1-4 15l-4 1 1-4a8 8 0 0 1 7-12z"/>',
    tpl: '<rect x="3.500" y="3.500" width="17" height="17" rx="4.500"/><path d="M13.500 3.500v17M13.500 10.500h7"/>',
    elem: '<path d="M7 10.500 3.800 7.300a2.3 2.3 0 0 1 3.2-3.200 2.300 2.300 0 0 1 3.200 3.200zM14.500 3.700v6.600l5.800-3.300z"/><circle cx="16.800" cy="17" r="3.600"/><path d="M6 18.500v-5l5-1v5"/><g fill="currentColor" stroke="none"><circle cx="4.600" cy="18.700" r="1.800"/><circle cx="9.600" cy="17.700" r="1.800"/></g>',
    text: '<path d="M5 7V5h14v2M12 5v14M9.500 19h5"/>',
    brand: '<rect x="3" y="9.500" width="18" height="11.500" rx="4"/><path d="M7 7q4-2.500 9-1M9.500 3.800q3-1.300 6-.3M10 13.800a1.700 1.700 0 1 0 0 2.900"/><circle cx="15" cy="15.200" r="1.600"/>',
    crown: '<path d="m2 4 3 2.500L7 2l2 4.500L12 4l-1 7H3z" />',
    upload: '<path d="M7 19a4.500 4.500 0 0 1-.8-8.9A6 6 0 0 1 17.8 9.500a4.8 4.8 0 0 1-.6 9.500z" fill="currentColor" stroke="none"/><path d="M12 19.500v-6.5m-2.800 2.500L12 12.700l2.800 2.800" stroke="#fff" stroke-width="1.800"/>',
    tool: '<path d="m8 14.500 1-4L16.500 3a2.100 2.100 0 0 1 3 3L12 13.500zM15 4.500l3 3"/><path d="M7 15.500H5a1.500 1.500 0 0 0 0 3h13a1.500 1.500 0 0 1 0 3H8"/>',
    folder: '<path d="M3.500 6.500a2.500 2.500 0 0 1 2.500-2.500h3.500q1 0 1.6.800l1 1.200h6a2.500 2.500 0 0 1 2.400 2.500V17a3 3 0 0 1-3 3h-11a3 3 0 0 1-3-3zM3.500 10.500h17"/>',
    apps: '<rect x="3.500" y="3.500" width="7" height="7" rx="2.500"/><rect x="13.500" y="3.500" width="7" height="7" rx="2.500"/><rect x="3.500" y="13.500" width="7" height="7" rx="2.500"/><path d="M17 13.500v7M13.500 17h7"/>',
    search: '<circle cx="10.500" cy="10.500" r="6.500"/><path d="m15.500 15.500 5 5"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    chev: '<path d="m14 7-5 5 5 5"/>',
    split: '<path d="M9 5H5a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h4M15 5h4a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1h-4M12 3v18"/>',
    clock: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.500 2"/>',
    align: '<path d="M4 6h16M7 10h10M4 14h16M7 18h10"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.500" cy="6" r="1"/><circle cx="4.500" cy="12" r="1"/><circle cx="4.500" cy="18" r="1"/>',
    spacing: '<path d="M7 6V4h10v2M12 4v10M10 14h4M3.500 19.500h17M6.500 17l-3 2.500 3 2.500M17.500 17l3 2.500-3 2.500"/>',
    vert: '<path d="M3 6V4h11v2M8.500 4v16M6.500 20h4M18 4v16m-3-3.500 3 3.500 3-3.500"/>',
    alpha: '<g fill="currentColor" stroke="none"><path d="M3 2h4v4H3zM3 10h4v4H3zM3 18h4v4H3z"/><path d="M7 6h4v4H7zM7 14h4v4H7z" opacity=".75"/><path d="M11 2h4v4h-4zM11 10h4v4h-4zM11 18h4v4h-4z" opacity=".45"/><path d="M15 6h4v4h-4zM15 14h4v4h-4z" opacity=".25"/><path d="M19 2h3v4h-3zM19 10h3v4h-3zM19 18h3v4h-3z" opacity=".12"/></g>',
    roller: '<rect x="5" y="3" width="13" height="6" rx="1.500"/><path d="M18 6h2v5h-8v3M10.500 14h3v7h-3z"/>',
    comment: '<path d="M12.500 3.800C7.500 3.600 3.500 7 3.500 11.500c0 3 1.800 5.300 4.500 6.500l1.500 3 2.5-2.500c4.500 0 8-2.500 8.500-6.500M18.500 2v7M15 5.500h7"/>',
    lock: '<rect x="4.500" y="10" width="15" height="11" rx="2.500"/><path d="M8 10V6.500a4 4 0 0 1 8 0V7"/><path d="M12 14.500v2.500" stroke-width="2.400"/>',
    dup: '<path d="M7 16H5.500a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1.500"/><rect x="8.500" y="8" width="12.500" height="13" rx="2.500"/><path d="M14.800 11.500v6M11.800 14.500h6"/>',
    trash: '<path d="M3 6h18M8.500 6V4.500q0-1.500 1.500-1.500h4q1.500 0 1.500 1.500V6M5.500 6l.8 13q.1 2 2 2h7.4q1.9 0 2-2l.8-13M10 10v7M14 10v7"/>',
    more: '<g fill="currentColor" stroke="none"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></g>',
    rotate: '<path d="M19 9a7.500 7.500 0 0 0-13-1.500M5 15a7.500 7.500 0 0 0 13 1.500M6 3.500v4h4M18 20.500v-4h-4"/>',
    note: '<path d="M9 18V6l10-2v12"/><circle cx="6.500" cy="18" r="2.500"/><circle cx="16.500" cy="16" r="2.500"/>',
    monitor: '<rect x="3" y="4" width="18" height="12" rx="1"/><path d="M6 20h12"/>',
    pages: '<rect x="3" y="2.500" width="18" height="12" rx="1"/><path d="M3 17.500h4v4H3zM10 17.500h4v4h-4zM17 17.500h4v4h-4z"/>',
    grid: '<rect x="4" y="4" width="6.500" height="6.500" rx="1.500"/><rect x="13.500" y="4" width="6.500" height="6.500" rx="1.500"/><rect x="4" y="13.500" width="6.500" height="6.500" rx="1.500"/><rect x="13.500" y="13.500" width="6.500" height="6.500" rx="1.500"/>',
    full: '<path d="M14 4h6v6M20 4l-6 6M10 20H4v-6M4 20l6-6"/>',
    undo: '<path d="M9 6 4 11l5 5M4 11h10a6 6 0 0 1 0 12" transform="translate(0 -2)"/>',
    redo: '<path d="m15 6 5 5-5 5M20 11H10a6 6 0 0 0 0 12" transform="translate(0 -2)"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.300-1 .8-1 1.700M12 17v.1"/>'
  };
  function ic(n, size) { size = size || 24; return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + P[n] + '</svg>'; }
  function esc(v) { return String(v).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function mmss(t) { t = Math.floor(t + 1e-6); return Math.floor(t / 60) + ':' + ('0' + t % 60).slice(-2); }

  // 絕對定位的方塊。x 給數字＝靠左；給 {r:n}＝靠右（n 是右緣到右邊的距離）
  function box(x, y, w, h, html, style, attr) {
    var hz = typeof x === 'object' ? 'right:' + x.r + 'px' : 'left:' + x + 'px';
    return '<div style="' + hz + ';top:' + y + 'px;width:' + w + 'px;height:' + h + 'px;' + (style || '') + '"' + (attr ? ' ' + attr : '') + '>' + (html || '') + '</div>';
  }
  function btn(x, y, w, h, html, style, ui) { return box(x, y, w, h, html, 'display:flex;align-items:center;justify-content:center;white-space:nowrap;' + (style || ''), 'data-ui="' + ui + '"'); }
  function txt(x, cy, html, style) { return box(x, cy - 10, 'auto', 20, html, 'width:auto;white-space:nowrap;line-height:20px;' + (style || '')); }

  var CSS = ':host{position:absolute;inset:0;display:block;overflow:hidden}' +
    '.cv{position:absolute;inset:0;overflow:hidden;background:#f2f3f5;color:#0e1318;font:14px/20px "Noto Sans TC","Microsoft JhengHei",sans-serif;user-select:none;cursor:default}' +
    '.cv div{position:absolute;box-sizing:border-box}.cv svg{display:block}.cv [data-ui]{cursor:pointer}.cv .b{-webkit-text-stroke:.18px currentColor}' +
    '.menu{position:absolute;overflow:auto;padding:8px;background:#fff;border-radius:12px;box-shadow:0 4px 20px rgba(14,19,24,.25);font:14px/20px "Noto Sans TC","Microsoft JhengHei",sans-serif;color:#0e1318;user-select:none}' +
    '.menu button{display:flex;align-items:center;gap:10px;width:100%;height:32px;border:0;background:none;padding:0 6px;font:inherit;color:inherit;text-align:left;border-radius:6px;cursor:pointer}.menu button:hover{background:#eef0f2}' +
    '.menu span{flex:1;white-space:nowrap}.menu kbd{font:12px/18px inherit;background:#f2f3f5;border-radius:4px;padding:0 6px}.menu i{font-style:normal;font-size:18px}.menu hr{border:0;border-top:1px solid #e1e3e6;margin:4px 0}';

  function topBar(st) {
    var w = 'color:#fff;font-weight:600;-webkit-text-stroke:.18px currentColor;';
    var chip = 'border:1px solid rgba(255,255,255,.3);border-radius:8px;' + w;
    return box(0, 0, '100%', 56, '', 'background:linear-gradient(90deg,#00c4cc,#7d2ae8);width:100%') +
      btn(24, 15, 24, 24, ic('home'), w, '首頁') + txt(76, 28, '檔案', w) + txt(136, 28, '調整尺寸', w) +
      box(222, 17, 22, 22, ic('pencil', 22), 'color:#fff') + txt(248, 28, '編輯', w) + box(288, 19, 18, 18, ic('down', 18), 'color:#fff') +
      box(324, 16, 1, 24, '', 'background:rgba(255,255,255,.3)') + btn(342, 16, 24, 24, ic('undo'), w, '復原') +
      btn(384, 16, 24, 24, ic('redo'), w, '重做') + box(443, 16, 24, 24, ic('cloudok'), 'color:#fff') +
      txt({ r: 366 }, 28, esc(st.title), w) +
      btn({ r: 309 }, 12, 32, 32, '<b style="font-size:12px;font-weight:600">同學</b>', 'border-radius:16px;background:#4a3b35;color:#fff', '帳號') +
      btn({ r: 260 }, 8, 40, 40, ic('chart'), chip, '洞察') + btn({ r: 212 }, 8, 40, 40, ic('chat'), chip, '留言') +
      btn({ r: 144 }, 8, 60, 40, '預覽', chip, '預覽') + btn({ r: 76 }, 8, 60, 40, '分享', chip, '分享') +
      btn({ r: 8 }, 8, 60, 40, '指派', 'border-radius:8px;background:#fff;font-weight:600;-webkit-text-stroke:.18px currentColor', '指派');
  }
  function rail(st) {
    var items = [['tpl', '範本'], ['elem', '元素'], ['text', '文字'], ['brand', '品牌'], ['upload', '上傳'], ['tool', '工具'], ['folder', '專案'], ['apps', '應用程式']];
    var h = box(0, 56, 72, 2000, '', 'background:#fff');
    items.forEach(function (it, i) {
      var cy = 91 + i * 72, on = st.panel === it[0];
      h += btn(20, cy - 16, 32, 32, ic(it[0]), 'border-radius:8px;' + (on ? 'background:#fff;box-shadow:0 1px 6px rgba(0,0,0,.18);color:#f5661b' : 'color:#2b3138'), it[1]) +
        box(0, cy + 19, 72, 18, it[1], 'text-align:center;font-size:11px;line-height:18px;' + (on ? 'font-weight:600' : 'color:#40474f'));
    });
    return h + box(49, 285, 14, 14, '<svg width="14" height="14" viewBox="0 0 14 14" fill="#5b636b"><path d="m1 3 3 2.500L7 1l3 4.500L13 3l-1.500 8h-9z"/></svg>') + box(29, 650, 14, 1, '', 'background:#d5d8dc');
  }
  function panel(st) {
    var h = box(72, 56, 360, 2000, '', 'background:#fff;border-right:1px solid #e1e3e6');
    h += box(88, 73, 328, 56, '', 'border:1px solid #d5d8dc;border-radius:8px') + box(106, 91, 20, 20, ic('search', 20)) +
      txt(136, 100, '搜尋關鍵字、標籤、顏色', 'color:#80878f');
    h += btn(88, 137, 284, 40, '上傳檔案', 'background:#8b3dff;border-radius:8px;color:#fff;font-weight:600;-webkit-text-stroke:.18px currentColor', '上傳檔案') +
      btn(376, 137, 40, 40, ic('more'), 'background:#8b3dff;border-radius:8px;color:#fff', '更多上傳方式') +
      btn(88, 185, 328, 40, '錄製自己', 'border:1px solid #d5d8dc;border-radius:8px;font-weight:600;-webkit-text-stroke:.18px currentColor', '錄製自己');
    h += txt(94, 260, '影像', 'font-weight:600') + txt(150, 260, '影片', 'color:#40474f') + txt(206, 260, '音訊', 'color:#40474f') + txt(256, 260, '資料夾', 'color:#40474f') +
      box(88, 277, 40, 3, '', 'background:#8b3dff;border-radius:2px');
    // 實拍：分頁下面先是一塊「用應用程式上傳」的說明（可以按 × 收掉），圖在它下面排兩欄，整塊能用滾輪往上捲
    var up = '', y0 = -(st.scroll || 0), first = st.noBanner ? y0 + 15 : y0 + 254;
    if (!st.noBanner) {
      up += box(16, y0 + 15, 312, 222, '', 'background:#f2f3f5;border-radius:10px') + txt(36, y0 + 40, '使用應用程式上傳檔案更快速', 'font-weight:600') +
        txt(32, y0 + 70, '連結你最愛的應用程式，輕鬆瀏覽及上傳', 'font-size:12px;color:#40474f') + btn(300, y0 + 20, 24, 24, ic('x', 16), '', '關閉說明');
      ['#34a853', '#4f8ef7', '#2563eb', '#1c2126', '#d6336c', '#7cb342'].forEach(function (c, i) {
        var bx = 36 + (i % 5) * 56, by = y0 + 104 + Math.floor(i / 5) * 56;
        up += box(bx, by, 40, 40, '', 'background:#fff;border:1px solid #e1e3e6;border-radius:10px') + box(bx + 11, by + 11, 18, 18, '', 'border-radius:6px;background:' + c);
      });
    }
    (st.uploads || []).forEach(function (u, i) {
      up += box(16 + (i % 2) * 156, first + Math.floor(i / 2) * 92, 144, 82, '<img src="' + esc(u.src || u) + '" alt="" style="width:100%;height:100%;object-fit:cover;display:block;pointer-events:none">', 'border-radius:10px;overflow:hidden;background:#e8eaee', 'data-ui="上傳圖" data-i="' + i + '"');
    });
    h += box(72, 282, 345, 2000, up, 'overflow:hidden', 'data-scroll="1"');
    h += box(420, 298, 9, 100, '', 'border-radius:5px;background:#a7adb4');
    return h + btn(419, 346, 26, 40, ic('chev', 18), 'background:#fff;border:1px solid #e1e3e6;border-radius:13px', '收合面板');
  }
  function textBar() {
    var h = box(510, 65, 948, 40, '', 'background:#fff;border-radius:10px;box-shadow:0 1px 8px rgba(64,87,109,.18)');
    var I = function (cx, n, ui) { h += btn(cx - 16, 69, 32, 32, ic(n, 22), 'border-radius:6px', ui); };
    var T = function (cx, t, ui, style) { h += btn(cx - 16, 69, 32, 32, t, 'font-size:16px;' + (style || ''), ui); };
    I(530, 'split', '分割'); I(566, 'clock', '時間長度'); T(601, '5.0秒', '時間長度秒數', 'font-size:14px');
    h += btn(630, 69, 120, 32, 'Noto Sans T ...', 'border:1px solid #d5d8dc;border-radius:8px;justify-content:flex-start;padding-left:8px', '字型');
    h += box(755, 69, 95, 32, '', 'border:1px solid #d5d8dc;border-radius:8px'); T(771, '−', '字小一點'); T(802, '90', '字級', 'font-size:14px'); T(834, '+', '字大一點');
    T(870, '<span style="border-bottom:4px solid;border-image:linear-gradient(90deg,#f33,#fc0,#3c6,#36f) 1;line-height:18px;font-weight:600">A</span>', '文字顏色');
    T(906, '<b>B</b>', '粗體', 'background:#efe5ff;color:#4b1d99;-webkit-text-stroke:.6px currentColor'); T(942, '<i>I</i>', '斜體', 'color:#a0a6ad'); T(978, '<u>U</u>', '底線'); T(1014, '<s>S</s>', '刪除線'); T(1050, 'aA', '大小寫');
    I(1086, 'align', '對齊方式'); I(1122, 'list', '清單'); h += box(1139, 77, 16, 16, ic('down', 16));
    I(1174, 'spacing', '間距'); I(1210, 'vert', '直書'); I(1246, 'alpha', '透明度'); T(1288, '效果', '效果', 'font-size:14px'); T(1336, '動畫', '動畫', 'font-size:14px'); T(1384, '位置', '位置', 'font-size:14px');
    h += box(1413, 75, 1, 20, '', 'background:#d5d8dc'); I(1438, 'roller', '複製樣式');
    return h;
  }
  // 選取圖片時上面的工具列（實拍）
  function imageBar(st, m) {
    var h = box(523, 65, 753, 40, '', 'background:#fff;border-radius:10px;box-shadow:0 1px 8px rgba(64,87,109,.18)');
    var T = function (x, w, t, ui) { h += btn(x, 69, w, 32, t, '', ui); };
    T(532, 44, '編輯', '編輯圖片'); h += box(582, 75, 1, 20, '', 'background:#d5d8dc'); T(590, 44, '取代', '取代');
    T(640, 76, ic('clock', 20) + '<span style="margin-left:4px">' + m.dur.toFixed(1) + '秒</span>', '時間長度');
    T(722, 104, '背景移除工具', '背景移除工具'); T(850, 60, '橡皮擦', '橡皮擦');
    T(916, 32, '<span style="width:20px;height:20px;border-radius:10px;background:conic-gradient(#f33,#fc0,#3c6,#36f,#c3f,#f33)"></span>', '顏色');
    T(954, 32, ic('split', 20), '裁切'); T(996, 44, '翻轉', '翻轉'); T(1046, 32, ic('alpha', 20), '透明度'); T(1096, 44, '動畫', '動畫'); T(1150, 44, '位置', '位置');
    T(1206, 32, ic('roller', 20), '複製樣式'); T(1240, 32, ic('trash', 20), '刪除');
    return h;
  }
  function floatBar(cx, y) {
    var h = box(cx - 82, y, 164, 35, '', 'background:#fff;border-radius:18px;box-shadow:0 1px 8px rgba(64,87,109,.22)');
    [['comment', '加上留言'], ['lock', '鎖定位置和外觀'], ['dup', '複製一份'], ['trash', '刪除'], ['more', '更多']].forEach(function (b, i) {
      h += btn(cx - 78 + i * 32, y + 3, 28, 28, ic(b[0], 22), 'border-radius:14px', b[1]);
    });
    return h;
  }
  function handles(x, y, w, h, small, id) {
    var o = box(x, y, w, h, '', 'border:1.500px solid #8b3dff;pointer-events:none');
    var dot = 'background:#fff;border:1px solid #c3c8ce;box-shadow:0 0 3px rgba(0,0,0,.2);border-radius:7px';
    if (small) return o + box(x - 7, y - 7, 13, 13, '', dot);
    [[0, 0, 'nw'], [w, 0, 'ne'], [0, h, 'sw'], [w, h, 'se']].forEach(function (p) { o += box(x + p[0] - 7, y + p[1] - 7, 14, 14, '', dot + ';cursor:' + p[2] + '-resize', 'data-h="' + p[2] + '" data-id="' + id + '"'); });
    o += box(x - 3.5, y + h / 2 - 9, 7, 18, '', dot) + box(x + w - 3.5, y + h / 2 - 9, 7, 18, '', dot);
    return o;
  }
  function pageH(st, H) { var low = H < CFG.shortH; return Math.max(CFG.pageMinH, H - tlH(st) - (low ? CFG.shortTop : 113) - (low ? 54 : 67)); }
  function stage(st, W, H) {
    var cx = (432 + W) / 2;
    var low = H < CFG.shortH, py = low ? CFG.shortTop : 113;
    var ph = pageH(st, H), pw = Math.round(ph * 9 / 16), px = Math.round(cx - pw / 2);
    var k = pw / 1080, h = box(px, py, pw, ph, '', 'background:#fff;box-shadow:0 2px 12px rgba(64,87,109,.12)', 'data-ui="畫布"');
    var t = st.playhead || 0;
    var shown = (st.images || []).filter(function (m) { return !m.blank && at(m, t, st); });
    shown.sort(function (a, b) { return (b.main ? 1 : 0) - (a.main ? 1 : 0); });   // 主軌的圖在最底下
    shown.forEach(function (m) {
      var clip = 'clip-path:inset(' + Math.max(0, -m.y) * k + 'px ' + Math.max(0, m.x + m.w - 1080) * k + 'px ' + Math.max(0, m.y + m.h - 1920) * k + 'px ' + Math.max(0, -m.x) * k + 'px);cursor:' + (m.main ? 'default' : 'move');
      h += box(px + m.x * k, py + m.y * k, m.w * k, m.h * k, '<img src="' + esc(m.src) + '" alt="" style="width:100%;height:100%;display:block;object-fit:cover;pointer-events:none">', clip, 'data-img="' + esc(m.id) + '"');
    });
    (st.guides || []).forEach(function (g) { h += g === 'v' ? box(px + pw / 2, py, 1, ph, '', 'background:#c13ee8') : box(px, py + ph / 2, pw, 1, '', 'background:#c13ee8'); });
    shown.forEach(function (m) {
      if (st.sel !== m.id) return;
      if (m.main) h += box(px, py, pw, ph, '', 'border:1.500px solid #8b3dff;pointer-events:none');
      else h += handles(px + m.x * k, py + m.y * k, m.w * k, m.h * k, false, esc(m.id)) + floatBar(cx, Math.max(60, py + m.y * k - 55));
    });
    var sub = (st.subtitles || []).filter(function (c) { return at(c, t, st); })[0];
    if (sub) {
      var fs = SUBFS * k, sy = py + SUBY * k;
      h += box(px - pw, sy - fs, pw * 3, fs * 2, esc(sub.text), 'pointer-events:none;text-align:center;font-weight:700;font-size:' + fs + 'px;line-height:' + fs * 2 + 'px;white-space:nowrap');
      if (st.sel === sub.id) {
        var tw = sub.text.length * fs + 8;
        h += handles(cx - tw / 2, sy - fs * 0.7, tw, fs * 1.4, true) + floatBar(cx + 2, sy - 64);
      }
    }
    var total = duration(st), ry = H - tlH(st) - 31;
    h += txt({ r: W - (cx - 28) }, ry, '<b>' + mmss(t) + '</b>') +
      btn(cx - 20, ry - 20, 40, 40, st.playing ? '<svg width="14" height="16" viewBox="0 0 14 16" fill="#0e1318"><rect x="1" y="1" width="4" height="14" rx="1"/><rect x="9" y="1" width="4" height="14" rx="1"/></svg>' : '<svg width="14" height="16" viewBox="0 0 14 16"><path d="M1 1v14l12-7z" fill="#0e1318" stroke="#0e1318" stroke-width="1.500" stroke-linejoin="round"/></svg>', 'background:#fff;border-radius:20px;box-shadow:0 1px 6px rgba(64,87,109,.2)', '播放') +
      txt(cx + 29, ry, mmss(total), 'color:#5b636b');
    if ((st.images || []).some(isMain)) h += btn(452, ry - 14, 28, 28, ic('pages', 18), 'background:#efe5ff;border-radius:8px;color:#4b1d99', '不移動含有片段的元素');
    return h;
  }
  // 播放頭停在最後一格時，仍顯示最後那一段
  function at(c, t, st) { var e = c.start + c.dur; return t >= c.start - 1e-6 && (t < e - 1e-6 || (Math.abs(t - duration(st)) < 1e-6 && Math.abs(e - t) < 1e-6)); }
  function duration(st) { return Math.max.apply(null, [0].concat((st.subtitles || []).concat(st.images || []).map(function (c) { return c.start + c.dur; }))); }

  // 時間軸高度：每多一排圖片元素或字幕往上長 32px
  function isMain(m) { return !!m.main; }
  function count(a) { return (a || []).reduce(function (n, m) { return m.main ? n : Math.max(n, (m.row || 0) + 1); }, 0); }
  function rows(st) { return count(st.images); }
  function subRows(st) { return Math.max(1, count(st.subtitles)); }
  function tlH(st) { return CFG.tlBase + CFG.rowH * (rows(st) + subRows(st) - 1); }
  function timeline(st, W, H) {
    var y0 = H - tlH(st), h = box(432, y0, W - 432, 1, '', 'background:#dfe1e5');
    for (var i = 0; T0 + i * 2 * PX < W - 27; i++) {
      var x = T0 + i * 2 * PX;
      h += i % 5 === 0 ? txt(x + 3, y0 + 19, i * 2 + '秒', 'font-size:12px;color:#40474f') + (i ? box(x, y0 + 13, 1, 13, '', 'background:#a7adb4') : '')
        : box(x, y0 + 20, 1, 6, '', 'background:#a7adb4');
    }
    var track = function (y, ht) { return box(T0 - 1, y, W - T0 - 26, ht, '', 'background:#e8eaee;border-radius:8px'); };
    var y = y0 + 45, ns = subRows(st);
    for (var q0 = 0; q0 < ns; q0++) h += track(y + q0 * CFG.rowH, 28);
    var edges = function (c, cy) {
      return box(T0 + c.start * PX, cy, 7, 28, '', 'cursor:ew-resize', 'data-trim="l" data-id="' + esc(c.id) + '"') +
        box(T0 + (c.start + c.dur) * PX - 9, cy, 7, 28, st.sel === c.id ? '<div style="left:1px;top:7px;width:4px;height:14px;background:#fff;border-radius:2px"></div>' : '', 'cursor:ew-resize', 'data-trim="r" data-id="' + esc(c.id) + '"');
    };
    (st.subtitles || []).forEach(function (c) {
      var on = st.sel === c.id, sy0 = y + (ns - 1 - (c.row || 0)) * CFG.rowH;
      h += box(T0 + c.start * PX, sy0, c.dur * PX - 2, 28, esc(c.text), 'background:linear-gradient(90deg,#70e0e8,#88e9ee);border-radius:8px;font-size:12px;line-height:28px;padding-left:8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;' + (on ? 'box-shadow:inset 0 0 0 2px #8b3dff' : 'box-shadow:inset 0 0 0 1px rgba(14,19,24,.07)'), 'data-clip="' + esc(c.id) + '"');
      if (on) h += box(T0 + (c.start + c.dur) * PX - 37, sy0 + 6, 28, 16, ic('more', 16), 'background:#40474f;color:#fff;border-radius:8px;padding-left:6px;pointer-events:none');
      h += edges(c, sy0);
    });
    y += ns * CFG.rowH;
    var n = rows(st);
    for (var r = 0; r < n; r++) h += track(y + r * CFG.rowH, 28);
    (st.images || []).forEach(function (m) {
      if (m.main) return;
      var cy = y + (n - 1 - (m.row || 0)) * CFG.rowH;   // 後放的排在上面
      h += box(T0 + m.start * PX, cy, Math.max(4, m.dur * PX - 2), 28, '<img src="' + esc(m.src) + '" alt="" style="position:absolute;left:8px;top:7px;width:22px;height:13px;object-fit:cover;pointer-events:none">', 'overflow:hidden;background:linear-gradient(90deg,#afb6cc,#bac4d8);border-radius:8px;' + (st.sel === m.id ? 'box-shadow:inset 0 0 0 2px #8b3dff' : ''), 'data-clip="' + esc(m.id) + '"') + edges(m, cy);
    });
    y += n * CFG.rowH;
    var mains = (st.images || []).filter(isMain), endX = 0;
    h += track(y + 1, 63);
    mains.forEach(function (m) {
      var x = T0 + m.start * PX, w = m.dur * PX - 2, on = st.sel === m.id;
      endX = Math.max(endX, x + w);
      var pic = m.blank ? '' : '<div style="position:absolute;inset:0;background:url(&quot;' + esc(m.src) + '&quot;) left center/auto 100% repeat-x;pointer-events:none"></div>';
      if (on) pic += '<div style="left:4px;bottom:4px;padding:0 6px;background:rgba(14,19,24,.75);color:#fff;border-radius:4px;font-size:11px;line-height:18px;pointer-events:none">' + m.dur.toFixed(1) + ' 秒</div>';
      h += box(x, y + 1, w, 63, pic, 'overflow:hidden;border-radius:8px;background:#fff;' + (on ? 'box-shadow:0 0 0 2px #8b3dff' : 'box-shadow:0 0 0 1px #d5d8dc'), 'data-clip="' + esc(m.id) + '"');
    });
    if (mains.length) h += btn(endX + 10, y + 12, 41, 41, ic('x', 22).replace(P.x, '<path d="M12 4v16M4 12h16"/>'), 'background:#dbdee3;border-radius:8px', '新增媒體');
    else h += btn(460, y + 12, 41, 41, ic('x', 22).replace(P.x, '<path d="M12 4v16M4 12h16"/>'), 'background:#dbdee3;border-radius:8px', '新增媒體') + txt(508, y + 33, '或拖放媒體', 'font-size:12px;color:#40474f');
    h += track(y + 68, 28) + box(460, y + 74, 16, 16, ic('note', 16), 'color:#40474f') + txt(485, y + 82, '新增音訊', 'font-size:12px;color:#40474f');
    var t = st.playhead || 0, hx = T0 + t * PX;
    h += box(hx - 1, y0 + 26, 2.5, 160 + CFG.rowH * (n + ns - 1), '', 'background:#0e1318;pointer-events:none') + box(hx - 7, y0 + 21, 14, 12, '', 'cursor:ew-resize', 'data-ph="1"') + box(hx - 6, y0 + 23, 12, 8, '', 'background:#0e1318;border-radius:4px 4px 6px 6px;pointer-events:none');
    if (st.snap != null) h += box(T0 + st.snap * PX, y0 + 36, 1, 150 + CFG.rowH * (n + ns - 1), '', 'background:#c13ee8;pointer-events:none');
    if (st.tip) h += box((st.tipT != null ? T0 + st.tipT * PX : hx) - 23, y0 - 20, 45, 28, st.tip, 'background:#1c2126;color:#fff;border-radius:8px;text-align:center;font-size:12px;line-height:28px;font-weight:600') + box((st.tipT != null ? T0 + st.tipT * PX : hx) - 4, y0 + 4, 8, 8, '', 'background:#1c2126;transform:rotate(45deg)');
    return h;
  }
  function footer(st, H, zoom) {
    var cy = H - 20, h = box(432, H - 40, 2000, 40, '', 'background:#f2f3f5');
    var I = function (r, n, ui) { h += btn({ r: r }, cy - 12, 24, 24, ic(n, 20), '', ui); };
    I(495, 'monitor', '備忘');
    h += box({ r: 330 }, cy - 3, 156, 6, '', 'background:#d5d8dc;border-radius:3px') + box({ r: 466 - Math.max(0, zoom - 10) * 2 }, cy - 10, 20, 20, '', 'background:#fff;border:1px solid #c3c8ce;border-radius:10px', 'data-ui="縮放"');
    h += txt({ r: 284 }, cy, zoom + '%') + btn({ r: 201 }, cy - 16, 68, 32, ic('pages', 18) + '<span style="margin-left:6px">頁面</span>', 'background:#e4e6ea;border-radius:8px;font-weight:600', '頁面');
    h += txt({ r: 118 }, cy, mmss(st.playhead || 0) + ' / ' + mmss(duration(st)));
    I(80, 'grid', '格狀檢視'); I(46, 'full', '全螢幕'); I(12, 'help', '說明');
    return h;
  }

  function copy(o) { return JSON.parse(JSON.stringify(o)); }
  function q(t) { return Math.round(Math.round(t / CFG.step) * CFG.step * 1000) / 1000; }
  function hit(a, b) { return a.start < b.start + b.dur - 1e-6 && b.start < a.start + a.dur - 1e-6; }
  // 這一段放哪一排：原本那排沒撞到就不動，撞到就往上找空的
  function place(list, m, keep) {
    var free = function (r) { return !list.some(function (o) { return o !== m && !o.main && (o.row || 0) === r && hit(o, m); }); };
    if (keep && free(m.row || 0)) return;
    var r = 0; while (!free(r)) r++; m.row = r;
    list.sort(function (x, y) { return (x.row || 0) - (y.row || 0); });   // 陣列順序＝畫布疊放順序
  }
  function pack(list) {
    var used = list.filter(function (m) { return !m.main; }).map(function (m) { return m.row || 0; }).filter(function (r, i, a) { return a.indexOf(r) === i; }).sort(function (a, b) { return a - b; });
    list.forEach(function (m) { if (!m.main) m.row = used.indexOf(m.row || 0); });
  }

  /* ---------- 右鍵選單（項目照實拍） ---------- */
  var MENU_CLIP = [['dup', '複製', 'Ctrl+C'], ['roller', '複製樣式', 'Ctrl+Alt+C'], ['tpl', '貼上', 'Ctrl+V'], ['dup', '建立複本', 'Ctrl+D'], ['trash', '刪除', 'DELETE'], 0,
    ['pages', '圖層', '>'], ['align', '對齊', '>'], 0,
    ['apps', '建立元件', 'Ctrl+Alt+K'], ['comment', '評論', 'Ctrl+Alt+N'], ['lock', '鎖定', '>'], ['chat', '連結', 'Ctrl+K'], ['help', '替代文字', ''], 0,
    ['split', '分割', 'S'], ['pencil', '魔法文案工具', ''], ['text', '翻譯文字', '']];
  var MENU_BG = [['dup', '複製', 'Ctrl+C'], ['roller', '複製樣式', 'Ctrl+Alt+C'], ['tpl', '貼上', 'Ctrl+V'], ['dup', '複製 1 頁', 'Ctrl+D'], ['trash', '刪除 1 頁', 'DELETE'], 0,
    ['comment', '評論', 'Ctrl+Alt+N'], ['lock', '鎖定背景', ''], ['upload', '下載 1 頁', ''], ['help', '替代文字', ''], ['pages', '將元素與片段取消連結', ''], 0,
    ['grid', '指南', '>'], ['alpha', '分離圖片背景', ''], ['brand', '複製到品牌工具組', ''], ['help', '資訊', '']];
  var MENU_ELEM = MENU_CLIP.slice(0, -2);   // 分離出來的圖片元素：選單未比對

  /* ---------- 判定：只看結果，不管怎麼做出來的 ---------- */
  var WHY = {
    nosub: '有一句字幕被刪掉了，按 Ctrl＋Z 拿回來。', missing: '這一句還沒有圖。', wrong: '這一句的圖和字幕講的不一樣。',
    time: '圖出現的時間和字幕沒有對齊。', cover: '圖蓋住字幕了。', off: '圖跑到畫面外面了。', small: '圖太小了，放大一點。'
  };
  function judge(st) {
    var items = (st.need || st.subtitles || []).map(function (n) {
      var c = (st.subtitles || []).filter(function (x) { return x.id === n.id; })[0];
      var res = function (why, img) { return { id: n.id, ok: !why, why: why || '', say: why ? WHY[why] : '', img: img || null }; };
      if (!c) return res('nosub');
      var pics = (st.images || []).filter(function (m) { return !m.blank; });
      var over = pics.filter(function (m) { return hit(m, c) && Math.min(m.start + m.dur, c.start + c.dur) - Math.max(m.start, c.start) > RULE.timeTol; });
      if (!over.length) {
        var near = pics.filter(function (m) { return m.tag === n.tag; })[0];
        return res(near ? 'time' : 'missing');
      }
      var top = over[over.length - 1];          // 同一時間疊好幾張時，看最上面那張
      if (top.tag !== n.tag) return res('wrong', top.id);
      if (Math.abs(top.start - c.start) > RULE.timeTol + 1e-6 || Math.abs(top.start + top.dur - c.start - c.dur) > RULE.timeTol + 1e-6) return res('time', top.id);
      var vw = Math.max(0, Math.min(1080, top.x + top.w) - Math.max(0, top.x)), vh = Math.max(0, Math.min(1920, top.y + top.h) - Math.max(0, top.y));
      if (vw * vh < RULE.visible * top.w * top.h) return res('off', top.id);
      if (top.w < RULE.minW) return res('small', top.id);
      if (top.y + top.h > RULE.subTop && top.y < 1800) return res('cover', top.id);
      return res('', top.id);
    });
    return { ok: items.length > 0 && items.every(function (i) { return i.ok; }), good: items.filter(function (i) { return i.ok; }).length, items: items };
  }

  function create(host, state, opt) {
    opt = opt || {};
    var mount = document.createElement('div');
    mount.style.cssText = 'position:absolute;inset:0';
    host.appendChild(mount);
    var root = mount.attachShadow({ mode: 'open' });
    root.innerHTML = '<style>' + CSS + '</style><div class="cv" lang="zh-TW"></div>';
    var cv = root.querySelector('.cv'), hov = document.createElement('div'), pop = document.createElement('div'), copied = null, st, undo = [], redo = [], raf = 0, seq = 0, drag = null, dead = false;
    var emit = function (ev, d) { if (opt.on) opt.on(ev, d); };
    function init(s0) {
      st = copy(s0 || {}); st.subtitles = st.subtitles || []; st.images = st.images || []; st.playhead = st.playhead || 0;
      if (!st.need) st.need = st.subtitles.map(function (c) { return { id: c.id, tag: c.tag }; });
    }
    init(state);
    hov.style.cssText = pop.style.cssText = 'position:absolute;left:0;top:0';
    hov.style.pointerEvents = 'none';
    function render(next) {
      if (next) init(next);
      var W = mount.clientWidth || 1366, H = mount.clientHeight || 570;
      var subSel = st.subtitles.some(function (c) { return c.id === st.sel; });
      var pic = st.images.filter(function (m) { return m.id === st.sel && !m.blank; })[0];
      cv.innerHTML = panel(st) + rail(st) + stage(st, W, H) + (subSel ? textBar() : pic ? imageBar(st, pic) : '') +
        box(432, H - tlH(st), W - 432, tlH(st), '', 'background:#f2f3f5') + timeline(st, W, H) + footer(st, H, Math.round(pageH(st, H) / 19.2)) + topBar(st);
    }
    function snapshot() { return copy({ subtitles: st.subtitles, images: st.images, sel: st.sel || null }); }
    function push(before) { undo.push(before); redo = []; emit('change'); }
    function restore(from, to, ev) {
      var s0 = from.pop(); if (!s0) return false;
      to.push(snapshot()); st.subtitles = s0.subtitles; st.images = s0.images; st.sel = s0.sel; closeMenu(); render(); emit(ev); emit('change'); return true;
    }
    function byId(id) { return st.images.concat(st.subtitles).filter(function (c) { return c.id === id; })[0]; }
    function isImg(m) { return st.images.indexOf(m) >= 0; }
    function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; st.playing = false; }
    function seek(t) { st.playhead = Math.max(0, Math.min(duration(st), q(t))); }
    function play() {
      if (st.playing) { stop(); render(); return; }
      var end = duration(st);
      if (CFG.playFromStartAtEnd && st.playhead >= end - 1e-6) st.playhead = 0;
      var from = st.playhead, t0 = performance.now();
      st.playing = true; st.sel = null; emit('play', { from: from });
      var tick = function (now) {
        if (dead || !st.playing) return;
        var t = from + Math.max(0, now - t0) / 1000 * (opt.speed || 1);
        if (t >= end) {
          stop(); st.playhead = CFG.playEnd === 'rewind' ? 0 : end; render();
          emit('played', { from: from, full: from < 0.05 }); return;
        }
        st.playhead = t; render(); raf = requestAnimationFrame(tick);
      };
      render(); raf = requestAnimationFrame(tick);
    }
    function paste(img) {
      img = img || (opt.clipboard && opt.clipboard());
      if (!img) return false;
      stop();
      var before = snapshot(), k = Math.min(CFG.pasteBoxW / img.w, CFG.pasteBoxH / img.h);
      var w = Math.round(img.w * k), h = Math.round(img.h * k), id;
      do { id = 'm' + (++seq); } while (byId(id));
      var m = { id: id, src: img.src, tag: img.tag, start: CFG.pasteStart === 'zero' ? 0 : q(st.playhead), dur: CFG.pasteDur, x: Math.round((1080 - w) / 2), y: Math.round((1920 - h) / 2), w: w, h: h };
      st.images.push(m); place(st.images, m, false);
      st.sel = CFG.pasteSelect ? id : null;
      push(before); render(); emit('paste', { id: id, tag: img.tag });
      return true;
    }
    function newId() { var id; do { id = 'm' + (++seq); } while (byId(id)); return id; }
    // 點上傳面板的圖：進主軌、滿版、接在最後一段後面（不看播放線）
    function insert(u) {
      stop();
      var before = snapshot(), start = st.images.filter(isMain).reduce(function (t, m) { return Math.max(t, m.start + m.dur); }, 0);
      var m = { id: newId(), main: true, src: u.src, tag: u.tag, nw: u.w, nh: u.h, start: q(start), dur: CFG.insertDur, x: 0, y: 0, w: 1080, h: 1920 };
      st.images.push(m); st.sel = m.id; st.playhead = q(m.start + m.dur - CFG.step);
      push(before); render(); emit('insert', { id: m.id, tag: u.tag });
      return m.id;
    }
    // 右鍵「分離圖片背景」：變成置中的圖片元素，主軌留下一樣長的空白頁
    function detach(id) {
      var m = byId(id); if (!m || !m.main || m.blank) return;
      var before = snapshot();
      st.images.push({ id: newId(), main: true, blank: true, start: m.start, dur: m.dur, x: 0, y: 0, w: 1080, h: 1920 });
      m.main = false; m.w = Math.round(1080 * CFG.detachW); m.h = Math.round(m.w * (m.nh || 1920) / (m.nw || 1080));
      m.x = Math.round((1080 - m.w) / 2); m.y = Math.round((1920 - m.h) / 2); m.row = 0;
      place(st.images, m, true); st.sel = m.id; push(before); render(); emit('detach', { id: m.id, tag: m.tag });
    }
    function remove(id) {
      var m = byId(id); if (!m) return;
      var before = snapshot(), list = isImg(m) ? st.images : st.subtitles;
      list.splice(list.indexOf(m), 1);
      if (m.main) st.images.forEach(function (o) { if (o.start >= m.start + m.dur - 1e-6) o.start = q(o.start - m.dur); });   // 刪一頁：後面往前補（未比對）
      pack(list); st.sel = null; push(before); render(); emit('delete', { id: id });
    }
    // 建立複本：同一時間、多一排、新的在上面；主軌的圖是複製一頁接在後面
    function duplicate(id) {
      var m = byId(id); if (!m) return;
      var before = snapshot(), n = copy(m), list = isImg(m) ? st.images : st.subtitles;
      n.id = newId();
      if (n.main) {
        st.images.forEach(function (o) { if (o !== m && o.start >= m.start + m.dur - 1e-6) o.start = q(o.start + m.dur); });
        n.start = q(m.start + m.dur); st.images.push(n);
      } else { if (isImg(m)) { n.x += 40; n.y += 40; } list.push(n); place(list, n, false); }
      st.sel = n.id; push(before); render();
    }
    function closeMenu() { pop.innerHTML = ''; }
    function menuAct(name, id) {
      var m = byId(id);
      if (name === '複製') { copied = m && isImg(m) && !m.blank ? { src: m.src, w: m.nw || m.w, h: m.nh || m.h, tag: m.tag } : null; return; }
      if (name === '貼上') { if (!paste(copied)) emit('unused', { what: name }); return; }
      if (name === '建立複本' || name === '複製 1 頁') return duplicate(id);
      if (name === '刪除' || name === '刪除 1 頁') return remove(id);
      if (name === '分離圖片背景') return detach(id);
      emit('unused', { what: name });
    }
    function openMenu(x, y, items, id) {
      var W = mount.clientWidth, H = mount.clientHeight, wide = items === MENU_BG ? 270 : 230;
      var tall = items.reduce(function (n, it) { return n + (it ? 32 : 9); }, 16), h = Math.min(tall, H - 16);
      x = Math.max(8, Math.min(x, W - wide - 8)); y = Math.max(8, Math.min(y, H - h - 8));
      pop.innerHTML = '<div class="menu" style="left:' + x + 'px;top:' + y + 'px;width:' + wide + 'px;max-height:' + h + 'px">' + items.map(function (it) {
        if (!it) return '<hr>';
        return '<button type="button" data-ui="ctx:' + it[1] + '">' + ic(it[0], 20) + '<span>' + it[1] + '</span>' + (it[2] === '>' ? '<i>›</i>' : it[2] ? '<kbd>' + it[2] + '</kbd>' : '') + '</button>';
      }).join('') + '</div>';
      [].forEach.call(pop.querySelectorAll('button'), function (b) {
        b.addEventListener('click', function () { closeMenu(); menuAct(b.getAttribute('data-ui').slice(4), id); });
      });
    }
    function context(e) {
      e.preventDefault();
      if (opt.readonly) return;
      var el = e.target.closest('[data-clip],[data-img]'), m = el && byId(el.getAttribute('data-clip') || el.getAttribute('data-img'));
      if (!m) m = subAt(e);
      if (!m) { closeMenu(); return emit('unused', { what: '右鍵選單' }); }
      stop(); st.sel = m.id; emit('select', { id: m.id }); render();
      var p = px(e);
      openMenu(p.x, p.y, !isImg(m) ? MENU_CLIP : m.main ? MENU_BG : MENU_ELEM, m.id);
    }
    // 滑鼠是不是在畫布的字幕上
    function subAt(e) {
      var sub = st.subtitles.filter(function (c) { return at(c, st.playhead, st); })[0];
      var page = cv.querySelector('[data-ui="畫布"]'), r = page && page.getBoundingClientRect();
      return sub && r && e.clientX >= r.left - 8 && e.clientX <= r.right + 8 && Math.abs(e.clientY - (r.top + r.height * SUBY / 1920)) < Math.max(10, r.height * 0.05) ? sub : null;
    }
    // 滑過時間軸：灰線＋秒數，播放線不動
    function hover(e) {
      if (opt.readonly || drag || e.buttons || pop.innerHTML) { hov.innerHTML = ''; return; }
      var p = px(e), H = mount.clientHeight, top = H - tlH(st);
      if (p.x < T0 || p.x > mount.clientWidth - 27 || p.y < top || p.y > H - 40) { hov.innerHTML = ''; return; }
      var t = Math.round((p.x - T0) / PX * 10) / 10;
      hov.innerHTML = box(p.x - 1, top + 12, 2, H - 40 - top - 12, '', 'position:absolute;background:#8a9099') +
        box(p.x - 23, top - 20, 46, 28, t.toFixed(1) + '秒', 'position:absolute;background:#1c2126;color:#fff;border-radius:8px;text-align:center;font:600 12px/28px \'Microsoft JhengHei\',sans-serif');
    }
    // 吸附到字幕與其他圖片的頭尾、播放頭、0
    function snap(t, skip, withHead) {
      var pts = [0]; if (withHead) pts.push(st.playhead);
      st.subtitles.concat(st.images).forEach(function (c) { if (c.id !== skip) pts.push(c.start, c.start + c.dur); });
      var best = null;
      pts.forEach(function (p) { var d = Math.abs(p - t) * PX; if (d <= CFG.snapPx && (best === null || d < Math.abs(best - t) * PX)) best = p; });
      return best;
    }
    function px(e) { var r = mount.getBoundingClientRect(), sc = r.width / (mount.clientWidth || r.width) || 1; return { x: (e.clientX - r.left) / sc, y: (e.clientY - r.top) / sc }; }

    function down(e) {
      if (opt.readonly || e.button > 0) return;
      var p = px(e), H = mount.clientHeight, t = e.target, hd = t.closest('[data-h]'), tr = t.closest('[data-trim]'), cl = t.closest('[data-clip]'), im = t.closest('[data-img]'), ui = t.closest('[data-ui]');
      e.preventDefault(); closeMenu(); hov.innerHTML = '';
      if (ui && ui.getAttribute('data-ui') !== '畫布') return;   // 按鈕交給 click
      var d = { x: p.x, y: p.y, t: (p.x - T0) / PX, before: snapshot(), moved: false };
      if (t.closest('[data-ph]')) d.kind = 'head';
      else if (hd) { d.kind = 'size'; d.m = byId(hd.getAttribute('data-id')); d.h = hd.getAttribute('data-h'); }
      else if (tr || cl) {
        var m = byId((tr || cl).getAttribute(tr ? 'data-id' : 'data-clip'));
        d.kind = tr ? (tr.getAttribute('data-trim') === 'l' ? 'trimL' : 'trimR') : 'move'; d.m = m;
        st.sel = m.id; emit('select', { id: m.id });
      } else if (im) { d.kind = 'canvas'; d.m = byId(im.getAttribute('data-img')); st.sel = d.m.id; emit('select', { id: d.m.id }); }
      else if (p.x > 432 && p.y > H - tlH(st) && p.y < H - 40) { d.kind = 'head'; st.sel = null; stop(); seek((p.x - T0) / PX); }
      else {
        var sub = subAt(e);
        st.sel = sub ? sub.id : null;
        render(); return;
      }
      stop(); if (d.m) d.o = copy(d.m);
      drag = d; render();
      window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    }
    function move(e) {
      var d = drag; if (!d) return;
      var p = px(e), dx = p.x - d.x, dy = p.y - d.y;
      if (!d.moved && Math.abs(dx) + Math.abs(dy) < 3) return;
      d.moved = true;
      if (d.m && d.m.main) return;   // 主軌片段拖曳、拉長：未比對，先不能動
      var m = d.m, o = d.o, page = cv.querySelector('[data-ui="畫布"]'), k = page ? page.clientWidth / 1080 : 0.14;
      st.snap = null; st.tip = ''; st.tipT = null; st.guides = [];
      if (d.kind === 'head') {
        var t = (p.x - T0) / PX, s0 = snap(t, null, false); seek(s0 === null ? t : s0); st.tip = st.playhead.toFixed(1) + '秒';
      } else if (d.kind === 'move') {
        var a = q(o.start + dx / PX), sa = snap(a, m.id, true), sb = snap(a + o.dur, m.id, true);
        if (sa !== null) { a = sa; st.snap = sa; } else if (sb !== null) { a = sb - o.dur; st.snap = sb; }
        m.start = Math.max(0, q(a));
        m.row = Math.max(0, (o.row || 0) - Math.round(dy / CFG.rowH));   // 拖到別排
        st.tip = m.start.toFixed(1) + '秒'; st.tipT = m.start;
      } else if (d.kind === 'trimL' || d.kind === 'trimR') {
        var right = d.kind === 'trimR', v = q((right ? o.start + o.dur : o.start) + dx / PX), sn = snap(v, m.id, true);
        if (sn !== null) { v = sn; st.snap = sn; }
        if (right) m.dur = q(Math.max(CFG.minDur, v - o.start));
        else { m.start = q(Math.max(0, Math.min(v, o.start + o.dur - CFG.minDur))); m.dur = q(o.start + o.dur - m.start); }
        st.tip = m.dur.toFixed(1) + '秒'; st.tipT = right ? m.start + m.dur : m.start;
      } else if (d.kind === 'canvas') {
        m.x = Math.round(o.x + dx / k); m.y = Math.round(o.y + dy / k);
        if (Math.abs(m.x + m.w / 2 - 540) * k <= CFG.canvasSnapPx) { m.x = Math.round(540 - m.w / 2); st.guides.push('v'); }
        if (Math.abs(m.y + m.h / 2 - 960) * k <= CFG.canvasSnapPx) { m.y = Math.round(960 - m.h / 2); st.guides.push('h'); }
      } else {   // 拉角落：等比例，對角固定
        var sx = d.h.indexOf('e') >= 0 ? 1 : -1, sy = d.h.indexOf('s') >= 0 ? 1 : -1;
        var f = Math.max(80 / o.w, 1 + (sx * dx / k * o.w + sy * dy / k * o.h) / (o.w * o.w + o.h * o.h));
        m.w = Math.round(o.w * f); m.h = Math.round(o.h * f);
        m.x = sx > 0 ? o.x : o.x + o.w - m.w; m.y = sy > 0 ? o.y : o.y + o.h - m.h;
      }
      render();
    }
    function up() {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      var d = drag; drag = null; if (!d) return;
      st.snap = null; st.tip = ''; st.tipT = null; st.guides = [];
      if (d.m && !d.moved && d.kind === 'move' && !isImg(d.m)) seek(d.t);   // 點字幕片段：播放線也移過去
      if (d.m && d.moved && !d.m.main) {
        if (d.kind === 'move' || d.kind === 'trimL' || d.kind === 'trimR') { var list = isImg(d.m) ? st.images : st.subtitles; place(list, d.m, true); pack(list); }
        if (JSON.stringify(d.m) !== JSON.stringify(d.o)) push(d.before);
      }
      render();
    }
    function click(e) {
      if (opt.readonly) return;
      var u = e.target.closest('[data-ui]'); if (!u) return;
      var n = u.getAttribute('data-ui');
      if (n === '畫布') return;
      if (n === '關閉說明') { st.noBanner = true; st.scroll = 0; return render(); }
      if (n === '上傳圖') {
        var i = +u.getAttribute('data-i'), src = st.uploads[i], img = u.querySelector('img');
        return insert(typeof src === 'string' ? { src: src, w: img.naturalWidth || 1080, h: img.naturalHeight || 1920 } : src);
      }
      if (n === '復原') return restore(undo, redo, 'undo');
      if (n === '重做') return restore(redo, undo, 'redo');
      if (n === '播放') return play();
      if (n === '刪除' && st.sel) return remove(st.sel);
      if (n === '複製一份' && st.sel) return duplicate(st.sel);
      if (['範本', '元素', '文字', '品牌', '上傳', '工具', '專案', '應用程式'].indexOf(n) >= 0) { st.panel = n === '上傳' ? 'upload' : st.panel; render(); if (n === '上傳') return; }
      emit('unused', { what: n });
    }
    function key(e) {
      if (opt.readonly || e.isComposing || !mount.isConnected || !mount.clientWidth) return;
      var a = document.activeElement; if (a && /^(INPUT|TEXTAREA)$/.test(a.tagName)) return;
      var ctrl = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
      if (ctrl && k === 'v') { e.preventDefault(); paste(); }
      else if (ctrl && (k === 'y' || (k === 'z' && e.shiftKey))) { e.preventDefault(); restore(redo, undo, 'redo'); }
      else if (ctrl && k === 'z') { e.preventDefault(); restore(undo, redo, 'undo'); }
      else if (ctrl && k === 'd' && st.sel) { e.preventDefault(); duplicate(st.sel); }
      else if ((k === 'delete' || k === 'backspace') && st.sel) { e.preventDefault(); remove(st.sel); }
      else if (k === ' ' && !e.repeat) { e.preventDefault(); play(); }
      else if (k === 'escape') { if (pop.innerHTML) return closeMenu(); st.sel = null; render(); }
    }
    cv.addEventListener('pointerdown', down);
    cv.addEventListener('click', click);
    cv.addEventListener('dragstart', function (e) { e.preventDefault(); });
    cv.addEventListener('contextmenu', context);
    cv.addEventListener('wheel', function (e) {
      if (!e.target.closest('[data-scroll]')) return;
      e.preventDefault();
      var all = (st.noBanner ? 15 : 254) + Math.ceil((st.uploads || []).length / 2) * 92, max = Math.max(0, all - (mount.clientHeight - 282));
      st.scroll = Math.max(0, Math.min(max, (st.scroll || 0) + e.deltaY)); render();
    }, { passive: false });
    cv.addEventListener('pointermove', hover);
    cv.addEventListener('pointerleave', function () { hov.innerHTML = ''; });
    pop.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    root.appendChild(hov); root.appendChild(pop);
    document.addEventListener('keydown', key);
    var ro = window.ResizeObserver ? new ResizeObserver(function () { render(); }) : null;
    if (ro) ro.observe(mount);
    render();
    return {
      el: mount, root: root, render: render, paste: paste, insert: insert, detach: detach, remove: remove, play: play, stop: function () { stop(); render(); },
      seek: function (t) { seek(t); render(); },
      undo: function () { return restore(undo, redo, 'undo'); }, redo: function () { return restore(redo, undo, 'redo'); },
      state: function () { return st; }, judge: function () { return judge(st); },
      find: function (sel) { return root.querySelector(sel); },
      destroy: function () { dead = true; stop(); up(); document.removeEventListener('keydown', key); if (ro) ro.disconnect(); mount.remove(); }
    };
  }

  window.CanvaSim = { create: create, judge: judge, CFG: CFG, RULE: RULE, WHY: WHY, PX: PX };
})();
