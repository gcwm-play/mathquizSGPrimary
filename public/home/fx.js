/*
 * GCWM Play hub effects: the sakura hero, the 3D featured ring and card spotlights.
 * Everything here is optional. If WebGL or three.js is missing, the page keeps its plain carousel.
 *
 * The sakura branch scene is original to this site. The fallback dot-ribbon field adapts ThreeUI's
 * "Ribbon Field" shader, and the ring follows the idea of its "Gallery" cylinder.
 * ThreeUI Community, https://github.com/MengTo/threeui
 * MIT License, Copyright (c) 2026 Meng To
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
 * associated documentation files (the "Software"), to deal in the Software without restriction,
 * including without limitation the rights to use, copy, modify, merge, publish, distribute,
 * sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions: The above copyright notice and this
 * permission notice shall be included in all copies or substantial portions of the Software.
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED.
 */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarse = matchMedia('(pointer: coarse)').matches;
  const dprCap = coarse ? 1.5 : 2;

  /* Pause/resume a render loop when its element scrolls off screen or the tab is hidden. */
  function loop(el, draw, fps){
    let raf = 0, onScreen = true, last = 0;
    const step = 1000 / fps;
    const tick = t => {
      raf = 0;
      if (!onScreen || document.hidden) return;
      if (t - last >= step - 1) { last = t; draw(t / 1000); }
      raf = requestAnimationFrame(tick);
    };
    const start = () => { if (!raf && !reduce) raf = requestAnimationFrame(tick); };
    new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; start(); }).observe(el);
    document.addEventListener('visibilitychange', start);
    draw(0); start();
    return { kick(){ if (reduce) draw(performance.now() / 1000); else start(); } };
  }

  // Small seeded random so the branches look the same on every visit
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const rr = (a, b) => a + (b - a) * rnd();

  /* ---------- Sakura hero: two layers of blossoming branches over a dusk sky ---------- */
  function sakura(){
    const THREE = window.THREE, canvas = document.getElementById('stageBg'), stage = document.getElementById('stage');
    if (!THREE || !canvas || !stage) return false;
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !coarse, powerPreference: coarse ? 'low-power' : 'default' }); }
    catch { return false; }
    renderer.setClearColor(0, 0);
    renderer.outputEncoding = THREE.sRGBEncoding;
    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x7a4f60, 11, 26);
    const camera = new THREE.PerspectiveCamera(38, 1, .1, 60);
    camera.position.set(0, 0, 12);

    scene.add(new THREE.HemisphereLight(0xffd9e2, 0x2a1820, 1.0));
    const sun = new THREE.DirectionalLight(0xffc6a8, 1.1); sun.position.set(6, 3, -4); scene.add(sun);
    const fill = new THREE.DirectionalLight(0xffe8ee, .45); fill.position.set(-4, 2, 8); scene.add(fill);

    // Textures drawn once on a canvas: a blossom cluster and a single petal
    const tex = (size, paint) => {
      const c = document.createElement('canvas'); c.width = c.height = size; paint(c.getContext('2d'), size);
      const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
    };
    const flower = (g, x, y, r, rot, tone) => {
      for (let k = 0; k < 5; k++) {
        const a = rot + k * Math.PI * 2 / 5;
        g.save(); g.translate(x, y); g.rotate(a);
        const grad = g.createLinearGradient(0, 0, 0, -r);
        grad.addColorStop(0, `hsl(340 ${70 + tone * 10}% ${80 - tone * 8}%)`); grad.addColorStop(1, `hsl(345 ${55 + tone * 15}% ${92 - tone * 6}%)`);
        g.fillStyle = grad;
        g.beginPath(); g.moveTo(0, 0);
        g.bezierCurveTo(r * .55, -r * .25, r * .45, -r * .95, r * .1, -r);
        g.lineTo(0, -r * .88); g.lineTo(-r * .1, -r);
        g.bezierCurveTo(-r * .45, -r * .95, -r * .55, -r * .25, 0, 0);
        g.fill(); g.restore();
      }
      g.fillStyle = 'hsl(345 70% 55%)'; g.beginPath(); g.arc(x, y, r * .16, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'hsl(45 90% 70%)';
      for (let k = 0; k < 6; k++) { const a = k * 1.05 + rot; g.beginPath(); g.arc(x + Math.cos(a) * r * .28, y + Math.sin(a) * r * .28, r * .045, 0, Math.PI * 2); g.fill(); }
    };
    const clusterTex = [0, 1, 2].map(v => tex(256, (g, S) => {
      const n = 5 + v * 2;
      for (let i = 0; i < n; i++) {
        const a = rnd() * Math.PI * 2, d = rnd() * S * .26;
        flower(g, S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d, S * rr(.13, .2), rnd() * 6, rnd());
      }
    }));
    const petalTex = tex(64, (g, S) => {
      const grad = g.createLinearGradient(0, S, 0, 0); grad.addColorStop(0, '#f6a9bf'); grad.addColorStop(1, '#ffe6ee');
      g.fillStyle = grad; g.beginPath(); g.moveTo(S / 2, S * .95);
      g.bezierCurveTo(S * .05, S * .6, S * .15, S * .1, S * .42, S * .08); g.lineTo(S / 2, S * .18); g.lineTo(S * .58, S * .08);
      g.bezierCurveTo(S * .85, S * .1, S * .95, S * .6, S / 2, S * .95); g.fill();
    });

    const bark = new THREE.MeshStandardMaterial({ color: 0x2e1f1e, roughness: .95, metalness: 0 });
    const barkFar = new THREE.MeshStandardMaterial({ color: 0x3a2728, roughness: 1, metalness: 0 });

    // A tapered branch along a curve; returns points along it for twigs and blossoms
    function limb(points, r0, r1, mat, group){
      const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
      const segs = coarse ? 40 : 64, rad = coarse ? 6 : 8;
      const geo = new THREE.TubeGeometry(curve, segs, 1, rad, false);
      const pos = geo.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
      for (let i = 0; i <= segs; i++) {
        const t = i / segs; curve.getPointAt(t, c);
        const r = r0 + (r1 - r0) * t ** .8, knot = 1 + .12 * Math.sin(t * 37 + r0 * 9);
        for (let j = 0; j <= rad; j++) {
          const k = i * (rad + 1) + j; v.fromBufferAttribute(pos, k).sub(c).multiplyScalar(r * knot).add(c); pos.setXYZ(k, v.x, v.y, v.z);
        }
      }
      geo.computeVertexNormals();
      group.add(new THREE.Mesh(geo, mat));
      return curve;
    }

    // Blossom clusters for a layer, as one instanced mesh per texture
    function bloom(spots, group, scale){
      const byTex = [[], [], []];
      spots.forEach(s => byTex[Math.floor(rnd() * 3)].push(s));
      byTex.forEach((list, ti) => {
        if (!list.length) return;
        const mat = new THREE.MeshBasicMaterial({ map: clusterTex[ti], transparent: true, alphaTest: .3, depthWrite: true, fog: true, toneMapped: false });
        const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat, list.length);
        const o = new THREE.Object3D(), col = new THREE.Color();
        list.forEach((p, i) => {
          o.position.set(p.x, p.y, p.z); o.rotation.set(rr(-.25, .25), rr(-.35, .35), rnd() * 6.28);
          const s = rr(.5, 1.05) * scale; o.scale.set(s, s, s); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
          mesh.setColorAt(i, col.setHSL(.96 + rr(-.02, .02), rr(.25, .6), rr(.82, .97)));
        });
        group.add(mesh);
      });
    }

    function tree(spec, mat, group, density, bScale){
      const spots = [];
      spec.forEach(b => {
        const curve = limb(b.p, b.r0, b.r1, mat, group);
        // twigs off the main limb
        for (let k = 0; k < b.twigs; k++) {
          const t = rr(.15, .95), base = curve.getPointAt(t), tan = curve.getTangentAt(t);
          const up = rnd() < .7 ? 1 : -1, len = rr(.8, 2.0) * (1.1 - t * .4);
          const dir = new THREE.Vector3(tan.x * .6 + rr(-.3, .3), up * rr(.6, 1), rr(-.4, .6)).normalize();
          const mid = base.clone().addScaledVector(dir, len * .55).add(new THREE.Vector3(rr(-.2, .2), rr(-.1, .25), 0));
          const end = base.clone().addScaledVector(dir, len);
          const tw = limb([base.toArray(), mid.toArray(), end.toArray()], b.r0 * (1 - t) * .45 + .03, .012, mat, group);
          for (let q = 0; q < density; q++) { const p = tw.getPointAt(rr(.35, 1)); spots.push(p.add(new THREE.Vector3(rr(-.35, .35), rr(-.2, .35), rr(-.2, .3)))); }
        }
        // clusters along the limb's upper side
        for (let q = 0; q < density * b.twigs * .6; q++) { const p = curve.getPointAt(rr(.1, 1)); spots.push(p.add(new THREE.Vector3(rr(-.3, .3), rr(0, .45), rr(-.2, .35)))); }
      });
      bloom(spots, group, bScale);
    }

    // Far layer: one long hazy branch crossing the sky
    const far = new THREE.Group(); far.position.z = -9; scene.add(far);
    tree([{ p: [[-15, -6, 0], [-7, -2.6, -.5], [0, -.2, 0], [7, 2.5, .4], [15, 5.5, 0]], r0: .42, r1: .1, twigs: coarse ? 10 : 16 }], barkFar, far, coarse ? 4 : 6, 1.25);
    // Near layer: a branch across the top and one along the bottom, leaving the middle clear for text
    const near = new THREE.Group(), nearTop = new THREE.Group(), nearBot = new THREE.Group();
    near.add(nearTop, nearBot); scene.add(near);
    tree([{ p: [[-11, 4.6, 0], [-5, 3.7, .3], [0, 4.1, .2], [4.5, 3.2, .5], [10, 4.2, 0]], r0: .34, r1: .07, twigs: coarse ? 9 : 14 }], bark, nearTop, coarse ? 4 : 6, .95);
    tree([{ p: [[11, -5.4, .3], [6, -3.4, .4], [1.5, -3.9, .2], [-3, -3.3, .5], [-9, -4.4, 0]], r0: .3, r1: .06, twigs: coarse ? 8 : 12 }], bark, nearBot, coarse ? 4 : 6, .95);

    // Falling petals
    const N = reduce ? 0 : coarse ? 70 : 160;
    const petals = new THREE.InstancedMesh(new THREE.PlaneGeometry(.16, .13), new THREE.MeshBasicMaterial({ map: petalTex, transparent: true, alphaTest: .2, side: THREE.DoubleSide, fog: true, toneMapped: false }), Math.max(1, N));
    const P = Array.from({ length: N }, () => ({ x: rr(-10, 10), y: rr(-6, 7), z: rr(-6, 3), vx: rr(.25, .7), vy: rr(-.55, -.25), ph: rnd() * 6.28, sp: rr(.8, 2.2), s: rr(.7, 1.3) }));
    const o = new THREE.Object3D();
    if (N) scene.add(petals);

    const ptr = { x: 0, y: 0, tx: 0, ty: 0 };
    if (!coarse) addEventListener('pointermove', e => { ptr.tx = e.clientX / innerWidth - .5; ptr.ty = e.clientY / innerHeight - .5; }, { passive: true });
    else addEventListener('deviceorientation', e => { if (e.gamma != null) { ptr.tx = Math.max(-.5, Math.min(.5, e.gamma / 40)); ptr.ty = Math.max(-.5, Math.min(.5, (e.beta - 45) / 60)); } }, { passive: true });

    let prev = 0;
    const size = () => {
      const r = canvas.getBoundingClientRect();
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, coarse ? 1.25 : 1.75));
      renderer.setSize(Math.max(1, r.width), Math.max(1, r.height), false);
      camera.aspect = r.width / Math.max(1, r.height);
      // on tall phone screens, lift the top branch clear of the heading and shrink the near layer a little
      const tall = camera.aspect < 1;
      nearTop.position.set(tall ? -1.2 : 0, tall ? 1.15 : 0, 0); nearBot.position.set(0, tall ? -.5 : 0, 0);
      const k = tall ? .72 : 1; nearTop.scale.setScalar(k); nearBot.scale.setScalar(k);
      camera.updateProjectionMatrix();
    };
    new ResizeObserver(size).observe(canvas); size();

    const l = loop(stage, t => {
      const dt = Math.min(.05, t - prev || .016); prev = t;
      ptr.x += (ptr.tx - ptr.x) * .04; ptr.y += (ptr.ty - ptr.y) * .04;
      // the two layers drift against each other: near moves with the pointer, far barely does
      camera.position.x = ptr.x * 1.6 + Math.sin(t * .12) * .25;
      camera.position.y = -ptr.y * .9 + Math.cos(t * .1) * .15;
      camera.lookAt(0, 0, -4);
      near.rotation.z = Math.sin(t * .5) * .006; far.rotation.z = Math.sin(t * .35 + 1) * .004;
      for (let i = 0; i < N; i++) {
        const p = P[i];
        p.x += (p.vx + Math.sin(t * .7 + p.ph) * .35) * dt; p.y += p.vy * dt; p.z += Math.cos(t * .5 + p.ph) * .08 * dt;
        if (p.y < -7 || p.x > 11) { p.x = rr(-11, 6); p.y = rr(6, 8); }
        o.position.set(p.x, p.y, p.z);
        o.rotation.set(t * p.sp + p.ph, t * p.sp * .7, Math.sin(t + p.ph));
        o.scale.setScalar(p.s); o.updateMatrix(); petals.setMatrixAt(i, o.matrix);
      }
      if (N) petals.instanceMatrix.needsUpdate = true;
      renderer.render(scene, camera);
    }, coarse ? 30 : 60);
    canvas.classList.add('on');
    l.kick();
    return true;
  }

  /* ---------- Fallback hero field (raw WebGL dots and ribbons) ---------- */
  function heroField(){
    const canvas = document.getElementById('stageBg');
    if (!canvas) return;
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
    if (!gl) return;
    const vs = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
    const fs = `precision mediump float;
      uniform vec2 res; uniform float time; uniform float cell;
      float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      float ribbon(vec2 uv,float off,float w,float ph){float y=.55+.20*sin(uv.x*2.15+ph)+.045*sin(uv.x*7.-ph*.7);float d=abs(uv.y-y-off);return exp(-(d*d)/w);}
      void main(){vec2 uv=gl_FragCoord.xy/res;float t=time*.22;
        float r1=ribbon(uv,.03,.0065,t+.9),r2=ribbon(uv,-.23,.0085,t+3.25),r3=ribbon(uv,.25,.014,t+1.85);
        vec3 col=vec3(1.,.62,.74)*r1+vec3(1.,.8,.6)*r2*.7+vec3(.9,.6,.9)*r3*.5;
        vec2 g=fract(gl_FragCoord.xy/cell)-.5;float d=smoothstep(.3,.1,length(g))*(.5+.5*hash(floor(gl_FragCoord.xy/cell)));
        float a=clamp((r1*1.1+r2+r3*.5)*1.5*d,0.,1.);
        gl_FragColor=vec4(mix(vec3(.14,.09,.12),col,a),1.);}`;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; };
    const v = sh(gl.VERTEX_SHADER, vs), f = sh(gl.FRAGMENT_SHADER, fs);
    if (!v || !f) return;
    const prog = gl.createProgram(); gl.attachShader(prog, v); gl.attachShader(prog, f); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const uRes = gl.getUniformLocation(prog, 'res'), uTime = gl.getUniformLocation(prog, 'time'), uCell = gl.getUniformLocation(prog, 'cell');
    const scale = Math.min(devicePixelRatio || 1, dprCap) * .6;
    const size = () => { const r = canvas.getBoundingClientRect(); canvas.width = Math.max(1, r.width * scale | 0); canvas.height = Math.max(1, r.height * scale | 0); gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(uRes, canvas.width, canvas.height); gl.uniform1f(uCell, Math.max(4, 7 * scale)); };
    new ResizeObserver(size).observe(canvas); size();
    loop(canvas, t => { gl.uniform1f(uTime, t); gl.drawArrays(gl.TRIANGLES, 0, 3); }, 30).kick();
    canvas.classList.add('on');
  }

  /* ---------- 3D featured ring (CSS 3D, so it adds no second WebGL context) ---------- */
  function ring(){
    const spot = document.getElementById('spot'), S = window.hubSpot;
    if (!spot || !S || spot.classList.contains('is3d')) return;

    const list = S.list, n = list.length;
    const host = document.createElement('div');
    host.className = 'ring'; host.setAttribute('role', 'button'); host.tabIndex = 0;
    host.setAttribute('aria-label', 'Featured games. Swipe, drag or use the arrow keys to browse, Enter for details.');
    const car = document.createElement('div'); car.className = 'car';
    // one pane per game, laid out as a cover flow: the current game in front, its neighbours angled behind
    const panes = list.map(g => {
      const img = document.createElement('img'); img.className = 'pane'; img.alt = ''; img.draggable = false;
      img.src = g.image; img.decoding = 'async'; car.append(img); return img;
    });
    const nav = d => { const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'ring-nav ' + (d < 0 ? 'prev' : 'next');
      btn.setAttribute('aria-label', d < 0 ? 'Previous featured game' : 'Next featured game'); btn.textContent = d < 0 ? '\u2039' : '\u203A';
      btn.addEventListener('pointerdown', e => e.stopPropagation());
      btn.addEventListener('click', e => { e.stopPropagation(); e.preventDefault(); goTo(Math.round(target) + d); });
      return btn; };
    host.append(car, nav(-1), nav(1)); spot.prepend(host); spot.classList.add('is3d');

    // pos is a continuous index: 0 = first game in front, 1 = second, and so on (wraps around)
    let pos = S.index, target = S.index, dragging = false, moved = 0, startX = 0, startPos = 0, lastX = 0, lastT = 0, vel = 0, pw = 300, tilt = 0, tiltT = 0;
    const wrap = i => ((i % n) + n) % n;
    let lastGame = S.index;
    const goTo = t => {
      target = t; const g = wrap(Math.round(t)); host.dataset.open = list[g].id;
      if (g !== lastGame) { lastGame = g; S.go(g); }
      l.kick();
    };
    host.dataset.open = list[S.index].id;

    const size = () => { const w = host.clientWidth; pw = w * (w < 500 ? .74 : .56); host.style.setProperty('--pw', pw + 'px'); draw(); };
    function draw(time){
      if (!dragging) { pos += (target - pos) * (reduce ? 1 : .16); if (Math.abs(target - pos) < 1e-3) pos = target; }
      tilt += (tiltT - tilt) * .08;
      const bob = reduce ? 0 : Math.sin((time || 0) * .9) * 3;
      const gap = pw * (host.clientWidth < 500 ? .42 : .72);
      panes.forEach((p, i) => {
        let o = i - pos; o = ((o % n) + n * 1.5) % n - n / 2;   // shortest way round, so it loops
        if (n === 2 && o === -1) o = 1;
        const ao = Math.abs(o);
        if (ao > 1.6) { p.style.visibility = 'hidden'; return; }
        p.style.visibility = '';
        p.style.zIndex = String(100 - Math.round(ao * 20));
        const sgn = Math.sign(o), k = Math.min(ao, 1);
        const x = o * gap, z = -Math.min(ao, 1.5) * 220, ry = -sgn * k * 38;
        p.style.transform = `translate(-50%,-50%) perspective(1300px) rotateX(${(-3 + tilt).toFixed(2)}deg) translate3d(${x.toFixed(1)}px,${bob.toFixed(1)}px,${z.toFixed(1)}px) rotateY(${ry.toFixed(2)}deg)`;
        p.style.opacity = Math.max(0, 1 - Math.max(0, ao - .6) * 1).toFixed(3);
        p.style.filter = ao < .05 ? '' : `brightness(${(1 - .4 * k).toFixed(2)})`;
      });
    }
    new ResizeObserver(size).observe(host);
    const l = loop(host, draw, coarse ? 45 : 60);
    spot.addEventListener('spot:change', e => {
      lastGame = e.detail.index; host.dataset.open = e.detail.id;
      if (dragging) return;
      const cur = Math.round(target); let d = e.detail.index - wrap(cur);
      if (d > n / 2) d -= n; if (d < -n / 2) d += n;
      target = cur + d; l.kick();
    });

    host.addEventListener('pointerdown', e => {
      if (e.button) return;
      dragging = true; moved = 0; startX = lastX = e.clientX; startPos = pos; lastT = performance.now(); vel = 0;
      host.setPointerCapture(e.pointerId); host.classList.add('drag'); S.pause();
    });
    host.addEventListener('pointermove', e => {
      if (!coarse && !dragging) { const r = host.getBoundingClientRect(); tiltT = ((e.clientY - r.top) / r.height - .5) * -6; }
      if (!dragging) return;
      const now = performance.now();
      moved = Math.max(moved, Math.abs(e.clientX - startX));
      vel = (e.clientX - lastX) / Math.max(1, now - lastT); lastX = e.clientX; lastT = now;
      pos = startPos - (e.clientX - startX) / (pw * .9); target = pos; l.kick();
    });
    const end = () => {
      if (!dragging) return;
      dragging = false; host.classList.remove('drag');
      let t = Math.round(pos - vel * 0.25);               // a quick flick moves on one game
      t = Math.max(Math.round(startPos) - 1, Math.min(Math.round(startPos) + 1, t)); // never more than one per swipe
      goTo(t); S.resume();
    };
    host.addEventListener('pointerup', end); host.addEventListener('pointercancel', end);
    host.addEventListener('pointerleave', () => { tiltT = 0; });
    host.addEventListener('click', e => { if (moved > 6) { e.stopPropagation(); e.preventDefault(); } }, true);
    // sideways trackpad swipes (and shift + mouse wheel) step one game at a time
    let wheelAcc = 0, wheelLock = 0;
    host.addEventListener('wheel', e => {
      const dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : (e.shiftKey ? e.deltaY : 0);
      if (!dx) return;
      e.preventDefault();
      const now = performance.now(); if (now < wheelLock) return;
      wheelAcc += dx;
      if (Math.abs(wheelAcc) > 40) { goTo(Math.round(target) + Math.sign(wheelAcc)); wheelAcc = 0; wheelLock = now + 450; }
    }, { passive: false });
    host.addEventListener('keydown', e => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); goTo(Math.round(target) + (e.key === 'ArrowRight' ? 1 : -1)); }
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); host.click(); }
    });
  }

  /* ---------- Card spotlight + tilt (mouse and trackpad only) ---------- */
  function cards(){
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const grid = document.getElementById('grid');
    let cur = null;
    grid.addEventListener('pointermove', e => {
      const c = e.target.closest('.card');
      if (cur && cur !== c) { cur.style.transform = ''; cur.classList.remove('tilt'); }
      cur = c; if (!c) return;
      const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      c.style.setProperty('--mx', x * 100 + '%'); c.style.setProperty('--my', y * 100 + '%');
      if (reduce || grid.classList.contains('list')) return;
      c.classList.add('tilt');
      c.style.transform = `perspective(900px) translateY(-4px) rotateX(${(.5 - y) * 5}deg) rotateY(${(x - .5) * 6}deg)`;
    });
    grid.addEventListener('pointerleave', () => { if (cur) { cur.style.transform = ''; cur.classList.remove('tilt'); cur = null; } });
  }

  /* ---------- Petal backdrop and scroll-in tiles ---------- */
  function glass(){
    const bg = document.getElementById('petalbg');
    if (bg && !reduce) {
      const n = coarse ? 10 : 18;
      bg.innerHTML = Array.from({ length: n }, () => `<i style="left:${rr(-10, 100).toFixed(1)}%;--dx:${rr(40, 220).toFixed(0)}px;animation-duration:${rr(14, 26).toFixed(1)}s;animation-delay:-${rr(0, 26).toFixed(1)}s;scale:${rr(.6, 1.3).toFixed(2)}"></i>`).join('');
    }
    const grid = document.getElementById('grid');
    if (!grid || reduce || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.style.transitionDelay = ((e.target.dataset.k | 0) % 4 * 70) + 'ms'; e.target.classList.add('in'); io.unobserve(e.target); }
    }), { rootMargin: '0px 0px -8% 0px' });
    const watch = () => {
      grid.querySelectorAll('.card:not(.in)').forEach((c, k) => {
        const r = c.getBoundingClientRect();
        if (r.top < innerHeight * .95) { c.classList.add('in'); return; }   // already on screen: show as is
        c.dataset.k = k; io.observe(c);
      });
    };
    grid.classList.add('reveal');
    new MutationObserver(watch).observe(grid, { childList: true });
    watch();
  }

  const start = () => {
    let ok = false;
    try { ok = sakura(); } catch (e) { console.warn('sakura off', e); }
    if (!ok) try { heroField(); } catch (e) { console.warn('hero field off', e); }
    try { cards(); } catch (e) { console.warn('card fx off', e); }
    try { glass(); } catch (e) { console.warn('glass off', e); }
    const tryRing = () => { try { ring(); } catch (e) { console.warn('3D ring off', e); } };
    if (window.hubSpot) tryRing(); else document.addEventListener('hub:spot', tryRing, { once: true });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
