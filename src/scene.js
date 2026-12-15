/**
 * 场景层：渲染器、摄像机、构图适配。
 *
 * 只负责「舞台」本身，不关心树长什么样（树体在 baseTree.js，
 * 后续阶段替换为核心树体模块时，本文件接口不变）。
 */

import * as THREE from '../lib/three.module.js';
import { PALETTE, FRAMING, QUALITY } from './config.js';
import { computeCameraDistance } from './framing.js';

/**
 * 创建舞台。WebGL 不可用时抛错，由 main.js 显示兜底文案，不让页面崩溃。
 *
 * @param {HTMLCanvasElement} canvas
 * @param {'high'|'medium'|'low'} qualityTier
 */
export function createStage(canvas, qualityTier) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: qualityTier === 'high',
      alpha: false,
      powerPreference: 'high-performance',
      failIfMajorPerformanceCaveat: true,
    });
  } catch {
    // 弱 GPU/软件渲染：降级创建，运行时监控再降档，不直接黑屏
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false });
  }
  renderer.setClearColor(PALETTE.background, 1);
  // 色彩管理：让白金/冰蓝在不同屏幕上尽量一致
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PALETTE.background);
  // 极淡的深蓝雾，拉开空间纵深，不遮挡主体
  scene.fog = new THREE.FogExp2(PALETTE.background, 0.012);

  const camera = new THREE.PerspectiveCamera(FRAMING.portrait.fov, 1, 0.1, 100);

  let pixelRatioCap = QUALITY[qualityTier].pixelRatioCap;

  /** 按当前窗口尺寸重排构图（resize / 旋转屏幕时调用） */
  function resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const { distance, fov, portrait } = computeCameraDistance(width, height);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, pixelRatioCap));
    renderer.setSize(width, height, false);

    camera.fov = fov;
    camera.aspect = width / height;
    // 镜头略高于树体中心、平视微俯，克制不晃动；后续运镜在此基础上做平滑插值
    camera.position.set(0, 0.55, distance);
    camera.lookAt(0, 0.15, 0);
    camera.updateProjectionMatrix();

    return { width, height, portrait, distance };
  }

  function dispose() {
    renderer.dispose();
  }

  function setPixelRatioCap(cap) {
    pixelRatioCap = Math.min(pixelRatioCap, cap);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, pixelRatioCap));
  }

  return { renderer, scene, camera, resize, dispose, setPixelRatioCap };
}
