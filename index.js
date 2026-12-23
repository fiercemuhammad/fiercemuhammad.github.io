'use strict';
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const reduce = matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- Navigation ---------- */
(() => {
  const nav = $('#nav'), btn = $('.menu');
  const set = open => { nav.classList.toggle('open', open); btn.setAttribute('aria-expanded', open); btn.textContent = open ? 'Close' : 'Menu'; };
  btn.addEventListener('click', () => set(!nav.classList.contains('open')));
  nav.addEventListener('click', e => { if (e.target.closest('a')) set(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { set(false); btn.focus(); } });
  const links = new Map($$('.nav a').map(a => [a.hash.slice(1), a]));
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    links.forEach(l => l.removeAttribute('aria-current'));
    const l = links.get(e.target.id); if (l) l.setAttribute('aria-current', 'true');
  }), { rootMargin: '-45% 0px -50% 0px' });
  $$('main section[id]').forEach(s => io.observe(s));
})();

/* SKY-START */
function buildSky(w, h, dpr, small, mk) {
  const R = (a, b) => a + Math.random() * (b - a), th = Math.round(h * 1.5), TAU = Math.PI * 2, tints = ['255,255,255', '255,232,205', '190,212,255'];
  const layer = (n, rmin, rmax, amin, amax, glow, k, ntw) => {
    const c = mk(Math.round((w + 80) * dpr), Math.round(th * dpr)), g = c.getContext('2d'), tw = []; g.scale(dpr, dpr);
    for (let i = 0; i < n + ntw; i++) {
      const x = R(0, w + 80), y = R(0, th), r = R(rmin, rmax), a = R(amin, amax), t = tints[(Math.random() * 3) | 0];
      if (i >= n) { tw.push({ x, y, r: r * 1.2, t, ph: R(0, TAU), sp: R(.7, 2.4) }); continue; }
      if (glow) { const gr = g.createRadialGradient(x, y, 0, x, y, r * 5); gr.addColorStop(0, 'rgba(' + t + ',' + a * .45 + ')'); gr.addColorStop(1, 'rgba(' + t + ',0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r * 5, 0, TAU); g.fill(); }
      g.fillStyle = 'rgba(' + t + ',' + a + ')'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    }
    return { c, k, tw };
  };
  return { th, layers: [layer(small ? 380 : 900, .45, .95, .4, .85, false, .04, 24), layer(small ? 150 : 380, .75, 1.35, .6, 1, false, .09, 40), layer(small ? 36 : 90, 1.3, 2.3, .85, 1, true, .17, 30)] };
}
function drawSky(ctx, sky, w, h, dpr, sy, px, t, still) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
  const th = sky.th;
  for (const l of sky.layers) {
    const dx = -40 - px * l.k * 140, dy = -((sy * l.k) % th);
    ctx.drawImage(l.c, dx, dy, w + 80, th); ctx.drawImage(l.c, dx, dy + th, w + 80, th);
    for (const s of l.tw) {
      const y = (((s.y + dy) % th) + th) % th; if (y > h + 4) continue;
      const a = still ? .75 : .2 + .8 * (.5 + .5 * Math.sin(t * s.sp + s.ph));
      ctx.fillStyle = 'rgba(' + s.t + ',' + a + ')'; ctx.beginPath(); ctx.arc(s.x + dx, y, s.r, 0, Math.PI * 2); ctx.fill();
    }
  }
}
/* SKY-END */

(() => {
  const cv = $('#sky'); if (!cv) return;
  const ctx = cv.getContext('2d'), small = innerWidth < 760, dpr = Math.min(devicePixelRatio || 1, small ? 1.5 : 1.75);
  let w = 0, h = 0, sky, raf = 0, last = 0, px = 0, tx = 0;
  const build = () => { w = innerWidth; h = innerHeight; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); sky = buildSky(w, h, dpr, small, (a, b) => { const c = document.createElement('canvas'); c.width = a; c.height = b; return c; }); };
  const still = () => drawSky(ctx, sky, w, h, dpr, scrollY, 0, 0, true);
  const frame = now => {
    raf = requestAnimationFrame(frame);
    if (small && now - last < 33) return; const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
    px += (tx - px) * (1 - Math.exp(-dt * 3)); drawSky(ctx, sky, w, h, dpr, scrollY, px, now / 1000, false);
  };
  const start = () => { cancelAnimationFrame(raf); if (reduce.matches) still(); else raf = requestAnimationFrame(frame); };
  addEventListener('scroll', () => { if (reduce.matches) still(); }, { passive: true });
  addEventListener('pointermove', e => { if (e.pointerType !== 'touch') tx = e.clientX / innerWidth * 2 - 1; }, { passive: true });
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (innerWidth !== w || Math.abs(innerHeight - h) > 150) { build(); start(); } }, 200); });
  reduce.addEventListener('change', start);
  addEventListener('pagehide', () => cancelAnimationFrame(raf));
  build(); start();
})();

/* ---------- Moon: real glTF model ("Moon" by JanesBT, CC BY 4.0), driven by scroll ---------- */
(() => {
  const canvas = $('#moon'), root = document.documentElement;
  const fail = () => root.classList.add('no-gl');
  if (!canvas || !window.THREE || !THREE.GLTFLoader || !window.MOON_GLB) return fail();
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch (e) { return fail(); }
  if (!renderer.getContext()) return fail();

  const small = innerWidth < 760;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.5 : 2));
  renderer.outputEncoding = THREE.sRGBEncoding;
  const scene = new THREE.Scene(), Z = 10, FOV = 30;
  const camera = new THREE.PerspectiveCamera(FOV, 1, .1, 50); camera.position.z = Z;
  const sun = new THREE.DirectionalLight(0xfff3e2, 2.9); scene.add(sun, new THREE.AmbientLight(0x8fa0b8, .12));
  const moon = new THREE.Group(); scene.add(moon); // holder: screen position, size and rotation
  const mats = [];
  // faint cool rim on the lit limb
  const rim = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(.55, .68, .9) * pow(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 4.) * .05;'); };

  // Keyframes per section: [screenX, screenY, diameter, rotY, rotX, lightAngle(deg), opacity]
  const KD = [[.46, -.08, .78, 0, .15, 58, 1], [-.56, -.04, .78, 1.6, .1, 74, 1], [.56, -.05, .72, 3.2, -.12, 88, 1], [-.84, 0, .2, 4.4, .2, 66, 1], [-.84, .2, .24, 5, .15, 100, 1], [.72, -.38, 1.2, 6, .25, 128, 1]];
  const KM = [[.3, .5, .78, 0, .15, 58, .55], [-.3, .1, 1, 1.6, .1, 74, .22], [.3, -.1, .95, 3.2, -.12, 88, .22], [.5, .8, .5, 4.4, .2, 66, .22], [-.5, .8, .5, 5, .15, 100, .22], [0, -.6, 1.5, 6, .25, 128, .4]];
  const sections = $$('main section[id]');
  const ptr = { x: 0, y: 0, sx: 0, sy: 0 };
  addEventListener('pointermove', e => { if (e.pointerType === 'touch' || reduce.matches) return; ptr.x = e.clientX / innerWidth * 2 - 1; ptr.y = e.clientY / innerHeight * 2 - 1; }, { passive: true });
  document.addEventListener('pointerleave', () => { ptr.x = ptr.y = 0; });
  let spans = [], vh = innerHeight;
  const cur = KD[0].slice(); let spin = 0, last = 0, raf = 0, ready = false, dirty = true;

  // Each section holds the Moon's pose from when its top arrives until just before its end,
  // so tall sections never have the Moon still travelling across their content.
  const measure = () => {
    vh = innerHeight; const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    spans = sections.map(s => { const half = Math.min(s.offsetHeight / 2, vh * .35); return [s.offsetTop + half, s.offsetTop + s.offsetHeight - half]; }); dirty = true;
  };
  const target = () => {
    const K = camera.aspect < .9 || innerWidth <= 860 ? KM : KD, p = scrollY + vh / 2, n = spans.length;
    if (p <= spans[0][0]) return K[0];
    if (p >= spans[n - 1][0]) return K[n - 1];
    for (let i = 0; i < n - 1; i++) {
      const e = spans[i][1], s = spans[i + 1][0];
      if (p <= e) return K[i];
      if (p < s) { const t = (p - e) / (s - e), k = t * t * (3 - 2 * t); return K[i].map((v, q) => v + (K[i + 1][q] - v) * k); }
    }
    return K[n - 1];
  };
  const render = () => {
    const visH = 2 * Z * Math.tan(FOV * Math.PI / 360), visW = visH * camera.aspect;
    moon.scale.setScalar(cur[2] * Math.min(visH, visW) / 2);
    moon.position.set(cur[0] * visW / 2 + ptr.sx * visW * .02, cur[1] * visH / 2 - ptr.sy * visH * .02, 0);
    moon.rotation.set(cur[4] + ptr.sy * .4, cur[3] + spin + ptr.sx * .6 - Math.PI / 2, 0);
    const a = (cur[5] + ptr.sx * 22) * Math.PI / 180; sun.position.set(-Math.sin(a) * 10, 2.5 - ptr.sy * 5, Math.cos(a) * 10);
    for (const m of mats) m.opacity = cur[6];
    renderer.render(scene, camera);
  };
  const frame = now => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
    const t = target(), k = 1 - Math.exp(-dt * 4.5);
    for (let i = 0; i < cur.length; i++) cur[i] += (t[i] - cur[i]) * k;
    const pk = 1 - Math.exp(-dt * 3); ptr.sx += (ptr.x - ptr.sx) * pk; ptr.sy += (ptr.y - ptr.sy) * pk;
    spin += dt * .09; render(); // continuous rotation, independent of the cursor
  };
  const once = () => { if (dirty && reduce.matches) { const t = target(); t.forEach((v, i) => cur[i] = v); dirty = false; render(); } };
  const start = () => { cancelAnimationFrame(raf); if (reduce.matches) once(); else raf = requestAnimationFrame(frame); };

  addEventListener('scroll', () => { dirty = true; once(); }, { passive: true });
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { measure(); once(); }, 120); });
  reduce.addEventListener('change', start);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); cancelAnimationFrame(raf); fail(); });
  addEventListener('pagehide', () => {
    cancelAnimationFrame(raf);
    moon.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });
    renderer.dispose();
  });

  measure(); cur.splice(0, cur.length, ...target());
  const bin = Uint8Array.from(atob(window.MOON_GLB || ''), ch => ch.charCodeAt(0)).buffer;
  new THREE.GLTFLoader().parse(bin, '', g => {
    const m = g.scene; m.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(m), c = box.getCenter(new THREE.Vector3()), d = box.getSize(new THREE.Vector3());
    m.position.sub(c); const inner = new THREE.Group(); inner.add(m); inner.scale.setScalar(2 / Math.max(d.x, d.y, d.z)); moon.add(inner);
    const maxA = renderer.capabilities.getMaxAnisotropy();
    m.traverse(o => {
      if (!o.isMesh) return; o.frustumCulled = false;
      const mt = o.material; mt.metalness = 0; mt.roughness = 1; mt.side = THREE.FrontSide; mt.transparent = true; mt.onBeforeCompile = rim;
      if (mt.map) mt.map.anisotropy = Math.min(8, maxA); mt.needsUpdate = true; mats.push(mt);
    });
    ready = true; dirty = true; canvas.classList.add('ready'); start(); once();
  }, err => { console.warn('Moon model failed to load:', err); fail(); });
})();
