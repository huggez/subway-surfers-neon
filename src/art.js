/* Subway Surfers: Neon Edition — vector art: riders, hoverboards, trails, previews */
(function () {
  'use strict';
  const SS = window.SS;
  const OUT = '#0b0e20';

  function hexToRgb(h) {
    h = h.replace('#', '');
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function shade(hex, amt) {
    const [r, g, b] = hexToRgb(hex);
    const f = v => Math.round(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt));
    return 'rgb(' + f(r) + ',' + f(g) + ',' + f(b) + ')';
  }
  function rgba(hex, a) {
    const [r, g, b] = hexToRgb(hex);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
  }
  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function circle(ctx, x, y, r, fill, stroke, lw) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 0.035; ctx.stroke(); }
  }
  function limb(ctx, pts, color, width) {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.strokeStyle = OUT; ctx.lineWidth = width + 0.065; ctx.stroke();
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
  }
  function star(ctx, x, y, r, color, rot) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0);
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2, rad = i % 2 === 0 ? r : r * 0.38;
      ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath(); ctx.fillStyle = color; ctx.fill(); ctx.restore();
  }

  /* ---------------- Hoverboard (local units, ground at y=0) ---------------- */
  function drawBoard(ctx, board, t) {
    const glow = board.glow;
    // hover glow under board
    const g = ctx.createRadialGradient(0, 0.02, 0.02, 0, 0.02, 1.0);
    g.addColorStop(0, rgba(glow, 0.7)); g.addColorStop(0.5, rgba(glow, 0.28)); g.addColorStop(1, rgba(glow, 0));
    ctx.save(); ctx.translate(0, 0.04); ctx.scale(1, 0.26); ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, 1.0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    // thrusters
    const fl = 0.16 + Math.sin(t * 22) * 0.035;
    for (const sx of [-0.46, 0.46]) {
      const tg = ctx.createRadialGradient(sx, -0.07, 0.01, sx, -0.05, 0.26);
      tg.addColorStop(0, rgba('#ffffff', 0.85)); tg.addColorStop(0.35, rgba(glow, 0.8)); tg.addColorStop(1, rgba(glow, 0));
      ctx.fillStyle = tg; ctx.beginPath(); ctx.ellipse(sx, -0.04, 0.2, fl, 0, 0, Math.PI * 2); ctx.fill();
    }
    // board glow outline
    rr(ctx, -0.86, -0.26, 1.72, 0.16, 0.08);
    ctx.fillStyle = rgba(glow, 0.35); ctx.fill();
    ctx.strokeStyle = rgba(glow, 0.32); ctx.lineWidth = 0.11; ctx.stroke();
    // deck
    const grad = ctx.createLinearGradient(-0.86, 0, 0.86, 0);
    grad.addColorStop(0, board.deck); grad.addColorStop(0.5, board.deck2); grad.addColorStop(1, board.deck);
    rr(ctx, -0.86, -0.27, 1.72, 0.16, 0.08);
    ctx.fillStyle = grad; ctx.fill();
    ctx.save(); rr(ctx, -0.86, -0.27, 1.72, 0.16, 0.08); ctx.clip();
    if (board.pattern === 'classic') {
      ctx.fillStyle = rgba('#ffffff', 0.85); ctx.fillRect(-0.2, -0.28, 0.4, 0.18);
      ctx.strokeStyle = rgba(board.stripe, 0.8); ctx.lineWidth = 0.035;
      ctx.beginPath(); ctx.moveTo(-0.66, -0.1); ctx.lineTo(-0.46, -0.27); ctx.moveTo(-0.52, -0.1); ctx.lineTo(-0.32, -0.27);
      ctx.moveTo(0.66, -0.1); ctx.lineTo(0.46, -0.27); ctx.moveTo(0.52, -0.1); ctx.lineTo(0.32, -0.27); ctx.stroke();
    } else if (board.pattern === 'flames') {
      ctx.fillStyle = board.deck2;
      ctx.beginPath(); ctx.moveTo(-0.86, -0.11); ctx.quadraticCurveTo(-0.6, -0.27, -0.42, -0.15); ctx.quadraticCurveTo(-0.28, -0.3, -0.1, -0.12);
      ctx.quadraticCurveTo(0.05, -0.28, 0.24, -0.14); ctx.quadraticCurveTo(0.42, -0.3, 0.6, -0.16); ctx.quadraticCurveTo(0.74, -0.26, 0.86, -0.12);
      ctx.lineTo(0.86, -0.08); ctx.lineTo(-0.86, -0.08); ctx.closePath(); ctx.fill();
      ctx.fillStyle = rgba('#fff3b0', 0.8);
      ctx.beginPath(); ctx.moveTo(-0.5, -0.13); ctx.quadraticCurveTo(-0.36, -0.25, -0.22, -0.13); ctx.quadraticCurveTo(-0.05, -0.24, 0.12, -0.13);
      ctx.quadraticCurveTo(0.3, -0.25, 0.5, -0.13); ctx.closePath(); ctx.fill();
    } else if (board.pattern === 'frost') {
      ctx.fillStyle = rgba('#ffffff', 0.8);
      for (const x of [-0.6, -0.3, 0, 0.3, 0.6]) {
        ctx.beginPath(); ctx.moveTo(x - 0.07, -0.11); ctx.lineTo(x, -0.27); ctx.lineTo(x + 0.07, -0.11); ctx.closePath(); ctx.fill();
      }
      ctx.strokeStyle = rgba(board.stripe, 0.65); ctx.lineWidth = 0.02;
      ctx.beginPath(); ctx.moveTo(-0.82, -0.19); ctx.lineTo(0.82, -0.19); ctx.stroke();
    } else if (board.pattern === 'stripes') {
      ctx.strokeStyle = board.stripe; ctx.lineWidth = 0.065;
      for (let x = -1.0; x < 1.1; x += 0.24) { ctx.beginPath(); ctx.moveTo(x, -0.27); ctx.lineTo(x + 0.17, -0.11); ctx.stroke(); }
      ctx.fillStyle = rgba('#000000', 0.22); ctx.fillRect(-0.86, -0.27, 0.26, 0.16); ctx.fillRect(0.6, -0.27, 0.26, 0.16);
    } else if (board.pattern === 'stars') {
      const cols = ['#ffd23f', '#ffffff', '#7be7ff', '#ff8fe0'];
      const pts = [[-0.66, -0.18], [-0.38, -0.23], [-0.1, -0.16], [0.18, -0.22], [0.44, -0.17], [0.68, -0.21], [-0.52, -0.12], [0.04, -0.12], [0.34, -0.13]];
      pts.forEach((p, i) => star(ctx, p[0], p[1], i % 3 === 0 ? 0.055 : 0.035, cols[i % cols.length], i));
    }
    ctx.restore();
    rr(ctx, -0.86, -0.27, 1.72, 0.16, 0.08);
    ctx.strokeStyle = OUT; ctx.lineWidth = 0.04; ctx.stroke();
    ctx.strokeStyle = rgba('#ffffff', 0.45); ctx.lineWidth = 0.022;
    ctx.beginPath(); ctx.moveTo(-0.62, -0.245); ctx.lineTo(0.62, -0.245); ctx.stroke();
    circle(ctx, -0.78, -0.19, 0.035, glow);
    circle(ctx, 0.78, -0.19, 0.035, glow);
  }

  /* ---------------- Rider body (feet baseline at y = -0.27) ---------------- */
  function drawBody(ctx, c, pose, t) {
    const air = pose.air || 0;
    const swing = Math.sin(t * 9) * 0.05 * (1 - air);
    const isRoll = !!pose.rolling;
    const dark = shade(c.hoodie, -0.28);
    const pantsD = shade(c.pants, -0.22);

    // back arm
    const elbowL = [-(0.45 + air * 0.05), air > 0.3 ? -1.4 : -1.18 - swing];
    const handL = [-(0.41 + air * 0.08), air > 0.3 ? -1.68 : -0.94 - swing * 2];
    limb(ctx, [[-0.29, -1.4], elbowL, handL], dark, 0.15);
    circle(ctx, handL[0], handL[1], 0.085, shade(c.skin, -0.12), OUT, 0.035);

    // legs
    let hipL = [-0.14, -0.98], kneeL, footL, hipR = [0.14, -0.98], kneeR, footR;
    if (air > 0.25) {
      kneeL = [-0.30, -0.72]; footL = [-0.23, -0.44];
      kneeR = [0.30, -0.72]; footR = [0.23, -0.44];
    } else if (isRoll) {
      kneeL = [-0.24, -0.66]; footL = [-0.20, -0.34];
      kneeR = [0.24, -0.66]; footR = [0.20, -0.34];
    } else {
      kneeL = [-0.19, -0.64]; footL = [-0.22, -0.33];
      kneeR = [0.19, -0.64]; footR = [0.22, -0.33];
    }
    limb(ctx, [hipL, kneeL, footL], pantsD, 0.18);
    limb(ctx, [hipR, kneeR, footR], c.pants, 0.19);
    // shoes
    for (const [fx, flip] of [[footL[0], -1], [footR[0], 1]]) {
      rr(ctx, fx - 0.18, footL[1] - 0.075, 0.35, 0.16, 0.075);
      ctx.fillStyle = c.shoes; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 0.035; ctx.stroke();
      ctx.fillStyle = rgba(c.accent, 0.95); ctx.fillRect(fx - 0.14, footL[1] + 0.03, 0.28, 0.035);
    }

    // torso (hoodie)
    rr(ctx, -0.32, -1.53, 0.64, 0.6, 0.2);
    const tg = ctx.createLinearGradient(0, -1.53, 0, -0.93);
    tg.addColorStop(0, c.hoodie); tg.addColorStop(1, shade(c.hoodie, -0.18));
    ctx.fillStyle = tg; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 0.045; ctx.stroke();
    // accent chest band + pocket
    ctx.save(); rr(ctx, -0.32, -1.53, 0.64, 0.6, 0.2); ctx.clip();
    ctx.fillStyle = rgba(c.hoodie2, 0.95); ctx.fillRect(-0.34, -1.25, 0.68, 0.085);
    if (c.style === 'neon') { ctx.fillStyle = rgba(c.accent, 0.9); ctx.fillRect(-0.34, -1.27, 0.68, 0.025); ctx.fillRect(-0.34, -1.15, 0.68, 0.025); }
    ctx.restore();
    ctx.strokeStyle = rgba(OUT, 0.55); ctx.lineWidth = 0.035; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-0.12, -1.12); ctx.lineTo(-0.12, -1.04); ctx.lineTo(0.12, -1.04); ctx.lineTo(0.12, -1.12); ctx.stroke();
    // zipper
    ctx.beginPath(); ctx.moveTo(0, -1.42); ctx.lineTo(0, -1.3); ctx.stroke();
    // hood / collar
    if (c.style === 'hood') {
      ctx.beginPath(); ctx.ellipse(0.0, -1.63, 0.33, 0.29, 0, 0, Math.PI * 2);
      ctx.fillStyle = dark; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 0.04; ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -1.66, 0.255, 0.12 * Math.PI, 0.88 * Math.PI, true);
      ctx.strokeStyle = c.hoodie2; ctx.lineWidth = 0.055; ctx.stroke();
    } else {
      ctx.beginPath(); ctx.ellipse(0, -1.5, 0.26, 0.115, 0, 0, Math.PI * 2);
      ctx.fillStyle = dark; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 0.035; ctx.stroke();
    }

    // head
    const hx = 0, hy = -1.67;
    circle(ctx, hx - 0.2, hy + 0.02, 0.055, shade(c.skin, -0.1), OUT, 0.03);
    circle(ctx, hx, hy, 0.225, c.skin, OUT, 0.045);
    // face
    const eyeGlow = c.style === 'hood' || c.style === 'helmet';
    const eyeCol = eyeGlow ? c.glow : c.eye;
    circle(ctx, hx + 0.055, hy - 0.015, 0.03, eyeCol);
    circle(ctx, hx + 0.15, hy - 0.015, 0.03, eyeCol);
    if (!eyeGlow) { circle(ctx, hx + 0.063, hy - 0.025, 0.011, '#ffffff'); circle(ctx, hx + 0.158, hy - 0.025, 0.011, '#ffffff'); }
    ctx.strokeStyle = c.hair; ctx.lineWidth = 0.028; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(hx + 0.03, hy - 0.075); ctx.lineTo(hx + 0.085, hy - 0.085); ctx.moveTo(hx + 0.125, hy - 0.085); ctx.lineTo(hx + 0.175, hy - 0.075); ctx.stroke();
    ctx.strokeStyle = OUT; ctx.lineWidth = 0.026;
    ctx.beginPath(); ctx.moveTo(hx + 0.045, hy + 0.085); ctx.quadraticCurveTo(hx + 0.105, hy + 0.135, hx + 0.16, hy + 0.08); ctx.stroke();
    // blush
    ctx.fillStyle = rgba('#ff6b8a', 0.25); ctx.beginPath(); ctx.ellipse(hx - 0.02, hy + 0.065, 0.05, 0.032, 0, 0, Math.PI * 2); ctx.fill();

    // hair + headgear
    if (c.style === 'cap') {
      // hair sideburn
      ctx.fillStyle = c.hair; ctx.beginPath(); ctx.ellipse(hx - 0.13, hy - 0.06, 0.1, 0.16, -0.25, 0, Math.PI * 2); ctx.fill();
      // cap dome
      ctx.beginPath(); ctx.arc(hx, hy - 0.055, 0.245, Math.PI * 1.02, Math.PI * 1.98); ctx.closePath();
      ctx.fillStyle = c.accent; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 0.04; ctx.stroke();
      // brim
      rr(ctx, hx + 0.05, hy - 0.115, 0.44, 0.085, 0.04);
      ctx.fillStyle = shade(c.accent, -0.12); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 0.035; ctx.stroke();
      circle(ctx, hx, hy - 0.31, 0.035, c.hoodie, OUT, 0.025);
      // logo
      star(ctx, hx + 0.02, hy - 0.19, 0.06, c.hoodie);
    } else if (c.style === 'beanie') {
      ctx.fillStyle = c.hair; ctx.beginPath(); ctx.ellipse(hx - 0.13, hy - 0.04, 0.09, 0.14, -0.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(hx, hy - 0.04, 0.25, Math.PI, Math.PI * 2); ctx.closePath();
      ctx.fillStyle = c.accent; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 0.04; ctx.stroke();
      ctx.save(); ctx.beginPath(); ctx.arc(hx, hy - 0.04, 0.25, Math.PI, Math.PI * 2); ctx.clip();
      ctx.strokeStyle = rgba('#000000', 0.2); ctx.lineWidth = 0.03;
      for (let x = -0.2; x <= 0.2; x += 0.1) { ctx.beginPath(); ctx.moveTo(hx + x, hy - 0.29); ctx.lineTo(hx + x, hy - 0.08); ctx.stroke(); }
      ctx.restore();
      rr(ctx, hx - 0.255, hy - 0.105, 0.51, 0.105, 0.05);
      ctx.fillStyle = c.hoodie2; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 0.04; ctx.stroke();
      circle(ctx, hx, hy - 0.33, 0.075, c.accent, OUT, 0.035);
      // headphones
      ctx.strokeStyle = c.accent; ctx.lineWidth = 0.055; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(hx + 0.01, hy - 0.04, 0.27, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
      rr(ctx, hx - 0.325, hy - 0.09, 0.11, 0.21, 0.05); ctx.fillStyle = c.hoodie2; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 0.035; ctx.stroke();
      circle(ctx, hx - 0.27, hy + 0.015, 0.035, c.accent);
    } else if (c.style === 'visor') {
      // spiky hair
      ctx.fillStyle = c.hair; ctx.beginPath();
      ctx.moveTo(hx - 0.23, hy - 0.02); ctx.lineTo(hx - 0.28, hy - 0.18); ctx.lineTo(hx - 0.14, hy - 0.14);
      ctx.lineTo(hx - 0.15, hy - 0.31); ctx.lineTo(hx - 0.02, hy - 0.2); ctx.lineTo(hx + 0.08, hy - 0.34); ctx.lineTo(hx + 0.13, hy - 0.2);
      ctx.lineTo(hx + 0.27, hy - 0.25); ctx.lineTo(hx + 0.22, hy - 0.1); ctx.lineTo(hx + 0.14, hy - 0.05);
      ctx.closePath(); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 0.035; ctx.stroke();
      // visor
      ctx.save(); rr(ctx, hx - 0.09, hy - 0.085, 0.43, 0.155, 0.075);
      const vg = ctx.createLinearGradient(hx - 0.09, hy, hx + 0.34, hy);
      vg.addColorStop(0, rgba(c.accent, 0.92)); vg.addColorStop(1, rgba(c.glow, 0.86));
      ctx.fillStyle = vg; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 0.04; ctx.stroke();
      ctx.clip(); ctx.fillStyle = rgba('#ffffff', 0.55);
      ctx.beginPath(); ctx.moveTo(hx + 0.02, hy - 0.1); ctx.lineTo(hx + 0.12, hy - 0.1); ctx.lineTo(hx + 0.04, hy + 0.09); ctx.lineTo(hx - 0.06, hy + 0.09); ctx.closePath(); ctx.fill();
      ctx.restore();
      // ear module
      circle(ctx, hx - 0.225, hy + 0.01, 0.06, c.accent, OUT, 0.03);
    } else if (c.style === 'hood') {
      ctx.fillStyle = c.hair; ctx.beginPath(); ctx.ellipse(hx - 0.05, hy - 0.15, 0.17, 0.1, -0.15, 0, Math.PI * 2); ctx.fill();
      // neon eye strip
      ctx.strokeStyle = c.glow; ctx.lineWidth = 0.045; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(hx + 0.02, hy - 0.02); ctx.lineTo(hx + 0.095, hy - 0.02); ctx.moveTo(hx + 0.125, hy - 0.02); ctx.lineTo(hx + 0.19, hy - 0.02); ctx.stroke();
      // mask
      ctx.save(); ctx.beginPath(); ctx.rect(hx - 0.05, hy + 0.04, 0.28, 0.14); ctx.clip();
      ctx.fillStyle = 'rgba(10,12,28,0.55)'; ctx.fillRect(hx - 0.06, hy + 0.03, 0.3, 0.16); ctx.restore();
      // hood rim
      ctx.beginPath(); ctx.arc(hx, hy, 0.235, Math.PI * 0.72, Math.PI * 1.28); ctx.strokeStyle = c.hoodie2; ctx.lineWidth = 0.055; ctx.lineCap = 'round'; ctx.stroke();
    } else if (c.style === 'helmet') {
      rr(ctx, hx - 0.275, hy - 0.3, 0.55, 0.5, 0.23);
      ctx.fillStyle = c.hoodie2; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 0.045; ctx.stroke();
      ctx.save(); rr(ctx, hx - 0.275, hy - 0.3, 0.55, 0.5, 0.23); ctx.clip();
      ctx.fillStyle = rgba('#ffffff', 0.25); ctx.fillRect(hx - 0.26, hy - 0.3, 0.5, 0.13); ctx.restore();
      rr(ctx, hx - 0.1, hy - 0.085, 0.39, 0.19, 0.09);
      ctx.fillStyle = '#0d1a16'; ctx.fill(); ctx.strokeStyle = c.accent; ctx.lineWidth = 0.035; ctx.stroke();
      circle(ctx, hx + 0.04, hy + 0.015, 0.035, c.glow); circle(ctx, hx + 0.15, hy + 0.015, 0.035, c.glow);
      ctx.strokeStyle = rgba('#ffffff', 0.4); ctx.lineWidth = 0.025; ctx.beginPath(); ctx.moveTo(hx + 0.02, hy - 0.03); ctx.lineTo(hx + 0.19, hy - 0.035); ctx.stroke();
      // ear + antenna
      rr(ctx, hx - 0.31, hy - 0.045, 0.075, 0.15, 0.03); ctx.fillStyle = c.accent; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 0.03; ctx.stroke();
      ctx.strokeStyle = c.accent; ctx.lineWidth = 0.035; ctx.beginPath(); ctx.moveTo(hx - 0.2, hy - 0.26); ctx.lineTo(hx - 0.3, hy - 0.45); ctx.stroke();
      circle(ctx, hx - 0.3, hy - 0.45, 0.045, c.glow, OUT, 0.025);
      // chin strap
      ctx.strokeStyle = c.hoodie; ctx.lineWidth = 0.045; ctx.beginPath(); ctx.moveTo(hx - 0.24, hy + 0.12); ctx.quadraticCurveTo(hx, hy + 0.32, hx + 0.2, hy + 0.13); ctx.stroke();
    } else if (c.style === 'crown') {
      ctx.fillStyle = c.hair; ctx.beginPath(); ctx.ellipse(hx - 0.04, hy - 0.145, 0.235, 0.15, 0, Math.PI, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(hx - 0.16, hy + 0.02, 0.09, 0.15, -0.15, 0, Math.PI * 2); ctx.fill();
      // crown
      ctx.beginPath();
      ctx.moveTo(hx - 0.23, hy - 0.14); ctx.lineTo(hx - 0.3, hy - 0.42); ctx.lineTo(hx - 0.14, hy - 0.3); ctx.lineTo(hx - 0.02, hy - 0.48);
      ctx.lineTo(hx + 0.1, hy - 0.3); ctx.lineTo(hx + 0.27, hy - 0.42); ctx.lineTo(hx + 0.22, hy - 0.14); ctx.closePath();
      const cg = ctx.createLinearGradient(0, hy - 0.48, 0, hy - 0.14); cg.addColorStop(0, '#fff3a8'); cg.addColorStop(1, '#f2a900');
      ctx.fillStyle = cg; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 0.04; ctx.stroke();
      circle(ctx, hx - 0.3, hy - 0.43, 0.04, '#fff3a8', OUT, 0.025); circle(ctx, hx - 0.02, hy - 0.49, 0.045, '#fff3a8', OUT, 0.025); circle(ctx, hx + 0.27, hy - 0.43, 0.04, '#fff3a8', OUT, 0.025);
      circle(ctx, hx - 0.08, hy - 0.24, 0.04, '#ff4d6d', OUT, 0.022); circle(ctx, hx + 0.09, hy - 0.24, 0.04, '#4dd7ff', OUT, 0.022);
      // gold chain
      for (let i = 0; i < 5; i++) circle(ctx, hx - 0.12 + i * 0.065, hy + 0.265 + Math.sin((i / 4) * Math.PI) * 0.045, 0.028, '#ffd23f', OUT, 0.02);
    }

    // front arm
    const elbowR = [0.45 + air * 0.05, air > 0.3 ? -1.4 : -1.18 + swing];
    const handR = [0.41 + air * 0.08, air > 0.3 ? -1.68 : -0.94 + swing * 2];
    limb(ctx, [[0.29, -1.4], elbowR, handR], c.hoodie, 0.16);
    circle(ctx, handR[0], handR[1], 0.085, c.skin, OUT, 0.035);
    // wrist band
    ctx.strokeStyle = c.accent; ctx.lineWidth = 0.05; ctx.lineCap = 'butt';
    const wx = handR[0] * 0.82 + elbowR[0] * 0.18, wy = handR[1] * 0.82 + elbowR[1] * 0.18;
    ctx.beginPath(); ctx.moveTo(wx - 0.06, wy + 0.025); ctx.lineTo(wx + 0.06, wy - 0.025); ctx.stroke();
  }

  /* Full rider: cx — center x, groundY — ground contact line, unit — pixels per world unit */
  function drawRider(ctx, cx, groundY, unit, look, pose) {
    const c = look.char, b = look.board;
    pose = pose || {};
    const t = pose.t || 0;
    const bob = pose.rolling ? 0 : Math.sin(t * 2.6) * 0.018;
    ctx.save();
    ctx.translate(cx, groundY);
    ctx.scale(unit, unit);
    // soft hover glow ellipse under everything
    const sg = ctx.createRadialGradient(0, 0.05, 0.05, 0, 0.05, 1.15);
    sg.addColorStop(0, rgba(b.glow, 0.28)); sg.addColorStop(1, rgba(b.glow, 0));
    ctx.save(); ctx.translate(0, 0.06); ctx.scale(1, 0.24); ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(0, 0, 1.15, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    ctx.translate(0, bob);
    // lane tilt around board
    if (pose.tilt) { ctx.translate(0, -0.3); ctx.rotate(pose.tilt); ctx.translate(0, 0.3); }
    drawBoard(ctx, b, t);
    // rider
    if (pose.rolling) {
      ctx.save();
      ctx.translate(0, -0.25); ctx.rotate(0.08); ctx.scale(1.14, 0.56); ctx.translate(0, 0.25);
      drawBody(ctx, c, pose, t);
      ctx.restore();
    } else {
      drawBody(ctx, c, pose, t);
    }
    ctx.restore();
  }

  /* ---------------- Preview helpers ---------------- */
  function drawTrailPreview(ctx, w, h, trail, t) {
    if (!trail || trail.type === 'none') return;
    const cols = trail.type === 'rainbow' ? ['#ff4d6d', '#ffb703', '#ffe66d', '#4dd7ff', '#7b61ff'] : [trail.c1, trail.c2];
    ctx.save();
    ctx.lineCap = 'round';
    const strands = trail.type === 'matrix' ? 6 : 5;
    for (let s = 0; s < strands; s++) {
      const col = trail.type === 'rainbow' ? cols[Math.floor((t * 4 + s) % cols.length)] : cols[s % cols.length];
      ctx.strokeStyle = rgba(col.length === 7 ? col : '#ffffff', 0.55);
      ctx.lineWidth = Math.max(2, w * (0.012 + (s % 3) * 0.007));
      ctx.beginPath();
      const baseY = h * (0.58 + s * 0.035);
      for (let i = 0; i <= 24; i++) {
        const k = i / 24;
        const x = w * (0.82 - k * 0.68);
        const y = baseY + Math.sin(k * 7 + t * 2.6 + s * 0.8) * h * 0.055 * (0.4 + k) - k * h * 0.06;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    const n = trail.type === 'bubbles' ? 9 : 14;
    for (let i = 0; i < n; i++) {
      const k = (i / n + t * 0.12) % 1;
      const x = w * (0.82 - k * 0.68) + Math.sin(i * 3.1 + t * 2) * w * 0.035;
      const y = h * (0.58 + (i % 4) * 0.04) + Math.cos(k * 7 + i * 1.7 + t * 2.6) * h * 0.065 - k * h * 0.06;
      const col = cols[i % cols.length];
      const r = w * (0.012 + (i % 3) * 0.006) * (1.2 - k * 0.5);
      if (trail.type === 'bubbles') {
        ctx.strokeStyle = rgba(col.length === 7 ? col : '#ffffff', 0.85); ctx.lineWidth = w * 0.006;
        ctx.beginPath(); ctx.arc(x, y, r * 1.9, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = rgba('#ffffff', 0.35); ctx.beginPath(); ctx.arc(x - r * 0.5, y - r * 0.5, r * 0.5, 0, Math.PI * 2); ctx.fill();
      } else if (trail.type === 'matrix') {
        ctx.fillStyle = rgba(i % 3 === 0 ? '#d7ffe6' : col, 0.85);
        ctx.font = 'bold ' + (r * 3.6).toFixed(0) + 'px monospace';
        ctx.fillText(i % 2 ? '1' : '0', x, y);
      } else {
        circle(ctx, x, y, r, col);
        circle(ctx, x, y, r * 0.45, rgba('#ffffff', 0.75));
      }
    }
    ctx.restore();
  }

  function backdrop(ctx, w, h, hue1, hue2) {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, hue1 || '#141434'); g.addColorStop(1, hue2 || '#25123f');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    const r = ctx.createRadialGradient(w * 0.5, h * 0.55, 4, w * 0.5, h * 0.55, w * 0.55);
    r.addColorStop(0, 'rgba(255,122,26,0.32)'); r.addColorStop(0.5, 'rgba(123,44,191,0.2)'); r.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = r; ctx.fillRect(0, 0, w, h);
    // synth grid floor
    ctx.save();
    ctx.strokeStyle = 'rgba(120,160,255,0.16)'; ctx.lineWidth = Math.max(1, w * 0.002);
    const hor = h * 0.68;
    for (let i = 0; i < 7; i++) { const y = hor + Math.pow(i / 6, 1.8) * (h - hor); ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    for (let i = -6; i <= 6; i++) { ctx.beginPath(); ctx.moveTo(w / 2 + i * w * 0.045, hor); ctx.lineTo(w / 2 + i * w * 0.17, h); ctx.stroke(); }
    ctx.fillStyle = 'rgba(6,8,24,0.55)'; ctx.fillRect(0, hor, w, h - hor);
    ctx.restore();
    // sun
    ctx.save();
    const sr = Math.min(w, h) * 0.17, sx = w * 0.5, sy = hor - sr * 0.25;
    const sg = ctx.createLinearGradient(0, sy - sr, 0, sy + sr);
    sg.addColorStop(0, '#ffe66d'); sg.addColorStop(0.5, '#ff7a5c'); sg.addColorStop(1, '#b23ad9');
    ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fillStyle = sg; ctx.fill();
    ctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 5; i++) { const yy = sy + sr * 0.08 + i * sr * 0.18; ctx.fillRect(sx - sr, yy, sr * 2, sr * (0.035 + i * 0.016)); }
    ctx.restore();
  }

  /* mode: 'rider' | 'board' | 'trail'; target is canvas */
  function drawPreview(canvas, mode, look, time, opts) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height, t = time || 0;
    opts = opts || {};
    ctx.save();
    ctx.clearRect(0, 0, w, h);
    if (opts.backdrop !== false) backdrop(ctx, w, h);
    if (mode === 'board') {
      const unit = Math.min(w / 2.5, h / 1.25);
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(w / 2, h * 0.66, w * 0.33, h * 0.05, 0, 0, Math.PI * 2); ctx.fill();
      ctx.save(); ctx.translate(w / 2, h * 0.58); ctx.scale(unit, unit); ctx.translate(0, 0.18); ctx.rotate(-0.1);
      drawBoard(ctx, look.board, t); ctx.restore();
      ctx.restore();
      return;
    }
    if (mode === 'trail') {
      if (look.trail.type === 'none') {
        ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = w * 0.012; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(w * 0.5, h * 0.5, w * 0.14, 0, Math.PI * 2); ctx.moveTo(w * 0.38, h * 0.38); ctx.lineTo(w * 0.62, h * 0.62); ctx.stroke();
      } else {
        drawTrailPreview(ctx, w, h, look.trail, t);
      }
      ctx.restore();
      return;
    }
    // full rider preview
    const unit = Math.min(w / 3.7, h / 2.9) * (opts.scale || 1);
    const cx = w * 0.5 + (opts.offsetX || 0), gy = h * 0.83;
    if (look.trail && look.trail.type !== 'none') {
      ctx.save(); ctx.globalAlpha = 0.9;
      drawTrailPreview(ctx, w, h, look.trail, t);
      ctx.restore();
    }
    // platform
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath(); ctx.ellipse(cx, gy + unit * 0.06, unit * 1.0, unit * 0.17, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(140,180,255,0.3)'; ctx.lineWidth = Math.max(1, w * 0.004);
    ctx.beginPath(); ctx.ellipse(cx, gy + unit * 0.06, unit * 0.98, unit * 0.16, 0, 0, Math.PI * 2); ctx.stroke();
    drawRider(ctx, cx, gy, unit, look, { t, air: 0, rolling: false, tilt: Math.sin(t * 1.2) * 0.035 });
    ctx.restore();
  }

  SS.Art = { drawRider, drawBoard, drawTrailPreview, drawPreview, backdrop, rr, circle, star, shade, rgba };
})();
