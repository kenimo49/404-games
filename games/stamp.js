/*! 404 Games — stamp | MIT | https://github.com/kenimo49/404-games
 * Stamp the paperwork. Documents ride a conveyor under a rocking seal;
 * press to bring it down. The closer to the centre of the box, the more
 * points, and a straight impression earns a bonus. Miss the box three
 * times and it is over; otherwise ten documents, faster each one.
 * Built-in strings in Japanese and English (data-lang on the container,
 * else <html lang>).
 *
 * Usage:
 *   <div data-404-game="stamp"></div>
 *   <script src="stamp.js"></script>
 * or programmatically: Games404.stamp.mount(element)
 *
 * Theming via CSS variables on the container (all optional):
 *   --g404-fg / --g404-bg / --g404-accent
 */
(function () {
  'use strict';

  var NAME = 'stamp';
  var W = 420, H = 330;
  var DOCS = 10, LIVES = 3;
  var HX = 210, HY = 190;               // where the seal comes down
  var PW = 124, PT = 116, PH = 146;     // paper width, top, height
  var BOX = 18, R = 15;                 // seal box half size, impression radius
  var HIT = 22;                         // px from box centre that still counts
  var AMP = 25;                         // max tilt, degrees
  var RAIL1 = 106, RAIL2 = 270;

  var STR = {
    ja: { title: 'はんこ', sub: '枠の真ん中に、まっすぐ押す', glyph: '済',
          kinds: ['稟議書', '請求書', '出張申請', '見積書', '議事録', '休暇届', '経費精算', '契約書'],
          boxes: ['承認', '確認', '受領', '検印'],
          perfect: 'PERFECT', straight: 'まっすぐ', bow: 'おじぎ', tilt: '傾き',
          redo: '押し直し', forgot: '押し忘れ', air: '空振り',
          aria: '404 はんこ ミニゲーム — 流れてくる書類の枠にはんこを押す' },
    en: { title: 'STAMP', sub: 'dead centre, dead straight', glyph: '404',
          kinds: ['INVOICE', 'MEMO', 'EXPENSES', 'QUOTE', 'MINUTES', 'LEAVE FORM', 'CONTRACT', 'TRAVEL'],
          boxes: ['APPROVED', 'CHECKED', 'RECEIVED'],
          perfect: 'PERFECT', straight: 'straight', bow: 'bowing', tilt: 'tilt',
          redo: 'redo', forgot: 'missed it', air: 'stamped the belt',
          aria: '404 stamp mini game — stamp the box on each passing document' }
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
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

  function mount(root) {
    var lang = pickLang(root), S = STR[lang];
    var canvas = makeCanvas(root, S.aria);
    var ctx = canvas.getContext('2d');
    var th = readTheme(root);
    var hi = loadHi();
    // idle -> run -> over
    var st = 'idle';
    var raf = 0, last = 0, pausedAt = 0, destroyed = false, themeT = 0, idleT = 1, drawnSt = '';
    var score, redo, perfects, count, docs, cur, nextAt, overAt, pressAt, msg, msgAt;

    function serif(px) {
      return '700 ' + px + 'px ' + (lang === 'ja'
        ? '"Noto Serif JP", "Hiragino Mincho ProN", "Yu Mincho", serif'
        : 'Georgia, "Times New Roman", serif');
    }
    function reset() {
      score = 0; redo = 0; perfects = 0; count = 0; docs = []; cur = null;
      nextAt = overAt = 0; pressAt = -1e9; msg = null; msgAt = 0;
    }
    reset();

    function spawn(t) {
      var lines = [], i;
      for (i = 0; i < 6; i++) lines.push(0.45 + Math.random() * 0.55);
      cur = {
        t0: t, x0: W + PW / 2 + 4, v: 120 + count * 16,
        off: 22 + Math.round(Math.random() * 14),        // box centre, right of the paper centre
        per: 1900 - count * 75, ph: Math.random() * Math.PI * 2,
        kind: pick(S.kinds), box: pick(S.boxes), lines: lines,
        stamp: null, endAt: 0, endX: 0
      };
      count++;
      docs.push(cur);
    }
    // position and tilt are pure functions of time, read at the event timestamp
    function xAt(d, t) {
      if (d.endAt && t > d.endAt) return d.endX - d.v * 1.6 * (t - d.endAt) / 1000;
      return d.x0 - d.v * (t - d.t0) / 1000;
    }
    function tiltAt(d, t) { return AMP * Math.sin(Math.PI * 2 * (t - d.t0) / d.per + d.ph); }

    function start() { reset(); st = 'run'; spawn(performance.now()); canvas.focus(); }

    function resolve(t) {
      cur.endAt = t; cur.endX = xAt(cur, t);
      cur = null;
      if (redo >= LIVES || count >= DOCS) overAt = t + 1000;
      else nextAt = t + 650;
    }
    function strike(text, t) {
      redo++;
      msg = { a: text, b: S.redo + ' ' + redo + '/' + LIVES, pts: 0 };
      msgAt = t;
      announce(root, text);
    }

    function press(t) {
      if (!cur || cur.stamp) return;
      pressAt = t;
      var x = xAt(cur, t), ang = tiltAt(cur, t);
      var dx = HX - x;                       // impression, relative to the paper centre
      var dist = Math.abs(dx - cur.off);
      if (Math.abs(dx) > PW / 2 + R) {       // nothing under the seal but the belt
        cur.stamp = { dx: dx, ang: ang, ink: false };
        strike(S.air, t);
      } else if (dist > HIT) {
        cur.stamp = { dx: dx, ang: ang, ink: true };
        strike(S.redo, t);
      } else {
        var a = Math.abs(ang);
        var pos = dist < 1.5 ? 100 : Math.max(0, Math.round(100 - dist * 4));
        var bonus = a < 2 ? 30 : Math.max(0, Math.round(30 * (1 - a / 20)));
        if (pos === 100) perfects++;
        score += pos + bonus;
        cur.stamp = { dx: dx, ang: ang, ink: true };
        msg = {
          a: (pos === 100 ? S.perfect : '+' + pos),
          b: (a < 2 ? S.straight : a >= 12 ? S.bow : S.tilt) + ' ' + Math.round(a) + '°  +' + bonus,
          pts: pos + bonus
        };
        msgAt = t;
        announce(root, msg.a + ', ' + msg.b);
      }
      resolve(t);
    }

    function finish() {
      st = 'over';
      pausedAt = performance.now();
      if (score > hi) { hi = score; saveHi(hi); }
      announce(root, 'game over. score ' + score + ', perfect ' + perfects);
    }

    function tick(now) {
      if (st !== 'run') return;
      if (cur && !cur.stamp && xAt(cur, now) + cur.off < HX - HIT - 6) {
        cur.stamp = { dx: 0, ang: 0, ink: false, none: true };
        strike(S.forgot, now);
        resolve(now);
      }
      if (!cur && nextAt && now >= nextAt && !overAt) { nextAt = 0; spawn(now); }
      if (overAt && now >= overAt) { overAt = 0; finish(); }
      for (var i = docs.length - 1; i >= 0; i--) if (xAt(docs[i], now) < -PW) docs.splice(i, 1);
    }

    function action(e) {
      if (st === 'idle') return start();
      if (st === 'run') return press(eventTime(e));
      if (performance.now() - pausedAt < 500) return;
      start();
    }

    /* ---- drawing ---- */
    function draw(now) {
      var s = canvas.width / W;
      ctx.setTransform(s, 0, 0, s, 0, 0);
      ctx.clearRect(0, 0, W, H);
      if (th.bg !== 'transparent') { ctx.fillStyle = th.bg; ctx.fillRect(0, 0, W, H); }

      drawRules();
      drawBelt(now);
      for (var i = 0; i < docs.length; i++) drawDoc(docs[i], now);
      drawSeal(now);
      drawMsg(now);
      drawHud();

      if (st === 'idle') overlay(S.title, S.sub, true);
      else if (st === 'over') overlay('SCORE ' + score, 'HI ' + hi + '   PERFECT ' + perfects, false);
    }

    function drawRules() {
      ctx.strokeStyle = th.fg;
      ctx.lineWidth = 1;
      ctx.globalAlpha = 0.06;
      ctx.beginPath();
      for (var y = 44.5; y < H; y += 22) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    function drawBelt(now) {
      var v = cur ? cur.v : (docs.length ? docs[docs.length - 1].v : 120);
      var o = st === 'run' ? (now * v / 1000) % 28 : 0;
      ctx.strokeStyle = th.fg;
      ctx.fillStyle = th.fg;
      ctx.lineWidth = 1;
      ctx.globalAlpha = 0.35;
      ctx.beginPath();
      ctx.moveTo(0, RAIL1 + 0.5); ctx.lineTo(W, RAIL1 + 0.5);
      ctx.moveTo(0, RAIL2 + 0.5); ctx.lineTo(W, RAIL2 + 0.5);
      ctx.stroke();
      ctx.globalAlpha = 0.2;
      ctx.beginPath();
      for (var x = W + 28 - o; x > -28; x -= 28) {
        ctx.moveTo(x, RAIL1 + 3); ctx.lineTo(x - 6, RAIL1 + 9);
        ctx.moveTo(x, RAIL2 - 3); ctx.lineTo(x - 6, RAIL2 - 9);
      }
      ctx.stroke();
      // aim marks: where the seal comes down
      ctx.globalAlpha = 0.6;
      ctx.beginPath();
      ctx.moveTo(HX - 5, RAIL1 - 8); ctx.lineTo(HX + 5, RAIL1 - 8); ctx.lineTo(HX, RAIL1 - 1); ctx.closePath();
      ctx.moveTo(HX - 5, RAIL2 + 8); ctx.lineTo(HX + 5, RAIL2 + 8); ctx.lineTo(HX, RAIL2 + 1); ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    function sealFace(x, y, r, ang, color, alpha) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang * Math.PI / 180);
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(0, 0, r - 3, 0, Math.PI * 2); ctx.stroke();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = lang === 'ja' ? serif(Math.round(r * 1.05)) : font(Math.round(r * 0.72));
      ctx.fillText(S.glyph, 0, lang === 'ja' ? 1 : 0.5);
      ctx.restore();
      ctx.globalAlpha = 1;
    }

    function drawDoc(d, now) {
      var cx = xAt(d, now), L = cx - PW / 2;
      if (L > W || L + PW < 0) return;
      ctx.fillStyle = overlayBg(ctx, th);
      ctx.globalAlpha = 0.9;
      ctx.fillRect(L, PT, PW, PH);
      ctx.strokeStyle = th.fg;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 1;
      ctx.strokeRect(L + 0.5, PT + 0.5, PW - 1, PH - 1);
      // title
      ctx.fillStyle = th.fg;
      ctx.globalAlpha = 0.85;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.font = lang === 'ja' ? serif(13) : serif(11);
      ctx.fillText(d.kind, L + 10, PT + 22);
      // grey lines of "text"
      var bx = cx + d.off, i;
      ctx.globalAlpha = 0.18;
      for (i = 0; i < 3; i++) {
        var lw = (bx - BOX - 8 - (L + 10)) * d.lines[i];
        ctx.fillRect(L + 10, HY - 26 + i * 14, Math.max(14, lw), 3);
      }
      for (i = 3; i < 6; i++) ctx.fillRect(L + 10, HY + 32 + (i - 3) * 12, (PW - 20) * d.lines[i], 3);
      // seal box
      ctx.globalAlpha = 0.55;
      ctx.strokeRect(bx - BOX + 0.5, HY - BOX + 0.5, BOX * 2 - 1, BOX * 2 - 1);
      ctx.globalAlpha = 0.6;
      ctx.textAlign = 'center';
      ctx.font = lang === 'ja' ? serif(9) : font(7);
      ctx.fillText(d.box, bx, HY - BOX - 4);
      ctx.globalAlpha = 1;
      if (d.stamp && d.stamp.ink) sealFace(cx + d.stamp.dx, HY, R, d.stamp.ang, th.accent, 0.85);
    }

    function drawSeal(now) {
      if (st !== 'run' && st !== 'over') { sealFace(HX, HY, R + 3, 0, th.fg, 0.35); return; }
      var p = (now - pressAt) / 180;
      var down = p >= 0 && p < 1 ? Math.sin(Math.PI * p) : 0;
      var d = cur || docs[docs.length - 1];
      var ang = cur ? tiltAt(cur, now) : (d && d.stamp ? d.stamp.ang : 0);
      var r = R + 3 * (1 - down);
      // shadow grows as the seal lifts
      ctx.fillStyle = th.fg;
      ctx.globalAlpha = 0.06 * (1 - down);
      ctx.beginPath(); ctx.arc(HX + 3, HY + 4, r + 2, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
      sealFace(HX, HY, r, ang, th.fg, 0.4 + 0.4 * down);
    }

    function drawMsg(now) {
      if (!msg || st === 'idle') return;
      var a = Math.min(1, Math.max(0, 1.6 - (now - msgAt) / 1000));
      if (st === 'over') a = 0;
      if (a <= 0) return;
      ctx.fillStyle = msg.pts ? th.accent : th.fg;
      ctx.globalAlpha = a;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.font = /^[\x00-\x7f]*$/.test(msg.a) ? font(18) : serif(18);
      ctx.fillText(msg.a, W / 2, 298);
      ctx.fillStyle = th.fg;
      ctx.globalAlpha = a * 0.75;
      ctx.font = lang === 'ja' ? serif(13) : font(12);
      ctx.fillText(msg.b, W / 2, 318);
      ctx.globalAlpha = 1;
    }

    function drawHud() {
      ctx.fillStyle = th.fg;
      ctx.strokeStyle = th.fg;
      ctx.font = font(14);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(String(score), 12, 24);
      ctx.globalAlpha = 0.6;
      ctx.fillText('HI ' + hi, 70, 24);
      ctx.textAlign = 'right';
      ctx.fillText(Math.max(1, count) + '/' + DOCS, W - 12, 24);
      // redo marks
      ctx.lineWidth = 1.2;
      for (var i = 0; i < LIVES; i++) {
        var x = W - 92 + i * 14;
        ctx.globalAlpha = 0.6;
        ctx.beginPath(); ctx.arc(x, 19, 4.5, 0, Math.PI * 2);
        if (i < redo) ctx.fill(); else ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    function overlay(title, sub, isIdle) {
      ctx.fillStyle = overlayBg(ctx, th);
      ctx.globalAlpha = 0.9;
      ctx.fillRect(0, H / 2 - 72, W, 144);
      ctx.globalAlpha = 1;
      ctx.fillStyle = th.fg;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.font = isIdle ? serif(lang === 'ja' ? 24 : 22) : font(20);
      ctx.fillText(title, W / 2, H / 2 - 30);
      if (sub) { ctx.font = isIdle ? serif(15) : font(14); ctx.fillText(sub, W / 2, H / 2 - 6); }
      drawPlay(ctx, W / 2, H / 2 + 34, 13);
    }

    function loop(t) {
      if (destroyed) return;
      var dt = Math.min(0.05, (t - last) / 1000 || 0);
      last = t;
      themeT += dt;
      if (themeT > 1) { themeT = 0; th = readTheme(root); }
      var now = performance.now();
      tick(now);
      idleT += dt;
      if (st === 'run' || st !== drawnSt || idleT > 0.25) {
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
