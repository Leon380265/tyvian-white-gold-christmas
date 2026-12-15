# Claude 独立审核（第二阶段，2026-12-15）

审核方式：网站版 Claude 克隆公开仓库通读源码 + 无头渲染实测（模型 Sonnet 5.5，免费档最高可选）。
对话：https://claude.ai/chat/36d6e793-e2ad-4c7f-850c-822a84e41768

## 关键问题与处置
- K1 上下文丢失永久兜底且循环空转 → 已修：lost 暂停、3 秒未恢复才兜底、restored 自动恢复、running 标志守护。
- K2 兜底依赖 JS 跑起、importmap 老内核黑屏 → 已修：相对路径 import 去 importmap、内联看门狗 8 秒无 boot 信号显兜底、noscript。
- K3 无弱 GPU 检测/运行时降级 → 第三阶段前排期：failIfMajorPerformanceCaveat 尝试 + 帧时间监控降档。
- K4 第三阶段动画把手未暴露 → 第三阶段开工时按其方案：parts 命名返回、状态机、setDrawRange 生长、homes 归位。

## 一般问题与处置
- G1 单随机流跨档位树体不一致 → 已修：各模块独立子种子。
- G2 灯光随树旋转 → 已修：灯光移至 scene 根。
- G3 装饰球颜色被统一 emissive 吞掉 → 已修：改 MeshStandardMaterial、低金属度，颜色已分化。
- G4 dispose 不完整 → 已修 InstancedMesh.dispose；teardown 随第三阶段重构。
- G5 旋屏缩放重置 → 已修 orientation 后 applyView。
- G6 双击复位旋转 → 已改旋转状态模型（autoRot+userRotY），双击清 userRotY 生效；移动端双击判定待真机验证。
- G7 draw call 约130、baseGlow 填充率 → 合批（连接线/冰晶/层缘环）排期第三阶段前。
- G8 low 档几何降幅小 → 排期：管段数与球分段按档缩放。
- G9 建树无异常保护 → 已修 try/catch 兜底。
- G10 文档不一致/缺 package.json → package.json 已加；自检文档待更新。

实测数据：high 130 draw call / 147k 三角面；medium 116 / 137k；low 108 / 131k。真机帧率与微信内核未测。
