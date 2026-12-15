/**
 * 入口：组装舞台与树体，驱动渲染循环。
 *
 * 第一阶段职责：基础场景跑通、设备适配、后台降载、无障碍降级。
 * 后续阶段的动画时间线、装饰、音乐、控制按钮在此挂载，不推翻本结构。
 */

import { BASE_ROTATION_SPEED, QUALITY } from './config.js';
import { readDeviceProfile } from './device.js';
import { createStage } from './scene.js';
import { createCoreTree } from './coreTree.js';

const canvas = document.getElementById('scene-canvas');
const fallback = document.getElementById('fallback');
const debugBadge = document.getElementById('debug-badge');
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

  const tree = createCoreTree(QUALITY[profile.qualityTier].particleScale);
  stage.scene.add(tree.group);

  let layout = stage.resize();
  window.addEventListener('resize', () => {
    layout = stage.resize();
  });
  // 微信/移动端旋转屏幕时 resize 有时延迟，补一次方向变化监听
  window.addEventListener('orientationchange', () => {
    setTimeout(() => {
      layout = stage.resize();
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
  if (viewAngle !== null) tree.group.rotation.y = viewAngle;

  let rafId = 0;
  let lastTime = performance.now();
  let frames = 0;
  let fpsWindowStart = lastTime;

  function frame(now) {
    rafId = requestAnimationFrame(frame);
    // delta 钳制：切后台回来不跳帧、不突然旋转一大步
    const delta = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    tree.group.rotation.y += rotationSpeed * delta;
    tree.star.rotation.y -= rotationSpeed * 2.2 * delta;

    stage.renderer.render(stage.scene, stage.camera);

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
    } else {
      lastTime = performance.now();
      fpsWindowStart = lastTime;
      frames = 0;
      rafId = requestAnimationFrame(frame);
    }
  });

  // WebGL 上下文丢失（移动端切后台/显存压力）：兜底文案接管，不白屏
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    cancelAnimationFrame(rafId);
    showFallback();
  });
}

boot();
