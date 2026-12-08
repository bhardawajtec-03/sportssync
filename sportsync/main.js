import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createStudioSession, fetchMaterials, fetchPricing, signIn } from './api.js';

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas = document.getElementById('gl-canvas');
const domStage = document.getElementById('dom-stage');
const navOverlay = document.getElementById('nav-overlay');
const panelOverlay = document.getElementById('panel-overlay');
const paperView = document.getElementById('paper-view');
const staticFallback = document.getElementById('static-fallback');

const modal = document.getElementById('backend-modal');
const modalHeading = document.getElementById('modal-heading');
const modalBody = document.getElementById('modal-body');
const modalClose = document.getElementById('modal-close');

function openModal(type) {
  modal.hidden = false;
  if (type === 'signin') {
    modalHeading.textContent = 'Sign in to Facet';
    modalBody.innerHTML = `
      <form id="facet-signin-form">
        <div class="form-group">
          <label for="signin-email">Email</label>
          <input id="signin-email" type="email" class="form-input" placeholder="you@studio.dev" required />
        </div>
        <div class="form-group">
          <label for="signin-password">Password</label>
          <input id="signin-password" type="password" class="form-input" required />
        </div>
        <button type="submit" class="form-submit">Sign in</button>
        <div id="modal-api-status" class="api-status" hidden></div>
      </form>
    `;
    document.getElementById('facet-signin-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const status = document.getElementById('modal-api-status');
      status.hidden = false;
      status.textContent = 'Connecting...';
      const res = await signIn(
        document.getElementById('signin-email').value,
        document.getElementById('signin-password').value
      );
      status.textContent = res.success ? 'Signed in.' : res.error;
    });
  } else {
    const titles = { studio: 'Facet Studio', materials: 'Material Library', pricing: 'Pricing' };
    modalHeading.textContent = titles[type] || 'Facet';
    modalBody.innerHTML = `<div class="api-status">Loading ${type} from backend...</div>`;
    const loader =
      type === 'materials' ? fetchMaterials : type === 'pricing' ? fetchPricing : createStudioSession;
    loader().then((res) => {
      modalBody.innerHTML = `<div class="api-status">${
        res.success ? JSON.stringify(res.data, null, 2) : res.error
      }</div>`;
    });
  }
}

modalClose.addEventListener('click', () => {
  modal.hidden = true;
});
modal.addEventListener('mousedown', (e) => {
  if (e.target === modal) modal.hidden = true;
});
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !modal.hidden) modal.hidden = true;
});

document.querySelectorAll('[data-panel]').forEach((el) => {
  el.addEventListener('click', () => openModal(el.dataset.panel));
});

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch {
    return false;
  }
}

if (reducedMotion || !hasWebGL()) {
  canvas.style.display = 'none';
  domStage.style.display = 'none';
  staticFallback.hidden = false;
  document.getElementById('btn-read-paper-static')?.addEventListener('click', () => {
    staticFallback.hidden = true;
    paperView.classList.add('active');
    paperView.setAttribute('aria-hidden', 'false');
  });
  document.getElementById('btn-back-sliver')?.addEventListener('click', () => {
    paperView.classList.remove('active');
    paperView.setAttribute('aria-hidden', 'true');
    staticFallback.hidden = false;
  });
} else {
  initWebGLHero();
}

function initWebGLHero() {
  let W = window.innerWidth;
  let H = window.innerHeight;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(W, H);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050507);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.42;

  const keyLight = new THREE.DirectionalLight(0xeef5ff, 1.85);
  keyLight.position.set(-W * 0.45, H * 0.6, 700);
  scene.add(keyLight);

  const FOV = 30;
  const camera = new THREE.PerspectiveCamera(FOV, W / H, 10, 12000);
  const updateCamera = () => {
    W = window.innerWidth;
    H = window.innerHeight;
    camera.aspect = W / H;
    camera.position.set(0, 0, (H / 2) / Math.tan((FOV * Math.PI) / 360));
    camera.updateProjectionMatrix();
    renderer.setSize(W, H);
  };
  updateCamera();

  // Layout metrics
  function getLayout() {
    const isPhone = W < 640;
    const mx = isPhone ? 16 : W * 0.055;
    const my = isPhone ? 16 : H * 0.085;
    const blockW = W - mx * 2;
    const blockH = H - my * 2;
    const navH = blockH * 0.108;
    const gap = 14;
    const panelH = blockH - navH - gap;
    const S = blockW / 1730;
    const navCenterY = blockH / 2 - navH / 2;
    const panelCenterY = navCenterY - navH / 2 - gap - panelH / 2;
    return { blockW, blockH, navH, gap, panelH, S, navCenterY, panelCenterY };
  }

  let layout = getLayout();

  // Shader uniforms for cursor glow
  const glowUniforms = {
    uPointerWorld: { value: new THREE.Vector3(0, 0, 0) },
    uPointerAlpha: { value: 0 },
    uScale: { value: layout.S },
  };

  function createGlassMaterial({ iridescence = 0.55, withGlow = true } = {}) {
    const mat = new THREE.MeshPhysicalMaterial({
      color: 0x17171b,
      roughness: 0.36,
      metalness: 0.04,
      clearcoat: 0.7,
      clearcoatRoughness: 0.12,
      specularIntensity: 0.7,
      iridescence,
      iridescenceIOR: 1.3,
      iridescenceThicknessRange: [250, 650],
      envMapIntensity: 1.0,
    });

    if (withGlow) {
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uPointerWorld = glowUniforms.uPointerWorld;
        shader.uniforms.uPointerAlpha = glowUniforms.uPointerAlpha;
        shader.uniforms.uScale = glowUniforms.uScale;
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vWorldPos;')
          .replace(
            '#include <worldpos_vertex>',
            '#include <worldpos_vertex>\nvWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;'
          );
        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            '#include <common>\nvarying vec3 vWorldPos;\nuniform vec3 uPointerWorld;\nuniform float uPointerAlpha;\nuniform float uScale;'
          )
          .replace(
            '#include <emissivemap_fragment>',
            `#include <emissivemap_fragment>
             float dCursor = distance(vWorldPos.xy, uPointerWorld.xy);
             float glowTerm = exp(-1.6 * pow(dCursor / max(300.0 * uScale, 1.0), 2.0));
             totalEmissiveRadiance += vec3(0.42, 0.37, 0.62) * 0.16 * glowTerm * uPointerAlpha;`
          );
      };
    }
    return mat;
  }

  // Rounded polygon helper (inward offset + rounded corners)
  function insetPolygon(pts, inset) {
    const n = pts.length;
    const out = [];
    for (let i = 0; i < n; i += 1) {
      const p0 = pts[(i - 1 + n) % n];
      const p1 = pts[i];
      const p2 = pts[(i + 1) % n];
      const v1 = new THREE.Vector2(p1.x - p0.x, p1.y - p0.y).normalize();
      const v2 = new THREE.Vector2(p2.x - p1.x, p2.y - p1.y).normalize();
      // Left-hand normal for CCW polygon in XY (y up)
      const n1 = new THREE.Vector2(-v1.y, v1.x);
      const n2 = new THREE.Vector2(-v2.y, v2.x);
      const bis = n1.clone().add(n2);
      if (bis.lengthSq() < 1e-6) {
        out.push(p1.clone().addScaledVector(n1, inset));
      } else {
        bis.normalize();
        const denom = Math.max(0.25, bis.dot(n1));
        out.push(p1.clone().addScaledVector(bis, inset / denom));
      }
    }
    return out;
  }

  function buildRoundedShape(pts, radius) {
    const shape = new THREE.Shape();
    const n = pts.length;
    for (let i = 0; i < n; i += 1) {
      const pPrev = pts[(i - 1 + n) % n];
      const pCurr = pts[i];
      const pNext = pts[(i + 1) % n];
      const d1 = pCurr.distanceTo(pPrev);
      const d2 = pCurr.distanceTo(pNext);
      const r = Math.min(radius, d1 * 0.42, d2 * 0.42);
      const a = pCurr.clone().lerp(pPrev, r / Math.max(d1, 1e-4));
      const b = pCurr.clone().lerp(pNext, r / Math.max(d2, 1e-4));
      if (i === 0) shape.moveTo(a.x, a.y);
      else shape.lineTo(a.x, a.y);
      shape.quadraticCurveTo(pCurr.x, pCurr.y, b.x, b.y);
    }
    shape.closePath();
    return shape;
  }

  function createPrintedMesh(shape, texWidth, texHeight, texture) {
    const geo = new THREE.ShapeGeometry(shape, 12);
    const pos = geo.attributes.position;
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      uv[i * 2] = (x + texWidth / 2) / texWidth;
      uv[i * 2 + 1] = (y + texHeight / 2) / texHeight;
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const mat = new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const mesh = new THREE.Mesh(geo, mat);
    return mesh;
  }

  // High-DPI canvases for Nav & Panel content
  const navCanvas = document.createElement('canvas');
  const panelCanvas = document.createElement('canvas');
  const navTexture = new THREE.CanvasTexture(navCanvas);
  const panelTexture = new THREE.CanvasTexture(panelCanvas);
  navTexture.colorSpace = THREE.SRGBColorSpace;
  panelTexture.colorSpace = THREE.SRGBColorSpace;

  let hoverStudioBtn = false;
  let hoverPaperLink = false;
  let hoverNavLink = null;

  function drawNavCanvas() {
    const dpr = Math.max(1.5, Math.min(window.devicePixelRatio || 1, 2));
    const w = Math.max(320, Math.round(layout.blockW * dpr));
    const h = Math.max(48, Math.round(layout.navH * dpr));
    if (navCanvas.width !== w || navCanvas.height !== h) {
      navCanvas.width = w;
      navCanvas.height = h;
    }
    const ctx = navCanvas.getContext('2d');
    ctx.clearRect(0, 0, w, h);

    const S = layout.S * dpr;
    const padX = w * 0.026;
    const cy = h / 2;

    // Square mark + Facet
    const sq = Math.max(14, 18 * S);
    ctx.fillStyle = '#e4e4e7';
    ctx.beginPath();
    ctx.roundRect(padX, cy - sq / 2, sq, sq, 4 * S);
    ctx.fill();

    ctx.fillStyle = '#f5f5f7';
    ctx.font = `500 ${Math.max(13, 16 * S)}px Inter, sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.fillText('Facet', padX + sq + 10 * S, cy);

    // Center links
    const links = ['Studio', 'Materials', 'Pricing'];
    ctx.font = `400 ${Math.max(12, 14 * S)}px Inter, sans-serif`;
    const gap = Math.max(18, 28 * S);
    const widths = links.map((l) => ctx.measureText(l).width);
    const totalW = widths.reduce((a, b) => a + b, 0) + gap * (links.length - 1);
    let lx = (w - totalW) / 2;
    links.forEach((label, idx) => {
      ctx.fillStyle = hoverNavLink === label.toLowerCase() ? '#ffffff' : 'rgba(255,255,255,0.6)';
      ctx.fillText(label, lx, cy);
      lx += widths[idx] + gap;
    });

    // Sign in right
    const signText = 'Sign in';
    ctx.fillStyle = hoverNavLink === 'signin' ? '#ffffff' : 'rgba(255,255,255,0.75)';
    const sw = ctx.measureText(signText).width;
    ctx.fillText(signText, w - padX - sw, cy);

    navTexture.needsUpdate = true;
  }

  function drawPanelCanvas() {
    const dpr = Math.max(1.5, Math.min(window.devicePixelRatio || 1, 2));
    const w = Math.max(320, Math.round(layout.blockW * dpr));
    const h = Math.max(240, Math.round(layout.panelH * dpr));
    if (panelCanvas.width !== w || panelCanvas.height !== h) {
      panelCanvas.width = w;
      panelCanvas.height = h;
    }
    const ctx = panelCanvas.getContext('2d');
    ctx.clearRect(0, 0, w, h);

    const S = layout.S * dpr;
    const padX = w * 0.055;
    let y = h * 0.135;

    // Eyebrow
    ctx.fillStyle = 'rgba(255,255,255,0.38)';
    const eyeSize = Math.max(9, 11 * S);
    ctx.font = `500 ${eyeSize}px Inter, sans-serif`;
    ctx.textBaseline = 'top';
    const eyeText = 'REAL-TIME MATERIAL STUDIO';
    let ex = padX;
    for (const ch of eyeText) {
      ctx.fillText(ch, ex, y);
      ex += ctx.measureText(ch).width + eyeSize * 0.2;
    }

    // Headline "Designed / in glass."
    y += eyeSize + 22 * S;
    const headSize = Math.min(w * 0.078, h * 0.2);
    ctx.font = `500 ${headSize}px Inter, sans-serif`;
    const grad = ctx.createLinearGradient(0, y, 0, y + headSize * 2);
    grad.addColorStop(0, '#dcdce0');
    grad.addColorStop(1, '#bdbdc3');
    ctx.fillStyle = grad;
    ctx.fillText('Designed', padX, y);
    ctx.fillText('in glass.', padX, y + headSize * 0.97);

    // Subhead
    y += headSize * 2.08;
    const subSize = Math.max(13, 17 * S);
    ctx.font = `400 ${subSize}px Inter, sans-serif`;
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillText('Author dispersion, transmission, and refraction in the browser. Live', padX, y);
    ctx.fillText('previews, real materials.', padX, y + subSize * 1.5);

    // CTAs
    y += subSize * 3.8;
    const pillW = Math.max(100, 116 * S);
    const pillH = Math.max(34, 40 * S);
    ctx.fillStyle = hoverStudioBtn ? '#36d67e' : '#f4f4f5';
    ctx.beginPath();
    ctx.roundRect(padX, y, pillW, pillH, 6 * S);
    ctx.fill();

    ctx.fillStyle = '#09090b';
    ctx.font = `500 ${Math.max(12, 14 * S)}px Inter, sans-serif`;
    ctx.textBaseline = 'middle';
    const btnLabel = 'Open studio';
    const bw = ctx.measureText(btnLabel).width;
    ctx.fillText(btnLabel, padX + (pillW - bw) / 2, y + pillH / 2);

    // Read paper ->
    const linkX = padX + pillW + 24 * S;
    ctx.fillStyle = '#ffffff';
    const linkLabel = 'Read paper →';
    ctx.fillText(linkLabel, linkX, y + pillH / 2);
    if (hoverPaperLink) {
      const lw = ctx.measureText(linkLabel).width;
      ctx.fillRect(linkX, y + pillH / 2 + 10 * S, lw, Math.max(1, 1.5 * S));
    }

    // Footer
    const footY = h - h * 0.075;
    ctx.fillStyle = 'rgba(255,255,255,0.34)';
    ctx.font = `400 ${Math.max(9, 11 * S)}px Inter, sans-serif`;
    ctx.textBaseline = 'bottom';
    ctx.fillText('© Facet Lab', padX, footY);
    const rightFoot = 'KHR_materials_dispersion';
    const rfw = ctx.measureText(rightFoot).width;
    ctx.fillText(rightFoot, w - padX - rfw, footY);

    panelTexture.needsUpdate = true;
  }

  // Root tilt group
  const slabRoot = new THREE.Group();
  scene.add(slabRoot);

  // Piece containers (0 = nav, 1..5 = A..E)
  const pieces = [];
  for (let i = 0; i < 6; i += 1) {
    const group = new THREE.Group();
    const mat = createGlassMaterial({ iridescence: 0.55, withGlow: true });
    const glassMesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
    group.add(glassMesh);
    slabRoot.add(group);
    pieces.push({
      id: i,
      isNav: i === 0,
      group,
      glassMesh,
      textMesh: null,
      mat,
      zPos: 0,
      zVel: 0,
      rx: 0,
      rxVel: 0,
      ry: 0,
      ryVel: 0,
      shatterDir: new THREE.Vector3(),
      shatterAxis: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(),
      shatterAngle: 2.0 + Math.random() * 1.6,
      shatterZ: (420 + Math.random() * 380) * layout.S,
    });
  }

  // Cut pattern points (panel-normalised)
  const baseNodes = {
    tAB: { x: 0.22, y: 0 },
    tBC: { x: 0.515, y: 0 },
    tCE: { x: 0.84, y: 0 },
    bAD: { x: 0.34, y: 1 },
    bDE: { x: 0.865, y: 1 },
    J0: { x: 0.385, y: 0.72 },
    J1: { x: 0.48, y: 0.62 },
    J2: { x: 0.716, y: 0.49 },
  };
  const driftSeeds = Object.fromEntries(
    Object.keys(baseNodes).map((k, idx) => [
      k,
      { px: idx * 1.7, py: idx * 2.3, tx: 11 + idx * 1.3, ty: 13 + idx * 1.1 },
    ])
  );

  let pointerNormX = 0; // -1..1
  let pointerNormY = 0;
  let pointerPanelX = 0.5;
  let pointerPanelY = 0.5;
  let pointerInside = false;

  function buildNavGeometry() {
    const p = pieces[0];
    const S = layout.S;
    const w = layout.blockW;
    const h = layout.navH;
    const pts = [
      new THREE.Vector2(-w / 2, -h / 2),
      new THREE.Vector2(w / 2, -h / 2),
      new THREE.Vector2(w / 2, h / 2),
      new THREE.Vector2(-w / 2, h / 2),
    ];
    const shape = buildRoundedShape(pts, 20 * S);
    const depth = 13 * S;
    const bevel = 2.6 * S;
    p.glassMesh.geometry.dispose();
    p.glassMesh.geometry = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 3,
      curveSegments: 10,
    });
    if (p.textMesh) {
      p.textMesh.geometry.dispose();
      p.textMesh.material.dispose();
      p.group.remove(p.textMesh);
    }
    p.textMesh = createPrintedMesh(shape, w, h, navTexture);
    p.textMesh.position.z = depth + bevel + 0.25;
    p.group.add(p.textMesh);
    p.basePos = new THREE.Vector3(0, layout.navCenterY, 0);
  }

  function rebuildShards(tSec) {
    const S = layout.S;
    const w = layout.blockW;
    const h = layout.panelH;
    const portrait = W < H;

    const n = {};
    for (const [k, base] of Object.entries(baseNodes)) {
      const seed = driftSeeds[k];
      let x = base.x + Math.sin((tSec * Math.PI * 2) / seed.tx + seed.px) * 0.03;
      let y =
        base.y +
        (k.startsWith('J') ? Math.sin((tSec * Math.PI * 2) / seed.ty + seed.py) * 0.05 : 0);

      if (pointerInside) {
        const dx = x - pointerPanelX;
        const dy = y - pointerPanelY;
        const dist = Math.hypot(dx, dy);
        if (dist < 0.6 && dist > 1e-4) {
          const push = ((0.6 - dist) / 0.6) * 0.05;
          x += (dx / dist) * push;
          y += (dy / dist) * push;
        }
      }
      if (k.startsWith('t')) y = 0;
      if (k.startsWith('b')) y = 1;
      n[k] = { x: Math.max(0.04, Math.min(0.96, x)), y: Math.max(0, Math.min(1, y)) };
    }

    const toXY = (pt) => {
      const nx = portrait ? pt.y : pt.x;
      const ny = portrait ? pt.x : pt.y;
      return new THREE.Vector2((nx - 0.5) * w, (0.5 - ny) * h);
    };

    const TL = { x: 0, y: 0 };
    const TR = { x: 1, y: 0 };
    const BR = { x: 1, y: 1 };
    const BL = { x: 0, y: 1 };

    const cellDefs = [
      [TL, n.tAB, n.J0, n.bAD, BL], // A
      [n.tAB, n.tBC, n.J1, n.J0], // B
      [n.tBC, n.tCE, n.J2, n.J1], // C
      [n.J0, n.J1, n.J2, n.bDE, n.bAD], // D
      [n.tCE, TR, BR, n.bDE, n.J2], // E
    ];

    const depth = 13 * S;
    const bevel = 2.6 * S;
    const halfGap = 7 * S;

    cellDefs.forEach((rawPts, idx) => {
      const p = pieces[idx + 1];
      // Convert to CCW in XY (y-up)
      const xyPts = rawPts.map(toXY).reverse();
      const insetPts = insetPolygon(xyPts, halfGap);
      const shape = buildRoundedShape(insetPts, 20 * S);

      p.glassMesh.geometry.dispose();
      p.glassMesh.geometry = new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: true,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelSegments: 3,
        curveSegments: 8,
      });

      if (p.textMesh) {
        p.textMesh.geometry.dispose();
        p.textMesh.material.dispose();
        p.group.remove(p.textMesh);
      }
      p.textMesh = createPrintedMesh(shape, w, h, panelTexture);
      p.textMesh.position.z = depth + bevel + 0.25;
      p.group.add(p.textMesh);
      p.basePos = new THREE.Vector3(0, layout.panelCenterY, 0);
    });
  }

  // "<- Back" 3D sliver
  const backGroup = new THREE.Group();
  backGroup.visible = false;
  scene.add(backGroup);
  const backMat = createGlassMaterial({ iridescence: 0.35, withGlow: false });
  const backMesh = new THREE.Mesh(new THREE.BufferGeometry(), backMat);
  backGroup.add(backMesh);

  function buildBackSliver() {
    const k = W / 1918;
    const pts = [
      new THREE.Vector2((0.147 - 0.219) * W, (0.238 - 0.243) * H),
      new THREE.Vector2((0.252 - 0.219) * W, (0.238 - 0.169) * H),
      new THREE.Vector2((0.287 - 0.219) * W, (0.238 - 0.277) * H),
      new THREE.Vector2((0.151 - 0.219) * W, (0.238 - 0.258) * H),
    ];
    const shape = buildRoundedShape(pts, 14 * k);
    backMesh.geometry.dispose();
    backMesh.geometry = new THREE.ExtrudeGeometry(shape, {
      depth: 11 * k,
      bevelEnabled: true,
      bevelThickness: 2.2 * k,
      bevelSize: 2.2 * k,
      bevelSegments: 3,
    });
    backGroup.position.set((0.219 - 0.5) * W, (0.5 - 0.238) * H, 40);
  }

  drawNavCanvas();
  drawPanelCanvas();
  buildNavGeometry();
  rebuildShards(0);
  buildBackSliver();

  // Shatter / Fly-in state
  // mode: 'entering' | 'idle' | 'shattering' | 'paper' | 'reassembling'
  let mode = 'entering';
  let animElapsed = 0;

  function assignShatterDirs() {
    pieces.forEach((p, idx) => {
      const angle = (idx / pieces.length) * Math.PI * 2 + 0.4;
      p.shatterDir.set(Math.cos(angle) * W * 0.55, -H * 0.45 + Math.sin(angle) * H * 0.2, 0);
      p.shatterZ = (420 + Math.random() * 380) * layout.S;
    });
  }
  assignShatterDirs();

  // Raycasting & pointer
  const raycaster = new THREE.Raycaster();
  const pointerNDC = new THREE.Vector2();
  let hoveredPiece = null;
  let tiltY = 0;
  let tiltX = 0;

  window.addEventListener('pointermove', (e) => {
    pointerInside = true;
    pointerNormX = (e.clientX / W) * 2 - 1;
    pointerNormY = (e.clientY / H) * 2 - 1;
    pointerNDC.set(pointerNormX, -pointerNormY);
    pointerPanelX = Math.max(0, Math.min(1, e.clientX / W));
    pointerPanelY = Math.max(0, Math.min(1, e.clientY / H));
  });

  window.addEventListener('pointerleave', () => {
    pointerInside = false;
    hoveredPiece = null;
  });

  // DOM hover sync for canvas redraw
  const studioBtn = document.getElementById('btn-open-studio');
  const paperLink = document.getElementById('btn-read-paper');
  studioBtn?.addEventListener('mouseenter', () => {
    hoverStudioBtn = true;
    drawPanelCanvas();
  });
  studioBtn?.addEventListener('mouseleave', () => {
    hoverStudioBtn = false;
    drawPanelCanvas();
  });
  paperLink?.addEventListener('mouseenter', () => {
    hoverPaperLink = true;
    drawPanelCanvas();
  });
  paperLink?.addEventListener('mouseleave', () => {
    hoverPaperLink = false;
    drawPanelCanvas();
  });
  document.querySelectorAll('#nav-overlay .nav-btn').forEach((btn) => {
    btn.addEventListener('mouseenter', () => {
      hoverNavLink = btn.dataset.panel;
      drawNavCanvas();
    });
    btn.addEventListener('mouseleave', () => {
      hoverNavLink = null;
      drawNavCanvas();
    });
  });

  // Shatter & Back triggers
  paperLink?.addEventListener('click', () => {
    if (mode !== 'idle') return;
    assignShatterDirs();
    mode = 'shattering';
    animElapsed = 0;
    domStage.style.pointerEvents = 'none';
    backGroup.visible = true;
    backGroup.scale.setScalar(0.001);
  });

  document.getElementById('btn-back-sliver')?.addEventListener('click', () => {
    if (mode !== 'paper') return;
    paperView.classList.remove('active');
    paperView.setAttribute('aria-hidden', 'true');
    mode = 'reassembling';
    animElapsed = 0;
  });

  // Homography matrix3d solver from 4 projected corners
  function computeHomographyMatrix3d(srcW, srcH, dstPts) {
    const s = [
      [0, 0],
      [srcW, 0],
      [srcW, srcH],
      [0, srcH],
    ];
    const A = [];
    const b = [];
    for (let i = 0; i < 4; i += 1) {
      const [x, y] = s[i];
      const [u, v] = dstPts[i];
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
      b.push(u);
      A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
      b.push(v);
    }
    // Gaussian elimination for 8x8
    const M = A.map((row, r) => [...row, b[r]]);
    for (let col = 0; col < 8; col += 1) {
      let maxR = col;
      for (let r = col + 1; r < 8; r += 1) {
        if (Math.abs(M[r][col]) > Math.abs(M[maxR][col])) maxR = r;
      }
      [M[col], M[maxR]] = [M[maxR], M[col]];
      const piv = M[col][col] || 1e-8;
      for (let c = col; c <= 8; c += 1) M[col][c] /= piv;
      for (let r = 0; r < 8; r += 1) {
        if (r === col) continue;
        const f = M[r][col];
        for (let c = col; c <= 8; c += 1) M[r][c] -= f * M[col][c];
      }
    }
    const h = M.map((row) => row[8]);
    return `matrix3d(${h[0]},${h[3]},0,${h[6]},${h[1]},${h[4]},0,${h[7]},0,0,1,0,${h[2]},${h[5]},0,1)`;
  }

  function updateDomOverlay(el, centerY, w, h) {
    const zTop = 16 * layout.S;
    const corners = [
      new THREE.Vector3(-w / 2, centerY + h / 2, zTop),
      new THREE.Vector3(w / 2, centerY + h / 2, zTop),
      new THREE.Vector3(w / 2, centerY - h / 2, zTop),
      new THREE.Vector3(-w / 2, centerY - h / 2, zTop),
    ];
    slabRoot.updateMatrixWorld();
    const projected = corners.map((v) => {
      v.applyMatrix4(slabRoot.matrixWorld).project(camera);
      return [((v.x + 1) * W) / 2, ((1 - v.y) * H) / 2];
    });
    el.style.width = `${w}px`;
    el.style.height = `${h}px`;
    el.style.transform = computeHomographyMatrix3d(w, h, projected);
  }

  window.addEventListener('resize', () => {
    updateCamera();
    layout = getLayout();
    glowUniforms.uScale.value = layout.S;
    drawNavCanvas();
    drawPanelCanvas();
    buildNavGeometry();
    rebuildShards(performance.now() * 0.001);
    buildBackSliver();
  });

  const easeInCubic = (t) => t * t * t;
  const easeOutBack = (t) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  };

  let lastTime = performance.now();
  let lastRebuild = 0;

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - lastTime) * 0.001);
    lastTime = now;
    const tSec = now * 0.001;

    // Global tilt
    const targetTiltY = pointerInside ? (pointerNormX * 7 - 1.2) * (Math.PI / 180) : 0;
    const targetTiltX = pointerInside ? (-pointerNormY * 5.5 + 0.8) * (Math.PI / 180) : 0;
    const alpha = 1 - Math.exp(-dt / 0.12);
    tiltY += (targetTiltY - tiltY) * alpha;
    tiltX += (targetTiltX - tiltX) * alpha;
    slabRoot.rotation.set(tiltX, tiltY, 0);

    // Cursor glow uniform
    glowUniforms.uPointerAlpha.value += ((pointerInside && mode === 'idle' ? 1 : 0) - glowUniforms.uPointerAlpha.value) * alpha;
    glowUniforms.uPointerWorld.value.set((pointerNormX * W) / 2, (-pointerNormY * H) / 2, 0);

    // Live cut pattern rebuild (~45x/s)
    if (mode === 'idle' && now - lastRebuild >= 22) {
      lastRebuild = now;
      rebuildShards(tSec);
    }

    // Raycast hover
    if (mode === 'idle' && pointerInside) {
      raycaster.setFromCamera(pointerNDC, camera);
      const hits = raycaster.intersectObjects(pieces.map((p) => p.glassMesh));
      hoveredPiece = hits[0] ? pieces.find((p) => p.glassMesh === hits[0].object) : null;
    } else if (mode !== 'idle') {
      hoveredPiece = null;
    }

    // Piece physics & transitions
    if (mode === 'idle') {
      pieces.forEach((p) => {
        const isHov = hoveredPiece === p;
        const targetZ = isHov ? (p.isNav ? 32 : 50) * layout.S : 0;
        const targetRx = isHov ? pointerNormY * 0.14 : 0;
        const targetRy = isHov ? -pointerNormX * 0.14 : 0;

        const k = 170;
        const c = 19;
        p.zVel += (k * (targetZ - p.zPos) - c * p.zVel) * dt;
        p.zPos += p.zVel * dt;
        p.rxVel += (k * (targetRx - p.rx) - c * p.rxVel) * dt;
        p.rx += p.rxVel * dt;
        p.ryVel += (k * (targetRy - p.ry) - c * p.ryVel) * dt;
        p.ry += p.ryVel * dt;

        p.group.position.set(p.basePos.x, p.basePos.y, p.zPos);
        p.group.rotation.set(p.rx, p.ry, 0);
        p.mat.iridescence += ((isHov ? 1.0 : 0.55) - p.mat.iridescence) * 0.14;
        p.mat.envMapIntensity += ((isHov ? 1.9 : 1.0) - p.mat.envMapIntensity) * 0.14;
      });
    } else if (mode === 'shattering') {
      animElapsed += dt;
      if (animElapsed >= 0.28 && !paperView.classList.contains('active')) {
        paperView.classList.add('active');
        paperView.setAttribute('aria-hidden', 'false');
      }
      let allDone = true;
      pieces.forEach((p, idx) => {
        const localT = Math.max(0, Math.min(1, (animElapsed - idx * 0.03) / 0.72));
        if (localT < 1) allDone = false;
        const e = easeInCubic(localT);
        p.group.position.set(
          p.basePos.x + p.shatterDir.x * e,
          p.basePos.y + p.shatterDir.y * e - 220 * e * e,
          p.shatterZ * e
        );
        p.group.setRotationFromAxisAngle(p.shatterAxis, p.shatterAngle * e);
      });
      // Grow in Back sliver from 0.3s
      const sliverT = Math.max(0, Math.min(1, (animElapsed - 0.3) / 0.35));
      backGroup.scale.setScalar(Math.max(0.001, sliverT));
      if (allDone && sliverT >= 1) mode = 'paper';
    } else if (mode === 'paper') {
      backGroup.rotation.set(
        0.08 + Math.sin(tSec * 2.1) * 0.035 + (pointerInside ? pointerNormY * 0.1 : 0),
        -0.16 + Math.cos(tSec * 1.8) * 0.035 + (pointerInside ? -pointerNormX * 0.1 : 0),
        0
      );
    } else if (mode === 'reassembling' || mode === 'entering') {
      animElapsed += dt;
      if (mode === 'reassembling') {
        const sliverT = Math.max(0, 1 - animElapsed / 0.25);
        backGroup.scale.setScalar(Math.max(0.001, sliverT));
        if (sliverT <= 0.002) backGroup.visible = false;
      }
      let allDone = true;
      pieces.forEach((p, idx) => {
        const localT = Math.max(0, Math.min(1, (animElapsed - idx * 0.03) / 0.72));
        if (localT < 1) allDone = false;
        const e = 1 - easeOutBack(localT);
        p.group.position.set(
          p.basePos.x + p.shatterDir.x * e,
          p.basePos.y + p.shatterDir.y * e,
          p.shatterZ * e
        );
        p.group.setRotationFromAxisAngle(p.shatterAxis, p.shatterAngle * e);
      });
      if (allDone) {
        mode = 'idle';
        domStage.style.pointerEvents = 'auto';
      }
    }

    if (mode === 'idle') {
      updateDomOverlay(navOverlay, layout.navCenterY, layout.blockW, layout.navH);
      updateDomOverlay(panelOverlay, layout.panelCenterY, layout.blockW, layout.panelH);
    }

    renderer.render(scene, camera);
  }

  requestAnimationFrame(animate);
}
