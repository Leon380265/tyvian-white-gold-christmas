/**
 * 第二阶段核心树体：Core Tree Geometry & Materials（龙娘审核定版参数）
 *
 * - 3 条主要螺旋光线（白金核心管 + 冰蓝光晕管）构成主体
 * - 2 条辅助细螺旋线增加交错与纵深
 * - 局部连接线形成真实 3D 光雕结构
 * - 少量半透明冰晶切面 + 稀疏内部光网
 * - 独立静态白金五角星，保留磁吸动画目标坐标（starTarget）
 *
 * 随机量全部走固定种子伪随机，截图与验收可复现。
 * 装饰归位、五角星磁吸、音乐、复杂运镜不在本阶段。
 */

import * as THREE from 'three';
import { PALETTE, TREE, CORE_TREE, MATERIALS } from './config.js';

/** 固定种子伪随机（mulberry32），保证每次渲染一致、可验收复现 */
function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 螺旋半径收束曲线：下部饱满、上部纤细，底部自然展开 */
function radiusAt(t) {
  return THREE.MathUtils.lerp(TREE.baseRadius, TREE.topRadius, Math.pow(t, 0.82));
}

/** 螺旋上 t∈[0,1] 处的点（0=树底，1=树顶） */
function helixPoint(phase, turns, t, radiusScale = 1) {
  const y = -TREE.height / 2 + t * TREE.height;
  const radius = radiusAt(t) * radiusScale;
  const angle = phase + t * turns * Math.PI * 2;
  return new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
}

class HelixCurve extends THREE.Curve {
  constructor(phase, turns, radiusScale = 1) {
    super();
    this.phase = phase;
    this.turns = turns;
    this.radiusScale = radiusScale;
  }
  getPoint(t, target = new THREE.Vector3()) {
    return target.copy(helixPoint(this.phase, this.turns, t, this.radiusScale));
  }
}

/** 一条螺旋光线：白金核心管 + 冰蓝光晕管（光晕不盖核心线） */
function spiralLight(phase, turns, { coreRadius, coreColor, coreOpacity, glow }) {
  const group = new THREE.Group();
  const curve = new HelixCurve(phase, turns);

  if (glow) {
    const glowMesh = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 420, CORE_TREE.glowTubeRadius, 8, false),
      new THREE.MeshBasicMaterial({
        color: PALETTE.iceBlue,
        transparent: true,
        opacity: MATERIALS.glowOpacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    group.add(glowMesh);
    const outerGlow = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 300, CORE_TREE.glowTubeRadius * 1.9, 8, false),
      new THREE.MeshBasicMaterial({
        color: PALETTE.iceBlue,
        transparent: true,
        opacity: 0.06,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    group.add(outerGlow);
  }

  const coreMesh = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 420, coreRadius, 8, false),
    new THREE.MeshBasicMaterial({
      color: coreColor,
      transparent: coreOpacity < 1,
      opacity: coreOpacity,
      toneMapped: false,
    }),
  );
  group.add(coreMesh);
  return group;
}

/** 局部连接线：相邻主螺旋之间的小弧线，形成交织光雕结构 */
function connectors(random) {
  const group = new THREE.Group();
  const material = new THREE.MeshBasicMaterial({
    color: PALETTE.platinum,
    transparent: true,
    opacity: MATERIALS.connectorOpacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  for (let i = 0; i < CORE_TREE.connectorCount; i += 1) {
    const t = 0.06 + random() * 0.88;
    const aIndex = Math.floor(random() * CORE_TREE.mainSpirals);
    const bIndex = (aIndex + 1) % CORE_TREE.mainSpirals;
    const a = helixPoint((aIndex * Math.PI * 2) / CORE_TREE.mainSpirals, CORE_TREE.mainTurns, t);
    // B 点略错开高度，连接线带自然斜度而非水平圆环
    const b = helixPoint(
      (bIndex * Math.PI * 2) / CORE_TREE.mainSpirals,
      CORE_TREE.mainTurns,
      Math.min(t + 0.035, 1),
    );
    const mid = a.clone().add(b).multiplyScalar(0.5);
    mid.y += 0.12;
    mid.multiplyScalar(0.94); // 向内微收，贴合树体曲面
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.012, 6, false), material));
  }
  return group;
}

/** 半透明冰晶切面：少量、贴近螺旋分布，银白边缘线保证纯黑背景下可见 */
function crystals(random, particleScale) {
  const count = Math.max(10, Math.round(CORE_TREE.crystalCount * (0.5 + particleScale / 2)));
  const geometry = new THREE.OctahedronGeometry(0.16, 0);
  geometry.scale(1, 1.9, 0.42); // 拉长压扁成冰晶切面
  const material = new THREE.MeshPhysicalMaterial({
    color: 0xeaf6ff,
    emissive: PALETTE.iceBlue,
    emissiveIntensity: 0.65,
    transparent: true,
    opacity: MATERIALS.crystalOpacity,
    roughness: 0.08,
    metalness: 0.05,
    flatShading: true,
    depthWrite: false,
  });
  const edgeMaterial = new THREE.LineBasicMaterial({
    color: PALETTE.platinum,
    transparent: true,
    opacity: 0.32,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const edges = new THREE.EdgesGeometry(geometry);
  const group = new THREE.Group();

  for (let i = 0; i < count; i += 1) {
    const t = 0.08 + random() * 0.86;
    const phase = random() * Math.PI * 2;
    const holder = new THREE.Group();
    holder.add(new THREE.Mesh(geometry, material));
    holder.add(new THREE.LineSegments(edges, edgeMaterial));
    holder.position.copy(helixPoint(phase, CORE_TREE.mainTurns, t, 0.82 + random() * 0.22));
    holder.rotation.set(random() * Math.PI, random() * Math.PI, random() * Math.PI);
    const scale = 0.42 + random() * 0.68;
    holder.scale.set(scale, scale, scale);
    group.add(holder);
  }
  return group;
}

/** 稀疏内部光网：内层三螺旋节点互连，只作纵深暗示 */
function innerNet() {
  const positions = [];
  const levels = 42;
  const strands = 3;
  const nodeAt = (strand, level) => {
    const t = level / (levels - 1);
    return helixPoint((strand * Math.PI * 2) / strands, CORE_TREE.mainTurns, t, 0.52);
  };
  for (let level = 0; level < levels - 1; level += 1) {
    const t = level / (levels - 1);
    // 底部减密防杂乱，中部保留交错，顶部逐渐收束
    if (t < 0.3 && level % 3 !== 0) continue;
    if (t > 0.8 && level % 2 !== 0) continue;
    for (let strand = 0; strand < strands; strand += 1) {
      const a = nodeAt(strand, level);
      const b = nodeAt((strand + 1) % strands, level + 1);
      positions.push(a.x, a.y, a.z, b.x, b.y, b.z);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return new THREE.LineSegments(
    geometry,
    new THREE.LineBasicMaterial({
      color: PALETTE.iceBlue,
      transparent: true,
      opacity: MATERIALS.netOpacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
}

/** 沿主螺旋分布的星尘 */
function stardust(random, particleScale) {
  const count = Math.round(CORE_TREE.dustCount * particleScale);
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    const t = random();
    const phase = (Math.floor(random() * CORE_TREE.mainSpirals) * Math.PI * 2) / CORE_TREE.mainSpirals;
    const p = helixPoint(phase, CORE_TREE.mainTurns, t, 0.9 + random() * 0.25);
    positions[i * 3] = p.x + (random() - 0.5) * 0.18;
    positions[i * 3 + 1] = p.y + (random() - 0.5) * 0.18;
    positions[i * 3 + 2] = p.z + (random() - 0.5) * 0.18;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  return new THREE.Points(
    geometry,
    new THREE.PointsMaterial({
      color: PALETTE.platinum,
      size: 0.05,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
}

/** 经典五角星静态模型（白金、立体、独立坐标，磁吸动画后续阶段接入） */
function createStar() {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 === 0 ? CORE_TREE.starOuterRadius : CORE_TREE.starInnerRadius;
    const angle = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: CORE_TREE.starDepth,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.045,
    bevelSegments: 2,
  });
  geometry.center();

  const star = new THREE.Mesh(
    geometry,
    new THREE.MeshPhysicalMaterial({
      color: PALETTE.platinum,
      metalness: 0.95,
      roughness: 0.14,
      emissive: PALETTE.platinum,
      emissiveIntensity: 0.32,
      flatShading: true,
    }),
  );
  star.position.y = TREE.starY;

  return star;
}

/** 柔和径向光晕贴图（程序生成，无外部素材） */
function glowSprite(color, scale, opacity) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  const c = new THREE.Color(color);
  gradient.addColorStop(0, `rgba(${c.r * 255},${c.g * 255},${c.b * 255},1)`);
  gradient.addColorStop(1, `rgba(${c.r * 255},${c.g * 255},${c.b * 255},0)`);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(canvas),
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  sprite.scale.set(scale, scale, 1);
  return sprite;
}

export function createCoreTree(particleScale = 1) {
  const random = seededRandom(20261215);
  const group = new THREE.Group();

  // 3 条主螺旋：白金核心 + 冰蓝光晕
  for (let i = 0; i < CORE_TREE.mainSpirals; i += 1) {
    group.add(
      spiralLight((i * Math.PI * 2) / CORE_TREE.mainSpirals, CORE_TREE.mainTurns, {
        coreRadius: CORE_TREE.mainTubeRadius,
        coreColor: PALETTE.whiteGold,
        coreOpacity: MATERIALS.coreOpacity,
        glow: true,
      }),
    );
  }

  // 2 条辅助细线：铂金 / 冰蓝错相，增加交错纵深
  const auxColors = [PALETTE.platinum, PALETTE.iceBlue];
  for (let i = 0; i < CORE_TREE.auxSpirals; i += 1) {
    group.add(
      spiralLight(Math.PI / 3 + i * Math.PI, CORE_TREE.auxTurns, {
        coreRadius: CORE_TREE.auxTubeRadius,
        coreColor: auxColors[i],
        coreOpacity: MATERIALS.auxOpacity,
        glow: false,
      }),
    );
  }

  group.add(connectors(random));
  group.add(innerNet());
  group.add(crystals(random, particleScale));
  group.add(stardust(random, particleScale));

  // 树顶五角星 + 其柔光；starTarget 为后续磁吸动画的吸附目标坐标
  const star = createStar();
  const starGlow = glowSprite(PALETTE.whiteGold, 2.1, 0.32);
  starGlow.position.y = TREE.starY;
  group.add(starGlow, star);
  const starTarget = new THREE.Vector3(0, TREE.starY, 0);

  // 底部极淡深蓝环境光晕，托住构图、不设实体底座
  const baseGlow = glowSprite(PALETTE.deepBlue, 6.4, 0.5);
  baseGlow.position.y = -TREE.height / 2 + 0.4;
  group.add(baseGlow);

  // 五角星与冰晶的实体材质需要光照：暖金主光 + 冰蓝轮廓光 + 微环境光
  const keyLight = new THREE.PointLight(PALETTE.whiteGold, 60, 30);
  keyLight.position.set(4, 6, 6);
  const rimLight = new THREE.PointLight(PALETTE.iceBlue, 42, 30);
  rimLight.position.set(-6, 2, -4);
  group.add(keyLight, rimLight, new THREE.AmbientLight(PALETTE.platinum, 0.55));

  function dispose() {
    group.traverse((node) => {
      node.geometry?.dispose();
      if (Array.isArray(node.material)) node.material.forEach((m) => m.dispose());
      else {
        node.material?.map?.dispose();
        node.material?.dispose();
      }
    });
  }

  return { group, star, starTarget, dispose };
}
