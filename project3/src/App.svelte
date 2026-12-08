<script>
  // Down to the Deep (moved from variations/tm-deep-sim on 2026-12-07). Placeholders the user has not decided are listed in CLAUDE.md.
  // photos/credits are passed in only by the real-photo page (real/main.js)
  let { photos = [], credits = [] } = $props();
  const PHOTO_SECS = 0.6; // photo page: one crossfade's length (placeholder)
  const imgs = photos.map((src) => Object.assign(new Image(), { src }));
  function cover(ctx, im, a) { // draw a photo to fill the stage, cropped like CSS object-fit: cover
    if (!im || !im.complete || !im.naturalWidth || a <= 0) return;
    const sc = Math.max(W / im.naturalWidth, H / im.naturalHeight), w = im.naturalWidth * sc, h = im.naturalHeight * sc;
    ctx.globalAlpha = a; ctx.drawImage(im, (W - w) / 2, (H - h) / 2, w, h);
  }
  const steps = [ // card text: the user's wording (2026-12-07)
    { hero: '×1', text: "One wrapper. It's just one." },
    { hero: '×50', text: 'Everyone on your street drops "just one."' },
    { hero: '×20,000', text: 'Now your whole town.' },
    { hero: '1 river', text: 'Rain washes it into the river. The river carries it to the sea.' },
    { hero: '1,000+', text: 'rivers carry 80% of all river plastic into the ocean. Every other river on Earth carries the rest.' },
    { hero: '0.8–2.7 million', text: 'tons of plastic flow from rivers into the ocean every year.' },
    { hero: 'Years later', text: "It doesn't go away. It drifts, and sinks." },
    { hero: '×10', text: 'Sun and waves crack it into smaller and smaller bits. A plastic bottle can last in some form nearly 450 years.' },
    { hero: '10,900 m', text: 'A plastic bag was spotted at the bottom of the Mariana Trench, nearly 11 km down.' },
    { hero: 'In reverse', text: 'Every wrapper that goes in a bin is one less in the sea.' },
    { hero: '×1', text: 'It starts with one wrapper. Yours.', cta: ['Hold on to it until you find a bin.', "If the bin's full, take it home.", 'Skip the wrapper when you can.'] }
  ];

  // Sim pass (2026-12-07, user's picks): springs for the counting steps, current + springs from the river down,
  // size/depth, underwater colour (glow removed: the user disliked it), and four reworked transitions. Every number and colour below is a placeholder.
  const N = 20000, R = 14; // dots, rivers in the zoomed-out view
  const BG = '#0d0d0f';
  const u = new Float32Array(N), v = new Float32Array(N), jit = new Float32Array(N), dl = new Float32Array(N), z = new Float32Array(N);
  for (let i = 0; i < N; i++) { u[i] = Math.random(); v[i] = Math.random(); jit[i] = Math.random() * 2 - 1; dl[i] = Math.random(); z[i] = Math.random(); }
  const riv = (i) => i % R;
  // physics state + per-frame draw buffers
  const px = new Float32Array(N), py = new Float32Array(N), vx = new Float32Array(N), vy = new Float32Array(N);
  const qx = new Float32Array(N), qy = new Float32Array(N); // last frame's target, to spot jumps
  const edge = (s) => Math.min(1, s / 0.06, (1 - s) / 0.06); // fade in at the source, out at the mouth
  const ox = new Float32Array(N), oy = new Float32Array(N), os = new Float32Array(N), oa = new Float32Array(N), ofr = new Float32Array(N), ofl = new Float32Array(N), ob = new Uint8Array(N);
  let started = false;

  // amber → murky as it sinks (6 shades, drawn in batches)
  const AMBER = [242, 165, 65], MURK = [92, 112, 96], NB = 6;
  const shades = Array.from({ length: NB }, (_, b) => `rgb(${AMBER.map((c, j) => Math.round(c + (MURK[j] - c) * b / (NB - 1))).join(',')})`);

  const DUR = [2, 2, 2, 2, 6, 2, 2, 6, 2, 2]; // seconds per transition k → k+1 (placeholders); 4→5 rivers draining, 7→8 settling
  let time0 = 0; // flow time frozen when the rivers start draining
  let landT = 0; // time frozen when the specks stop being replenished and settle on the trench
  let sinkT0 = 0; // when the dots reached the top of the 'Years later' view and began sinking
  let canvas, p = $state(0); // where the picture is, in steps (animated, not the scroll position)
  const depth = $derived(Math.max(0, Math.min(1, (p - 5.2) / 2.6))); // fills from the 'Years later' step to the trench
  let W = 0, H = 0, time = 0;
  let tx, ty, ts, ta; // output of tgt()
  const set = (x, y, s, a) => { tx = x; ty = y; ts = s; ta = a; };
  const DEEP = '#0b2747';
  // jagged trench floor: shallow at the edges, deepest in the middle
  const trenchY = (x) => H * (0.8 + 0.17 * Math.pow(1 - Math.abs(2 * x / W - 1), 1.5)) + Math.sin(x * 0.05) * 4 + Math.sin(x * 0.13 + 1) * 3;
  const binTop = () => H * 0.55;
  const riverX = (y) => W / 2 + Math.sin(clamp((y - H * 0.04) / (H * 0.74)) * Math.PI * 3) * W * 0.22;

  function single(i) { // one winding river, top to the sea
    const s = (u[i] + time * 0.03) % 1;
    set(riverX(H * 0.04 + s * H * 0.74) + jit[i] * (6 + s * 24), H * 0.04 + s * H * 0.74, 2, edge(s));
  }
  const mouthX = (i) => W * (0.3 + 0.4 * (riv(i) + 0.5) / R);
  // R small rivers converging on the sea; s = where along its loop the dot is; stay = don't fade out in the sea
  function many(i, a, s = (u[i] + time * 0.03) % 1, stay = false) {
    const r = riv(i), SEA = 0.7; // first 70% of the loop in the river, the rest out in the sea
    const x0 = W * (r + 0.5) / R, xe = mouthX(i);
    if (s < SEA) {
      const q = s / SEA;
      const x = x0 + (xe - x0) * q + Math.sin(q * Math.PI * (2 + r % 3) + r) * W * 0.025 * (1 - q);
      return set(x + jit[i] * 3, q * H * 0.78, 1.6, a * Math.min(1, q / 0.06));
    }
    // out of the mouth: fan out and spread through the sea band, then fade as it disperses
    const q = 1 - (1 - (s - SEA) / (1 - SEA)) ** 2;
    const dx = xe + jit[i] * W * 0.3, dy = H * (0.8 + 0.17 * v[i]);
    set(xe + (dx - xe) * q, H * 0.78 + (dy - H * 0.78) * q, 1.6, stay ? a : a * Math.min(1, (1 - s) / 0.08));
  }
  // underwater: every dot starts in the band at the top (where the sea scrolled to), sinks slowly at its own speed
  // while drifting, fades out partway down, then fades back in at the top, so the top never runs out
  function sink(i, size, t = time) {
    const age = t - sinkT0, sp = H * (0.012 + 0.025 * dl[i]); // px per second
    const life = H * (0.45 + 0.35 * u[i]) / sp, n = Math.floor(age / life), a = age - n * life;
    const fade = Math.min(1, (life - a) / 2, n > 0 ? a / 2 : 1);
    const drift = Math.min(1, age / 3); // ease into the drift so the handoff from the pan doesn't jump
    const x = mouthX(i) + jit[i] * W * 0.3 + (Math.sin(t * 0.3 + dl[i] * 6.28) * 18 + Math.sin(a * 0.15 + jit[i] * 3) * 30) * drift;
    set(x, H * (0.1 + 0.17 * v[i]) + sp * a, size, fade);
  }
  // 7→8: each speck keeps sinking from where it was, at its own pace, drifting, until it lands on the trench (q = 0..1)
  const hash = (i) => { const h = Math.sin(i * 12.9898) * 43758.5453; return h - Math.floor(h); };
  function land(i, q) {
    sink(i, 1, landT); const xs = tx, ys = ty, as = ta;
    const xl = Math.max(0, Math.min(W, xs + jit[i] * 40)), yl = trenchY(xl) - 2 - Math.pow(hash(i), 3) * 45; // uneven heap
    const f = clamp(q / (0.3 + 0.7 * hash(i + 7))); // random landing times, not in layers
    set(xs + (xl - xs) * f + Math.sin(landT * 0.3 + f * 4 + dl[i] * 6.28) * 14 * (1 - f), ys + (yl - ys) * f, 1, as + (1 - as) * f);
  }
  function tgt(k, i) {
    switch (k) {
      case 0: return i === 0 ? set(W / 2, H / 2, Math.min(W, H) * 0.3, 1) : set(W / 2, H / 2, 0, 0);
      case 1: {
        if (i >= 50) return set(W / 2, H / 2, 0, 0);
        const g = Math.min(W, H) * 0.08;
        return set(W / 2 + (i % 10 - 4.5) * g, H / 2 + (Math.floor(i / 10) - 2) * g, g * 0.7, 1);
      }
      case 2: { // town: a scattered blob
        const ang = u[i] * Math.PI * 2, rad = Math.sqrt(v[i]) * Math.min(W, H) * 0.38;
        return set(W / 2 + Math.cos(ang) * rad * 1.4, H / 2 + Math.sin(ang) * rad, 2, 1);
      }
      case 3: return single(i);
      case 4: return many(i, 1);
      case 5: return set(mouthX(i) + jit[i] * W * 0.3 + Math.sin(time * 0.5 + v[i] * 20) * 6, H * (0.8 + 0.17 * v[i]), 1.6, 1); // where the drained rivers left it
      case 6: case 7: return sink(i, k === 6 ? 1.6 : 1);
      case 8: return land(i, 1);
      case 9: return i === 0 ? set(W / 2, H * 0.4, Math.min(W, H) * 0.2, 1) : many(i, 0);
      case 10: return i === 0 ? set(W / 2, binTop() + 6, Math.min(W, H) * 0.16, 1) : many(i, 0);
    }
  }
  // scene layers per step: ocean band, bin
  const ocean = [0, 0, 0, 1, 1, 1, 0.6, 0, 0, 0, 0], bin = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1];
  // deep-sea layers: blue background, fragment spread (0 = one dot, >0 = 3 specks), trench outline
  const deep = [0, 0, 0, 0, 0, 0, 1, 1, 1, 0, 0], frag = [0, 0, 0, 0, 0, 0, 0, 1, 0.5, 0, 0], trench = [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0];
  // physics per step: spring stiffness, current strength, murk
  const stiff = [80, 80, 80, 25, 25, 25, 16, 16, 60, 80, 80], current = [0, 0, 0, 90, 90, 70, 140, 140, 0, 0, 0];
  const murk = [0, 0, 0, 0, 0, 0, 0.5, 0.8, 1, 0, 0];
  const lerp = (arr, k, T) => arr[k] + (arr[k + 1] - arr[k]) * ease(T);
  const ease = (t) => t * t * (3 - 2 * t);
  const clamp = (t) => Math.max(0, Math.min(1, t));
  const backOut = (t) => 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2); // overshoots, then settles

  function wrapper(ctx, x, y, s) { // candy wrapper: body + flared crimped ends
    const bw = s * 0.62, h = s * 0.4, e = s * 0.18, f = h * 0.2;
    ctx.beginPath();
    ctx.moveTo(x - bw / 2, y - h / 2); ctx.lineTo(x + bw / 2, y - h / 2);
    ctx.lineTo(x + bw / 2 + e, y - h / 2 - f); ctx.lineTo(x + bw / 2 + e, y + h / 2 + f);
    ctx.lineTo(x + bw / 2, y + h / 2); ctx.lineTo(x - bw / 2, y + h / 2);
    ctx.lineTo(x - bw / 2 - e, y + h / 2 + f); ctx.lineTo(x - bw / 2 - e, y - h / 2 - f);
    ctx.closePath(); ctx.fill();
  }


  function draw(ctx, dt, still) {
    // scroll only picks the section (the card nearest the middle); the picture plays toward it in time
    const goal = Math.max(0, Math.min(steps.length - 1, Math.round(scrollY / innerHeight)));
    const gap = goal - p, kk = Math.max(0, Math.min(steps.length - 2, gap < 0 ? Math.ceil(p) - 1 : Math.floor(p)));
    const rate = Math.max(1, Math.abs(gap)) / (imgs.length ? PHOTO_SECS : DUR[kk]); // big jumps play faster
    p = still ? goal : p + Math.sign(gap) * Math.min(Math.abs(gap), rate * dt);
    const k = Math.min(Math.floor(p), steps.length - 2);
    const T = p - k;
    if (p <= 4) time0 = time;
    if (p < 6) sinkT0 = time;
    if (p <= 7) landT = time;
    const maxD = k === 8 ? 0.75 : k === 5 || k === 7 ? 0.6 : 0.35;
    const pan = k === 5 ? ease(T) * H * 0.7 : 0; // 5→6: the sea scrolls up to the top with the reader
    const m0 = lerp(murk, k, T);

    if (imgs.length) { // photo page: just the photos, full-screen, crossfading between cards (no dots)
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
      cover(ctx, imgs[k], 1); cover(ctx, imgs[k + 1], ease(T));
      ctx.globalAlpha = 1;
      return;
    }

    // background (main canvas)
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1; ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
    const dp = lerp(deep, k, T);
    if (dp > 0) {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, BG); g.addColorStop(0.35, DEEP); g.addColorStop(1, BG);
      ctx.globalAlpha = dp; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    const tr = lerp(trench, k, T);
    if (tr > 0) {
      ctx.globalAlpha = tr * 0.5; ctx.strokeStyle = '#6f8fb0'; ctx.lineWidth = 1.5; ctx.beginPath();
      for (let x = 0; x <= W; x += 6) ctx.lineTo(x, trenchY(x) + 2);
      ctx.stroke();
    }
    const oc = lerp(ocean, k, T);
    if (oc > 0) { // surface band; rises and thins during the dive
      const top = k >= 6 ? H * 0.09 : H * 0.79 - pan, bh = k >= 6 ? H * 0.063 : H * 0.21 * (1 - 0.7 * (k === 5 ? ease(T) : 0));
      ctx.globalAlpha = oc * 0.08; ctx.fillStyle = shades[0]; ctx.fillRect(0, top, W, bh);
    }
    const rain = k === 2 ? Math.sin(Math.PI * T) : 0; // 2→3: rain washes the town into the river
    if (rain > 0.01) {
      ctx.globalAlpha = rain * 0.35; ctx.strokeStyle = '#a9bdd2'; ctx.lineWidth = 1; ctx.beginPath();
      for (let j = 0; j < 160; j++) {
        const rx = ((j * 97.13) % W + time * 120) % W, ry = ((j * 53.71) % H + time * 900 * (0.8 + (j % 5) * 0.1)) % H;
        ctx.moveTo(rx, ry); ctx.lineTo(rx - 4, ry + 16);
      }
      ctx.stroke();
    }

    // simulate every dot, then record what to draw
    const sub = Math.min(4, Math.max(1, Math.ceil(dt * 60))), h = dt / sub;
    for (let i = 0; i < N; i++) {
      tgt(k, i); let x0 = tx, y0 = ty - pan, s0 = ts, a0 = ta;
      tgt(k + 1, i);
      if (k === 4) { // 4→5: no new trash enters; what's in the rivers flows on and stays in the sea
        many(i, 1, Math.min(1, (u[i] + time0 * 0.03) % 1 + T), true);
        x0 = tx; y0 = ty; s0 = ts; a0 = ta;
      }
      if (k === 7) { land(i, T); x0 = tx; y0 = ty; s0 = ts; a0 = ta; }
      // stagger: 8→9 river by river, others random (4→5 and 7→8 set their own paths above)
      const d = k === 8 ? (riv(i) / R) * maxD : dl[i] * maxD;
      const lt = clamp((T - d) / (1 - maxD)), te = ease(lt);
      let X, Y;
      if (k === 2) { // sideways into the channel at the dot's own height, then along it
        const cx = riverX(y0), a = 1 - te;
        X = a * a * x0 + 2 * a * te * cx + te * te * tx; Y = a * a * y0 + 2 * a * te * y0 + te * te * ty;
      } else if (k === 5) { // the whole sea scrolls up together; sinking starts once it's at the top
        X = x0; Y = y0;
      } else { X = x0 + (tx - x0) * te; Y = y0 + (ty - y0) * te; }
      const a = a0 + (ta - a0) * te, s = s0 + (ts - s0) * te;

      // break apart (6→7): shake, a flash at the crack, then specks fly out and settle
      let fr = frag[k] + (frag[k + 1] - frag[k]) * te, fl = 0;
      if (k === 6) {
        fr = lt < 0.5 ? 0 : backOut((lt - 0.5) * 2);
        fl = Math.exp(-(((lt - 0.5) * 14) ** 2));
        if (lt > 0 && lt < 0.5) X += Math.sin(time * 70 + i) * lt * 3;
      }

      // spring toward the shape + current (the current fades out as specks land on the trench)
      // a looping river dot's target jumps mouth → source: move it there instead of springing across the screen
      const jump = Math.abs(X - qx[i]) + Math.abs(Y - qy[i]) > H * 0.3;
      qx[i] = X; qy[i] = Y;
      if (!started || still || jump) { px[i] = X; py[i] = Y; vx[i] = 0; vy[i] = 0; }
      else {
        const K = stiff[k] + (stiff[k + 1] - stiff[k]) * te, D = 1.3 * Math.sqrt(K);
        const F = (current[k] + (current[k + 1] - current[k]) * te) * (0.5 + z[i]);
        for (let n = 0; n < sub; n++) {
          const nx = Math.sin(py[i] * 0.012 + time * 0.6 + jit[i] * 2) + 0.5 * Math.sin(px[i] * 0.021 - time * 0.4);
          const ny = 0.6 * Math.cos(px[i] * 0.011 + time * 0.5 + dl[i] * 3);
          vx[i] += ((X - px[i]) * K - vx[i] * D + nx * F) * h;
          vy[i] += ((Y - py[i]) * K - vy[i] * D + ny * F) * h;
          px[i] += vx[i] * h; py[i] += vy[i] * h;
        }
      }

      if (a < 0.02) { ob[i] = 255; continue; }
      const mm = m0 * (0.5 + 0.5 * clamp(py[i] / H)); // deeper = murkier
      const small = s <= 6;
      ox[i] = px[i]; oy[i] = py[i]; ofr[i] = fr; ofl[i] = fl;
      os[i] = small ? s * (0.55 + 0.9 * z[i]) * (1 + fl * 1.5) : s; // far dots smaller...
      oa[i] = small ? Math.min(1, a * (0.4 + 0.6 * z[i]) * (1 - 0.25 * mm) * (1 + fl)) : a; // ...and dimmer
      ob[i] = Math.round(mm * (NB - 1));
    }
    started = true;

    // dots, in colour batches
    for (let b = 0; b < NB; b++) {
      ctx.fillStyle = shades[b];
      for (let i = 0; i < N; i++) {
        if (ob[i] !== b) continue;
        const x = ox[i], y = oy[i], s = os[i], f = ofr[i];
        ctx.globalAlpha = oa[i];
        if (s > 6) wrapper(ctx, x, y, s);
        else if (f > 0.02) {
          const r = f * 7 * (0.5 + dl[i]), rot = jit[i] * Math.PI + time * 0.4 * jit[i], q = Math.max(0.8, s * 0.6);
          for (let j = 0; j < 3; j++) { // 3 specks spreading apart, slowly tumbling
            const ang = rot + j * 2.1;
            ctx.fillRect(x + Math.cos(ang) * r - q / 2, y + Math.sin(ang) * r * (k === 7 ? 0.4 : 1) - q / 2, q, q);
          }
        } else ctx.fillRect(x - s / 2, y - s / 2, s, s);
      }
    }

    const b = bin[k] + (bin[k + 1] - bin[k]) * ease(T);
    if (b > 0) { // bin drawn over the wrapper so it looks dropped in
      const bt = binTop(), bw = Math.min(W, H) * 0.2, bh = bw * 1.2;
      ctx.globalAlpha = b; ctx.fillStyle = BG; ctx.strokeStyle = shades[0]; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(W / 2 - bw / 2, bt); ctx.lineTo(W / 2 + bw / 2, bt);
      ctx.lineTo(W / 2 + bw * 0.4, bt + bh); ctx.lineTo(W / 2 - bw * 0.4, bt + bh); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillRect(W / 2 - bw * 0.58, bt - 10, bw * 1.16, 8); ctx.strokeRect(W / 2 - bw * 0.58, bt - 10, bw * 1.16, 8);
    }
    ctx.globalAlpha = 1;
  }

  $effect(() => {
    const ctx = canvas.getContext('2d');
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf, last = performance.now();
    const frame = (now) => {
      const dt = Math.min(0.25, (now - last) / 1000);
      if (!still) time += dt;
      last = now;
      const dpr = devicePixelRatio || 1;
      if (W !== canvas.clientWidth || H !== canvas.clientHeight) {
        W = canvas.clientWidth; H = canvas.clientHeight;
        canvas.width = W * dpr; canvas.height = H * dpr;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw(ctx, dt, still);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  });
</script>

<div class="stage" aria-hidden="true"><canvas bind:this={canvas}></canvas></div>

<div class="gauge" aria-hidden="true" style:opacity={p > 5 && p < 9 ? 1 : 0}>
  <span>0 m</span>
  <div class="track"><div class="fill" style:height="{depth * 100}%"></div></div>
  <span>10,900 m</span>
</div>

<main>
  {#each steps as s}
    <section>
      <div class="card">
        <p class="hero">{s.hero}</p>
        <p class="text">{s.text}</p>
        {#if s.cta}
          <ul>{#each s.cta as c}<li>{c}</li>{/each}</ul>
          {#if !photos.length}<a class="real" href="./real/index.html">And it's not just online. It's real.</a>{/if}
        {/if}
      </div>
    </section>
  {/each}
</main>

{#if credits.length}
  <footer>
    <p>Photo credits:</p>
    <ul>{#each credits as c}<li><a href={c.url}>{c.title}</a>: {c.author}, {c.licence}</li>{/each}</ul>
  </footer>
{/if}

<style>
  :global(body) { background: #0d0d0f; }
  .stage { position: sticky; top: 0; height: 100vh; }
  canvas { display: block; width: 100%; height: 100%; }
  main { position: relative; margin-top: -100vh; }
  section { height: 100vh; display: flex; align-items: center; padding: 0 6vw; }
  .card { max-width: 26rem; min-width: min-content; /* grow for a hero wider than 26rem (×20,000) */background: rgba(13, 13, 15, 0.78); padding: 1.2rem 1.5rem; border-radius: 6px; }
  .hero { margin: 0; font-size: clamp(3rem, 8vw, 6.5rem); font-weight: 800; line-height: 1; color: #f2a541; letter-spacing: -0.02em; }
  .text { margin: 0.8rem 0 0; font-size: 1.3rem; line-height: 1.4; color: #eee; }
  .gauge { position: fixed; right: 6px; top: 8vh; height: 70vh; display: flex; flex-direction: column; align-items: center; gap: 4px; font-size: 0.65rem; color: #8aa7c4; transition: opacity 0.4s; pointer-events: none; }
  .track { flex: 1; width: 3px; background: rgba(138, 167, 196, 0.25); border-radius: 2px; }
  .fill { width: 100%; background: #8aa7c4; border-radius: 2px; }
  @media (max-width: 600px) { /* phone: figure in the top 64%, solid cards in the bottom third */
    .stage { height: 64vh; }
    main { margin-top: -64vh; }
    section { align-items: flex-end; padding: 0 4vw 3vh; }
    .card { background: #0d0d0f; padding: 0.8rem 1rem; }
    .text { font-size: 1.05rem; }
    .gauge { top: 4vh; height: 54vh; }
  }
  ul { margin: 1rem 0 0; padding-left: 1.2rem; color: #eee; line-height: 1.6; }
  .real { display: inline-block; margin-top: 1.2rem; color: #f2a541; font-weight: 700; }
  footer { position: relative; padding: 3rem 6vw; font-size: 0.8rem; color: #aaa; background: #0d0d0f; }
  footer ul { color: #aaa; line-height: 1.5; }
  footer a { color: #ccc; }
</style>
