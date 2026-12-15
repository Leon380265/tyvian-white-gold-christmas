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

import * as THREE from '../lib/three.module.js?v=20261215o';
import { PALETTE, TREE, CORE_TREE, MATERIALS } from './config.js?v=20261215o';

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

/** 合并同材质几何为一个 draw call（龙娘/Claude 性能要求） */
function mergeGeometries(geometries) {
  let vertexCount = 0;
  let indexCount = 0;
  for (const g of geometries) {
    vertexCount += g.attributes.position.count;
    indexCount += g.index ? g.index.count : g.attributes.position.count;
  }
  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const indices = new Uint32Array(indexCount);
  let vOff = 0;
  let iOff = 0;
  for (const g of geometries) {
    positions.set(g.attributes.position.array, vOff * 3);
    if (g.attributes.normal) normals.set(g.attributes.normal.array, vOff * 3);
    if (g.index) {
      for (let i = 0; i < g.index.count; i += 1) indices[iOff + i] = g.index.array[i] + vOff;
      iOff += g.index.count;
    } else {
      for (let i = 0; i < g.attributes.position.count; i += 1) indices[iOff + i] = i + vOff;
      iOff += g.attributes.position.count;
    }
    vOff += g.attributes.position.count;
    g.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  return merged;
}

/** 一条螺旋光线：白金核心管 + 冰蓝光晕管（光晕不盖核心线） */
function spiralLight(phase, turns, { coreRadius, coreColor, coreOpacity, glow }) {
  const group = new THREE.Group();
  const curve = new HelixCurve(phase, turns);
  const parts = { group, curve, phase, turns, core: null, glow: null, outer: null };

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
    parts.glow = glowMesh;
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
    outerGlow.name = 'outerGlow';
    parts.outer = outerGlow;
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
  parts.core = coreMesh;
  group.add(coreMesh);
  return parts;
}

/** 局部连接线：相邻主螺旋之间的小弧线，形成交织光雕结构 */
function connectors(random) {
  const geometries = [];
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
    geometries.push({ geo: new THREE.TubeGeometry(curve, 24, 0.012, 6, false), y: (a.y + b.y) / 2 });
  }
  geometries.sort((x, y) => x.y - y.y); // 合批后按高度排序，生长自下而上
  return new THREE.Mesh(mergeGeometries(geometries.map((g) => g.geo)), material);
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
  const instanced = new THREE.InstancedMesh(geometry, material, count);
  const edgePositions = [];
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const edgePos = edges.attributes.position;

  for (let i = 0; i < count; i += 1) {
    const t = 0.08 + random() * 0.86;
    const phase = random() * Math.PI * 2;
    const position = helixPoint(phase, CORE_TREE.mainTurns, t, 0.82 + random() * 0.22);
    euler.set(random() * Math.PI, random() * Math.PI, random() * Math.PI);
    quaternion.setFromEuler(euler);
    const scale = 0.42 + random() * 0.68;
    matrix.compose(position, quaternion, new THREE.Vector3(scale, scale, scale));
    instanced.setMatrixAt(i, matrix);
    const v = new THREE.Vector3();
    for (let j = 0; j < edgePos.count; j += 1) {
      v.fromBufferAttribute(edgePos, j).applyMatrix4(matrix);
      edgePositions.push(v.x, v.y, v.z);
    }
  }
  const edgeGeometry = new THREE.BufferGeometry();
  edgeGeometry.setAttribute('position', new THREE.Float32BufferAttribute(edgePositions, 3));
  group.add(instanced, new THREE.LineSegments(edgeGeometry, edgeMaterial));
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

/**
 * 切面五角星：前后各一个尖点 + 十个轮廓点，20 个三角切面。
 * 光线在切面间明暗交替，是真立体星顶饰，不是挤出的平板贴片
 * （老大 2026-12-15 反馈原星太假后改此结构）。
 */
function createStar() {
  const rim = [];
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 === 0 ? CORE_TREE.starOuterRadius : CORE_TREE.starInnerRadius;
    const angle = (i / 10) * Math.PI * 2 + Math.PI / 2;
    rim.push(new THREE.Vector3(Math.cos(angle) * radius, Math.sin(angle) * radius, 0));
  }
  const front = new THREE.Vector3(0, 0, CORE_TREE.starDepth / 2);
  const back = new THREE.Vector3(0, 0, -CORE_TREE.starDepth / 2);
  const positions = [];
  const shades = [];
  const bright = new THREE.Color(0xffffff);
  const mid = new THREE.Color(0xeafbff);
  const dark = new THREE.Color(0xa8e8ff);
  for (let i = 0; i < 10; i += 1) {
    const a = rim[i];
    const b = rim[(i + 1) % 10];
    positions.push(front.x, front.y, front.z, a.x, a.y, a.z, b.x, b.y, b.z);
    positions.push(back.x, back.y, back.z, b.x, b.y, b.z, a.x, a.y, a.z);
    const c = i % 2 === 0 ? bright : dark;
    shades.push(c.r, c.g, c.b, c.r, c.g, c.b, c.r, c.g, c.b);
    shades.push(mid.r, mid.g, mid.b, mid.r, mid.g, mid.b, mid.r, mid.g, mid.b);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(shades, 3));
  geometry.computeVertexNormals(); // 非索引几何：每切面独立法线

  const star = new THREE.Mesh(
    geometry,
    new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      metalness: 0.0,
      roughness: 0.22,
      emissive: 0xa8e8ff,
      emissiveIntensity: 1.65,
      toneMapped: false,
      flatShading: true,
    }),
  );
  star.position.y = TREE.starY;
  return star;
}

/**
 * 分层枝叶：9 层下垂枝弧 + 层缘微光环，给出圣诞树的层叠轮廓。
 * 每层一条枝几何 InstancedMesh 绕圈复制，draw call 只增 9 个。
 */
function branchTiers(random) {
  const group = new THREE.Group();
  const branchCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0.76, 0.14, 0),
    new THREE.Vector3(0.92, 0.02, 0.16),
    new THREE.Vector3(1, -0.3, 0.3),
  );
  const branchGeometry = new THREE.TubeGeometry(branchCurve, 14, 0.016, 5, false);
  const branchMaterial = new THREE.MeshBasicMaterial({
    color: PALETTE.platinum,
    transparent: true,
    opacity: 0.26,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const ringMaterial = new THREE.MeshBasicMaterial({
    color: PALETTE.iceBlue,
    transparent: true,
    opacity: 0.08,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const ringGeometries = [];
  const tiers = [];

  for (let tier = 0; tier < CORE_TREE.tierCount; tier += 1) {
    const t = tier / (CORE_TREE.tierCount - 1); // 0=底层 1=顶层
    const y = -TREE.height / 2 + 0.55 + t * (TREE.height - 1.5);
    const radius = radiusAt(0.05 + t * 0.88) * 1.04;
    const count = Math.round(THREE.MathUtils.lerp(26, 12, t));
    const branches = new THREE.InstancedMesh(branchGeometry, branchMaterial, count);
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2 + tier * 0.37 + (random() - 0.5) * 0.08;
      quaternion.setFromAxisAngle(up, -angle);
      const droop = 0.85 + random() * 0.4;
      matrix.compose(
        new THREE.Vector3(0, y, 0),
        quaternion,
        new THREE.Vector3(radius, droop, radius),
      );
      branches.setMatrixAt(i, matrix);
    }
    tiers.push(branches);
    group.add(branches);

    const ringGeometry = new THREE.TorusGeometry(radius, 0.012, 6, 72);
    ringGeometry.rotateX(Math.PI / 2);
    ringGeometry.translate(0, y - 0.3, 0);
    ringGeometries.push(ringGeometry);
  }
  const rings = new THREE.Mesh(mergeGeometries(ringGeometries), ringMaterial);
  group.add(rings);
  return { group, tiers, rings };
}

/** 二级侧枝：每层主枝两侧分叉，InstancedMesh 一批 */
function sideBranches(random) {
  const curve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0.3, 0.08, 0),
    new THREE.Vector3(0.62, 0.0, 0.18),
    new THREE.Vector3(0.88, -0.34, 0.34),
  );
  const geometry = new THREE.TubeGeometry(curve, 10, 0.01, 5, false);
  const material = new THREE.MeshBasicMaterial({
    color: PALETTE.platinum, transparent: true, opacity: 0.4,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  });
  const perTier = 22;
  const instanced = new THREE.InstancedMesh(geometry, material, perTier * CORE_TREE.tierCount);
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  let idx = 0;
  for (let tier = 0; tier < CORE_TREE.tierCount; tier += 1) {
    const tt = tier / (CORE_TREE.tierCount - 1);
    const y = -TREE.height / 2 + 0.55 + tt * (TREE.height - 1.5);
    const radius = radiusAt(0.05 + tt * 0.88) * 1.04;
    for (let i = 0; i < perTier; i += 1) {
      const angle = (i / perTier) * Math.PI * 2 + tier * 0.37 + (i % 2 ? 0.32 : -0.32) + (random() - 0.5) * 0.1;
      quaternion.setFromAxisAngle(up, -angle);
      const droop = 0.8 + random() * 0.45;
      matrix.compose(new THREE.Vector3(0, y, 0), quaternion, new THREE.Vector3(radius, droop, radius));
      instanced.setMatrixAt(idx, matrix);
      idx += 1;
    }
  }
  return instanced;
}

/** 内部光粒填充：锥体体积内数千发光粒子，树芯发光有体积（老大 2026-12-15 反馈内部太空） */
function innerParticles(random, particleScale) {
  const count = Math.round(4000 * particleScale);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const palette = [new THREE.Color(PALETTE.platinum), new THREE.Color(PALETTE.iceBlue), new THREE.Color(PALETTE.whiteGold)];
  for (let i = 0; i < count; i += 1) {
    const t = Math.pow(random(), 0.8);
    const angle = random() * Math.PI * 2;
    const band = random();
    const rFrac = band < 0.55 ? Math.sqrt(random()) * 0.45 : band < 0.85 ? 0.45 + random() * 0.35 : 0.8 + random() * 0.18;
    const r = radiusAt(t) * rFrac;
    positions[i * 3] = Math.cos(angle) * r;
    positions[i * 3 + 1] = -TREE.height / 2 + t * TREE.height;
    positions[i * 3 + 2] = Math.sin(angle) * r;
    const cw = random();
    const c = palette[cw < 0.55 ? 0 : cw < 0.85 ? 1 : 2];
    const dim = 0.35 + random() * 0.65;
    colors[i * 3] = c.r * dim;
    colors[i * 3 + 1] = c.g * dim;
    colors[i * 3 + 2] = c.b * dim;
  }
  const order = [...Array(count).keys()].sort((a, b) => positions[a * 3 + 1] - positions[b * 3 + 1]);
  const sortedPos = new Float32Array(count * 3);
  const sortedCol = new Float32Array(count * 3);
  order.forEach((src, dst) => {
    sortedPos.set(positions.subarray(src * 3, src * 3 + 3), dst * 3);
    sortedCol.set(colors.subarray(src * 3, src * 3 + 3), dst * 3);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(sortedPos, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(sortedCol, 3));
  return new THREE.Points(geometry, new THREE.PointsMaterial({
    size: 0.06,
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }));
}

/** 针叶簇：沿枝叶层表面密布短针点，打破光滑轮廓 */
function needleClusters(random, particleScale) {
  const count = Math.round(2200 * particleScale);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const palette = [new THREE.Color(PALETTE.platinum), new THREE.Color(PALETTE.iceBlue), new THREE.Color(0xcfe6ff)];
  for (let i = 0; i < count; i += 1) {
    const tier = Math.floor(random() * CORE_TREE.tierCount);
    const tt = tier / (CORE_TREE.tierCount - 1);
    const yBase = -TREE.height / 2 + 0.55 + tt * (TREE.height - 1.5);
    const radius = radiusAt(0.05 + tt * 0.88) * 1.04;
    const angle = random() * Math.PI * 2;
    const along = 0.55 + random() * 0.5;
    const droop = -0.3 * Math.pow(along, 2) + (random() - 0.5) * 0.22;
    positions[i * 3] = Math.cos(angle) * radius * along + (random() - 0.5) * 0.14;
    positions[i * 3 + 1] = yBase + droop;
    positions[i * 3 + 2] = Math.sin(angle) * radius * along + (random() - 0.5) * 0.14;
    const c = palette[Math.floor(random() * palette.length)];
    const dim = 0.4 + random() * 0.6;
    colors[i * 3] = c.r * dim;
    colors[i * 3 + 1] = c.g * dim;
    colors[i * 3 + 2] = c.b * dim;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return new THREE.Points(geometry, new THREE.PointsMaterial({
    size: 0.045,
    vertexColors: true,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }));
}

/** 枝叶体积壳：每层抖动锥面，锯齿轮廓+半透明深蓝银，主体不再是光滑螺旋 */
function foliageShells(random) {
  const geometries = [];
  for (let tier = 0; tier < CORE_TREE.tierCount; tier += 1) {
    const tt = tier / (CORE_TREE.tierCount - 1);
    const y = -TREE.height / 2 + 0.55 + tt * (TREE.height - 1.5);
    const radius = radiusAt(0.05 + tt * 0.88) * 1.02;
    const geo = new THREE.ConeGeometry(radius, 1.35, 48, 3, true);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const jitter = 1 + (random() - 0.5) * 0.16;
      pos.setX(i, x * jitter);
      pos.setZ(i, z * jitter);
      pos.setY(i, pos.getY(i) + (random() - 0.5) * 0.1);
    }
    geo.computeVertexNormals();
    geo.translate(0, y - 0.15, 0);
    geometries.push(geo);
  }
  return new THREE.Mesh(mergeGeometries(geometries), new THREE.MeshStandardMaterial({
    color: 0x2a4a73,
    emissive: PALETTE.deepBlue,
    emissiveIntensity: 0.35,
    transparent: true,
    opacity: 0.34,
    roughness: 0.9,
    metalness: 0.1,
    flatShading: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  }));
}

/** 细雪：全屏缓落雪花，循环下落（老大 2026-12-15 要求） */
function snowfall(random, particleScale) {
  const count = Math.round(1400 * particleScale);
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    positions[i * 3] = (random() - 0.5) * 16;
    positions[i * 3 + 1] = (random() - 0.5) * 14;
    positions[i * 3 + 2] = (random() - 0.5) * 10 - 1;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const snow = new THREE.Points(geometry, new THREE.PointsMaterial({
    color: 0xffffff,
    size: 0.09,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }));
  snow.userData.speeds = Float32Array.from({ length: count }, () => 0.25 + random() * 0.5);
  return snow;
}

/** 悬挂装饰球 + 珠链：圣诞树的标志性挂饰，InstancedMesh 合批 */
function ornaments(random, particleScale) {
  const group = new THREE.Group();
  const colors = [PALETTE.whiteGold, PALETTE.platinum, PALETTE.iceBlue, 0x6fb7ff];
  const count = Math.round(CORE_TREE.ornamentCount * (0.6 + particleScale * 0.4));
  const balls = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 20, 14),
    new THREE.MeshStandardMaterial({
      metalness: 0.35,
      roughness: 0.3,
      emissive: 0x222222,
    }),
    count,
  );
  const matrix = new THREE.Matrix4();
  for (let i = 0; i < count; i += 1) {
    const t = 0.06 + (i / count) * 0.86 + (random() - 0.5) * 0.03;
    const phase = i * 2.39996; // 黄金角分布，绕树均匀不排队
    const p = helixPoint(phase, 0, t, 1.02);
    p.y -= 0.18;
    const size = THREE.MathUtils.lerp(0.13, 0.07, t) * (0.85 + random() * 0.4);
    matrix.compose(p, new THREE.Quaternion(), new THREE.Vector3(size, size, size));
    balls.setMatrixAt(i, matrix);
    (balls.userData.targets ??= []).push({ p: p.clone(), size });
    balls.setColorAt(i, new THREE.Color(colors[i % colors.length]));
  }
  group.add(balls);
  group.userData.balls = balls;

  const beadCount = Math.round(CORE_TREE.beadCount * particleScale);
  const beads = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.032, 10, 8),
    new THREE.MeshBasicMaterial({ color: PALETTE.whiteGold, toneMapped: false }),
    beadCount,
  );
  for (let i = 0; i < beadCount; i += 1) {
    const t = i / (beadCount - 1);
    const p = helixPoint(Math.PI / 5, CORE_TREE.mainTurns, t, 1.0);
    matrix.compose(p, new THREE.Quaternion(), new THREE.Vector3(1, 1, 1));
    beads.setMatrixAt(i, matrix);
  }
  group.add(beads);
  group.userData.beads = beads;
  return group;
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
  const sub = (salt) => seededRandom(20261215 ^ salt);
  const group = new THREE.Group();

  const parts = { mainSpirals: [], auxSpirals: [] };
  for (let i = 0; i < CORE_TREE.mainSpirals; i += 1) {
    const spiral = spiralLight((i * Math.PI * 2) / CORE_TREE.mainSpirals, CORE_TREE.mainTurns, {
      coreRadius: CORE_TREE.mainTubeRadius,
      coreColor: PALETTE.whiteGold,
      coreOpacity: MATERIALS.coreOpacity,
      glow: true,
    });
    parts.mainSpirals.push(spiral);
    group.add(spiral.group);
  }

  // 2 条辅助细线：铂金 / 冰蓝错相，增加交错纵深
  const auxColors = [PALETTE.platinum, PALETTE.iceBlue];
  for (let i = 0; i < CORE_TREE.auxSpirals; i += 1) {
    const spiral = spiralLight(Math.PI / 3 + i * Math.PI, CORE_TREE.auxTurns, {
      coreRadius: CORE_TREE.auxTubeRadius,
      coreColor: auxColors[i],
      coreOpacity: MATERIALS.auxOpacity,
      glow: false,
    });
    parts.auxSpirals.push(spiral);
    group.add(spiral.group);
  }

  const branches = branchTiers(sub(0x1111));
  parts.branchTiers = branches.tiers;
  parts.rings = branches.rings;
  group.add(branches.group);
  parts.ornaments = ornaments(sub(0x2222), particleScale);
  group.add(parts.ornaments);
  parts.connectors = connectors(sub(0x3333));
  group.add(parts.connectors);
  parts.net = innerNet();
  group.add(parts.net);
  parts.crystals = crystals(sub(0x4444), particleScale);
  group.add(parts.crystals);
  const dust = stardust(sub(0x5555), particleScale);
  dust.name = 'dust';
  parts.sideBranches = sideBranches(sub(0xaaaa));
  group.add(parts.sideBranches);
  parts.foliage = foliageShells(sub(0x8888));
  group.add(parts.foliage);
  parts.innerParticles = innerParticles(sub(0x6666), particleScale);
  group.add(parts.innerParticles);
  parts.needles = needleClusters(sub(0x7777), particleScale);
  group.add(parts.needles);
  parts.snow = snowfall(sub(0x9999), particleScale);
  group.add(parts.snow);
  parts.dust = dust;
  group.add(dust);

  // 树顶五角星 + 其柔光；starTarget 为后续磁吸动画的吸附目标坐标
  const star = createStar();
  const starGlow = glowSprite(PALETTE.whiteGold, 2.1, 0.32);
  starGlow.position.y = TREE.starY;
  parts.starGlow = starGlow;
  group.add(starGlow, star);
  const starTarget = new THREE.Vector3(0, TREE.starY, 0);
  parts.tipGlow = glowSprite(PALETTE.whiteGold, 0.9, 0.85);
  parts.tipGlow.visible = false;
  group.add(parts.tipGlow);

  // 底部极淡深蓝环境光晕，托住构图、不设实体底座
  const baseGlow = glowSprite(PALETTE.deepBlue, 6.4, 0.5);
  baseGlow.name = 'baseGlow';
  baseGlow.position.y = -TREE.height / 2 + 0.4;
  parts.baseGlow = baseGlow;
  group.add(baseGlow);

  // 五角星与冰晶的实体材质需要光照：暖金主光 + 冰蓝轮廓光 + 微环境光
  const keyLight = new THREE.PointLight(PALETTE.whiteGold, 60, 30);
  keyLight.position.set(4, 6, 6);
  const rimLight = new THREE.PointLight(PALETTE.iceBlue, 42, 30);
  rimLight.position.set(-6, 2, -4);
  const lights = new THREE.Group();
  lights.add(keyLight, rimLight, new THREE.AmbientLight(PALETTE.platinum, 0.55));

  function dispose() {
    group.traverse((node) => {
      if (node.isInstancedMesh) node.dispose();
      node.geometry?.dispose();
      if (Array.isArray(node.material)) node.material.forEach((m) => m.dispose());
      else {
        node.material?.map?.dispose();
        node.material?.dispose();
      }
    });
  }

  return { group, lights, star, starTarget, parts, dispose };
}
