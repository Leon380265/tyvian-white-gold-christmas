/**
 * 第一阶段冒烟测试（Node 直接运行：node tests/smoke.mjs）
 * 覆盖：构图比例（竖屏约 85%）、横竖屏独立 FOV、质量档位判断。
 * 渲染本身由浏览器截图验证，不在此伪造通过。
 */

import assert from 'node:assert/strict';
import { computeCameraDistance } from '../src/framing.js';
import { pickQualityTier, isPortrait } from '../src/device.js';
import { TREE } from '../src/config.js';

// 手机竖屏 390×844（iPhone 级别）：树体占高约 85%，且横向不裁切
const phone = computeCameraDistance(390, 844);
assert.equal(phone.portrait, true);
assert.equal(phone.heightRatio, 0.85);
const visualHeight = TREE.height + 1.1;
const occupied =
  visualHeight / (2 * phone.distance * Math.tan(((phone.fov / 2) * Math.PI) / 180));
assert.ok(
  Math.abs(occupied - 0.85) < 0.02,
  `竖屏占用比应约 0.85，实际 ${occupied.toFixed(3)}`,
);

// 电脑横屏 1920×1080：独立构图（不同 FOV 与比例），不是拉伸手机画面
const desktop = computeCameraDistance(1920, 1080);
assert.equal(desktop.portrait, false);
assert.notEqual(desktop.fov, phone.fov);
assert.ok(desktop.distance > 0);

// 极窄竖屏横向兜底：距离被横向需求拉大，不裁树体两侧
const narrow = computeCameraDistance(320, 900);
assert.ok(narrow.distance >= phone.distance);

// 方向判断
assert.equal(isPortrait(390, 844), true);
assert.equal(isPortrait(1920, 1080), false);

// 质量档位：低内存/少核 -> low；桌面强机 -> high；信息缺失的手机 -> medium
assert.equal(pickQualityTier({ deviceMemory: 2, hardwareConcurrency: 8 }), 'low');
assert.equal(pickQualityTier({ deviceMemory: 16, hardwareConcurrency: 16, isMobile: false }), 'high');
assert.equal(pickQualityTier({ isMobile: true }), 'medium');

console.log('smoke tests passed');
console.log(
  `phone 390x844 distance=${phone.distance.toFixed(2)} fov=${phone.fov} occupied=${occupied.toFixed(3)}`,
);
console.log(`desktop 1920x1080 distance=${desktop.distance.toFixed(2)} fov=${desktop.fov}`);
