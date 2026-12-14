// Decorative particles are optional. The page works without WebGL or JavaScript.
const canvas = document.querySelector('#sparkles');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
if (canvas && !reducedMotion.matches) {
  import('./vendor/three.module.js').then((THREE) => {
    if (!canvas.isConnected || reducedMotion.matches) return;
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    camera.position.z = 8;
    const positions = new Float32Array(150 * 3);
    for (let i = 0; i < positions.length; i += 3) {
      positions[i] = (Math.random() - .5) * 18;
      positions[i + 1] = (Math.random() - .5) * 8;
      positions[i + 2] = (Math.random() - .5) * 5;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({ color: 0xffd49d, size: .035, transparent: true, opacity: .7 });
    const particles = new THREE.Points(geometry, material);
    scene.add(particles);
    let visible = false, frame = 0, last = 0;
    function resize() {
      const { width, height } = canvas.getBoundingClientRect();
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }
    function animate(time) {
      if (!visible || document.hidden || reducedMotion.matches) { frame = 0; last = 0; return; }
      if (last) particles.rotation.y += Math.min((time - last) / 1000, .05) * .025;
      last = time;
      renderer.render(scene, camera);
      frame = requestAnimationFrame(animate);
    }
    function update() { if (visible && !document.hidden && !reducedMotion.matches && !frame) frame = requestAnimationFrame(animate); }
    new ResizeObserver(resize).observe(canvas);
    new IntersectionObserver(entries => { visible = entries[0].isIntersecting; update(); }).observe(canvas);
    document.addEventListener('visibilitychange', update);
    reducedMotion.addEventListener('change', update);
    resize();
  }).catch(() => { /* Keep the decorative section usable without WebGL. */ });
}
