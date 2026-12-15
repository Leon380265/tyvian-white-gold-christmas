/**
 * 构图数学：纯函数、无 Three.js 依赖，可在 Node 直接单测。
 * scene.js 负责把算出的距离/FOV 应用到摄像机。
 */

import { TREE, FRAMING } from './config.js?v=20261215p';
import { isPortrait } from './device.js?v=20261215p';

/**
 * 计算摄像机距离：让树体（含树顶星预留空间）占屏幕高度的指定比例，
 * 同时保证横向不裁切。竖屏/横屏用各自的比例与 FOV，独立构图，
 * 不简单拉伸手机画面。
 *
 * @param {number} width 视口宽（CSS px）
 * @param {number} height 视口高（CSS px）
 * @returns {{distance: number, fov: number, portrait: boolean, heightRatio: number}}
 */
export function computeCameraDistance(width, height) {
  const portrait = isPortrait(width, height);
  const { heightRatio, fov } = portrait ? FRAMING.portrait : FRAMING.landscape;
  const aspect = width / height;

  // 树体 + 树顶星预留：总视觉高度
  const visualHeight = TREE.height + 1.1;
  const halfFovTan = Math.tan(((fov / 2) * Math.PI) / 180);

  // 纵向：visualHeight 占屏幕 heightRatio
  const distanceForHeight = visualHeight / heightRatio / 2 / halfFovTan;

  // 横向：树体直径 + 两侧留白不能超出画面
  const visualWidth = TREE.baseRadius * 2 * 1.25;
  const distanceForWidth = visualWidth / 2 / (halfFovTan * aspect);

  return {
    distance: Math.max(distanceForHeight, distanceForWidth),
    fov,
    portrait,
    heightRatio,
  };
}
