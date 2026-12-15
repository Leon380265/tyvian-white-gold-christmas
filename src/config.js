/**
 * Tyvian · White Gold Christmas —— 全局配置
 *
 * 所有阶段共用同一份配置：调色、树体尺寸、构图比例、质量档位。
 * 后续阶段（核心树体 / 动画 / 装饰 / 音乐）只往这里加参数，
 * 不在各模块里散落魔法数字，方便龙娘验收与 Claude 审核。
 */

/** 核心调色：深邃纯黑 + 白金 / 银白 / 铂金 / 冰蓝 / 深蓝 */
export const PALETTE = Object.freeze({
  background: 0x000000,
  whiteGold: 0xf5e7c8, // 荧光线条核心
  platinum: 0xe8ecf2, // 银白 / 铂金
  iceBlue: 0x9fd4ff, // 外层光晕
  deepBlue: 0x1b3a6b, // 深蓝辅助
});

/** 树体几何基准（世界单位）：纤细高挑，底部自然收束、无实体底座 */
export const TREE = Object.freeze({
  height: 10, // 树体总高（不含树顶星）
  baseRadius: 2.15, // 底部最大半径
  topRadius: 0.12, // 顶部收束半径
  starY: 5.55, // 树顶五角星预留位置（树体中心为原点，树顶 y=+5）
});

/**
 * 构图：树占屏幕高度的比例。
 * 手机竖屏约 85%（任务书要求），电脑横屏独立构图、不拉伸手机画面。
 */
export const FRAMING = Object.freeze({
  portrait: Object.freeze({ heightRatio: 0.85, fov: 42 }),
  landscape: Object.freeze({ heightRatio: 0.8, fov: 38 }),
});

/**
 * 质量档位：高性能完整特效 / 普通降粒子 / 低性能保树体与核心动画。
 * 降级只减数量与像素比，绝不改变树体形状或删核心效果。
 * particleScale 供后续阶段的星尘、飘雪、装饰数量统一缩放。
 */
export const QUALITY = Object.freeze({
  high: Object.freeze({ pixelRatioCap: 2, particleScale: 1 }),
  medium: Object.freeze({ pixelRatioCap: 1.5, particleScale: 0.6 }),
  low: Object.freeze({ pixelRatioCap: 1.25, particleScale: 0.35 }),
});

/** 缓慢自转速度（弧度/秒），克制、不眩晕 */
export const BASE_ROTATION_SPEED = 0.06;

/**
 * 第二阶段核心树体参数（龙娘 2026-12-15 审核定版）：
 * 修长高宽比约 2.5:1（高 10 / 底径约 4），3 条主螺旋 + 2 条辅助细线，
 * 局部连接线、少量冰晶切面、稀疏内部光网、独立静态五角星。
 * 所有视觉参数集中于此，调参不散落各文件。
 */
export const CORE_TREE = Object.freeze({
  mainSpirals: 3,
  auxSpirals: 2,
  mainTurns: 6,
  auxTurns: 7.5,
  mainTubeRadius: 0.034, // 白金核心线管径：线条本身清晰可见
  glowTubeRadius: 0.085, // 冰蓝光晕管径：只增强质感，不盖住核心线
  auxTubeRadius: 0.016,
  connectorCount: 26, // 局部连接线数量（克制，不破坏轮廓）
  crystalCount: 34, // 冰晶切面数量（少量，不变实心水晶树）
  dustCount: 520, // 星尘基数，按质量档缩放
  starOuterRadius: 0.58,
  starInnerRadius: 0.24,
  starDepth: 0.5, // 切面星前后尖点总厚度（非挤出平板）
  tierCount: 9, // 枝叶层数：圣诞树分层轮廓（老大 2026-12-15 反馈补树感）
  ornamentCount: 46, // 悬挂装饰球数量
  beadCount: 110, // 珠链小球数量
});

/** 统一材质参数：颜色、透明度、光晕强度集中管理 */
export const MATERIALS = Object.freeze({
  coreOpacity: 1,
  glowOpacity: 0.22,
  auxOpacity: 0.55,
  connectorOpacity: 0.28,
  crystalOpacity: 0.22,
  netOpacity: 0.12,
});

/** 第三阶段时间线（龙娘 2026-12-15 批准，秒） */
export const TIMELINE = Object.freeze({
  introEnd: 1.5,
  growEnd: 9,
  formEnd: 12,
  ornamentEnd: 38,
  descendEnd: 44,
  magnetEnd: 46,
  igniteEnd: 48,
});
