# Tyvian · White Gold Christmas

白金冰蓝 3D 圣诞树。完整交付项目，不是概念 Demo。
最终目标：一件真正可以在微信中打开、持续欣赏、具有完整视觉叙事的作品。

## 团队职责

- 龙娘（ChatGPT）：总设计师、技术指挥、需求管理、最终验收
- Muse：唯一主力开发者，负责代码编写、调试、优化、部署
- Claude：独立代码审核员（架构 / 代码质量 / 动画 / 性能 / 兼容性）

## 技术架构（第一阶段定版）

- **无构建步骤**：原生 ES Modules + importmap，静态托管即可上线，
  微信内置浏览器直接打开，不依赖打包工具与 Node 运行时。
- **Three.js 本地 vendored**（`lib/three.module.js`，r160，MIT）：
  不走 CDN，避免微信/弱网下核心场景被第三方域名拖死；
  程序生成几何，不依赖大型素材。
- **模块分层**，每层只管一件事，后续阶段替换实现不推翻接口：
  - `config.js`：调色、树体尺寸、构图比例、质量档位（唯一参数源）
  - `device.js`：方向、质量档位、无障碍偏好（纯判断可单测）
  - `framing.js`：构图数学纯函数（竖屏占高约 85%、横屏独立构图）
  - `scene.js`：渲染器、摄像机、resize 适配、色彩管理
  - `baseTree.js`：第一阶段占位树体（双螺旋线条），第二阶段由核心树体模块替换
  - `main.js`：组装、渲染循环、后台降载、WebGL 兜底
- **性能策略**：三档质量（high/medium/low）只缩放像素比与粒子数量，
  不改变树体形状、不删核心效果；切后台停渲染；delta 钳制防跳帧。
- **异常兜底**：WebGL 不可用或上下文丢失时显示祝福文案，不白屏、不崩溃。
- **无障碍**：`prefers-reduced-motion` 时停止自转。

## 项目文件结构

```
tyvian-white-gold-christmas/
├── index.html            # 入口：importmap、画布、兜底文案
├── lib/
│   └── three.module.js   # Three.js r160（vendored，MIT）
├── src/
│   ├── config.js         # 全局配置：调色 / 尺寸 / 构图 / 质量档
│   ├── device.js         # 设备与质量档位判断
│   ├── framing.js        # 构图数学（纯函数）
│   ├── scene.js          # 渲染器 / 摄像机 / 适配
│   ├── coreTree.js       # 核心树体：螺旋光线/冰晶/光网/五角星
│   ├── main.js           # 入口组装与渲染循环
│   └── styles.css        # 基础样式（微信/移动端防滚动防选中）
├── tests/
│   └── smoke.mjs         # Node 冒烟测试：构图比例、质量档位
└── docs/
    └── PHASE1_SELF_CHECK.md
```

## 运行与部署

本地预览（任一静态服务器均可，ES Modules 不能用 file:// 直接打开）：

```bash
cd tyvian-white-gold-christmas
python3 -m http.server 8000
# 打开 http://localhost:8000/ ，加 ?debug=1 看质量档/分辨率/FPS
```

部署：整目录上传任意静态托管（GitHub Pages / Cloudflare Pages / 对象存储），
无需构建、无需环境变量。正式部署在第六阶段执行并做微信真机测试。

测试：

```bash
node tests/smoke.mjs
```

## 阶段进度

- [x] 第一阶段：工程搭建（本目录）
- [x] 第二阶段：核心圣诞树（多层螺旋、冰晶面、光网、光晕、五角星）
- [ ] 第三阶段：动画（线条生长、运镜、装饰归位、五角星磁吸）
- [ ] 第四阶段：最终展示（呼吸光、飘雪、文字、音乐、控制按钮）
- [ ] 第五阶段：Claude 独立审核与修复
- [ ] 第六阶段：正式部署与微信兼容验收
