// Decorative WebGL is optional: the content and navigation work without it.
const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
if (!motionPreference.matches && document.querySelector('#hero-magic')) {
  import('./vendor/three.module.js').then((THREE) => {
    if (motionPreference.matches) return;
    const canvas = document.querySelector('#hero-magic');
    const hero = canvas.closest('.hero');
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    camera.position.z = 8;
    const group = new THREE.Group();
    scene.add(group);
    const count = matchMedia('(max-width: 700px)').matches ? 450 : 850;
    const positions = new Float32Array(count * 3);
    const seeds = new Float32Array(count);
    const sizes = new Float32Array(count);
    const colors = new Float32Array(count * 3);
    const gold = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const spiral = i < count * .66;
      const angle = Math.random() * Math.PI * 2;
      const radius = spiral ? 1.5 + Math.random() * 2.4 : Math.random() * 6;
      positions[i * 3] = Math.cos(angle) * radius + (spiral ? 1.35 : 0);
      positions[i * 3 + 1] = spiral ? (Math.random() - .5) * 3.8 : (Math.random() - .5) * 6;
      positions[i * 3 + 2] = Math.sin(angle) * radius * .55 + (Math.random() - .5);
      seeds[i] = Math.random() * 10;
      sizes[i] = .7 + Math.random() * 2.4;
      gold.setHSL(.07 + Math.random() * .07, .65 + Math.random() * .3, .56 + Math.random() * .23);
      colors[i * 3] = gold.r; colors[i * 3 + 1] = gold.g; colors[i * 3 + 2] = gold.b;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('seed', new THREE.BufferAttribute(seeds, 1));
    geometry.setAttribute('pointSize', new THREE.BufferAttribute(sizes, 1));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { time: { value: 0 }, pixelRatio: { value: renderer.getPixelRatio() } },
      vertexShader: `
        attribute float seed; attribute float pointSize; attribute vec3 color;
        uniform float time; uniform float pixelRatio; varying vec3 vColor; varying float vAlpha;
        void main() {
          vec3 p = position;
          p.y += sin(time * 0.48 + seed * 2.0) * 0.45;
          p.x += cos(time * 0.32 + seed) * 0.1;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = min(22.0, pointSize * pixelRatio * (39.0 / max(1.0, -mv.z)));
          vColor = color;
          vAlpha = 0.28 + 0.55 * (0.5 + 0.5 * sin(time * (1.1 + seed * .12) + seed * 5.0));
        }`,
      fragmentShader: `
        varying vec3 vColor; varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - vec2(.5));
          float glow = (1.0 - smoothstep(.02, .5, d));
          gl_FragColor = vec4(vColor, glow * vAlpha);
        }`
    });
    group.add(new THREE.Points(geometry, material));
    // Fine orbiting arcs give the floating golden particles depth.
    for (let i = 0; i < 3; i++) {
      const curve = new THREE.EllipseCurve(0, 0, 2.2 + i * .38, 1.05 + i * .19, 0, Math.PI * (1.25 + i * .18), false, i * .8);
      const points = curve.getPoints(130).map(p => new THREE.Vector3(p.x + 1.25, p.y, (i - 1) * .35));
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),
        new THREE.LineBasicMaterial({ color: 0xe7a964, transparent: true, opacity: .32 - i * .05, depthWrite: false, blending: THREE.AdditiveBlending }));
      line.rotation.x = .55 + i * .2;
      line.rotation.z = -.25 + i * .2;
      group.add(line);
    }
    let targetX = 0, targetY = 0, visible = false, frame = 0, last = 0, elapsed = 0;
    function resize() {
      const { width, height } = canvas.getBoundingClientRect();
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.position.z = width < 700 ? 11 : 8;
      camera.updateProjectionMatrix();
    }
    function animate(now) {
      if (!visible || document.hidden || motionPreference.matches) { frame = 0; last = 0; return; }
      const delta = last ? Math.min((now - last) / 1000, .05) : 0;
      last = now; elapsed += delta;
      material.uniforms.time.value = elapsed;
      group.rotation.y += ((targetX * .42 + elapsed * .24) - group.rotation.y) * .025;
      group.rotation.x += (targetY * .1 - group.rotation.x) * .025;
      renderer.render(scene, camera);
      frame = requestAnimationFrame(animate);
    }
    function update() {
      if (motionPreference.matches) { renderer.clear(); return; }
      if (visible && !document.hidden && !frame) frame = requestAnimationFrame(animate);
    }
    hero.addEventListener('pointermove', event => {
      if (event.pointerType === 'touch') return;
      const rect = hero.getBoundingClientRect();
      targetX = ((event.clientX - rect.left) / rect.width - .5) * 2;
      targetY = ((event.clientY - rect.top) / rect.height - .5) * 2;
    }, { passive: true });
    hero.addEventListener('pointerleave', () => { targetX = 0; targetY = 0; });
    new ResizeObserver(resize).observe(canvas);
    new IntersectionObserver(entries => { visible = entries[0].isIntersecting; update(); }).observe(canvas);
    document.addEventListener('visibilitychange', update);
    motionPreference.addEventListener('change', update);
    canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); visible = false; });
    canvas.addEventListener('webglcontextrestored', () => { visible = true; resize(); update(); });
    resize();
  }).catch(() => { /* Keep the site usable if WebGL is unavailable. */ });
}

// Scroll position directly controls the photo, including when scrolling back.
const scrollScene = document.querySelector('.scroll-scene');
if (scrollScene && !motionPreference.matches) {
  const art = scrollScene.querySelector('.scroll-art');
  const photo = art.querySelector('img');
  const canvas = art.querySelector('canvas');
  let drawThree;
  let frame;
  function updateScrollScene() {
    frame = undefined;
    if (motionPreference.matches) {
      art.classList.remove('rendered');
      photo.style.transform = '';
      return;
    }
    const bounds = scrollScene.getBoundingClientRect();
    if (bounds.bottom < 0 || bounds.top > innerHeight) return;
    const progress = Math.max(0, Math.min(1, -bounds.top / Math.max(1, bounds.height - innerHeight)));
    const turn = (progress - .5) * 55;
    const lift = Math.sin(progress * Math.PI);
    photo.style.transform = `rotateY(${turn}deg) rotateZ(${turn / 9}deg) scale(${.85 + lift * .13})`;
    drawThree?.(turn, lift);
  }
  function scheduleScrollScene() {
    frame ??= requestAnimationFrame(updateScrollScene);
  }
  addEventListener('scroll', scheduleScrollScene, { passive:true });
  addEventListener('resize', scheduleScrollScene);
  motionPreference.addEventListener('change', scheduleScrollScene);
  const observer = new IntersectionObserver(async ([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    scheduleScrollScene();
    try {
      const THREE = await import('./vendor/three.module.js');
      const renderer = new THREE.WebGLRenderer({ canvas, alpha:true, antialias:true });
      renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
      const texture = await new THREE.TextureLoader().loadAsync(photo.src);
      texture.colorSpace = THREE.SRGBColorSpace;
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(36, 1, .1, 50);
      camera.position.z = 5;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(3, 2), new THREE.MeshBasicMaterial({ map:texture }));
      scene.add(mesh);
      drawThree = (turn, lift) => {
        const { clientWidth:width, clientHeight:height } = canvas;
        if (!width || !height) return;
        if (camera.aspect !== width / height || !art.classList.contains('rendered')) {
          renderer.setSize(width, height, false);
          camera.aspect = width / height;
          camera.updateProjectionMatrix();
        }
        mesh.rotation.y = THREE.MathUtils.degToRad(turn);
        mesh.rotation.z = THREE.MathUtils.degToRad(turn / 9);
        mesh.position.z = lift * .55;
        renderer.render(scene, camera);
        art.classList.add('rendered');
      };
      canvas.addEventListener('webglcontextlost', () => {
        drawThree = undefined;
        art.classList.remove('rendered');
      });
      scheduleScrollScene();
    } catch { /* The CSS perspective effect remains available. */ }
  });
  observer.observe(scrollScene);
}
