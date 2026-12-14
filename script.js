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
          p.y += sin(time * 0.48 + seed * 2.0) * 0.16;
          p.x += cos(time * 0.32 + seed) * 0.1;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = min(22.0, pointSize * pixelRatio * (14.0 / max(1.0, -mv.z)));
          vColor = color;
          vAlpha = 0.28 + 0.55 * (0.5 + 0.5 * sin(time * (1.1 + seed * .12) + seed * 5.0));
        }`,
      fragmentShader: `
        varying vec3 vColor; varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - vec2(.5));
          float glow = (1.0 - smoothstep(.02, .5, d));
          gl_FragColor = vec4(vColor, glow * glow * vAlpha);
        }`
    });
    group.add(new THREE.Points(geometry, material));
    // Fine orbiting arcs give the floating golden particles depth.
    for (let i = 0; i < 3; i++) {
      const curve = new THREE.EllipseCurve(0, 0, 2.2 + i * .38, 1.05 + i * .19, 0, Math.PI * (1.25 + i * .18), false, i * .8);
      const points = curve.getPoints(130).map(p => new THREE.Vector3(p.x + 1.25, p.y, (i - 1) * .35));
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),
        new THREE.LineBasicMaterial({ color: 0xe7a964, transparent: true, opacity: .14 - i * .025, depthWrite: false, blending: THREE.AdditiveBlending }));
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
      group.rotation.y += ((targetX * .16 + elapsed * .025) - group.rotation.y) * .025;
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
