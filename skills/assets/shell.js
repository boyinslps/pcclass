/* ============================================================
   電腦快手｜共用外殼（window.Shell）｜made by 資訊老師黃博胤
   底部狀態列、分類底色、類別短名。競速、我的、關卡頁會自動掛上狀態列，
   主畫面自己呼叫 Shell.statusHTML()。
   ============================================================ */
(function(){
  'use strict';
  var KQ = window.KQ;
  if(!KQ || window.Shell) return;
  var S = window.Shell = {};
  var reduce = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : {matches:false};

  S.short = function(c){ return c ? String(c.name).replace(/技能$/, '') : ''; };
  S.title = function(l){ return String(l.title).replace(/[（(][^（）()]*[）)]/g, ''); };

  // 整頁底色換成該類：先壓深再亮起，不直接混兩個顏色。只動透明度，不重畫版面
  var veils = [];
  function veil(color, opacity){
    var v = document.createElement('div');
    v.className = 'bg-veil'; v.setAttribute('aria-hidden', 'true');
    v.style.background = color; v.style.opacity = opacity;
    document.body.appendChild(v); veils.push(v);
    return v;
  }
  function clearVeils(){ veils.forEach(function(v){ if(v.parentNode) v.parentNode.removeChild(v); }); veils = []; }
  S.cat = function(id){
    var b = document.body, was = b.getAttribute('data-cat') || '';
    if((id || '') === was) return;
    var from = getComputedStyle(b).backgroundColor;
    if(id) b.setAttribute('data-cat', id); else b.removeAttribute('data-cat');
    clearVeils();
    if(!was || !b.animate || reduce.matches) return;
    var old = veil(from, 1), dark = veil('#0D121B', 0);
    dark.animate([{opacity:0}, {opacity:1, offset:.45}, {opacity:0}], {duration:460, easing:'ease-out'}).onfinish = clearVeils;
    old.animate([{opacity:1}, {opacity:1, offset:.44}, {opacity:0, offset:.45}, {opacity:0}], {duration:460, fill:'forwards'});
  };

  S.stars = function(n){
    n = Math.max(0, Math.min(3, n | 0));
    var h = '';
    for(var i = 0; i < 3; i++) h += '<svg class="ico star' + (i < n ? ' is-on' : '') + '" aria-hidden="true"><use href="#i-star"/></svg>';
    return '<span class="stars" role="img" aria-label="得到 ' + n + ' 顆星，最多 3 顆">' + h + '</span>';
  };

  S.statusHTML = function(cat, extra){
    var s = KQ.session();
    if(!s) return '';
    var all = KQ.counted(), done = all.filter(function(l){ return KQ.passed(l.code); }).length;
    var save = s.guest ? '訪客不保存'
      : KQ.isLocal() ? '只存在這台電腦'
      : KQ.cloud.state === 'ok' ? '已存到雲端'
      : KQ.cloud.state === 'offline' ? '連不上雲端，先存在這台電腦' : '正在連雲端';
    var cells = all.map(function(l, k){
      var gap = k && all[k - 1].category !== l.category;
      return '<i data-cat="' + l.category + '" class="' + (KQ.passed(l.code) ? 'is-on' : '') + (gap ? ' is-gap' : '') + '"></i>';
    }).join('');
    return '<span class="cells" style="--n:' + all.length + '" role="img" aria-label="完成 ' + done + ' 關，共 ' + all.length + ' 關">' + cells + '</span>' +
      '<b class="num">' + done + ' / ' + all.length + '</b>' + (extra || '') +
      '<span class="sb-save">' + save + '</span>' +
      (window.Feel ? window.Feel.soundHTML() : '') +
      (s.guest ? '' : '<span class="sb-who">' + s.g + ' 年 ' + s.c + ' 班 ' + s.s + ' 號</span>');
  };

  function mount(){
    var main = document.querySelector('main.lv, main.run, main.race, main.me');
    if(!main) return;
    var bar = document.createElement('footer'), last = null;
    bar.className = 'statusbar';
    document.body.appendChild(bar);
    document.body.classList.add('has-status');
    function draw(){
      var cat = main.getAttribute('data-cat') || '';
      S.cat(cat);
      var h = S.statusHTML(cat);
      if(h !== last){ last = h; bar.innerHTML = h; bar.hidden = !h; }
    }
    KQ.onChange(draw);
    new MutationObserver(draw).observe(main, {attributes:true, attributeFilter:['data-cat']});
    KQ.ready.then(draw);
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
