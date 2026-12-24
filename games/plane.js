/*! 404 Games — plane | MIT | https://github.com/kenimo49/404-games
 * Throw a paper plane across the floor and land it on 404. Press once to
 * set the angle, again to set the power; then it glides (and wobbles) on
 * its own, nudged by a small draft. Word bubbles float over the course;
 * fly through one and the plane does what the word says. After each
 * landing an over-the-top review of the throw. The closer to 404, the more
 * points. Five throws. UI in Japanese or English (data-lang on the container,
 * else <html lang>).
 *
 * Usage:
 *   <div data-404-game="plane"></div>
 *   <script src="plane.js"></script>
 * or programmatically: Games404.plane.mount(element)
 *
 * Theming via CSS variables on the container (all optional):
 *   --g404-fg / --g404-bg / --g404-accent
 */
(function () {
  'use strict';

  var NAME = 'plane';
  var W = 420, H = 330;
  var THROWS = 5, TARGET = 404, DMAX = 560;
  var S = 1.4, X0 = 34, FY = 258;       // px per unit, world x of 0, floor y
  var H0 = 45;                          // launch height (units)
  var A0 = -6, A1 = 48, AP = 1.9;       // aim rocks between these degrees, period (s)
  var PP = 1.5;                         // power meter period (s)
  var G = 400, V0 = 110, LK = G / V0 / V0, DK = LK / 5.5; // glider: gravity, trim speed, lift, drag
  var DT = 1 / 120, PLAY = 1.35;        // sim step, playback speed

  var STR = {
    ja: { title: '紙飛行機', sub: '404 に着地させよう', aim: '押して角度を決める', power: '押して力を決める',
          next: '押して次の一投', draft: '風', best: 'ベスト ', aria: '404 紙飛行機 ミニゲーム — 紙飛行機を 404 の位置に着地させる',
          words: ['前向きに検討', '圧倒的', 'ケースバイケース', '落とし穴', '寄り添う', '本質的な', '羅針盤'],
          labels: ['検討中…', '圧倒的！', '場合による', '落とし穴！', '寄り添い中', '深掘り中', '404 へ'],
          review: [
            ['素晴らしい投擲です。[多角的な視点]から見ても、{d} という結果は[圧倒的]な成果と言えるでしょう。',
             '完璧です。404 への着地は、まさに[本質的な]一投であり、今後の[羅針盤]となるはずです。',
             '{d}。[ゲームチェンジャー]と呼ぶにふさわしい、[シームレス]な着地でした。'],
            ['惜しくも {diff} ずれましたが、[前向きに検討]する価値のある、[本質的な]一投です。',
             '{d} は 404 に[寄り添う]、非常に[バランスの取れた]結果と言えるでしょう。',
             'わずか {diff} の差。[さらなる高み]を目指す上で、[重要な示唆]を与えてくれます。'],
            ['{d} で着地しました。[ケースバイケース]ですが、[一定の成果]と言えるでしょう。',
             '404 まで {diff} 届きませんでしたが、[次のステップ]に向けた[貴重な学び]です。',
             '{d} という結果は、[多様な可能性]を秘めた、[示唆に富む]一投でした。'],
            ['{diff} の行き過ぎは、[期待を超える][圧倒的]な推進力の表れです。',
             '{d} まで到達しました。[枠にとらわれない]、[革新的な]飛行と言えるでしょう。',
             '404 を {diff} 超えたのは、[さらなる飛躍]への[力強い]意志の表れです。']] },
    en: { title: 'PLANE', sub: 'land it on 404', aim: 'press to set the angle', power: 'press to set the power',
          next: 'press for the next throw', draft: 'draft', best: 'best ', aria: '404 plane mini game — land a paper plane on 404',
          words: ["we'll consider it", 'game-changer', 'it depends', 'pitfall', 'synergy', 'delve', 'north star'],
          labels: ['considering…', 'game-changing!', 'it depends…', 'pitfall!', 'synergizing', 'delving…', 'to 404'],
          review: [
            ['What a throw! Navigating the [landscape] of flight, {d} is truly a [game-changer].',
             'Flawless. This landing is a [testament] to a [holistic] approach to paper aviation.',
             '{d}. A [seamless], [best-in-class] touchdown that [unlocks] new possibilities.'],
            ['Just {diff} off, yet a [pivotal] throw well worth [delving into].',
             '{d} sits [in harmony] with 404, a [robust] and [well-rounded] result.',
             'Only {diff} away. This throw offers [valuable insights] for the [journey] ahead.'],
            ['Landing at {d}: [it depends], but this marks [meaningful progress].',
             '{diff} short of 404, yet a [rich tapestry] of [learning opportunities].',
             '{d} [underscores] the [multifaceted] nature of flight.'],
            ['{diff} past 404, a [bold] testament to [unparalleled] momentum.',
             'Reaching {d}, this flight [transcends] [traditional boundaries].',
             'Overshooting by {diff} is simply [next-level] [innovation].']] }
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
  function wx(d) { return X0 + d * S; }
  function wy(h) { return FY - h * S; }
  function points(err) { return err <= 2 ? 100 : Math.max(0, Math.round(100 - err)); }

  // seeded per throw, so the bubbles (and what they do) are deterministic
  function rng(seed) {
    return function () {
      seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function wrap(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }
  // bubble height at clock c (seconds since the aim started)
  function bubH(b, c) { return b.h + b.a * Math.sin(b.ph + c * 2 * Math.PI / b.p); }

  // glide with a phugoid: lift ~ v^2 (capped, paper flexes) pulls the path up
  // when fast, gravity bends it down when slow (stall below 45): it swoops like
  // paper. Bubbles move with the clock c0 + t; touching one starts its effect.
  function fly(deg, pw, wind, bubs, c0) {
    var v = 60 + pw * 300, ga = deg * Math.PI / 180, x = 0, h = H0, path = [], t = 0;
    var gone = [], mode = -1, mt = 0, tgt = 0, mb = null, i, k;
    path.ev = [];
    while (h > 0 && t < 14) {
      for (k = 0; k < 4; k++) {
        var dt = DT / 4, c = c0 + t + k * dt, lift = Math.min(LK * v * v, 1.5 * G);
        if (v < 45) lift *= v / 45;
        if (mode >= 0 && (mt -= dt) <= 0) {
          if (mode === 0) { v *= 0.8; ga = wrap(ga); }
          mode = -1;
        }
        if (mode === 3) lift = 0;
        v = Math.max(mode === 0 ? 45 : 8, v + (-G * Math.sin(ga) - DK * v * v) * dt);
        if (mode === 0) ga += 2 * Math.PI / 1.5 * dt;            // loiter in a loop
        else if (mode === 5) ga += ((mt > 0.35 ? -0.9 : 0.45) - ga) * 8 * dt; // dive, then pull up
        else if (mode === 4 || mode === 6) {
          if (mode === 4 && mb) tgt = Math.atan2(bubH(mb, c) - h, mb.d - x);
          else if (mode === 6) tgt = Math.max(-1.2, Math.min(0.3, Math.atan2(-h, TARGET - x)));
          ga += (tgt - ga) * 4 * dt;
        } else ga += (lift - G * Math.cos(ga)) / v * dt;
        if (mode !== 0) ga = Math.max(-1.4, Math.min(1.4, ga));
        x += (v * Math.cos(ga) + wind) * dt;
        h += v * Math.sin(ga) * dt;
        if (h > 128) { h = 128; if (mode !== 0) ga = Math.min(ga, -0.05); } // the ceiling
        for (i = 0; i < bubs.length; i++) {
          var b = bubs[i];
          if (gone[i] || Math.abs(x - b.d) > b.w / 2 + 4 || Math.abs(h - bubH(b, c)) > 11) continue;
          gone[i] = 1;
          path.ev.push([path.length, i]);
          mode = b.k; mt = [1.5, 0, 0, 0.6, 1, 0.7, 0.9][b.k];
          if (b.k === 1) { v += 120; ga = Math.max(ga, 0.05); mode = -1; }
          else if (b.k === 2) { ga += b.r * 0.7; mode = -1; }   // up to +-40 degrees
          else if (b.k === 4) {
            mb = null;
            for (var j = 0; j < bubs.length; j++) {
              if (!gone[j] && bubs[j].d > x && (!mb || bubs[j].d < mb.d)) mb = bubs[j];
            }
            if (!mb) tgt = -0.5;
          }
        }
      }
      t += DT;
      path.push([x, Math.max(0, h), ga]);
    }
    return path;
  }
  // some power reaches 404 at a low or a high angle (distance crosses 404
  // between two samples without a jump)
  function reachable(bubs, wind, c0) {
    for (var a = 0; a < 2; a++) {
      var prev = null;
      for (var p = 0; p <= 1.0001; p += 0.01) {
        var path = fly(a ? 30 : 6, p, wind, bubs, c0), d = path[path.length - 1][0] - TARGET;
        if (prev !== null && prev * d <= 0 && Math.abs(prev - d) < 25) return true;
        prev = d;
      }
    }
    return false;
  }

  function mount(root) {
    var lang = pickLang(root), T = STR[lang];
    var canvas = makeCanvas(root, T.aria);
    var ctx = canvas.getContext('2d');
    var th = readTheme(root);
    var hi = loadHi();
    // idle -> aim -> power -> fly -> landed -> aim ... -> over
    var st = 'idle';
    var raf = 0, last = 0, pausedAt = 0, destroyed = false, themeT = 0, idleT = 1, drawnSt = '';
    var n, score, marks, wind, ang, pw, at, aimAt, c0, path, idx, cam, lastD, lastPts, bubs, review;

    function serif(px) {
      return '700 ' + px + 'px ' + (lang === 'ja' ? '"Noto Serif JP", "Hiragino Mincho ProN", "Yu Mincho", serif'
        : 'Georgia, "Times New Roman", serif');
    }
    function reset() { n = 0; score = 0; marks = []; cam = 0; path = null; bubs = []; }

    // 2-4 word bubbles in the air between 60 and 520, never parked on the
    // final approach to 404, re-rolled until a clean throw can still reach 404
    function place() {
      for (var tries = 0; tries < 12; tries++) {
        var r = rng((Math.random() * 4294967296) >>> 0), cnt = 2 + Math.floor(r() * 3), out = [], used = {};
        ctx.font = serif(12);
        for (var guard = 0; out.length < cnt && guard < 60; guard++) {
          var k = Math.floor(r() * 19);
          k = k === 18 ? 6 : k % 6;                      // north star is the rare one
          var b = { k: k, d: 60 + r() * 460, h: 22 + r() * 84, a: 5 + r() * 8, ph: r() * 7, p: 3 + r() * 2,
                    r: (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.5) };
          b.w = (ctx.measureText(T.words[k]).width + 16) / S;
          if (used[k] || (b.d > 360 && b.d < 445 && b.h < 50)) continue;
          var ok = true;
          for (var i = 0; i < out.length; i++) {
            if (Math.abs(out[i].d - b.d) < (out[i].w + b.w) / 2 + 12 && Math.abs(out[i].h - b.h) < 40) ok = false;
          }
          if (!ok) continue;
          used[k] = 1;
          out.push(b);
        }
        if (reachable(out, wind, 0.8) && reachable(out, wind, 2.3)) return out;
      }
      return [];
    }
    reset();

    function angleAt(t) { return A0 + (A1 - A0) * (0.5 - 0.5 * Math.cos((t - at) / 1000 / AP * 2 * Math.PI)); }
    function powerAt(t) { var p = ((t - at) / 1000 / PP * 2) % 2; return p < 1 ? p : 2 - p; }
    function aim() {
      st = 'aim'; at = performance.now(); path = null; pw = 0;
      wind = Math.round((Math.random() * 2 - 1) * 10);
      bubs = place();
      aimAt = at = performance.now();
      ang = angleAt(at);
    }
    function start() { reset(); aim(); canvas.focus(); }

    function land() {
      lastD = path[path.length - 1][0];
      lastPts = points(Math.abs(lastD - TARGET));
      score += lastPts;
      marks.push([lastD, lastPts]);
      var e = lastD - TARGET, set = T.review[Math.abs(e) <= 2 ? 0 : Math.abs(e) <= 25 ? 1 : e < 0 ? 2 : 3];
      review = set[Math.floor(Math.random() * set.length)]
        .replace('{d}', lastD.toFixed(1)).replace('{diff}', Math.abs(e).toFixed(1));
      st = 'landed';
      pausedAt = performance.now();
      announce(root, lastD.toFixed(1) + ', ' + lastPts + ' points');
    }

    function action(e) {
      var t = eventTime(e);
      if (st === 'idle') return start();
      if (st === 'aim') { ang = angleAt(t); st = 'power'; at = t; return; }
      if (st === 'power') {
        pw = powerAt(t); c0 = (t - aimAt) / 1000;
        path = fly(ang, pw, wind, bubs, c0); idx = 0;
        st = 'fly'; at = t; return;
      }
      if (st === 'fly' || performance.now() - pausedAt < 400) return;
      if (st === 'over') return start();
      n++;
      if (n < THROWS) return aim();
      n = THROWS - 1;
      st = 'over';
      pausedAt = performance.now();
      announce(root, 'game over. score ' + score);
      if (score > hi) { hi = score; saveHi(hi); }
    }

    function bestD() {
      var b = null;
      for (var i = 0; i < marks.length; i++) if (!b || marks[i][1] > b[1]) b = marks[i];
      return b ? b[0].toFixed(1) : '-';
    }
    function clock() {
      if (st === 'aim' || st === 'power') return (performance.now() - aimAt) / 1000;
      return c0 + (path ? Math.floor(idx) * DT : 0);
    }
    // seconds of playback since bubble i popped, or -1 while it is still up
    function popAge(i) {
      if (!path || st === 'aim' || st === 'power') return -1;
      for (var j = 0; j < path.ev.length; j++) {
        if (path.ev[j][1] === i) return idx >= path.ev[j][0] ? (idx - path.ev[j][0]) * DT / PLAY : -1;
      }
      return -1;
    }
    function planeAt() {
      if (!path) return [0, H0, ang * Math.PI / 180];
      return path[Math.min(path.length - 1, Math.floor(idx))];
    }

    /* ---- drawing ---- */
    function draw() {
      var s = canvas.width / W;
      ctx.setTransform(s, 0, 0, s, 0, 0);
      ctx.clearRect(0, 0, W, H);
      if (th.bg !== 'transparent') { ctx.fillStyle = th.bg; ctx.fillRect(0, 0, W, H); }
      ctx.textBaseline = 'alphabetic';
      ctx.lineWidth = 1;

      // ruled sheet
      ctx.strokeStyle = th.fg;
      ctx.globalAlpha = 0.07;
      for (var y = FY - 24; y > 64; y -= 24) line(0, y + 0.5, W, y + 0.5);
      ctx.globalAlpha = 1;

      ctx.save();
      ctx.translate(-Math.round(cam), 0);
      drawWorld();
      ctx.restore();

      drawMap();
      drawHud();
      drawText();

      if (st === 'idle') overlay(T.title, T.sub, true);
      else if (st === 'over') overlay('SCORE ' + score, 'HI ' + hi + '  ·  ' + T.best + bestD(), false);
    }

    function line(x1, y1, x2, y2) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }

    function drawWorld() {
      var d, x;
      // target zone and flag
      ctx.fillStyle = th.accent;
      ctx.globalAlpha = 0.14;
      ctx.fillRect(wx(TARGET - 10), FY - 5, 20 * S, 5);
      ctx.globalAlpha = 0.55;
      ctx.fillRect(wx(TARGET - 2), FY - 5, 4 * S, 5);
      ctx.globalAlpha = 1;
      x = Math.round(wx(TARGET)) + 0.5;
      ctx.strokeStyle = th.accent;
      ctx.lineWidth = 1.5;
      line(x, FY, x, FY - 40);
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x, FY - 40); ctx.lineTo(x + 16, FY - 35); ctx.lineTo(x, FY - 30); ctx.closePath(); ctx.fill();
      ctx.font = font(13); ctx.textAlign = 'center';
      ctx.fillText(String(TARGET), x, FY - 46);

      // floor ruler
      ctx.strokeStyle = th.fg; ctx.fillStyle = th.fg;
      ctx.globalAlpha = 0.05;
      ctx.fillRect(wx(-30), FY, (DMAX + 60) * S, 34);
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = 1.5;
      line(wx(-30), FY + 0.5, wx(DMAX + 30), FY + 0.5);
      ctx.lineWidth = 1;
      ctx.font = font(10);
      for (d = 0; d <= DMAX; d += 10) {
        x = Math.round(wx(d)) + 0.5;
        ctx.globalAlpha = d % 50 ? 0.4 : 0.8;
        line(x, FY, x, FY + (d % 100 ? (d % 50 ? 6 : 11) : 16));
        if (d % 100 === 0) {
          ctx.fillText(String(d), x, FY + 28);
          ctx.globalAlpha = 0.05;
          line(x, 64, x, FY);
        }
      }
      // landings: earlier faint, latest in accent
      for (var i = 0; i < marks.length; i++) {
        var latest = i === marks.length - 1 && st !== 'aim' && st !== 'power';
        x = wx(marks[i][0]);
        ctx.fillStyle = latest ? th.accent : th.fg;
        ctx.globalAlpha = latest ? 1 : 0.35;
        ctx.beginPath(); ctx.moveTo(x, FY + 2); ctx.lineTo(x - 4, FY + 9); ctx.lineTo(x + 4, FY + 9); ctx.closePath(); ctx.fill();
      }
      ctx.globalAlpha = 1;

      // desk
      ctx.strokeStyle = th.fg;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 2;
      line(wx(-24), wy(H0 - 4), wx(4), wy(H0 - 4));
      ctx.lineWidth = 1;
      line(wx(-20), wy(H0 - 4), wx(-20), FY);
      line(wx(0), wy(H0 - 4), wx(0), FY);
      ctx.globalAlpha = 1;

      // trail
      if (path) {
        ctx.fillStyle = th.fg;
        ctx.globalAlpha = 0.3;
        var end = Math.min(path.length - 1, Math.floor(idx));
        for (var j = 0; j < end; j += 6) ctx.fillRect(wx(path[j][0]) - 0.75, wy(path[j][1]) - 0.75, 1.5, 1.5);
        ctx.globalAlpha = 1;
      }

      // aim line, filled by power
      if (st === 'aim' || st === 'power') {
        var a = ang * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), px = wx(0), py = wy(H0), L = 96;
        ctx.strokeStyle = th.fg;
        ctx.globalAlpha = 0.4;
        ctx.setLineDash([3, 4]);
        line(px, py, px + ca * L, py - sa * L);
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
        if (st === 'power') {
          ctx.strokeStyle = th.accent;
          ctx.lineWidth = 3;
          line(px, py, px + ca * L * pw, py - sa * L * pw);
          ctx.lineWidth = 1;
        }
      }

      drawBubbles();
      var p = planeAt();
      drawPlane(wx(p[0]), wy(p[1]), st === 'landed' ? -0.05 : p[2], st === 'landed' ? 5 : 3);
    }

    function rrect(x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y); ctx.arc(x + w - r, y + r, r, -Math.PI / 2, Math.PI / 2);
      ctx.arc(x + r, y + r, r, Math.PI / 2, Math.PI * 1.5); ctx.closePath();
    }
    function drawBubbles() {
      var c = clock(), i, j, b, x, y, a, bw;
      ctx.font = serif(12);
      ctx.textAlign = 'center';
      for (i = 0; i < bubs.length; i++) {
        b = bubs[i]; x = wx(b.d); y = wy(bubH(b, c)); bw = b.w * S; a = popAge(i);
        if (a < 0) {
          rrect(x - bw / 2, y - 11, bw, 22, 11);
          ctx.fillStyle = overlayBg(ctx, th); ctx.globalAlpha = 0.7; ctx.fill();
          ctx.strokeStyle = th.accent; ctx.globalAlpha = 0.9; ctx.stroke();
          ctx.fillStyle = th.fg; ctx.globalAlpha = 0.75; ctx.fillText(T.words[b.k], x, y + 4);
        } else if (a < 0.7) {
          // burst + the word flashing
          var f = 1 - a / 0.7;
          ctx.strokeStyle = th.accent; ctx.globalAlpha = f;
          for (j = 0; j < 10; j++) {
            var an = j * Math.PI / 5, r0 = 6 + a * 50;
            line(x + Math.cos(an) * r0, y + Math.sin(an) * r0 * 0.6, x + Math.cos(an) * (r0 + 6), y + Math.sin(an) * (r0 + 6) * 0.6);
          }
          ctx.fillStyle = th.accent; ctx.fillText(T.words[b.k], x, y + 4);
        }
      }
      ctx.globalAlpha = 1;
      // label next to the plane after a hit, fading over about a second
      if (st !== 'fly' && st !== 'landed') return;
      var ev = null;
      for (j = 0; j < path.ev.length; j++) if (idx >= path.ev[j][0]) ev = path.ev[j];
      if (!ev) return;
      a = (idx - ev[0]) * DT / PLAY;
      if (a > 1.2 || a < 0.15) return;
      var p = planeAt();
      ctx.fillStyle = th.accent; ctx.globalAlpha = 1 - a / 1.2;
      ctx.font = serif(13);
      ctx.fillText(T.labels[bubs[ev[1]].k], wx(p[0]), wy(p[1]) - 22);
      ctx.globalAlpha = 1;
    }

    function drawPlane(x, y, a, lift) {
      ctx.save();
      ctx.translate(x, y - lift);
      ctx.rotate(-a);
      ctx.strokeStyle = th.fg; ctx.fillStyle = th.fg;
      ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-12, -7); ctx.lineTo(-9, 1); ctx.closePath();
      ctx.globalAlpha = 0.12; ctx.fill(); ctx.globalAlpha = 0.9; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-9, 1); ctx.lineTo(-11, 5); ctx.closePath();
      ctx.globalAlpha = 0.3; ctx.fill(); ctx.globalAlpha = 0.9; ctx.stroke();
      ctx.restore();
      ctx.globalAlpha = 1;
    }

    // overview: the whole course in one line, so 404 is always in view
    function drawMap() {
      var mx0 = 12, mx1 = W - 12, my = 46;
      function mx(d) { return mx0 + Math.max(0, Math.min(DMAX, d)) / DMAX * (mx1 - mx0); }
      ctx.strokeStyle = th.fg; ctx.fillStyle = th.fg;
      ctx.globalAlpha = 0.35;
      line(mx0, my + 0.5, mx1, my + 0.5);
      for (var d = 0; d <= DMAX; d += 100) line(Math.round(mx(d)) + 0.5, my - 3, Math.round(mx(d)) + 0.5, my + 4);
      ctx.globalAlpha = 1;
      ctx.fillStyle = th.accent;
      ctx.fillRect(Math.round(mx(TARGET)) - 1, my - 6, 2, 11);
      ctx.strokeStyle = th.accent;
      for (var k = 0; k < bubs.length; k++) {
        if (popAge(k) >= 0) continue;
        ctx.beginPath(); ctx.arc(mx(bubs[k].d), my - 7, 2.2, 0, 7); ctx.stroke();
      }
      for (var i = 0; i < marks.length; i++) {
        ctx.fillStyle = th.fg;
        ctx.globalAlpha = i === marks.length - 1 ? 0.9 : 0.35;
        ctx.fillRect(mx(marks[i][0]) - 1.5, my + 5, 3, 3);
      }
      ctx.globalAlpha = 1;
      if (st === 'fly') { ctx.fillStyle = th.fg; ctx.beginPath(); ctx.arc(mx(planeAt()[0]), my - 5, 2.5, 0, 7); ctx.fill(); }
    }

    function drawHud() {
      ctx.fillStyle = th.fg;
      ctx.font = font(14);
      ctx.textAlign = 'left';
      ctx.fillText(String(score), 12, 24);
      ctx.globalAlpha = 0.6;
      ctx.fillText('HI ' + hi, 70, 24);
      ctx.textAlign = 'right';
      ctx.fillText((n + 1) + '/' + THROWS, W - 12, 24);
      ctx.globalAlpha = 1;
      if (st === 'idle' || st === 'over') return;
      // draft: arrow + value
      var y = 80, xr = W - 14, len = 4 + Math.abs(wind) * 2.2, dir = wind < 0 ? -1 : 1;
      ctx.font = font(12);
      var lbl = (wind > 0 ? '+' : '') + wind;
      ctx.fillText(lbl, xr, y + 4);
      var ax = xr - ctx.measureText(lbl).width - 8 - len;
      ctx.strokeStyle = th.fg;
      ctx.globalAlpha = 0.7;
      line(ax, y, ax + len, y);
      var tip = dir > 0 ? ax + len : ax;
      line(tip, y, tip - dir * 4, y - 3);
      line(tip, y, tip - dir * 4, y + 3);
      ctx.globalAlpha = 0.6;
      ctx.font = serif(11);
      ctx.fillText(T.draft, ax - 6, y + 4);
      ctx.globalAlpha = 1;
    }

    function drawText() {
      ctx.fillStyle = th.fg;
      ctx.textAlign = 'center';
      var hint = st === 'aim' ? T.aim : st === 'power' ? T.power : st === 'landed' ? T.next : '';
      if (hint) { ctx.globalAlpha = 0.65; ctx.font = serif(13); ctx.fillText(hint, W / 2, H - 10); ctx.globalAlpha = 1; }
      if (st === 'aim' || st === 'power') {
        ctx.globalAlpha = 0.75; ctx.font = font(12); ctx.textAlign = 'left';
        ctx.fillText(Math.round(ang) + '°' + (st === 'power' ? '  ' + Math.round(pw * 100) + '%' : ''), 14, 80);
        ctx.globalAlpha = 1;
      }
      if (st !== 'landed') return;
      var err = lastD - TARGET, lines = wrapReview(review, 356), y0 = 90, bh = 62 + lines.length * 19;
      // paper note: numbers first, the review below
      ctx.fillStyle = overlayBg(ctx, th);
      ctx.globalAlpha = 0.96;
      ctx.fillRect(22, y0, W - 44, bh);
      ctx.globalAlpha = 0.25; ctx.strokeStyle = th.fg;
      ctx.strokeRect(22.5, y0 + 0.5, W - 45, bh - 1);
      ctx.globalAlpha = 1;
      ctx.fillStyle = th.fg;
      ctx.textAlign = 'center';
      ctx.font = font(20);
      ctx.fillText(Math.abs(err) <= 2 ? 'PERFECT' : lastD.toFixed(1), W / 2, y0 + 27);
      ctx.font = font(13);
      ctx.globalAlpha = 0.75;
      ctx.fillText((err >= 0 ? '+' : '-') + Math.abs(err).toFixed(1) + '   +' + lastPts, W / 2, y0 + 47);
      ctx.globalAlpha = 1;
      ctx.font = serif(12);
      ctx.textAlign = 'left';
      for (var i = 0; i < lines.length; i++) {
        var L = lines[i], x = (W - L.w) / 2, y = y0 + 72 + i * 19, j, u, w, ms = -1;
        // highlighter: one rect per marked run, then the text on top
        for (j = 0; j <= L.u.length; j++) {
          u = L.u[j];
          if (u && u[1]) { if (ms < 0) ms = x; }
          else if (ms >= 0) { ctx.fillStyle = th.accent; ctx.globalAlpha = 0.25; ctx.fillRect(ms - 1, y - 12, x - ms + 2, 16); ms = -1; }
          if (u) x += ctx.measureText(u[0]).width;
        }
        x = (W - L.w) / 2;
        ctx.fillStyle = th.fg; ctx.globalAlpha = 0.85;
        for (j = 0; j < L.u.length; j++) { ctx.fillText(L.u[j][0], x, y); x += ctx.measureText(L.u[j][0]).width; }
      }
      ctx.globalAlpha = 1;
    }

    // split "[marked] text" into units (characters for ja, words for en),
    // then fill lines greedily up to maxW px
    function wrapReview(text, maxW) {
      var units = [], m = false, cur = '', i, ch;
      function push() { if (cur) units.push([cur, m]); cur = ''; }
      for (i = 0; i < text.length; i++) {
        ch = text.charAt(i);
        if (ch === '[' || ch === ']') { push(); m = ch === '['; continue; }
        if (lang === 'ja') { cur = ch; push(); }
        else if (ch === ' ') { push(); cur = ' '; push(); }
        else cur += ch;
      }
      push();
      ctx.font = serif(12);
      var out = [], L = { u: [], w: 0 };
      for (i = 0; i < units.length; i++) {
        var w = ctx.measureText(units[i][0]).width;
        if (L.w + w > maxW && L.u.length && !/^[ 。、！）」]$/.test(units[i][0])) { out.push(L); L = { u: [], w: 0 }; }
        if (!L.u.length && units[i][0] === ' ') continue;
        L.u.push(units[i]); L.w += w;
      }
      out.push(L);
      for (i = 0; i < out.length; i++) {
        var u = out[i].u;
        if (u.length && u[u.length - 1][0] === ' ') { out[i].w -= ctx.measureText(' ').width; u.pop(); }
      }
      return out;
    }

    function overlay(title, sub, isTitle) {
      ctx.fillStyle = overlayBg(ctx, th);
      ctx.globalAlpha = 0.78;
      ctx.fillRect(0, H / 2 - 72, W, 144);
      ctx.globalAlpha = 1;
      ctx.fillStyle = th.fg;
      ctx.textAlign = 'center';
      ctx.font = isTitle ? serif(lang === 'ja' ? 24 : 20) : font(20);
      ctx.fillText(title, W / 2, H / 2 - 30);
      if (sub) { ctx.font = isTitle ? serif(14) : font(14); ctx.fillText(sub, W / 2, H / 2 - 6); }
      drawPlay(ctx, W / 2, H / 2 + 34, 13);
    }

    function loop(t) {
      if (destroyed) return;
      var dt = Math.min(0.05, (t - last) / 1000 || 0);
      last = t;
      themeT += dt;
      if (themeT > 1) { themeT = 0; th = readTheme(root); }
      var now = performance.now();
      if (st === 'aim') ang = angleAt(now);
      else if (st === 'power') pw = powerAt(now);
      else if (st === 'fly') {
        idx = (now - at) / 1000 / DT * PLAY;
        if (idx >= path.length - 1) { idx = path.length - 1; land(); }
      }
      var goal = st === 'fly' || st === 'landed' ? Math.max(0, wx(planeAt()[0]) - (st === 'fly' ? 170 : W / 2)) : 0;
      var moving = Math.abs(goal - cam) > 0.3;
      cam += (goal - cam) * Math.min(1, dt * 5);
      idleT += dt;
      if (st === 'aim' || st === 'power' || st === 'fly' || moving || st !== drawnSt || idleT > 0.25) {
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
