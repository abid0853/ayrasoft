/* A self-contained, animated 3D network rendered with Canvas 2D. */
(() => {
  'use strict';
  const scene = document.querySelector('.kinetic-scene');
  const canvas = scene?.querySelector('canvas');
  const context = canvas?.getContext('2d', { alpha: true });
  if (!context) return;

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  const mark = new Path2D('M4 33 17 6h7L12 33Zm18-17 14 17H25l-8-10Z');
  const tau = Math.PI * 2;
  let size = 0, pixelRatio = 1, frame = 0, lastFrame = 0, elapsed = 0;
  let inView = true, pointerX = 0, pointerY = 0, currentX = 0, currentY = 0;
  const radius = 172;
  const latitudes = Array.from({ length: 38 }, (_, index) => -Math.PI / 2 + (index + 1) * Math.PI / 39);
  const samples = Array.from({ length: 121 }, (_, index) => ({ sin: Math.sin(index * tau / 120), cos: Math.cos(index * tau / 120), angle: index * tau / 120 }));

  function draw(time) {
    if (!size) return;
    context.setTransform(pixelRatio * size / 600, 0, 0, pixelRatio * size / 600, 0, 0);
    context.clearRect(0, 0, 600, 600);
    const floatY = Math.sin(time * .65) * 7;
    const centerY = 279 + floatY;
    const rotation = time * .13 + .55 + currentX;
    const tilt = -.22 + currentY;
    const cosY = Math.cos(rotation), sinY = Math.sin(rotation);
    const cosX = Math.cos(tilt), sinX = Math.sin(tilt);
    const cosZ = Math.cos(-.28), sinZ = Math.sin(-.28);
    const project = (x, y, z) => {
      const rx = x * cosY + z * sinY;
      const rz = -x * sinY + z * cosY;
      const ry = y * cosX - rz * sinX;
      const depth = y * sinX + rz * cosX;
      const scale = 900 / (900 - depth);
      return { x: 300 + (rx * cosZ - ry * sinZ) * scale, y: centerY + (rx * sinZ + ry * cosZ) * scale, z: depth, scale };
    };

    // Soft grounding shadow and a quiet atmospheric glow.
    context.save();
    context.translate(300, 524);
    context.scale(1, .11);
    const shadow = context.createRadialGradient(0, 0, 5, 0, 0, 185);
    shadow.addColorStop(0, 'rgba(51,66,91,.13)');
    shadow.addColorStop(1, 'rgba(51,66,91,0)');
    context.fillStyle = shadow;
    context.beginPath(); context.arc(0, 0, 185, 0, tau); context.fill();
    context.restore();
    const atmosphere = context.createRadialGradient(280, centerY - 25, 20, 300, centerY, 235);
    atmosphere.addColorStop(0, 'rgba(237,243,251,.65)');
    atmosphere.addColorStop(.7, 'rgba(223,232,246,.24)');
    atmosphere.addColorStop(1, 'rgba(223,232,246,0)');
    context.fillStyle = atmosphere;
    context.fillRect(35, centerY - 250, 530, 500);

    const orbitPoint = (angle, orbit) => {
      const r = orbit === 0 ? 230 : 218;
      const inclination = orbit === 0 ? 1.08 : -.88;
      const orientation = orbit === 0 ? .38 : -.8;
      const x = r * Math.cos(angle), y = r * Math.sin(angle) * Math.cos(inclination);
      const z = r * Math.sin(angle) * Math.sin(inclination);
      return project(x * Math.cos(orientation) - y * Math.sin(orientation), x * Math.sin(orientation) + y * Math.cos(orientation), z);
    };
    const drawOrbits = front => {
      for (let orbit = 0; orbit < 2; orbit++) {
        context.beginPath();
        let previous = orbitPoint(0, orbit);
        for (let index = 1; index <= 180; index++) {
          const point = orbitPoint(index * tau / 180, orbit);
          if ((point.z + previous.z > 0) === front) {
            context.moveTo(previous.x, previous.y);
            context.lineTo(point.x, point.y);
          }
          previous = point;
        }
        context.strokeStyle = front ? 'rgba(113,140,177,.5)' : 'rgba(140,159,187,.17)';
        context.lineWidth = front ? 1.05 : .8;
        context.stroke();
        for (let index = 0; index < 2; index++) {
          const point = orbitPoint(time * (orbit ? -.36 : .29) + index * Math.PI + orbit * 1.5, orbit);
          if ((point.z > 0) !== front) continue;
          const glow = context.createRadialGradient(point.x, point.y, 0, point.x, point.y, 16);
          glow.addColorStop(0, 'rgba(123,164,221,.3)');
          glow.addColorStop(1, 'rgba(123,164,221,0)');
          context.fillStyle = glow; context.beginPath(); context.arc(point.x, point.y, 16, 0, tau); context.fill();
          context.fillStyle = front ? '#6b89b0' : '#c5d1e1';
          context.beginPath(); context.arc(point.x, point.y, (front ? 4 : 2.8) * point.scale, 0, tau); context.fill();
          context.fillStyle = '#fff'; context.beginPath(); context.arc(point.x - 1, point.y - 1, 1.15, 0, tau); context.fill();
        }
      }
    };
    drawOrbits(false);

    // The surface breathes gently while rotating: each band is a 3D latitude.
    const bands = Array.from({ length: 8 }, () => []);
    const segment = (previous, point) => {
      const depth = Math.max(0, Math.min(7, Math.floor(((point.z + previous.z) / (radius * 4) + .5) * 8)));
      bands[depth].push(previous.x, previous.y, point.x, point.y);
    };
    for (const latitude of latitudes) {
      const circleRadius = Math.cos(latitude) * radius;
      let previous;
      for (const sample of samples) {
        const wave = 1 + .038 * Math.sin(sample.angle * 3 + time * .75) * Math.cos(latitude * 2 - time * .2);
        const point = project(circleRadius * sample.cos * wave, Math.sin(latitude) * radius, circleRadius * sample.sin * wave);
        if (previous) segment(previous, point);
        previous = point;
      }
    }
    for (let depth = 0; depth < bands.length; depth++) {
      context.beginPath();
      const band = bands[depth];
      for (let index = 0; index < band.length; index += 4) {
        context.moveTo(band[index], band[index + 1]);
        context.lineTo(band[index + 2], band[index + 3]);
      }
      context.strokeStyle = depth < 4 ? `rgba(151,171,199,${.11 + depth * .045})` : `rgba(68,92,130,${.26 + (depth - 4) * .14})`;
      context.lineWidth = depth < 4 ? .8 : 1.05 + (depth - 4) * .12;
      context.stroke();
    }
    // Small surface lights give the sphere depth without visual noise.
    for (let index = 0; index < 26; index++) {
      const y = 1 - (index + .5) / 26 * 2;
      const ring = Math.sqrt(1 - y * y);
      const angle = index * 2.399963;
      const point = project(radius * ring * Math.cos(angle), radius * y, radius * ring * Math.sin(angle));
      if (point.z < -15) continue;
      context.fillStyle = `rgba(102,136,183,${.35 + .45 * (point.z / radius)})`;
      context.beginPath(); context.arc(point.x, point.y, 1.7 * point.scale, 0, tau); context.fill();
    }

    // A polished central medallion holds the company mark steady.
    context.save();
    context.shadowColor = 'rgba(45,63,92,.15)'; context.shadowBlur = 24; context.shadowOffsetY = 10;
    const rim = context.createLinearGradient(245, centerY - 65, 350, centerY + 60);
    rim.addColorStop(0, '#fff'); rim.addColorStop(.4, '#eaf0f7'); rim.addColorStop(.7, '#aebed3'); rim.addColorStop(1, '#fff');
    context.fillStyle = rim; context.beginPath(); context.arc(300, centerY, 65, 0, tau); context.fill();
    context.shadowBlur = 0; context.shadowOffsetY = 0;
    const face = context.createLinearGradient(270, centerY - 55, 330, centerY + 55);
    face.addColorStop(0, '#ffffff'); face.addColorStop(1, '#e4ebf5');
    context.fillStyle = face; context.beginPath(); context.arc(300, centerY, 61, 0, tau); context.fill();
    context.strokeStyle = 'rgba(255,255,255,.95)'; context.lineWidth = 1.5; context.stroke();
    context.translate(270, centerY - 30); context.scale(1.5, 1.5);
    context.fillStyle = '#2d3f59'; context.fill(mark);
    context.restore();
    drawOrbits(true);
    scene.classList.add('is-ready');
  }

  function tick(timestamp) {
    frame = 0;
    if (motion.matches || !inView || document.hidden) return;
    if (!lastFrame) lastFrame = timestamp;
    const delta = timestamp - lastFrame;
    if (delta >= 1000 / 30) {
      elapsed += Math.min(delta, 80) / 1000;
      currentX += (pointerX - currentX) * .07;
      currentY += (pointerY - currentY) * .07;
      draw(elapsed);
      lastFrame = timestamp;
    }
    frame = requestAnimationFrame(tick);
  }
  function syncMotion() {
    cancelAnimationFrame(frame);
    frame = 0; lastFrame = 0;
    if (motion.matches) { currentX = 0; currentY = 0; draw(0); return; }
    if (inView && !document.hidden) frame = requestAnimationFrame(tick);
  }
  function resize() {
    size = scene.getBoundingClientRect().width;
    pixelRatio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(size * pixelRatio);
    canvas.height = Math.round(size * pixelRatio);
    draw(motion.matches ? 0 : elapsed);
  }
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(scene);
  else addEventListener('resize', resize, { passive: true });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => { inView = entries[0].isIntersecting; syncMotion(); }, { threshold: .01 }).observe(scene);
  }
  scene.addEventListener('pointermove', event => {
    if (motion.matches || !finePointer.matches) return;
    const bounds = scene.getBoundingClientRect();
    pointerX = ((event.clientX - bounds.left) / bounds.width - .5) * .3;
    pointerY = ((event.clientY - bounds.top) / bounds.height - .5) * .22;
  }, { passive: true });
  scene.addEventListener('pointerleave', () => { pointerX = 0; pointerY = 0; });
  motion.addEventListener('change', syncMotion);
  document.addEventListener('visibilitychange', syncMotion);
  resize();
  syncMotion();
})();
