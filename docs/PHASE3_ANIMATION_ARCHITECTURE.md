# 第三阶段 Animation & Motion System 架构设计（待龙娘审核）

## 时间线（总约 50 秒，统一时钟 timeline.t，状态机驱动）
| 状态 | 时长 | 内容 |
|---|---|---|
| INTRO | 0–4s | Merry Christmas 居中大字，树不可见，镜头近 |
| LINE_GROW | 4–18s | 3 主螺旋 setDrawRange 同步生长，辅线错开 15% 相位，镜头平缓跟随+轻微旋转拉远 |
| TREE_FORM | 18–26s | 枝叶层自下而上显现、光网渐入、冰晶淡入，标题缩小移底部 |
| ORNAMENT | 26–38s | 装饰球/珠链不同轨迹弧线归位（错峰），雪花飘落开始 |
| STAR_DESCEND | 38–44s | 星自上方缓慢下降，树顶留空，自转暂停 |
| STAR_MAGNET | 44–46s | 轨迹弯曲加速磁吸，精准吸附 starTarget |
| STAR_IGNITE | 46–48s | 白金光波沿螺旋扩散，整树点亮，副标题+署名淡入 |
| SHOWCASE | 48s+ | 缓慢自转、呼吸光、流动星尘、细雪、音乐循环，不重播 |

## 状态机
单一 clock（delta 钳制、后台暂停恢复不跳进度）；状态 = f(t) 纯函数，seek(t) 可跳任意点；
reduced-motion / ?still=1 直接 seek(SHOWCASE)。手势操作时暂停自动运镜与自转，松手 2.5s 平滑恢复。

## parts 接口（createCoreTree 返回）
parts = { mainSpirals[{core,glow,outer}], auxSpirals[], branchTiers[], rings, ornaments{balls,beads,homes[]},
crystals{mesh,edges,homes[]}, connectors, net, dust, star, starGlow, baseGlow }
每件装饰 home = {position, quaternion, scale, color}；起点 = home + 确定性偏移（子种子）。

## 生长方案
TubeGeometry 索引按管身排列：drawRange = floor(p*tubularSegments)*radialSegments*6，
core/glow/outer 同 p 同步；尖端加小光点 sprite 遮平切口。连接线合批后按顶点顺序逐根出现；
光网按层 drawRange；珠链 mesh.count 控制；枝叶层逐层 scale/opacity 渐入。

## 装饰归位
InstancedMesh 逐帧 setMatrixAt 插值（位置弧线+旋转 slerp+缩放），instanceMatrix DynamicDrawUsage，
动画期 frustumCulled=false，结束重算包围球。不拆独立 Mesh，draw call 不增。
冰晶边线改实例化 LineSegments（每实例边线烘焙为 InstancedBufferGeometry）或冰晶只淡入不飞入——待龙娘定。

## 星磁吸坐标
星与 starTarget 均在 treeGroup 局部坐标；下降起点在局部坐标 (0, starY+3.2, 0.6)，
三段曲线：缓降 easeOut → 弯曲加速 easeIn（横向偏移收敛）→ 吸附 easeOutBack 微弹；
STAR_DESCEND 起暂停自转与用户旋转增量，IGNITE 后平滑恢复。星光晕跟随星位置。

## 运镜
相机距离/高度为 t 的平滑函数（smoothstep 插值关键帧），无快速环绕/突变焦；
用户手势接管时运镜让位（zoom/tilt 叠加在运镜基值上）。

## 性能与降级
开场 renderer.compile 预编译 + K3 判定宽限 4s；低档缩短粒子不删阶段；
音乐 AudioContext 首次手势解锁，声音开关低存在感。
