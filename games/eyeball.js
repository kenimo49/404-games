/*! 404 Games — eyeball | MIT | https://github.com/kenimo49/404-games
 * Eyeball it, then measure. A bare ruler shows only its two end labels; tap
 * where the asked number sits. The ticks come back and show how far off you
 * were. Five rounds, the last one always asks for 404.
 *
 * Usage:
 *   <div data-404-game="eyeball"></div>
 *   <script src="eyeball.js"></script>
 * or programmatically: Games404.eyeball.mount(element)
 *
 * Theming via CSS variables on the container (all optional):
 *   --g404-fg / --g404-bg / --g404-accent
 */
(function () {
  'use strict';

  var NAME = 'eyeball';
  var W = 420, H = 330;
  var RY = 150, RH = 46;              // ruler band
  var SCALES = [100, 100, 50, 200, 1000]; // the last round always asks for 404 of 1000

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

  // error as a share of the whole ruler, so every scale scores the same way
  function points(errPct) { return Math.max(0, Math.round(100 - errPct * 10)); }

  function mount(root) {
    var canvas = makeCanvas(root, '404 eyeball mini game — tap where the number sits on a ruler without ticks');
    var ctx = canvas.getContext('2d');
    var th = readTheme(root);
    var hi = loadHi();
    // idle -> ask -> shown -> ask ... -> over
    var st = 'idle';
    var raf = 0, last = 0, pausedAt = 0, destroyed = false, themeT = 0, idleT = 1, drawnSt = '';
    var round, score, max, target, x0, len, cursor, guess, lastPct, lastPts;

    function reset() { round = 0; score = 0; }
    reset();

    function ask() {
      st = 'ask';
      max = SCALES[round];
      var lastRound = round === SCALES.length - 1;
      target = lastRound ? 404 : Math.round(max * (0.15 + Math.random() * 0.7));
      // a new length and offset each round, so the answer cannot be learned as a pixel spot
      len = Math.round(240 + Math.random() * 140);
      x0 = Math.round(20 + Math.random() * (W - 40 - len));
      cursor = null;
    }
    function start() { reset(); ask(); canvas.focus(); }

    function valOf(x) { return (x - x0) / len * max; }
    function xOf(v) { return x0 + v / max * len; }
    function clampX(x) { return Math.max(x0, Math.min(x0 + len, x)); }

    function answer(x) {
      guess = valOf(clampX(x));
      lastPct = Math.abs(guess - target) / max * 100;
      lastPts = points(lastPct);
      score += lastPts;
      st = 'shown';
      pausedAt = performance.now();
      announce(root, 'you said ' + guess.toFixed(1) + ', it was ' + target + '. ' + lastPts + ' points');
    }

    function next() {
      if (performance.now() - pausedAt < 400) return;
      if (st === 'over') return start();
      round++;
      if (round < SCALES.length) return ask();
      round = SCALES.length - 1;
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

      if (st !== 'idle') {
        drawQuestion();
        drawRuler();
        drawCursor();
        drawAnswer();
      }
      drawHud();

      if (st === 'idle') overlay('EYEBALL', 'guess first, then measure');
      else if (st === 'over') overlay('SCORE ' + score, 'HI ' + hi);
    }

    function drawQuestion() {
      ctx.fillStyle = th.fg;
      ctx.font = font(22);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText('WHERE IS ' + target + '?', W / 2, 84);
    }

    function drawRuler() {
      ctx.fillStyle = th.fg;
      ctx.globalAlpha = 0.06;
      ctx.fillRect(x0, RY, len, RH);
      ctx.globalAlpha = 0.8;
      ctx.strokeStyle = th.fg;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x0, RY, len, RH);
      ctx.lineWidth = 1;
      ctx.font = font(11);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText('0', x0, RY + RH + 16);
      ctx.fillText(String(max), x0 + len, RY + RH + 16);
      if (st === 'shown') drawTicks();
      ctx.globalAlpha = 1;
    }

    function drawTicks() {
      // the ticks the question hid: majors every tenth, minors every fiftieth
      var step = max / 50;
      for (var i = 0; i <= 50; i++) {
        var x = Math.round(xOf(i * step)) + 0.5;
        var tall = i % 5 === 0;
        ctx.globalAlpha = tall ? 0.8 : 0.4;
        ctx.beginPath();
        ctx.moveTo(x, RY);
        ctx.lineTo(x, RY + (tall ? 16 : 7));
        ctx.stroke();
        if (i % 10 === 0 && i > 0 && i < 50) {
          ctx.globalAlpha = 0.6;
          ctx.font = font(9);
          ctx.fillText(String(i * step), x, RY + RH - 6);
        }
      }
    }

    function drawCursor() {
      if (st !== 'ask' || cursor === null) return;
      ctx.strokeStyle = th.accent;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cursor + 0.5, RY - 12);
      ctx.lineTo(cursor + 0.5, RY + RH + 4);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.lineWidth = 1;
    }

    function drawAnswer() {
      if (st !== 'shown') return;
      var gx = xOf(guess), tx = Math.round(xOf(target)) + 0.5;
      // the true spot: a plain mark with its number
      ctx.strokeStyle = th.fg;
      ctx.fillStyle = th.fg;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(tx, RY - 12);
      ctx.lineTo(tx, RY + 24); // stop above the tick labels
      ctx.stroke();
      ctx.font = font(13);
      ctx.textAlign = 'center';
      ctx.fillText(String(target), tx, RY - 18);
      // your guess: the accent needle
      ctx.strokeStyle = th.accent;
      ctx.fillStyle = th.accent;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(gx, RY - 4);
      ctx.lineTo(gx, RY + RH + 18);
      ctx.stroke();
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(gx, RY + RH + 14);
      ctx.lineTo(gx - 7, RY + RH + 27);
      ctx.lineTo(gx + 7, RY + RH + 27);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = th.fg;
      ctx.font = font(18);
      ctx.fillText(lastPct < 0.5 ? 'BULLSEYE' : 'OFF BY ' + lastPct.toFixed(1) + '%', W / 2, RY + RH + 66);
      ctx.font = font(13);
      ctx.globalAlpha = 0.75;
      ctx.fillText(guess.toFixed(1) + '   +' + lastPts, W / 2, RY + RH + 86);
      ctx.globalAlpha = 1;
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
      ctx.fillText((round + 1) + '/' + SCALES.length, W - 12, 24);
      ctx.globalAlpha = 1;
    }

    function overlay(title, sub) {
      ctx.fillStyle = overlayBg(ctx, th);
      ctx.globalAlpha = 0.78;
      ctx.fillRect(0, H / 2 - 72, W, 144);
      ctx.globalAlpha = 1;
      ctx.fillStyle = th.fg;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.font = font(20);
      ctx.fillText(title, W / 2, H / 2 - 30);
      if (sub) { ctx.font = font(14); ctx.fillText(sub, W / 2, H / 2 - 6); }
      drawPlay(ctx, W / 2, H / 2 + 34, 13);
    }

    function loop(t) {
      if (destroyed) return;
      var dt = Math.min(0.05, (t - last) / 1000 || 0);
      last = t;
      themeT += dt;
      if (themeT > 1) { themeT = 0; th = readTheme(root); }
      // nothing moves on its own: redraw on input (idleT = 1) or at ~4fps
      idleT += dt;
      if (st !== drawnSt || idleT > 0.25) {
        idleT = 0;
        drawnSt = st;
        draw();
      }
      raf = requestAnimationFrame(loop);
    }

    function canvasX(e) {
      var r = canvas.getBoundingClientRect();
      return (e.clientX - r.left) / r.width * W;
    }
    function onPointer(e) {
      e.preventDefault();
      canvas.focus();
      idleT = 1;
      if (st === 'idle') return start();
      if (st === 'ask') return answer(canvasX(e));
      next();
    }
    function onMove(e) {
      if (st !== 'ask' || e.pointerType === 'touch') return;
      cursor = clampX(canvasX(e));
      idleT = 1;
    }
    function onKey(e) {
      if (document.activeElement !== canvas) return;
      idleT = 1;
      if (st === 'ask' && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) {
        e.preventDefault();
        if (cursor === null) cursor = x0 + len / 2;
        cursor = clampX(cursor + (e.code === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 10 : 1));
      } else if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        if (e.repeat) return;
        if (st === 'idle') start();
        else if (st === 'ask') {
          // first press shows the cursor mid-ruler; the next one answers
          if (cursor === null) cursor = x0 + len / 2;
          else answer(cursor);
        }
        else next();
      }
    }
    canvas.addEventListener('pointerdown', onPointer);
    canvas.addEventListener('pointermove', onMove);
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
