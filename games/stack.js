/*! 404 Games — stack | MIT | https://github.com/kenimo49/404-games
 * Pile up the paperwork. A sheet slides back and forth above the pile;
 * press to drop it. Whatever hangs over the sheet below is torn off, so the
 * next sheet is narrower. Drop it exactly for a bonus; three exact drops in a
 * row widen the sheet again. Miss the pile and it is over.
 * Japanese and English (data-lang on the container, else <html lang>).
 *
 * Usage:
 *   <div data-404-game="stack"></div>
 *   <script src="stack.js"></script>
 * or programmatically: Games404.stack.mount(element)
 *
 * Theming via CSS variables on the container (all optional):
 *   --g404-fg / --g404-bg / --g404-accent
 */
(function () {
  'use strict';

  var NAME = 'stack';
  var W = 420, H = 330;
  var SH = 9;                 // sheet thickness
  var D = 5;                  // depth of the top face (slight isometric)
  var DESK = 296;             // desk surface, world y
  var BASEW = 200;            // first sheet width
  var HOVER = 26;             // gap between the sliding sheet and the pile
  var TOP = 178;              // screen y the pile top is kept at once it is tall
  var EDGE = 10;              // sliding range margin
  var EXACT = 3;              // px tolerance for a perfect drop
  var GROW = 12;              // width regained after three perfects
  var RULE = 22;              // ruled-line pitch of the paper backdrop
  var STR = {
    ja: { title: '書類の山', sub: '押して紙を落とす', unit: '枚', perfect: 'ぴったり', grow: '紙が少し戻った',
          joke: '404枚目 — 探している書類は、たぶんこの中', aria: '404 書類の山 ミニゲーム — 動く紙をはみ出さないように積む' },
    en: { title: 'STACK', sub: 'press to drop the sheet', unit: 'sheets', perfect: 'PERFECT', grow: 'a little wider',
          joke: 'sheet 404 — your document is in here somewhere', aria: '404 stack mini game — drop each sliding sheet onto the pile' }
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

  function mount(root) {
    var lang = pickLang(root), S = STR[lang];
    var canvas = makeCanvas(root, S.aria);
    var ctx = canvas.getContext('2d');
    var th = readTheme(root);
    var hi = loadHi();
    // idle -> play -> over
    var st = 'idle';
    var raf = 0, last = 0, pausedAt = 0, destroyed = false, themeT = 0, idleT = 1, drawnSt = '';
    var pile, bits, score, streak, slideAt, fromRight, cam, camDraw, droppedAt, msg, msgAt;

    function serif(px) {
      return '700 ' + px + 'px ' + (lang === 'ja'
        ? '"Noto Serif JP", "Hiragino Mincho ProN", "Yu Mincho", serif'
        : 'Georgia, "Times New Roman", serif');
    }
    function reset() {
      pile = [{ x: (W - BASEW) / 2, w: BASEW }];
      bits = []; score = 0; streak = 0; cam = camDraw = 0;
      droppedAt = -1e9; msg = ''; msgAt = -1e9; fromRight = false;
    }
    reset();
    function count() { return pile.length - 1; }
    function top() { return pile[pile.length - 1]; }
    function speed() { return Math.min(360, 120 + count() * 5); }

    // left edge of the sliding sheet: a triangle wave in time, so a drop is
    // read at the input event's timestamp, not the last frame
    function xAt(t) {
      var w = top().w, span = Math.max(1, W - EDGE * 2 - w);
      var d = Math.max(0, (t - slideAt) / 1000 * speed()) % (span * 2);
      var u = d < span ? d : span * 2 - d;
      return fromRight ? W - EDGE - w - u : EDGE + u;
    }
    function slide() {
      st = 'play';
      slideAt = performance.now();
      fromRight = !fromRight;
    }
    function start() { reset(); slide(); canvas.focus(); }

    // world y of sheet i's top edge
    function yOf(i) { return DESK - (i + 1) * SH; }

    function drop(t) {
      var b = top(), w = b.w, x = xAt(t), now = performance.now();
      var y = yOf(pile.length);
      var l = Math.max(x, b.x), r = Math.min(x + w, b.x + b.w);
      if (r - l <= 0) {
        bits.push({ x: x, w: w, y: y, t0: now, dir: x < b.x ? -1 : 1, whole: true });
        st = 'over';
        pausedAt = now;
        if (score > hi) { hi = score; saveHi(hi); }
        announce(root, count() + ' ' + S.unit + ', score ' + score);
        return;
      }
      var sheet;
      if (Math.abs(x - b.x) <= EXACT) {
        sheet = { x: b.x, w: w };
        streak++;
        score += 10 + 5 * Math.min(streak, 6);
        msg = S.perfect; msgAt = now;
        if (streak % 3 === 0 && w < BASEW) {
          var g = Math.min(GROW, BASEW - w);
          sheet.x = Math.max(EDGE, sheet.x - g / 2);
          sheet.w = Math.min(w + g, W - EDGE - sheet.x);
          msg = S.grow;
        }
      } else {
        streak = 0;
        score += 10;
        sheet = { x: l, w: r - l };
        // the overhang tears off and drifts down
        if (x < l) bits.push({ x: x, w: l - x, y: y, t0: now, dir: -1 });
        if (x + w > r) bits.push({ x: r, w: x + w - r, y: y, t0: now, dir: 1 });
      }
      pile.push(sheet);
      droppedAt = now;
      if (count() === 404) { msg = S.joke; msgAt = now; announce(root, S.joke); }
      cam = Math.max(0, TOP - (DESK - count() * SH));
      slide();
    }

    function action(e) {
      if (st === 'idle') return start();
      if (st === 'play') return drop(eventTime(e));
      if (performance.now() - pausedAt < 700) return;
      start();
    }

    /* ---- drawing ---- */
    function draw(now) {
      var s = canvas.width / W;
      ctx.setTransform(s, 0, 0, s, 0, 0);
      ctx.clearRect(0, 0, W, H);
      if (th.bg !== 'transparent') { ctx.fillStyle = th.bg; ctx.fillRect(0, 0, W, H); }

      drawPaper();
      drawDesk();
      drawPile(now);
      drawBits(now);
      if (st === 'play') drawSheet(xAt(now), yOf(pile.length) - HOVER + camDraw, top().w, pile.length, true);
      drawMsg(now);
      drawHud();

      if (st === 'idle') overlay(S.title, S.sub, true);
      else if (st === 'over' && now - pausedAt > 650) overlay(null, 'SCORE ' + score + '   HI ' + hi, false);
    }

    function drawPaper() {
      ctx.strokeStyle = th.fg;
      ctx.lineWidth = 1;
      ctx.globalAlpha = 0.07;
      var off = camDraw % RULE;
      for (var y = 40 + off; y < H; y += RULE) {
        ctx.beginPath();
        ctx.moveTo(0, Math.round(y) + 0.5);
        ctx.lineTo(W, Math.round(y) + 0.5);
        ctx.stroke();
      }
      ctx.strokeStyle = th.accent;
      ctx.globalAlpha = 0.22;
      ctx.beginPath();
      ctx.moveTo(34.5, 0);
      ctx.lineTo(34.5, H);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    function drawDesk() {
      var y = DESK + camDraw;
      if (y > H) return;
      ctx.strokeStyle = th.fg;
      ctx.globalAlpha = 0.7;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(W, y + 0.5);
      ctx.stroke();
      ctx.lineWidth = 1;
      ctx.fillStyle = th.fg;
      ctx.globalAlpha = 0.05;
      ctx.fillRect(0, y + 1, W, H - y);
      ctx.globalAlpha = 1;
    }

    // one sheet seen almost edge-on: a thin body, and for the top sheet a
    // shallow top face with a few tiny ruled lines
    function drawSheet(x, y, w, i, face) {
      var bundle = Math.floor((i - 1) / 10) % 2 === 1;
      ctx.fillStyle = bundle ? th.accent : th.fg;
      ctx.globalAlpha = bundle ? 0.2 : 0.06;
      ctx.fillRect(x, y, w, SH - 1);
      ctx.strokeStyle = th.fg;
      ctx.globalAlpha = 0.55;
      ctx.strokeRect(x + 0.5, y + 0.5, w - 1, SH - 2);
      if (!face) { ctx.globalAlpha = 1; return; }
      ctx.fillStyle = bundle ? th.accent : th.fg;
      ctx.globalAlpha = bundle ? 0.14 : 0.04;
      ctx.beginPath();
      ctx.moveTo(x, y + 0.5);
      ctx.lineTo(x + D, y - D);
      ctx.lineTo(x + w + D, y - D);
      ctx.lineTo(x + w, y + 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 0.55;
      ctx.stroke();
      ctx.globalAlpha = 0.3;
      for (var k = 1; k <= 2; k++) {
        var ly = y - D * k / 3, lx = x + D * k / 3;
        ctx.beginPath();
        ctx.moveTo(lx + 6, ly);
        ctx.lineTo(lx + Math.max(6, w - 8), ly);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    function drawPile(now) {
      var n = pile.length;
      for (var i = n - 1; i >= 1; i--) {
        var y = yOf(i) + camDraw;
        if (y > DESK + camDraw || y > H) break;
        if (i === n - 1) y -= HOVER * Math.max(0, 1 - (now - droppedAt) / 90);
        drawSheet(pile[i].x, y, pile[i].w, i, i === n - 1);
        if (i % 10 === 0) {
          ctx.fillStyle = th.fg;
          ctx.globalAlpha = 0.45;
          ctx.font = font(10);
          ctx.textAlign = 'right';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(i), 28, y + SH / 2);
          ctx.globalAlpha = 1;
        }
      }
      // the first sheet on the desk is the base, drawn plain
      var by = yOf(0) + camDraw;
      if (by < H) drawSheet(pile[0].x, by, pile[0].w, 0, n === 1);
    }

    // torn strips: a ragged edge on the cut side, falling, turning and fading
    function drawBits(now) {
      for (var j = bits.length - 1; j >= 0; j--) {
        var b = bits[j], t = (now - b.t0) / 1000;
        if (t > 1.4) { if (st !== 'over' || !b.whole) bits.splice(j, 1); continue; }
        var a = Math.max(0, 1 - t / 1.4);
        var cx = b.x + b.w / 2 + b.dir * 28 * t, cy = b.y + camDraw + SH / 2 + 260 * t * t;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(b.dir * t * (b.whole ? 0.6 : 1.6));
        var hw = b.w / 2, hh = (SH - 1) / 2, cut = b.whole ? 0 : -b.dir * hw;
        ctx.beginPath();
        ctx.moveTo(-hw, -hh);
        ctx.lineTo(hw, -hh);
        if (cut > 0) zig(hw, -hh, hh); else ctx.lineTo(hw, hh);
        ctx.lineTo(-hw, hh);
        if (cut < 0) zig(-hw, hh, -hh); else ctx.lineTo(-hw, -hh);
        ctx.closePath();
        ctx.fillStyle = th.fg;
        ctx.globalAlpha = 0.08 * a;
        ctx.fill();
        ctx.strokeStyle = th.fg;
        ctx.globalAlpha = 0.6 * a;
        ctx.stroke();
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }
    function zig(x, y0, y1) {
      var n = 4;
      for (var k = 1; k <= n; k++) ctx.lineTo(x + (k % 2 ? 2.5 : -2.5), y0 + (y1 - y0) * k / n);
    }

    function drawMsg(now) {
      var t = (now - msgAt) / 1000, life = msg === S.joke ? 4 : 0.9;
      if (!msg || t > life || st === 'idle') return;
      ctx.fillStyle = msg === S.perfect || msg === S.grow ? th.accent : th.fg;
      ctx.globalAlpha = Math.min(1, (life - t) / 0.3);
      ctx.font = serif(msg === S.joke ? 15 : 16);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(msg, W / 2, msg === S.joke ? 66 : 92 - t * 14);
      ctx.globalAlpha = 1;
    }

    // a number in monospace followed by its unit in serif, as one run
    function numUnit(n, px, x, y, align) {
      var ns = String(n), us = ' ' + S.unit;
      ctx.font = font(px);
      var nw = ctx.measureText(ns).width;
      ctx.font = serif(px - (lang === 'ja' ? 1 : 2));
      var uw = ctx.measureText(us).width;
      var x0 = align === 'right' ? x - nw - uw : (align === 'center' ? x - (nw + uw) / 2 : x);
      ctx.textAlign = 'left';
      ctx.fillText(us, x0 + nw, y);
      ctx.font = font(px);
      ctx.fillText(ns, x0, y);
    }

    function drawHud() {
      ctx.fillStyle = th.fg;
      ctx.font = font(14);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(String(score), 12, 24);
      ctx.globalAlpha = 0.6;
      ctx.fillText('HI ' + hi, 70, 24);
      ctx.globalAlpha = 1;
      numUnit(count(), 14, W - 12, 24, 'right');
    }

    function overlay(title, sub, idle) {
      ctx.fillStyle = overlayBg(ctx, th);
      ctx.globalAlpha = 0.9;
      ctx.fillRect(0, H / 2 - 72, W, 144);
      ctx.globalAlpha = 1;
      ctx.fillStyle = th.fg;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      if (title) {
        ctx.font = lang === 'ja' ? serif(24) : font(20);
        ctx.fillText(title, W / 2, H / 2 - 30);
      } else {
        numUnit(count(), 22, W / 2, H / 2 - 30, 'center');
        ctx.textAlign = 'center';
      }
      if (sub) { ctx.font = idle ? serif(15) : font(14); ctx.fillText(sub, W / 2, H / 2 - 6); }
      drawPlay(ctx, W / 2, H / 2 + 34, 13);
    }

    function loop(t) {
      if (destroyed) return;
      var dt = Math.min(0.05, (t - last) / 1000 || 0);
      last = t;
      themeT += dt;
      if (themeT > 1) { themeT = 0; th = readTheme(root); }
      var now = performance.now();
      camDraw += (cam - camDraw) * Math.min(1, dt * 8);
      if (Math.abs(cam - camDraw) < 0.2) camDraw = cam;
      var busy = st === 'play' || camDraw !== cam || (st === 'over' && now - pausedAt < 1500);
      for (var j = 0; j < bits.length && !busy; j++) busy = now - bits[j].t0 < 1400;
      idleT += dt;
      if (busy || st !== drawnSt || idleT > 0.25) {
        idleT = 0;
        drawnSt = st;
        draw(now);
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
