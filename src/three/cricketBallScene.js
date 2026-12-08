import * as THREE from 'three';

function createLeatherTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Rich crimson leather base
  const grad = ctx.createRadialGradient(256, 256, 30, 256, 256, 300);
  grad.addColorStop(0, '#9e1b24');
  grad.addColorStop(1, '#5d0d13');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle leather grain speckles
  for (let i = 0; i < 4200; i += 1) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const alpha = Math.random() * 0.14;
    ctx.fillStyle = i % 2 === 0 ? `rgba(255,180,180,${alpha})` : `rgba(20,0,0,${alpha})`;
    ctx.fillRect(x, y, 2, 2);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function mountCricketBall(container, { reducedMotion = false } = {}) {
  const width = container.clientWidth || 360;
  const height = container.clientHeight || 360;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  const isLowPower = typeof navigator !== 'undefined' && navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4;
  const maxDpr = isLowPower ? 1 : 2;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  renderer.setSize(width, height);
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
  camera.position.set(0, 0, 4.2);

  // 3 lights max: ambient fill + key directional + electric blue rim
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.55);
  const keyLight = new THREE.DirectionalLight(0xfff1e6, 2.2);
  keyLight.position.set(3.5, 4, 4);
  const rimLight = new THREE.DirectionalLight(0x2f7bff, 1.8);
  rimLight.position.set(-4, -2, -3);
  scene.add(ambientLight, keyLight, rimLight);

  const group = new THREE.Group();
  scene.add(group);

  // Ball mesh
  const leatherTexture = createLeatherTexture();
  const ballGeo = new THREE.SphereGeometry(1.22, 48, 48);
  const ballMat = new THREE.MeshPhysicalMaterial({
    map: leatherTexture,
    roughness: 0.38,
    metalness: 0.05,
    clearcoat: 0.35,
    clearcoatRoughness: 0.3,
    sheen: 0.5,
    sheenColor: new THREE.Color(0xff9999),
  });
  const ballMesh = new THREE.Mesh(ballGeo, ballMat);
  group.add(ballMesh);

  // Raised stitch seam using TorusGeometry
  const seamGeo = new THREE.TorusGeometry(1.225, 0.034, 16, 100);
  const seamMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.65,
    metalness: 0.05,
  });
  const seamMesh = new THREE.Mesh(seamGeo, seamMat);
  seamMesh.rotation.y = Math.PI / 6;
  group.add(seamMesh);

  // Interaction state
  let isDragging = false;
  let prevX = 0;
  let prevY = 0;
  let velX = 0;
  let velY = 0;
  let hoverTiltX = 0;
  let hoverTiltY = 0;
  let isVisible = true;
  let isTabVisible = !document.hidden;
  let rafId = null;

  const onPointerDown = (e) => {
    isDragging = true;
    prevX = e.clientX;
    prevY = e.clientY;
    container.style.cursor = 'grabbing';
  };

  const onPointerMove = (e) => {
    const rect = container.getBoundingClientRect();
    if (!isDragging) {
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      hoverTiltY = nx * 0.14;
      hoverTiltX = ny * 0.14;
      return;
    }
    const dx = e.clientX - prevX;
    const dy = e.clientY - prevY;
    prevX = e.clientX;
    prevY = e.clientY;
    velY = dx * 0.008;
    velX = dy * 0.008;
    group.rotation.y += velY;
    group.rotation.x += velX;
  };

  const onPointerUp = () => {
    isDragging = false;
    container.style.cursor = 'grab';
  };

  const dom = renderer.domElement;
  dom.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);

  const onResize = () => {
    const w = container.clientWidth || 360;
    const h = container.clientHeight || 360;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };
  window.addEventListener('resize', onResize);

  const observer = new IntersectionObserver(
    (entries) => {
      isVisible = entries[0]?.isIntersecting ?? true;
    },
    { threshold: 0.05 }
  );
  observer.observe(container);

  const onVisibility = () => {
    isTabVisible = !document.hidden;
  };
  document.addEventListener('visibilitychange', onVisibility);

  const animate = () => {
    rafId = requestAnimationFrame(animate);
    if (!isVisible || !isTabVisible) return;

    if (!isDragging) {
      if (!reducedMotion) {
        group.rotation.y += 0.0045;
      }
      group.rotation.y += velY;
      group.rotation.x += velX;
      velX *= 0.94;
      velY *= 0.94;
      group.rotation.x += (hoverTiltX - group.rotation.x) * 0.03;
      group.rotation.z += (hoverTiltY - group.rotation.z) * 0.03;
    }

    renderer.render(scene, camera);
  };
  animate();

  return () => {
    if (rafId) cancelAnimationFrame(rafId);
    observer.disconnect();
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('resize', onResize);
    dom.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);

    ballGeo.dispose();
    ballMat.dispose();
    seamGeo.dispose();
    seamMat.dispose();
    leatherTexture.dispose();
    renderer.dispose();
    if (dom.parentNode === container) {
      container.removeChild(dom);
    }
  };
}
