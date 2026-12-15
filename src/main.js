/**
 * 入口：组装舞台与树体，驱动渲染循环。
 *
 * 第一阶段职责：基础场景跑通、设备适配、后台降载、无障碍降级。
 * 后续阶段的动画时间线、装饰、音乐、控制按钮在此挂载，不推翻本结构。
 */

import { BASE_ROTATION_SPEED, QUALITY } from './config.js?v=20261215u';
import { readDeviceProfile } from './device.js?v=20261215u';
import { createStage } from './scene.js?v=20261215u';
import { createCoreTree } from './coreTree.js?v=20261215u';
import { createTimeline } from './timeline.js?v=20261215u';

const canvas = document.getElementById('scene-canvas');
const fallback = document.getElementById('fallback');
const debugBadge = document.getElementById('debug-badge');
const mainTitle = document.getElementById('main-title');
const subTitle = document.getElementById('sub-title');
const signEl = document.getElementById('sign');
let paused = false;
document.getElementById('pause-btn').addEventListener('click', (e) => {
  paused = !paused;
  e.target.textContent = paused ? '继续' : '暂停';
});
let bgMusic = null;
let musicGain = null;
function ensureMusic() {
  if (bgMusic) return bgMusic;
  bgMusic = new Audio('./calm-christmas-piano.mp3');
  bgMusic.loop = true;
  bgMusic.volume = 0.2;
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const src = ctx.createMediaElementSource(bgMusic);
    musicGain = ctx.createGain();
    musicGain.gain.value = 0.35;
    src.connect(musicGain);
    musicGain.connect(ctx.destination);
    bgMusic._ctx = ctx;
  } catch { /* 不支持时退回元素音量 */ }
  return bgMusic;
}
async function startMusic(e) {
  if (e && e.target && e.target.closest && e.target.closest('#sound-btn')) return;
  const music = ensureMusic();
  if (music._ctx && music._ctx.state === 'suspended') { try { await music._ctx.resume(); } catch {} }
  if (music.paused) {
    music.play().then(() => {
      if (!music._ctx || music._ctx.state === 'running') {
        document.getElementById('sound-btn').textContent = '♪ 关闭音乐';
        window.removeEventListener('touchend', startMusic, true);
        window.removeEventListener('click', startMusic, true);
      }
    }).catch(() => {});
  }
}
document.getElementById('sound-btn').addEventListener('click', (e) => {
  e.stopPropagation();
  const music = ensureMusic();
  if (music.paused) { startMusic(); }
  else { music.pause(); e.target.textContent = '♪ 开启音乐'; }
});
startMusic();
window.addEventListener('touchend', startMusic, true);
window.addEventListener('click', startMusic, true);
const params = new URLSearchParams(location.search);
const debug = params.has('debug');
// 验收截图参数：?view=front|45|side 固定视角，?still=1 静止，?quality=high|medium|low 强制档位
const viewAngle = { front: 0, 45: Math.PI / 4, side: Math.PI / 2 }[params.get('view')] ?? null;
const still = params.has('still');
const qualityOverride = ['high', 'medium', 'low'].includes(params.get('quality'))
  ? params.get('quality')
  : null;

function showFallback() {
  canvas.hidden = true;
  fallback.hidden = false;
}

function boot() {
  const profile = readDeviceProfile();
  if (qualityOverride) profile.qualityTier = qualityOverride;

  let stage;
  try {
    stage = createStage(canvas, profile.qualityTier);
  } catch (error) {
    // WebGL 不可用 / 上下文创建失败：显示祝福文案兜底，页面不崩溃
    console.warn('[Tyvian] WebGL unavailable, showing fallback.', error);
    showFallback();
    return;
  }

  let tree;
  try {
    tree = createCoreTree(QUALITY[profile.qualityTier].particleScale);
  } catch (error) {
    console.warn('[Tyvian] Tree build failed, showing fallback.', error);
    showFallback();
    return;
  }
  stage.scene.add(tree.group, tree.lights);

  let layout = stage.resize();
  window.addEventListener('resize', () => {
    layout = stage.resize();
  });
  // 微信/移动端旋转屏幕时 resize 有时延迟，补一次方向变化监听
  window.addEventListener('orientationchange', () => {
    setTimeout(() => {
      layout = stage.resize();
      applyView();
    }, 120);
  });

  if (debug) {
    debugBadge.hidden = false;
    debugBadge.textContent =
      `Phase 2 · ${profile.qualityTier} · ${layout.portrait ? '竖屏' : '横屏'} ` +
      `${layout.width}×${layout.height}`;
  }

  // 减少动态效果：不自转，保持静态构图
  const rotationSpeed = profile.prefersReducedMotion || still ? 0 : BASE_ROTATION_SPEED;
  const timeline = createTimeline(tree.parts, tree.star);
  const seekT = params.has('t') ? Number(params.get('t')) : null;
  let timelineT = still || profile.prefersReducedMotion ? 60 : 0;
  if (seekT !== null && Number.isFinite(seekT)) timelineT = seekT;
  timeline.apply(timelineT);

  // 观看交互（老大 2026-12-15 要求）：单指拖动旋转、双指捏合缩放、
  // 滚轮缩放、双击复位。交互时暂停自转，松手 2.5 秒后恢复。
  const view = { zoom: 1, theta: 0, phi: Math.PI / 2 - 0.04, lastInteract: -Infinity };
  const pointers = new Map();
  let pinchDistance = 0;
  canvas.style.touchAction = 'none';

  function applyView() {
    // 真 360° 轨道：左右绕圈 + 上下从树顶看到树底（老大 2026-12-15 要求）
    const distance = layout.distance * view.zoom;
    const sinPhi = Math.sin(view.phi);
    stage.camera.position.set(
      distance * sinPhi * Math.sin(view.theta),
      0.15 + distance * Math.cos(view.phi),
      distance * sinPhi * Math.cos(view.theta),
    );
    stage.camera.lookAt(0, 0.15, 0);
  }
  applyView();
  window.addEventListener('resize', applyView);

  canvas.addEventListener('dblclick', () => { timelineT = Math.max(timelineT, 12); });
  canvas.addEventListener('pointerdown', (event) => {
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    canvas.setPointerCapture(event.pointerId);
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinchDistance = Math.hypot(a.x - b.x, a.y - b.y);
    }
    view.lastInteract = performance.now();
  });
  canvas.addEventListener('pointermove', (event) => {
    const prev = pointers.get(event.pointerId);
    if (!prev) return;
    const dx = event.clientX - prev.x;
    const dy = event.clientY - prev.y;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    view.lastInteract = performance.now();
    if (pointers.size === 1) {
      view.theta -= dx * 0.008;
      view.phi = Math.max(0.32, Math.min(2.35, view.phi - dy * 0.006));
      applyView();
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinchDistance > 0) {
        view.zoom = Math.max(0.45, Math.min(1.9, view.zoom * (pinchDistance / dist)));
        applyView();
      }
      pinchDistance = dist;
    }
  });
  const endPointer = (event) => {
    pointers.delete(event.pointerId);
    pinchDistance = 0;
    view.lastInteract = performance.now();
  };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    view.zoom = Math.max(0.45, Math.min(1.9, view.zoom * (event.deltaY > 0 ? 1.08 : 0.92)));
    view.lastInteract = performance.now();
    applyView();
  }, { passive: false });
  canvas.addEventListener('dblclick', () => {
    view.zoom = 1;
    view.theta = 0;
    view.phi = Math.PI / 2 - 0.04;
    applyView();
  });

  let rafId = 0;
  let autoRot = viewAngle ?? 0;
  let running = true;
  let frameMsAvg = 16;
  let frameJitter = 0;
  let frameStart = performance.now();
  let slowSince = 0;
  let degradeStep = 0;
  let degradeCooldownUntil = 0;
  let lastTime = performance.now();
  let frames = 0;
  let fpsWindowStart = lastTime;

  function frame(now) {
    rafId = requestAnimationFrame(frame);
    // delta 钳制：切后台回来不跳帧、不突然旋转一大步
    const delta = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    if (seekT === null && !still && !paused && !profile.prefersReducedMotion) timelineT += delta;
    timeline.apply(timelineT);
    // 标题：开场居中，缩小移至左上角固定；副标题右下角淡入（老大 2026-12-15 版式）
    const titleP = Math.max(0, Math.min(1, (timelineT - 1.0) / 5));
    const ease = titleP * titleP * (3 - 2 * titleP);
    mainTitle.style.left = `${50 - ease * 50}%`;
    mainTitle.style.top = `${46 - ease * 46}%`;
    mainTitle.style.transform = `translate(${-50 + ease * 50}%, ${-50 + ease * 50}%) translate(${ease * 18}px, ${ease * 16}px)`;
    mainTitle.style.fontSize = `calc(clamp(36px,10vw,72px) * ${1 - ease * 0.55})`;
    const subP = Math.max(0, Math.min(1, (timelineT - 9) / 3));
    subTitle.style.opacity = subP;
    signEl.style.opacity = subP * 0.9;
    // 细雪缓落 + 内部粒子呼吸微闪，动画更顺更活
    if (!still && !profile.prefersReducedMotion) {
      const snowPos = tree.parts.snow.geometry.attributes.position;
      const speeds = tree.parts.snow.userData.speeds;
      for (let i = 0; i < speeds.length; i += 1) {
        let y = snowPos.getY(i) - speeds[i] * delta;
        if (y < -7) y = 7;
        snowPos.setY(i, y);
        snowPos.setX(i, snowPos.getX(i) + Math.sin(now / 1600 + i) * delta * 0.08);
      }
      snowPos.needsUpdate = true;
      tree.parts.innerParticles.material.opacity = 0.78 + Math.sin(now / 900) * 0.12;
      tree.parts.starGlow.material.opacity = 0.3 + Math.sin(now / 1100) * 0.07;
    }
    const interacting = pointers.size > 0 || now - view.lastInteract < 2500;
    if (!interacting) { view.theta += rotationSpeed * delta; applyView(); }
    tree.star.rotation.y -= rotationSpeed * 2.2 * delta;

    stage.renderer.render(stage.scene, stage.camera);
    if (!window.__tyvianBooted) {
      window.__tyvianBooted = true;
      canvas.hidden = false;
      fallback.hidden = true;
    }

    // K3 运行时降级：帧时间持续超标自动降档，滞回防抖、不回升、不改轮廓
    const frameMs = Math.min(now - frameStart, 100);
    frameJitter = frameJitter * 0.9 + Math.abs(frameMs - frameMsAvg) * 0.1;
    frameMsAvg = frameMsAvg * 0.95 + frameMs * 0.05;
    frameStart = now;
    // 稳定 30FPS 锁帧（约33ms低抖动）不算性能不足，不触发降档
    const locked30 = frameMsAvg > 30 && frameMsAvg < 37 && frameJitter < 4;
    if (now - degradeCooldownUntil > 0 && frameMsAvg > 26 && !locked30 && degradeStep < 2) {
      slowSince = slowSince || now;
      if (now - slowSince > 2000) {
        degradeStep += 1;
        slowSince = 0;
        degradeCooldownUntil = now + 6000;
        if (degradeStep === 1) {
          stage.setPixelRatioCap(1.25);
        } else {
          tree.group.traverse((node) => {
            if (node.name === 'outerGlow' || node.name === 'dust' || node.name === 'baseGlow') {
              node.visible = false;
            }
          });
        }
        if (debug) console.info('[Tyvian] auto-degrade step', degradeStep);
      }
    } else if (frameMsAvg <= 26) {
      slowSince = 0; // 连续超标计时：回落即重置，不累计间断卡顿
    }

    if (debug) {
      frames += 1;
      if (now - fpsWindowStart >= 500) {
        const fps = Math.round((frames * 1000) / (now - fpsWindowStart));
        debugBadge.textContent =
          `Phase 2 · ${profile.qualityTier} · ${layout.portrait ? '竖屏' : '横屏'} ` +
          `${layout.width}×${layout.height} · ${fps} FPS${profile.isWeChat ? ' · 微信' : ''}`;
        frames = 0;
        fpsWindowStart = now;
      }
    }
  }
  rafId = requestAnimationFrame(frame);

  // 页面切后台：停渲染降负载；回前台恢复，时钟重置避免跳变
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancelAnimationFrame(rafId);
    } else if (running) {
      lastTime = performance.now();
      fpsWindowStart = lastTime;
      frames = 0;
      rafId = requestAnimationFrame(frame);
    }
  });

  // WebGL 上下文丢失（移动端切后台/显存压力）：兜底文案接管，不白屏
  let lostTimer = 0;
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    running = false;
    cancelAnimationFrame(rafId);
    lostTimer = setTimeout(showFallback, 3000);
  });
  canvas.addEventListener('webglcontextrestored', () => {
    clearTimeout(lostTimer);
    canvas.hidden = false;
    fallback.hidden = true;
    running = true;
    lastTime = performance.now();
    rafId = requestAnimationFrame(frame);
  });
}

boot();
