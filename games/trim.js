/*! 404 Games — trim | MIT | https://github.com/kenimo49/404-games
 * Strike out the padding. A pen sweeps across a wordy business sentence,
 * faster every round; press once to put the pen down, again to lift it.
 * The closer your strike matches the redundant words, the more points.
 * Five rounds. Built-in sentences in Japanese and English
 * (data-lang on the container, else <html lang>).
 *
 * Usage:
 *   <div data-404-game="trim"></div>
 *   <script src="trim.js"></script>
 * or programmatically: Games404.trim.mount(element)
 *
 * Theming via CSS variables on the container (all optional):
 *   --g404-fg / --g404-bg / --g404-accent
 */
(function () {
  'use strict';

  var NAME = 'trim';
  var W = 420, H = 330;
  var ROUNDS = 5;
  var PASS = [3.4, 2.8, 2.3, 1.9, 1.6]; // seconds for one left-to-right pass, per round
  var MAXW = 380, LH = 46, Y1 = 112;     // text block width, line height, first baseline
  var RY = 250;                          // baseline of the trimmed result (one line)

  // [sentence, padding to cut (first occurrence), trimmed sentence]
  var DATA = {
    ja: [
      ['資料を送付させていただきます。', 'させていただき', '資料を送付します。'],
      ['明日までにご確認いただけますと幸いでございます。', 'でございます', '明日までにご確認いただけますと幸いです。'],
      ['念のため、改めてご連絡させていただきました。', '改めて', '念のため、ご連絡させていただきました。'],
      ['結論から申し上げますと、来週に延期です。', '結論から申し上げますと、', '来週に延期です。'],
      ['こちらが新しい料金という形になります。', 'という形になります', 'こちらが新しい料金です。'],
      ['管理画面から設定を変更することができます。', 'することが', '管理画面から設定を変更できます。'],
      ['基本的には毎週月曜に更新します。', '基本的には', '毎週月曜に更新します。'],
      ['来週の会議で共有させていただければと思います。', 'させていただければと思います', '来週の会議で共有します。'],
      ['今回の不具合につきましては現在調査中です。', 'につきまして', '今回の不具合は現在調査中です。'],
      ['改善の余地があるかと思われます。', 'かと思われ', '改善の余地があります。'],
      ['その件については、一旦持ち帰って検討いたします。', '一旦', 'その件については、持ち帰って検討いたします。']
    ],
    en: [
      ['At this point in time, the draft is ready.', 'At this point in time, ', 'The draft is ready.'],
      ['It is worth noting that the invoice is late.', 'It is worth noting that ', 'The invoice is late.'],
      ['In order to ship on Friday, we froze the code.', 'In order ', 'To ship on Friday, we froze the code.'],
      ['We would like to take this opportunity to thank you.', 'would like to take this opportunity to ', 'We thank you.'],
      ['The new layout is basically finished.', 'basically ', 'The new layout is finished.'],
      ['Her proposal is very unique.', 'very ', 'Her proposal is unique.'],
      ['We paused the launch due to the fact that QA failed.', 'due to the fact that', 'We paused the launch because QA failed.'],
      ['Please be advised that the office closes at five.', 'Please be advised that ', 'The office closes at five.'],
      ['The meeting moved to a later date in the future.', ' in the future', 'The meeting moved to a later date.'],
      ['We will actually review every pull request.', 'actually ', 'We will review every pull request.']
    ]
  };
  var STR = {
    ja: { title: 'トル', sub: 'くどい所に線を引け', down: '押すとペンを下ろす', up: 'もう一度押すとペンを上げる',
          next: '押して次へ', perfect: 'PERFECT', aria: '404 トル ミニゲーム — 文のくどい部分に取り消し線を引く' },
    en: { title: 'TRIM', sub: 'strike out the padding', down: 'press to put the pen down', up: 'press again to lift it',
          next: 'press for the next one', perfect: 'PERFECT', aria: '404 trim mini game — strike the padding out of a sentence' }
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

  function eventTime(e) {
    var t = e && e.timeStamp;
    var now = performance.now();
    return (t && t > 0 && t <= now + 1) ? t : now;
  }
  function pickLang(root) {
    var l = root.getAttribute('data-lang') || document.documentElement.lang || '';
    return /^ja/i.test(l) ? 'ja' : 'en';
  }
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function item(d) {
    var s = d[0].indexOf(d[1]);
    return { text: d[0], s: s, e: s + d[1].length, result: d[2] };
  }
  // strike quality: IoU of struck vs target characters, spaces ignored
  function points(it, a, b) {
    var inter = 0, na = 0, nt = 0;
    for (var j = 0; j < it.text.length; j++) {
      if (/\s/.test(it.text.charAt(j))) continue;
      var ia = j >= a && j < b, itg = j >= it.s && j < it.e;
      if (ia) na++;
      if (itg) nt++;
      if (ia && itg) inter++;
    }
    var u = na + nt - inter;
    return u ? Math.round(100 * inter / u) : 0;
  }

  function mount(root) {
    var lang = pickLang(root), S = STR[lang];
    var canvas = makeCanvas(root, S.aria);
    var ctx = canvas.getContext('2d');
    var th = readTheme(root);
    var hi = loadHi();
    // idle -> sweep -> down -> result -> sweep ... -> over
    var st = 'idle';
    var raf = 0, last = 0, pausedAt = 0, destroyed = false, themeT = 0, idleT = 1, drawnSt = '';
    var round, score, items, cur, u, sweepAt, penA, penB, lastPts;

    function serif(px) {
      return '700 ' + px + 'px ' + (lang === 'ja'
        ? '"Noto Serif JP", "Hiragino Mincho ProN", "Yu Mincho", serif'
        : 'Georgia, "Times New Roman", serif');
    }
    function reset() {
      round = 0; score = 0; u = 0; penA = penB = -1; lastPts = 0;
      items = shuffle(DATA[lang]).slice(0, ROUNDS).map(item);
      cur = items[0];
    }
    reset();

    /* per-character layout, wrapped to at most maxLines lines (font shrinks to fit);
       Japanese wraps anywhere (keeping 、。 off a line start), English at spaces */
    function layout(text, size, min, maxLines) {
      var L;
      for (; size >= min; size--) {
        L = place(text, size);
        if (L.lines <= maxLines) break;
      }
      return L;
    }
    function place(text, size) {
      ctx.font = serif(size);
      var ch = [], n = text.length, x = 0, line = 0, i, j;
      for (i = 0; i < n; i++) ch.push({ c: text.charAt(i), w: ctx.measureText(text.charAt(i)).width });
      for (i = 0; i < n; i++) {
        var brk = false;
        if (lang === 'ja') {
          brk = x > 0 && x + ch[i].w > MAXW && !/[、。」』）]/.test(ch[i].c);
        } else if (i === 0 || ch[i - 1].c === ' ') {
          var ww = 0;
          for (j = i; j < n && ch[j].c !== ' '; j++) ww += ch[j].w;
          brk = x > 0 && x + ww > MAXW;
        }
        if (brk) { line++; x = 0; }
        ch[i].x = x; ch[i].line = line;
        x += ch[i].w;
      }
      var widths = [];
      for (i = 0; i < n; i++) {
        var c = ch[i], end = c.x + (c.c === ' ' ? 0 : c.w);
        widths[c.line] = Math.max(widths[c.line] || 0, end);
      }
      for (i = 0; i < n; i++) {
        ch[i].x += (W - widths[ch[i].line]) / 2;
        ch[i].y = 0;
      }
      return { ch: ch, lines: line + 1, size: size };
    }

    // pen position as a caret between characters, 0..n: a triangle wave in time,
    // so a press is read at the input event's timestamp, not the last frame
    function caretAt(t) {
      var n = cur.text.length;
      var d = ((t - sweepAt) / 1000 * n / PASS[round]) % (n * 2);
      return d < n ? d : n * 2 - d;
    }
    function sweep() {
      st = 'sweep';
      cur = items[round];
      penA = penB = -1;
      u = 0;
      sweepAt = performance.now();
    }
    function start() { reset(); sweep(); canvas.focus(); }

    function penDown(t) {
      u = caretAt(t);
      penA = Math.round(u);
      st = 'down';
    }
    function penUp(t) {
      u = caretAt(t);
      penB = Math.round(u);
      var a = Math.min(penA, penB), b = Math.max(penA, penB);
      penA = a; penB = b;
      lastPts = points(cur, a, b);
      score += lastPts;
      st = 'result';
      pausedAt = performance.now();
      announce(root, cur.result + ' ' + lastPts);
    }

    function action(e) {
      if (st === 'idle') return start();
      if (st === 'sweep') return penDown(eventTime(e));
      if (st === 'down') return penUp(eventTime(e));
      if (performance.now() - pausedAt < 400) return;
      if (st === 'over') return start();
      round++;
      if (round < ROUNDS) return sweep();
      round = ROUNDS - 1;
      st = 'over';
      pausedAt = performance.now();
      announce(root, 'game over. score ' + score);
      if (score > hi) { hi = score; saveHi(hi); }
    }

    /* ---- drawing ---- */
    function draw() {
      var s = canvas.width / W;
      ctx.setTransform(s, 0, 0, s, 0, 0);
      ctx.clearRect(0, 0, W, H);
      if (th.bg !== 'transparent') { ctx.fillStyle = th.bg; ctx.fillRect(0, 0, W, H); }

      drawRules();
      if (st !== 'idle') {
        var L = layout(cur.text, lang === 'ja' ? 22 : 21, 16, 2);
        drawTarget(L);
        drawText(L, Y1, th.fg, 1);
        if (penA >= 0) strike(L, penA, st === 'down' ? u : penB, Y1);
        if (st === 'sweep' || st === 'down') drawPen(L);
      }
      drawBottom();
      drawHud();

      if (st === 'idle') overlay(S.title, S.sub);
      else if (st === 'over') overlay('SCORE ' + score, 'HI ' + hi);
    }

    function drawRules() {
      ctx.strokeStyle = th.fg;
      ctx.globalAlpha = 0.1;
      ctx.lineWidth = 1;
      for (var y = 76; y < H; y += LH) {
        ctx.beginPath();
        ctx.moveTo(12, y + 0.5);
        ctx.lineTo(W - 12, y + 0.5);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    function drawText(L, y0, color, alpha) {
      ctx.font = serif(L.size);
      ctx.fillStyle = color;
      ctx.globalAlpha = alpha;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      for (var i = 0; i < L.ch.length; i++) {
        var c = L.ch[i];
        if (c.c !== ' ') ctx.fillText(c.c, c.x, y0 + c.line * LH);
      }
      ctx.globalAlpha = 1;
    }

    // the padding to cut: a faint dotted underline, like needle's 404 mark
    function drawTarget(L) {
      ctx.strokeStyle = th.fg;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1.5;
      if (ctx.setLineDash) ctx.setLineDash([2, 3]);
      spans(L, cur.s, cur.e, function (x0, x1, line) {
        var y = Y1 + line * LH + 6.5;
        ctx.beginPath();
        ctx.moveTo(x0, y);
        ctx.lineTo(x1, y);
        ctx.stroke();
      });
      if (ctx.setLineDash) ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }

    // call fn(x0, x1, line) for each line piece covering caret range [a, b]
    function spans(L, a, b, fn) {
      if (b < a) { var t = a; a = b; b = t; }
      var segs = {};
      for (var j = 0; j < L.ch.length; j++) {
        var lo = Math.max(a, j), hi2 = Math.min(b, j + 1);
        if (hi2 <= lo) continue;
        var c = L.ch[j];
        // a space at either end of the range (or at a line end) gets no line
        if (c.c === ' ' && (j === Math.floor(a) || j + 1 >= b ||
            (L.ch[j + 1] && L.ch[j + 1].line !== c.line))) continue;
        var x0 = c.x + (lo - j) * c.w, x1 = c.x + (hi2 - j) * c.w;
        var sg = segs[c.line];
        if (!sg) segs[c.line] = [x0, x1];
        else { sg[0] = Math.min(sg[0], x0); sg[1] = Math.max(sg[1], x1); }
      }
      for (var k in segs) if (segs.hasOwnProperty(k)) fn(segs[k][0], segs[k][1], +k);
    }

    // the proofreader's strike-through in the accent colour
    function strike(L, a, b, y0) {
      ctx.strokeStyle = th.accent;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      spans(L, a, b, function (x0, x1, line) {
        var y = y0 + line * LH - L.size * 0.36;
        ctx.beginPath();
        ctx.moveTo(x0, y);
        ctx.lineTo(x1, y);
        ctx.stroke();
      });
      ctx.lineCap = 'butt';
      ctx.lineWidth = 1;
    }

    function caretXY(L, p) {
      var n = L.ch.length, i = Math.min(Math.floor(p), n - 1), c = L.ch[i];
      return { x: c.x + (p - i) * c.w, y: Y1 + c.line * LH - L.size * 0.36 };
    }

    function drawPen(L) {
      var q = caretXY(L, u), down = st === 'down';
      var x = q.x, y = q.y - (down ? 0 : 5);
      ctx.fillStyle = th.accent;
      ctx.strokeStyle = th.accent;
      ctx.globalAlpha = down ? 1 : 0.75;
      // nib
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 5, y - 12);
      ctx.lineTo(x + 5, y - 12);
      ctx.closePath();
      ctx.fill();
      // barrel
      ctx.fillRect(x - 3.5, y - 23, 7, 11);
      ctx.globalAlpha = 1;
    }

    function drawBottom() {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = th.fg;
      if (st === 'result' || st === 'over') {
        var R = layout('→ ' + cur.result, 18, 12, 1);
        drawText(R, RY, th.fg, 0.85);
        ctx.textAlign = 'center';
        ctx.font = font(18);
        ctx.fillStyle = th.fg;
        ctx.fillText(lastPts === 100 ? S.perfect + '  +100' : '+' + lastPts, W / 2, 296);
        ctx.font = serif(12);
        ctx.globalAlpha = st === 'over' ? 0 : 0.55;
        ctx.fillText(S.next, W / 2, 318);
        ctx.globalAlpha = 1;
      } else if (st === 'sweep' || st === 'down') {
        ctx.font = serif(14);
        ctx.globalAlpha = 0.6;
        ctx.fillText(st === 'down' ? S.up : S.down, W / 2, 296);
        ctx.globalAlpha = 1;
      }
    }

    function drawHud() {
      ctx.fillStyle = th.fg;
      ctx.font = font(14);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(String(score), 12, 24);
      ctx.globalAlpha = 0.6;
      ctx.fillText('HI ' + hi, 70, 24);
      ctx.textAlign = 'right';
      ctx.fillText((round + 1) + '/' + ROUNDS, W - 12, 24);
      ctx.globalAlpha = 1;
    }

    function overlay(title, sub) {
      ctx.fillStyle = overlayBg(ctx, th);
      ctx.globalAlpha = 0.9;
      ctx.fillRect(0, H / 2 - 72, W, 144);
      ctx.globalAlpha = 1;
      ctx.fillStyle = th.fg;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.font = st === 'idle' && lang === 'ja' ? serif(24) : font(20);
      ctx.fillText(title, W / 2, H / 2 - 30);
      if (sub) { ctx.font = st === 'idle' ? serif(15) : font(14); ctx.fillText(sub, W / 2, H / 2 - 6); }
      drawPlay(ctx, W / 2, H / 2 + 34, 13);
    }

    function loop(t) {
      if (destroyed) return;
      var dt = Math.min(0.05, (t - last) / 1000 || 0);
      last = t;
      themeT += dt;
      if (themeT > 1) { themeT = 0; th = readTheme(root); }
      var moving = st === 'sweep' || st === 'down';
      if (moving) u = caretAt(performance.now());
      idleT += dt;
      if (moving || st !== drawnSt || idleT > 0.25) {
        idleT = 0;
        drawnSt = st;
        draw();
      }
      raf = requestAnimationFrame(loop);
    }

    function onPointer(e) {
      e.preventDefault();
      canvas.focus();
      action(e);
    }
    function onKey(e) {
      if (document.activeElement !== canvas) return;
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        if (!e.repeat) action(e);
      }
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
