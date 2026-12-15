/**
 * 第三阶段模块一：线条生长（龙娘批准范围）。
 * 单一时钟、状态 = f(t) 纯函数，可 seek；后续模块在此扩展。
 */
import * as THREE from '../lib/three.module.js?v=20261215m';
import { TIMELINE } from './config.js?v=20261215m';

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (v) => { const x = clamp01(v); return x * x * (3 - 2 * x); };

/** TubeGeometry 索引按管身排列：按进度裁剪 drawRange */
function setTubeProgress(mesh, p) {
  if (!mesh) return;
  const { tubularSegments, radialSegments } = mesh.geometry.parameters;
  const count = Math.floor(clamp01(p) * tubularSegments) * radialSegments * 6;
  mesh.geometry.setDrawRange(0, count);
  mesh.visible = p > 0;
}

function setIndexProgress(mesh, p) {
  if (!mesh) return;
  const total = mesh.geometry.index ? mesh.geometry.index.count : mesh.geometry.attributes.position.count;
  mesh.geometry.setDrawRange(0, Math.floor(clamp01(p) * total));
  mesh.visible = p > 0;
}

export function createTimeline(parts, star) {
  function apply(t) {
    // LINE_GROW 4–18s：主螺旋同步，辅线错开
    const grow = smooth((t - TIMELINE.introEnd) / (TIMELINE.growEnd - TIMELINE.introEnd));
    for (const spiral of parts.mainSpirals) {
      setTubeProgress(spiral.core, grow);
      setTubeProgress(spiral.glow, grow);
      setTubeProgress(spiral.outer, grow);
    }
    parts.auxSpirals.forEach((spiral, i) => {
      const p = smooth((t - TIMELINE.introEnd - 2 - i * 1.5) / (TIMELINE.growEnd - TIMELINE.introEnd - 2));
      setTubeProgress(spiral.core, p);
    });
    // 连接线/光网随生长后段逐根、按层出现
    setIndexProgress(parts.connectors, smooth((grow - 0.35) / 0.65));
    const netTotal = parts.net.geometry.attributes.position.count;
    parts.net.geometry.setDrawRange(0, Math.floor(smooth((grow - 0.25) / 0.75) * netTotal));
    parts.net.visible = grow > 0.25;
    // 枝叶层自下而上、层缘环同步
    parts.branchTiers.forEach((tier, i) => {
      tier.visible = grow > 0.15 + (i / parts.branchTiers.length) * 0.8;
    });
    setIndexProgress(parts.rings, smooth((grow - 0.15) / 0.85));
    // 尖端光点跟随第一条主螺旋生长点
    const tip = parts.mainSpirals[0].curve.getPoint(clamp01(grow));
    parts.tipGlow.position.copy(tip);
    parts.tipGlow.visible = grow > 0.01 && grow < 0.995;
    // 模块一范围外元素：成形后才显现（后续模块接管动画）
    // 枝叶体积/针叶/树芯粒子同步生长：自下而上逐层点亮
    parts.foliage.visible = grow > 0.1;
    parts.foliage.material.opacity = 0.34 * smooth((grow - 0.1) / 0.9);
    parts.sideBranches.visible = grow > 0.2;
    const needleTotal = parts.needles.geometry.attributes.position.count;
    parts.needles.geometry.setDrawRange(0, Math.floor(smooth((grow - 0.15) / 0.85) * needleTotal));
    parts.needles.visible = grow > 0.15;
    const innerTotal = parts.innerParticles.geometry.attributes.position.count;
    parts.innerParticles.geometry.setDrawRange(0, Math.floor(smooth((grow - 0.05) / 0.95) * innerTotal));
    parts.innerParticles.visible = grow > 0.05;
    const formed = t >= TIMELINE.growEnd;
    // 模块二装饰归位 9–15s：装饰球弧线错峰飞入，珠链逐颗亮起，冰晶淡入
    const orn = clamp01((t - TIMELINE.growEnd) / 6);
    parts.ornaments.visible = orn > 0;
    if (orn > 0) {
      const balls = parts.ornaments.userData.balls;
      const matrix = new THREE.Matrix4();
      balls.userData.targets.forEach((target, i) => {
        const local = smooth((orn - (i / balls.userData.targets.length) * 0.55) / 0.45);
        const ang = i * 2.39996;
        const from = new THREE.Vector3(Math.cos(ang) * 7.5, target.p.y + 2.6 + (i % 5) * 0.7, Math.sin(ang) * 7.5);
        const pos = from.lerp(target.p, local);
        pos.y += Math.sin(local * Math.PI) * 0.4 - Math.sin(Math.max(0, local - 0.85) / 0.15 * Math.PI) * 0.05;
        const scale = target.size * (0.4 + local * 0.6);
        matrix.compose(pos, new THREE.Quaternion(), new THREE.Vector3(scale, scale, scale));
        balls.setMatrixAt(i, matrix);
      });
      balls.instanceMatrix.needsUpdate = true;
      const beads = parts.ornaments.userData.beads;
      beads.count = Math.floor(smooth((orn - 0.25) / 0.75) * beads.instanceMatrix.count);
    }
    parts.crystals.visible = orn > 0.2;
    if (parts.crystals.material) parts.crystals.material.opacity = 0.55 * smooth((orn - 0.2) / 0.8);
    parts.dust.visible = grow > 0.5;
    // 模块三五角星磁吸：15–18.5s 款款下降，18.5–19.3s 加速吸附，19.3s 精准归位点亮
    const starT = clamp01((t - 14) / 5.5);
    star.visible = starT > 0;
    parts.starGlow.visible = starT > 0;
    if (starT > 0) {
      const descend = smooth(clamp01(starT / 0.75));
      const magnet = clamp01((starT - 0.75) / 0.25);
      const magnetEase = magnet * magnet * magnet;
      const y = 9.2 - descend * 2.9 - magnetEase * 0.75;
      const sway = Math.sin(starT * Math.PI * 2.2) * 0.35 * (1 - magnetEase);
      star.position.set(sway, y, Math.cos(starT * Math.PI * 1.7) * 0.22 * (1 - magnetEase));
      parts.starGlow.position.copy(star.position);
      const ignite = clamp01((t - 19.5) / 1.5);
      parts.starGlow.material.opacity = 0.3 + ignite * 0.45;
      star.scale.setScalar(1 + Math.sin(ignite * Math.PI) * 0.18);
    }
    return { grow };
  }
  return { apply };
}
