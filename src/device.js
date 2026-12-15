/**
 * 设备适配：方向、质量档位、无障碍偏好。
 *
 * 纯判断逻辑与 DOM 读取分离：pickQualityTier / isPortrait 为纯函数，
 * 可在 Node 里直接单测（tests/smoke.mjs）；readDeviceProfile 负责采集浏览器信息。
 */

/** 宽 < 高视为竖屏（手机优先 9:16，不要求用户旋转） */
export function isPortrait(width, height) {
  return width < height;
}

/**
 * 按硬件线索选质量档位。拿不到的字段（iOS Safari 无 deviceMemory）
 * 按中档处理，不臆测为低性能。
 *
 * @param {{deviceMemory?: number, hardwareConcurrency?: number, isMobile?: boolean}} hints
 * @returns {'high'|'medium'|'low'}
 */
export function pickQualityTier({ deviceMemory, hardwareConcurrency, isMobile } = {}) {
  const memory = typeof deviceMemory === 'number' ? deviceMemory : null;
  const cores = typeof hardwareConcurrency === 'number' ? hardwareConcurrency : null;

  if ((memory !== null && memory <= 2) || (cores !== null && cores <= 2)) {
    return 'low';
  }
  if (!isMobile && (memory === null || memory >= 8) && (cores === null || cores >= 8)) {
    return 'high';
  }
  if (memory !== null && memory >= 6 && cores !== null && cores >= 6) {
    return 'high';
  }
  return 'medium';
}

/** 采集当前浏览器设备信息（仅浏览器环境调用） */
export function readDeviceProfile() {
  const isMobile =
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
    (navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) < 820);

  return {
    isMobile,
    isWeChat: /MicroMessenger/i.test(navigator.userAgent),
    qualityTier: pickQualityTier({
      deviceMemory: navigator.deviceMemory,
      hardwareConcurrency: navigator.hardwareConcurrency,
      isMobile,
    }),
    // 无障碍：用户系统开启「减少动态效果」时，后续动画须降级为静态/极缓
    prefersReducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  };
}
