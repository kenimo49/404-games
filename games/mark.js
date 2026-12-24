/*! 404 Games — mark | MIT | https://github.com/kenimo49/404-games
 * A short memo appears on ruled paper. Highlight the words that sound like
 * AI wrote them (+10); marking a plain word costs 5. Clear the page and a new
 * memo arrives with a speed bonus. 30 seconds.
 *
 * Usage:
 *   <div data-404-game="mark" data-lang="ja"></div>
 *   <script src="mark.js"></script>
 * or programmatically: Games404.mark.mount(element)
 * Language: data-lang on the container, else <html lang>; "ja*" → Japanese, otherwise English.
 *
 * Theming via CSS variables on the container (all optional):
 *   --g404-fg / --g404-bg / --g404-accent
 */
(function () {
  'use strict';

  var NAME = 'mark';
  var W = 420, H = 330;
  var TIME = 30;
  var X0 = 22, X1 = 404;                 // text column
  var TOP = 66, PITCH = 46, CH = 28, LINES = 5;
  var WORDS = {
    ja: {
      slop: ['齟齬', '温度感', '多角的な', '前向きに検討', '羅針盤', '落とし穴', 'ソリューション', 'ケースバイケース',
        '圧倒的', '言うまでもなく', 'させていただく', 'まとめると', '重く受け止める', '求められている', '寄り添う',
        '本質的な', '幅広い', 'シームレスに', '解像度を上げる', '伴走'],
      plain: ['明日', '資料', '三件', '締め切り', '送ります', '会議室', '金曜', '見積もり', '二時', '修正版', '請求書',
        '来週', '確認します', '担当', '二ページ', '午前中', '打ち合わせ', '返信', '三階', '十五日', '印刷', '議事録',
        '先方', '了解です', '月曜', '電話'],
      ui: { title: '印付け', sub: 'AIっぽい言葉に線を引く', time: '残り', page: '枚目', clear: '一枚完了',
        score: '得点', missed: '見逃し', wrong: '誤り' },
      font: function (px) { return '700 ' + px + 'px "Noto Serif JP", "Hiragino Mincho ProN", "Yu Mincho", serif'; },
      gap: 12
    },
    en: {
      slop: ['delve', 'tapestry', 'leverage', 'seamless', 'robust', 'navigate', 'landscape', 'game-changer',
        'unlock', 'elevate', "in today's fast-paced world", "it's worth noting", 'synergy', 'holistic', 'cutting-edge'],
      plain: ['Friday', 'invoice', '3 pm', 'draft', 'room B', 'two pages', 'Monday', 'the deck', 'sent', 'budget',
        'call', 'notes', 'fixed', 'lunch', 'by noon', 'ticket #12', 'Q3 numbers', 'signed', 'printer', 'Tuesday'],
      ui: { title: 'MARK', sub: 'highlight the AI-sounding words', time: 'TIME', page: 'page', clear: 'page clear',
        score: 'SCORE', missed: 'missed', wrong: 'wrong' },
      font: function (px) { return '600 ' + px + 'px Georgia, "Times New Roman", serif'; },
      gap: 10
    }
  };

  /* ---- shared kit (duplicated in every game file so each stays standalone) ---- */
  function readTheme(el) {
    var cs = window.getComputedStyle(el);
    function v(n, f) { var x = cs.getPropertyValue(n); x = x && x.trim(); return x || f; }
    var fg = v('--g404-fg', cs.color || '#1f2937');
    return { fg: fg, bg: v('--g404-bg', 'transparent'), accent: v('--g404-accent', fg) };
  }
  function loadHi() { try { return Math.max(0, parseInt(localStorage.getItem('g404:hi:' + NAME), 10) || 0); } catch (e) { return 0; } }
  function saveHi(s) { try { localStorage.setItem('g404:hi:' + NAME, String(s)); } catch (e) {} }
  function makeCanvas(root, label) {
    var c = document.createElement('canvas');
    c.width = W; c.height = H;
    c.style.display = 'block';
    c.style.width = '100%';
    c.style.maxWidth = W + 'px';
    c.style.margin = '0 auto';
    c.style.touchAction = 'manipulation';
    c.style.outline = 'none';
    c.style.cursor = 'pointer';
    c.setAttribute('tabindex', '0');
    // keyboard-only focus ring: pointer interactions keep the canvas clean
    c.addEventListener('pointerdown', function () { c.g404PointerDown = true; });
    c.addEventListener('focus', function () {
      if (!c.g404PointerDown) c.style.outline = '2px solid currentColor';
      c.g404PointerDown = false;
    });
    c.addEventListener('blur', function () { c.style.outline = 'none'; });
    c.setAttribute('role', 'application');
    c.setAttribute('aria-label', label);
    root.appendChild(c);
    return c;
  }
  function font(px) { return '700 ' + px + 'px ui-monospace, Menlo, Consolas, monospace'; }
  function drawPlay(ctx, x, y, r) {
    ctx.beginPath();
    ctx.moveTo(x - r * 0.6, y - r);
    ctx.lineTo(x - r * 0.6, y + r);
    ctx.lineTo(x + r, y);
    ctx.closePath();
    ctx.fill();
  }
  /* overlay/eye contrast: with no --g404-bg, pick black/white from fg luminance
     (a light fg means a dark page, so the overlay box must be dark too) */
  function overlayBg(ctx, th) {
    if (th.bg !== 'transparent') return th.bg;
    ctx.save();
    ctx.fillStyle = th.fg;
    var norm = String(ctx.fillStyle);
    ctx.restore();
    var r = 255, g = 255, b = 255;
    var m = /^#([0-9a-f]{6})/i.exec(norm);
    if (m) {
      r = parseInt(m[1].slice(0, 2), 16); g = parseInt(m[1].slice(2, 4), 16); b = parseInt(m[1].slice(4, 6), 16);
    } else {
      m = /^rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(norm);
      if (m) { r = +m[1]; g = +m[2]; b = +m[3]; }
    }
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) > 140 ? '#111418' : '#ffffff';
  }
  // screen-reader announcement (aria-live) for game-over states
  function announce(root, msg) {
    var el = root.g404Live;
    if (!el) {
      el = document.createElement('span');
      el.setAttribute('aria-live', 'polite');
      el.style.position = 'absolute';
      el.style.width = '1px';
      el.style.height = '1px';
      el.style.overflow = 'hidden';
      el.style.clip = 'rect(0 0 0 0)';
      root.appendChild(el);
      root.g404Live = el;
    }
    el.textContent = msg;
  }
  /* ---- end shared kit ---- */

  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  function mount(root) {
    var lang = String(root.getAttribute('data-lang') || document.documentElement.lang || '').toLowerCase();
    var L = WORDS[lang.indexOf('ja') === 0 ? 'ja' : 'en'];
    var canvas = makeCanvas(root, '404 mark mini game — highlight the AI-sounding words');
    var ctx = canvas.getContext('2d');
    var th = readTheme(root);
    var hi = loadHi();
    // idle -> play -> over
    var st = 'idle';
    var raf = 0, last = 0, overAt = 0, destroyed = false, themeT = 0, idleT = 1, drawnSt = '';
    var score, left, page, pageT, chips, fx, cur, kb, wrong, missed, refillT;

    /* lay a fresh memo out in flowing lines; chips never overlap and always fit X0..X1 */
    function newPage() {
      ctx.save();
      ctx.font = L.font(17);
      for (var tries = 0; tries < 20; tries++) {
        var n = 22 + Math.floor(Math.random() * 3);
        var ns = Math.round(n * (0.25 + Math.random() * 0.1));
        var words = [], i;
        var s = shuffle(L.slop.slice()), p = shuffle(L.plain.slice());
        for (i = 0; i < ns; i++) words.push({ t: s[i], slop: true });
        for (i = 0; i < n - ns && i < p.length; i++) words.push({ t: p[i], slop: false });
        shuffle(words);
        var out = [], x = X0, line = 0, nslop = 0;
        for (i = 0; i < words.length; i++) {
          var w = Math.ceil(ctx.measureText(words[i].t).width) + 12;
          if (w > X1 - X0) continue;
          if (x + w > X1) { line++; x = X0; }
          if (line >= LINES) break;
          out.push({ t: words[i].t, slop: words[i].slop, x: x, y: TOP + line * PITCH, w: w, line: line, m: 0, mt: 0, sh: 0 });
          if (words[i].slop) nslop++;
          x += w + L.gap;
        }
        if (nslop >= 3 && nslop <= Math.ceil(out.length * 0.4) && line >= LINES - 1) break;
      }
      ctx.restore();
      chips = out;
      pageT = 0;
      cur = Math.min(cur || 0, chips.length - 1);
      refillT = 0;
    }

    function reset() {
      score = 0; left = TIME; page = 1; fx = []; cur = 0; kb = false; wrong = 0; missed = 0;
      newPage();
    }
    reset();

    function start() { reset(); st = 'play'; canvas.focus(); }

    function remaining() {
      var n = 0;
      for (var i = 0; i < chips.length; i++) if (chips[i].slop && !chips[i].m) n++;
      return n;
    }

    function hit(i) {
      var c = chips[i];
      if (!c || refillT > 0) return;
      cur = i;
      if (c.slop) {
        if (c.m) return;
        c.m = 1; c.mt = 0;
        score += 10;
        fx.push({ x: c.x + c.w / 2, y: c.y - 4, t: 0, s: '+10' });
        if (remaining() === 0) {
          var bonus = Math.max(5, 30 - Math.floor(pageT) * 2);
          score += bonus;
          fx.push({ x: W / 2, y: H - 40, t: 0, s: L.ui.clear + ' +' + bonus, big: true });
          announce(root, L.ui.clear + ' +' + bonus);
          refillT = 0.6;
        }
      } else {
        c.sh = 0.4;
        score = Math.max(0, score - 5);
        wrong++;
        fx.push({ x: c.x + c.w / 2, y: c.y - 4, t: 0, s: '-5' });
      }
    }

    function end() {
      st = 'over';
      overAt = performance.now();
      missed = remaining();
      if (score > hi) { hi = score; saveHi(hi); }
      announce(root, 'game over. score ' + score + ', ' + L.ui.missed + ' ' + missed);
    }

    function chipAt(px, py) {
      for (var i = 0; i < chips.length; i++) {
        var c = chips[i];
        if (px >= c.x - L.gap / 2 && px <= c.x + c.w + L.gap / 2 && py >= c.y - 8 && py <= c.y + CH + 8) return i;
      }
      return -1;
    }

    function moveCursor(dx, dy) {
      kb = true;
      if (!chips.length) return;
      if (dx) { cur = (cur + dx + chips.length) % chips.length; return; }
      var c = chips[cur], cx = c.x + c.w / 2, best = -1, bd = 1e9;
      for (var i = 0; i < chips.length; i++) {
        var o = chips[i];
        if (o.line !== c.line + dy) continue;
        var d = Math.abs(o.x + o.w / 2 - cx);
        if (d < bd) { bd = d; best = i; }
      }
      if (best >= 0) cur = best;
    }

    /* ---- drawing ---- */
    function draw() {
      var s = canvas.width / W;
      ctx.setTransform(s, 0, 0, s, 0, 0);
      ctx.clearRect(0, 0, W, H);
      if (th.bg !== 'transparent') { ctx.fillStyle = th.bg; ctx.fillRect(0, 0, W, H); }

      drawPaper();
      drawChips();
      drawFx();
      drawHud();

      if (st === 'idle') overlay(L.ui.title, L.ui.sub, true);
      else if (st === 'over') overlay(L.ui.score + ' ' + score,
        'HI ' + hi + '   ' + L.ui.missed + ' ' + missed + '   ' + L.ui.wrong + ' ' + wrong, false);
    }

    function drawPaper() {
      ctx.strokeStyle = th.fg;
      ctx.lineWidth = 1;
      ctx.globalAlpha = 0.12;
      for (var i = 0; i < LINES; i++) {
        var y = Math.round(TOP + i * PITCH + CH + 6) + 0.5;
        ctx.beginPath(); ctx.moveTo(8, y); ctx.lineTo(W - 8, y); ctx.stroke();
      }
      // margin line, the one green touch on the paper
      ctx.strokeStyle = th.accent;
      ctx.globalAlpha = 0.35;
      ctx.beginPath(); ctx.moveTo(14.5, TOP - 12); ctx.lineTo(14.5, TOP + LINES * PITCH - 6); ctx.stroke();
      ctx.globalAlpha = 1;
    }

    function drawChips() {
      ctx.font = L.font(17);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      for (var i = 0; i < chips.length; i++) {
        var c = chips[i];
        var ox = c.sh > 0 ? Math.sin(c.sh * 70) * 4 * (c.sh / 0.4) : 0;
        if (c.m) {
          // highlighter stroke: lower two thirds of the line, swept in from the left
          var k = Math.min(1, c.mt / 0.15);
          ctx.fillStyle = th.accent;
          ctx.globalAlpha = 0.32;
          ctx.fillRect(c.x + ox, c.y + 9, c.w * k, CH - 8);
        }
        if (st === 'over' && c.slop && !c.m) {
          // show what was missed: a dashed accent underline
          ctx.strokeStyle = th.accent; ctx.globalAlpha = 0.9; ctx.lineWidth = 2;
          ctx.setLineDash([4, 3]);
          ctx.beginPath(); ctx.moveTo(c.x, c.y + CH + 1); ctx.lineTo(c.x + c.w, c.y + CH + 1); ctx.stroke();
          ctx.setLineDash([]); ctx.lineWidth = 1;
        }
        if (c.sh > 0) {
          ctx.strokeStyle = th.fg;
          ctx.globalAlpha = 0.5 * (c.sh / 0.4);
          ctx.beginPath();
          ctx.moveTo(c.x + ox, c.y + CH / 2 + 1); ctx.lineTo(c.x + c.w + ox, c.y + CH / 2 + 1);
          ctx.stroke();
        }
        ctx.fillStyle = th.fg;
        ctx.globalAlpha = st === 'play' ? 1 : 0.55;
        ctx.fillText(c.t, c.x + 6 + ox, c.y + CH / 2 + 1);
        if (st === 'play' && kb && i === cur && document.activeElement === canvas) {
          ctx.strokeStyle = th.accent;
          ctx.globalAlpha = 0.9;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(c.x, c.y + CH + 2); ctx.lineTo(c.x + c.w, c.y + CH + 2);
          ctx.stroke();
          ctx.lineWidth = 1;
        }
      }
      ctx.globalAlpha = 1;
    }

    function drawFx() {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      for (var i = 0; i < fx.length; i++) {
        var f = fx[i];
        ctx.globalAlpha = Math.max(0, 1 - f.t / 0.9);
        ctx.fillStyle = f.s.charAt(0) === '-' ? th.fg : th.accent;
        ctx.font = f.big ? L.font(16) : font(13);
        ctx.fillText(f.s, f.x, f.y - f.t * 22);
      }
      ctx.globalAlpha = 1;
    }

    function drawHud() {
      // timer as a ruler along the top that shrinks
      var bx = 12, bw = W - 24, by = 8;
      var k = Math.max(0, left / TIME);
      ctx.fillStyle = th.accent;
      ctx.globalAlpha = 0.28;
      ctx.fillRect(bx, by, bw * k, 8);
      ctx.strokeStyle = th.fg;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 1;
      ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, 8);
      for (var t = 0; t <= TIME; t++) {
        var x = Math.round(bx + bw * t / TIME) + 0.5;
        ctx.globalAlpha = t % 5 === 0 ? 0.6 : 0.3;
        ctx.beginPath(); ctx.moveTo(x, by + 8); ctx.lineTo(x, by + (t % 5 === 0 ? 15 : 12)); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = th.fg;
      ctx.font = font(14);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(String(score), 12, 40);
      ctx.globalAlpha = 0.6;
      ctx.fillText('HI ' + hi, 70, 40);
      ctx.textAlign = 'right';
      ctx.fillText(Math.max(0, left).toFixed(1), W - 12, 40);
      ctx.font = L.font(12);
      ctx.fillText(L.ui.time, W - 56, 40);
      ctx.textAlign = 'center';
      ctx.fillText(lang.indexOf('ja') === 0 ? page + L.ui.page : L.ui.page + ' ' + page, W / 2, 40);
      ctx.globalAlpha = 1;
    }

    function overlay(title, sub, serifTitle) {
      ctx.fillStyle = overlayBg(ctx, th);
      ctx.globalAlpha = 0.85;
      ctx.fillRect(0, H / 2 - 66, W, 144);
      ctx.globalAlpha = 1;
      ctx.fillStyle = th.fg;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.font = serifTitle ? L.font(24) : font(20);
      ctx.fillText(title, W / 2, H / 2 - 22);
      if (sub) {
        ctx.font = L.font(14);
        // the sample highlight under the subtitle
        var w = ctx.measureText(sub).width;
        if (serifTitle) {
          ctx.fillStyle = th.accent; ctx.globalAlpha = 0.3;
          ctx.fillRect(W / 2 - w / 2 - 4, H / 2 - 6, w + 8, 11);
          ctx.globalAlpha = 1; ctx.fillStyle = th.fg;
        }
        ctx.fillText(sub, W / 2, H / 2 + 4);
      }
      drawPlay(ctx, W / 2, H / 2 + 44, 13);
    }

    function loop(t) {
      if (destroyed) return;
      var dt = Math.min(0.05, (t - last) / 1000 || 0);
      last = t;
      themeT += dt;
      if (themeT > 1) { themeT = 0; th = readTheme(root); }
      var anim = false;
      if (st === 'play') {
        left -= dt;
        pageT += dt;
        if (refillT > 0) { refillT -= dt; if (refillT <= 0) { page++; newPage(); } }
        if (left <= 0) { left = 0; end(); }
        anim = true;
      }
      for (var i = 0; i < chips.length; i++) {
        var c = chips[i];
        if (c.sh > 0) { c.sh = Math.max(0, c.sh - dt); anim = true; }
        if (c.m && c.mt < 0.15) { c.mt += dt; anim = true; }
      }
      for (i = fx.length - 1; i >= 0; i--) { fx[i].t += dt; anim = true; if (fx[i].t > 0.9) fx.splice(i, 1); }
      idleT += dt;
      if (anim || st !== drawnSt || idleT > 0.25) {
        idleT = 0;
        drawnSt = st;
        draw();
      }
      raf = requestAnimationFrame(loop);
    }

    function onPointer(e) {
      e.preventDefault();
      canvas.focus();
      kb = false;
      if (st === 'idle') return start();
      if (st === 'over') { if (performance.now() - overAt > 400) start(); return; }
      var r = canvas.getBoundingClientRect();
      var i = chipAt((e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H);
      if (i >= 0) hit(i);
    }
    function onKey(e) {
      if (document.activeElement !== canvas) return;
      var k = e.code || e.key;
      if (k === 'Space' || k === 'Enter') {
        e.preventDefault();
        if (e.repeat) return;
        if (st === 'idle') return start();
        if (st === 'over') { if (performance.now() - overAt > 400) start(); return; }
        if (!kb) { kb = true; return; }       // first press only shows the cursor
        hit(cur);
        return;
      }
      if (st !== 'play') return;
      var d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
      if (d) { e.preventDefault(); moveCursor(d[0], d[1]); }
    }
    canvas.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    raf = requestAnimationFrame(loop);

    var ro = null;
    if (window.ResizeObserver) {
      ro = new ResizeObserver(function () {
        var cw = Math.max(1, canvas.clientWidth || W);
        var dpr = window.devicePixelRatio || 1;
        canvas.width = Math.round(cw * dpr);
        canvas.height = Math.round(cw * (H / W) * dpr);
        idleT = 1;
      });
      ro.observe(canvas);
    }

    return {
      destroy: function () {
        destroyed = true;
        cancelAnimationFrame(raf);
        document.removeEventListener('keydown', onKey);
        if (ro) ro.disconnect();
        if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
      }
    };
  }

  window.Games404 = window.Games404 || {};
  window.Games404[NAME] = { name: NAME, mount: mount };
  function auto() {
    var els = document.querySelectorAll('[data-404-game]');
    for (var i = 0; i < els.length; i++) {
      var v = els[i].getAttribute('data-404-game');
      if ((v === NAME || v === '') && !els[i].g404Mounted) {
        els[i].g404Mounted = true;
        mount(els[i]);
      }
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto);
  else auto();
})();
