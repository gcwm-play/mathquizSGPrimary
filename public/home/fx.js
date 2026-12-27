/*
 * GCWM Play hub effects: the animated hero field, the 3D featured ring and card spotlights.
 * Everything here is optional. If WebGL or three.js is missing, the page keeps its plain carousel.
 *
 * The hero field adapts ThreeUI's "Ribbon Field" shader, and the ring adapts its "Gallery" cylinder.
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
    return { kick(){ if (reduce) draw(performance.now() / 1000); } };
  }

  /* ---------- Hero field (raw WebGL, rendered at reduced resolution) ---------- */
  function heroField(){
    const canvas = document.getElementById('stageBg');
    if (!canvas) return;
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
    if (!gl) return;
    const vs = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
    const fs = `precision mediump float;
      uniform vec2 res; uniform float time; uniform vec2 ptr; uniform float cell; uniform float tall;
      float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      float ribbon(vec2 uv,float off,float w,float ph){
        float y=.55+.20*sin(uv.x*2.15+ph)+.045*sin(uv.x*7.-ph*.7);
        float d=abs(uv.y-y-off);return exp(-(d*d)/w);}
      void main(){
        vec2 uv=gl_FragCoord.xy/res;
        float t=time*.22, drift=(ptr.x-.5)*.08;
        float r1=ribbon(vec2(uv.x+drift,uv.y),.03,.0065,t+.9);
        float r2=ribbon(vec2(uv.x-drift*.7,uv.y),-.23,.0085,t+3.25);
        float r3=ribbon(vec2(uv.x+drift*.4,uv.y),.25,.014,t+1.85);
        vec3 blue=vec3(.30,.40,1.), violet=vec3(.62,.42,1.), sun=vec3(1.,.78,.32), coral=vec3(1.,.48,.38);
        vec3 col=blue*r1*1.05+violet*r3*.55+sun*r2*.70+coral*(r2+r3)*.22;
        float glow=r1*1.14+r2*1.05+r3*.48;
        float bloom=exp(-pow(distance(uv,vec2(.74+(ptr.x-.5)*.05,.42+.035*sin(t))),2.)/.05);
        col+=vec3(.45,.55,1.)*bloom*.30;
        vec2 g=fract(gl_FragCoord.xy/cell)-.5;
        float dotS=smoothstep(.30,.10,length(g));
        float n=hash(floor(gl_FragCoord.xy/cell));
        float scan=.72+.28*sin((uv.x+uv.y)*38.+time*1.3);
        float a=clamp((glow*1.55+bloom*.5)*dotS*(.48+.52*n)*scan,0.,1.);
        a*=mix(smoothstep(.0,.55,uv.x)*.9+.1, 1.-smoothstep(.42,.62,uv.y)*.88, tall);
        vec3 base=vec3(.020,.027,.058)+vec3(.03,.035,.08)*(1.-uv.y);
        gl_FragColor=vec4(mix(base,col,clamp(a*1.5,0.,1.)),1.);
      }`;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; };
    const v = sh(gl.VERTEX_SHADER, vs), f = sh(gl.FRAGMENT_SHADER, fs);
    if (!v || !f) return;
    const prog = gl.createProgram(); gl.attachShader(prog, v); gl.attachShader(prog, f); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = n => gl.getUniformLocation(prog, n);
    const uRes = U('res'), uTime = U('time'), uPtr = U('ptr'), uCell = U('cell'), uTall = U('tall');
    const ptr = { x: .5, y: .5, tx: .5, ty: .5 };
    const scale = Math.min(devicePixelRatio || 1, dprCap) * (coarse ? .6 : .75);
    const size = () => {
      const r = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.round(r.width * scale)); canvas.height = Math.max(1, Math.round(r.height * scale));
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uRes, canvas.width, canvas.height); gl.uniform1f(uCell, Math.max(4, 7 * scale)); gl.uniform1f(uTall, r.width < 880 ? 1 : 0);
    };
    new ResizeObserver(size).observe(canvas); size();
    if (!coarse) addEventListener('pointermove', e => { ptr.tx = e.clientX / innerWidth; ptr.ty = e.clientY / innerHeight; }, { passive: true });
    const l = loop(canvas, t => {
      ptr.x += (ptr.tx - ptr.x) * .05;
      gl.uniform1f(uTime, t); gl.uniform2f(uPtr, ptr.x, ptr.y);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }, coarse ? 30 : 60);
    canvas.classList.add('on');
    l.kick();
  }

  /* ---------- 3D featured ring (three.js) ---------- */
  function ring(){
    const spot = document.getElementById('spot'), S = window.hubSpot, THREE = window.THREE;
    if (!spot || !S || !THREE || spot.classList.contains('is3d')) return;
    const probe = document.createElement('canvas');
    if (!(probe.getContext('webgl') || probe.getContext('experimental-webgl'))) return;

    const host = document.createElement('div');
    host.className = 'ring'; host.setAttribute('role', 'button'); host.tabIndex = 0;
    host.setAttribute('aria-label', 'Featured games in 3D. Drag or use the arrow keys to turn, Enter for details.');
    const canvas = document.createElement('canvas'); host.append(canvas);
    spot.prepend(host); spot.classList.add('is3d');

    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !coarse, powerPreference: coarse ? 'low-power' : 'default' });
    renderer.setClearColor(0, 0);
    renderer.outputEncoding = THREE.sRGBEncoding;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, .1, 100);
    camera.position.set(0, 1.1, 15.5); camera.lookAt(0, 0, 0);

    const list = S.list, n = list.length;
    const count = Math.max(6, n * Math.ceil(6 / n));   // repeat featured games so the ring looks full
    const step = Math.PI * 2 / count, R = 6.2, arc = step * .82, H = (R * arc) / 1.6;
    const geo = new THREE.CylinderGeometry(R, R, H, 32, 1, true, -arc / 2, arc);
    const loader = new THREE.TextureLoader();
    const tex = list.map(p => {
      const t = loader.load(p.image, () => draw());
      t.encoding = THREE.sRGBEncoding; t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      return t;
    });
    const group = new THREE.Group(); scene.add(group);
    const mats = [];
    for (let i = 0; i < count; i++) {
      const m = new THREE.MeshBasicMaterial({ map: tex[i % n], side: THREE.FrontSide, transparent: true, opacity: 1, toneMapped: false });
      const back = new THREE.MeshBasicMaterial({ color: 0x1a2240, side: THREE.BackSide, transparent: true, opacity: .55 });
      const mesh = new THREE.Mesh(geo, m); mesh.add(new THREE.Mesh(geo, back));
      mesh.rotation.y = i * step;
      group.add(mesh); mats.push(m);
    }
    group.rotation.x = .06;

    let angle = 0, target = 0, vel = 0, dragging = false, moved = 0, lastX = 0, lastT = 0, tiltX = 0, tiltTX = 0;
    const frontSlot = a => Math.round(-a / step);
    const slotToGame = s => ((s % count) + count) % count % n;
    const nearestSlotFor = (g, from) => { let best = null; for (let s = -count * 2; s <= count * 2; s++) if (slotToGame(s) === g && (best === null || Math.abs(s - from) < Math.abs(best - from))) best = s; return best; };
    let lastGame = S.index;
    const settle = () => {
      const s = frontSlot(target); target = -s * step;
      const g = slotToGame(s); host.dataset.open = list[g].id;
      if (g !== lastGame) { lastGame = g; S.go(g); }
    };
    host.dataset.open = list[S.index].id;
    spot.addEventListener('spot:change', e => {
      lastGame = e.detail.index; host.dataset.open = e.detail.id;
      if (dragging) return;
      const s = nearestSlotFor(e.detail.index, frontSlot(target));
      if (s !== null) target = -s * step;
      l.kick();
    });

    function draw(time){
      if (!dragging) { angle += (target - angle) * (reduce ? 1 : .085); if (Math.abs(target - angle) < 1e-4) angle = target; }
      tiltX += (tiltTX - tiltX) * .06;
      group.rotation.y = angle;
      group.rotation.x = .06 + tiltX;
      group.position.y = reduce ? 0 : Math.sin((time || 0) * .9) * .12;
      // fade panels toward the back so the front game reads clearly
      group.children.forEach((m, i) => {
        const a = ((i * step + angle) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
        const front = Math.cos(a);
        mats[i].opacity = .22 + .78 * Math.max(0, front) ** 1.6;
        const sc = 1 + Math.max(0, front) ** 6 * .06; m.scale.set(sc, sc, sc);
      });
      renderer.render(scene, camera);
    }
    const size = () => {
      const r = canvas.getBoundingClientRect();
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, dprCap));
      renderer.setSize(Math.max(1, r.width), Math.max(1, r.height), false);
      camera.aspect = r.width / Math.max(1, r.height);
      // keep the front panel's width stable on narrow screens
      camera.fov = camera.aspect < 1.2 ? 30 * 1.2 / camera.aspect * .82 : 30;
      camera.updateProjectionMatrix(); draw();
    };
    new ResizeObserver(size).observe(host);
    const l = loop(host, draw, coarse ? 45 : 60);

    // Drag to turn, tap to open details (the page's click handler reads data-open)
    host.addEventListener('pointerdown', e => {
      dragging = true; moved = 0; lastX = e.clientX; lastT = performance.now(); vel = 0;
      host.setPointerCapture(e.pointerId); host.classList.add('drag'); S.pause();
    });
    host.addEventListener('pointermove', e => {
      if (!coarse && !dragging) { const r = host.getBoundingClientRect(); tiltTX = ((e.clientY - r.top) / r.height - .5) * .12; }
      if (!dragging) return;
      const dx = e.clientX - lastX, now = performance.now();
      moved += Math.abs(dx); lastX = e.clientX;
      const d = dx / host.clientWidth * 2.6;
      angle += d; target = angle; vel = d / Math.max(1, now - lastT) * 16; lastT = now;
      l.kick();
    });
    const end = () => {
      if (!dragging) return;
      dragging = false; host.classList.remove('drag');
      target = angle + vel * 6;
      settle(); S.resume();
    };
    host.addEventListener('pointerup', end); host.addEventListener('pointercancel', end);
    host.addEventListener('pointerleave', () => { tiltTX = 0; });
    host.addEventListener('click', e => { if (moved > 6) { e.stopPropagation(); e.preventDefault(); } }, true);
    host.addEventListener('keydown', e => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); S.go(S.index + (e.key === 'ArrowRight' ? 1 : -1)); }
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); host.click(); }
    });
    // touch: a vertical swipe still scrolls the page (touch-action: pan-y)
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

  const start = () => {
    try { heroField(); } catch (e) { console.warn('hero field off', e); }
    try { cards(); } catch (e) { console.warn('card fx off', e); }
    const tryRing = () => { try { ring(); } catch (e) { console.warn('3D ring off', e); } };
    if (window.hubSpot) tryRing(); else document.addEventListener('hub:spot', tryRing, { once: true });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
