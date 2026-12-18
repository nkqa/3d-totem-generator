# NeBux 3D Totems 参考与二改说明

本目录记录 `bedrockSrc` 中 Baby / Chibi 模型文件的来源。**这些文件不是 MIT 授权，发布前需要取得原作者许可。**

- 源包：`D:\Downloads\3D-Totems.mcpack`
- SHA-256：`33A4B10D032490F8ACCF204D040FEC1DD9950FDA078F4AAA6E2387C21B5C0CB4`
- 原作者：NeBux（NeBux Custom 3D Totems / My Chibi Totem）
- 原包许可：**All Rights Reserved**
- 用途：按用户要求对参考包做二改，接入本项目的全局模型风格选择

## 已接入的文件

| 本项目文件 | 来源 |
| --- | --- |
| `bedrockSrc/model/baby_totem_left.geo.json` | 由参考包 Baby 几何二改：手臂旋转归零并移到身体两侧（直臂） |
| `bedrockSrc/model/baby_totem_right.geo.json` | 由参考包 Baby 几何二改：手臂旋转归零并移到身体两侧（直臂） |
| `bedrockSrc/model/baby_slim_totem_left.geo.json` | 由直臂版 `baby_totem_left.geo.json` 再以 cube 中心为锚点把手臂 X 缩到 75% |
| `bedrockSrc/model/baby_slim_totem_right.geo.json` | 由直臂版 `baby_totem_right.geo.json` 再以 cube 中心为锚点把手臂 X 缩到 75% |
| `bedrockSrc/model/chibi_totem_left.geo.json` | 由参考包 Chibi 几何二改：手臂旋转归零并移到身体两侧（直臂） |
| `bedrockSrc/model/chibi_totem_right.geo.json` | 由参考包 Chibi 几何二改：手臂旋转归零并移到身体两侧（直臂） |
| `bedrockSrc/model/chibi_slim_totem_left.geo.json` | 由直臂版 `chibi_totem_left.geo.json` 再以 cube 中心为锚点把手臂 X 缩到 75% |
| `bedrockSrc/model/chibi_slim_totem_right.geo.json` | 由直臂版 `chibi_totem_right.geo.json` 再以 cube 中心为锚点把手臂 X 缩到 75% |
| `bedrockSrc/packs/animations/baby_totem.json` | `subpacks/Baby/animations/totem.json` |
| `bedrockSrc/packs/animations/baby_totem_firstperson.json` | `subpacks/Baby/animations/totem_firstperson.json` |
| `bedrockSrc/packs/animations/chibi_totem.json` | `subpacks/Chibi/animations/totem.json` |
| `bedrockSrc/packs/animations/chibi_totem_firstperson.json` | `subpacks/Chibi/animations/totem_firstperson.json` |

## 二改内容

- geometry identifier 改为 `geometry.asa_baby_totem_left/right`、`geometry.asa_baby_slim_totem_left/right`、`geometry.asa_chibi_totem_left/right`、`geometry.asa_chibi_slim_totem_left/right`，避免与原始 `geometry.totem_left/right` 冲突。
- 参考包原版手臂是向外张开的“图腾抱抱”姿态。本项目把左右手臂 cube 的旋转归零，并按身体包围盒重新放到身体两侧，改成直臂；slim 变体再从直臂版复制并缩窄。
- 除头部外，身体、手臂、腿部的所有 cube 和 pivot 的 X 坐标/尺寸再缩到 90%，让身体左右更窄；高度、前后厚度和 UV 保持不变。
- 额外生成 Baby / Chibi 的 slim 变体：复制直臂 classic 几何，以每个手臂 cube 的中心为锚点把 X 尺寸缩到 75%，保持手臂长度、旋转、最终位置和 UV 不变。这样网页里的「细手臂」按钮对幼年/Chibi 也会生效。
- 动画文件沿用参考包的 position / rotation / scale，动画名称保持 `animation.totem.animation` / `animation.totem.first_person`，由 attachable 在导出时按全局风格选择。
- 网页新增“模型风格：标准 / 幼年 / Chibi”全局选择；选择幼年或 Chibi 时只导出对应的几何和动画。
- 没有把原包的 `Totem41.png` 打进项目；用户上传的皮肤会作为 attachable 的 `totem.png` 使用。

## 动作姿势（standing / sitting / friendswine）

网页在「模型风格」之外新增「动作」全局选择，共三种姿势。三种姿势覆盖全部 12 套基础几何（standard / baby / chibi × slim / small × left / right），导出时按选择写入 `attachables/totem.json` 的 `geometry`，并打包对应的 `*_sit.geo.json` / `*_friendswine.geo.json`。二次导入图腾包时会根据 geometry identifier 自动回选姿势。

| 姿势 | identifier 特征 | 说明 |
| --- | --- | --- |
| 站着 standing | `_totem_left/right` | 原始站立几何 |
| 坐着 sitting | `_sit_totem_left/right` | 坐在矿车上的姿势 |
| 模组 Friendswine | `_friendswine_totem_left/right` | Friendswine 模组的坐姿玩偶 + 果冻压扁/回弹 + 整体自转（动态） |

坐姿来源与二改：

- 参考包：`D:\Downloads\Totem-3D-V4.mcpack`（Totem 3D V4，作者 MossValeMC，CurseForge Project ID 1629652，**All Rights Reserved**）。
- 参考几何：`__brarchive/skin doll/models.brarchive` 中的 `Skin_Doll_Minecart_Slim_Body.geo.json`，即「Minecart Doll」矿车坐姿。
- 官方骨骼角度：头 `[4,0,0]`、身体 `[-6,0,0]`、手臂 `[-28,0,±12]`、腿 `[-26,0,0]`（自然下垂略前伸，坐在矿车里的姿势）。
- 本项目按用户要求改为跨坐姿势：头 `[4,0,0]`、身体直立不旋转、手臂绕肩顶 `[−45,0,±10]`（左 `+10` / 右 `−10`，向前抬 45° 并向外张开 10°）、腿绕髋顶 `[−90,0,±20]`（左 `+20` / 右 `−20`，抬起 90° 并向两侧分开 20°）。注意本项目模型面朝 +Z：`x` 为负才是向前抬，正 `x` 会伸向后方变成跪姿；`z` 的正负需按左右侧区分（left 在 +X 侧，正 `z` 为向外）。
- cube 与 UV 全部沿用本项目原有几何，因此预览用的原始皮肤与导出用的 16×16 图腾贴图都能正确贴图。

Friendswine 动作来源与二改（2026-11-27 修正）：

- 参考模组：`D:\pcl2\.minecraft\versions\26.1.2-Fabric 0.19.2\mods\friendswine-0.2.1-NeoForge-26.1.2.jar`。
- 模型 `assets/friendswine/models/entity/doll.json` 是 Java 自定义 mesh（不是 Bedrock geometry）；重新解包核对后确认**不是躺姿**：包围盒 Y 高约 14.9、Z 深约 10.6，静态造型更接近坐姿/被握住时前倾。原先「根骨骼绕 X 轴 `-90°` 躺姿」的推断已废弃。
- 本项目已把 12 个 `_friendswine.geo.json` 改成与对应 `_sit.geo.json` 相同的坐姿骨骼（仅 identifier 保留 `_friendswine_`），即 Friendswine 动作是**叠加在坐姿上的**。
- 动态部分来自模组 Java 代码 `com/friendswine/JellyAnimation.class` + `client/DollRenderer.java`，没有骨骼关键帧，而是整只玩偶的果冻压扁/回弹 + 可选绕 Y 轴自转：`TIMES=[0, 0.25, 0.45833, 0.70833, 0.91667]`、`VALUES=[0,1,0,1,0]`（smoothstep 插值），周期 `0.91667s`；默认 `compressionPercent=50`、`widthPercent=50`、`rotationSpeed=1`，即压扁到高度 0.5 / 宽度 1.5、每周期转 360°。
- 本项目实现：`bedrockSrc/packs/animations/friendswine.json` 定义 `animation.totem.friendswine`（左右手根骨骼果冻 + 自转，缩放取模组原始幅度：游戏端压缩帧 `[0.6,0.2,0.4]`（相对基础 `0.4` 即宽 1.5 倍 / 高 0.5 倍），网页预览对应 `[1.5,0.5,1]`，果冻压扁更明显），选 Friendswine 姿势时写入 `attachables/totem.json` 的 `animations`/`scripts.animate` 并随包导出；网页预览在卡片里用 `setInterval` 循环播放同一动画（无头/后台标签页下 `requestAnimationFrame` 会被限速，故不用 rAF）。动作显示名为模组名 **Friendswine**，不再叫「模组」。
- 动画修复（2026-11-27）：`friendswine.json` 初版把基础手持变换覆盖成了 `scale=[1,1,1]` / `rotation=[0,0,0]`，导致玩偶在手里变大、朝向错乱，看起来像动画不生效。已改为保留 `totem.json` 的基础变换（position `[±0.5,-3,-6]`、`scale 0.4`），只在关键帧上叠加果冻缩放与 Y 轴 360° 自转。重新导出 mcpack 解包确认：`animations/friendswine.json`、`attachables/totem.json` 的 `animations.friendswine`、`scripts.animate` 的 `!c.is_first_person` 条件均正确写入，`rightitem` / `leftitem` 骨骼名与 Friendswine 几何一致。
- 第一人称动画（2026-11-27）：原 `scripts.animate` 第一人称走静态 `animation.totem.first_person`，没有果冻/自转，所以第一人称看不到动画。导出时现在按当前模型风格读取对应的 `*_totem_firstperson.json`，保留其 position/rotation/scale 基础值，叠加 Y 轴 360° 自转与 1.5/0.5 果冻缩放，生成 `animations/friendswine_firstperson.json`（`animation.totem.friendswine.first_person`），并把 `scripts.animate` 改为 `friendswine_fp: c.is_first_person` + `friendswine: !c.is_first_person`。
- 第三人称旋转轴（2026-11-27）：`friendswine.json` 的 rotation 初版沿用第三人称基础 `[90,0,180]`，该角度让坐姿玩偶背朝下平躺，绕 Y 轴转就成了「背贴地打转」。已改为 `[0,0,0] → [0,360,0]`，玩偶腿朝下、身体竖直原地自转，与网页预览一致。
- 自定义音效（2026-12-05）：选「邦友的酒」动作时，导出包会附带一段 7.45 秒的 ogg 音效（源自 `lv_0_20261205123731.mp4`，用 ffmpeg 转成 44.1kHz 立体声 Vorbis）。实现为纯资源包方案：`sounds/bang_friend_wine.ogg` + `sounds/sound_definitions.json` 覆盖基岩版图腾被使用（保命触发）时播放的原版音效事件 `random.totem`（Mojang 官方示例包中对应 `sounds/random/use_totem`）。这样音效只在图腾实际被使用时播放，拿在手里、切换视角都不会响。已删除早先用 attachable `sound_effects` + 独立动画 `animation.totem.friendswine.sound` 无条件触发的方案。解包验证：ogg 字节与源文件 MD5 一致，音效定义事件为 `random.totem`，`scripts.animate` 只剩第一/第三人称果冻动画。

## 已知限制

- Baby / Chibi 几何的 per-face UV 里 `down` 面用负值 `uv_size`（如 `[4,-4]`），采样区域为 `[uv[1]-h, uv[1])`。2026-11-27 第二轮复核发现：第一步批量修正只覆盖了「同时有 `up` 和 `down` 面」的 132 个 cube，漏掉了 Baby 脚掌里**缺 `up` 面**的 cube，所以站/坐/模组姿势下右腿底部仍有空洞。最终按 Chibi 的正确结构统一修正 Baby 全部 12 个几何文件里的 `totem_left_foot` / `totem_right_foot`：以 `east.uv` 为基准，`down.uv = [east.x + 8, east.y]`（右腿 c0 从 `[24,52]`/`[8,52]` 纠为 `[8,52]`/`[8,36]`），并补上 `up.uv = [east.x + 4, east.y - 4]`、`uv_size = [4,4]`。修完后 Baby 的脚掌 UV 与 Chibi 标准结构完全一致，底部/顶面采样不再落进透明区。这是几何文件本身的错误，游戏里同样存在，因此直接修文件而不是在预览层绕过；`totem-preview.js` 里此前尝试的 `fixPreviewNegativeUv()` 已移除（它对负 `uv_size` 的处理方向是错的，会造成 1px 偏移）。
- 粗细手臂（slim / small）切换对 Standard 与 Baby / Chibi 的行为不同：
  - Standard 的 slim / small 手臂 cube 使用 simple UV（起点相同，如 `[40,16]`），cube X 从 4 缩到 3 时，渲染器按 cube 尺寸自动展开 UV，贴图自动适配细手臂，无需手改 UV。
  - Baby / Chibi 的 slim 变体用的是 per-face UV。二改时只把 cube X 缩到 75%（如 2.7→2.025、1.8→1.35），但 per-face UV 仍照抄 small 的 4px 布局，导致细手臂仍采样粗手臂的 UV 宽度。2026-11-27 已把 12 个 `*_slim_*.geo.json` 里 `totem_left_hand` / `totem_right_hand` 的 `north`、`south`、`up`、`down` 面 `uv_size[0]` 从 4 改为 3，与缩窄后的 X 尺寸对齐；`east` / `west` 对应 Z 深度，未缩，保持 4px。修完后已在 Blockbench 重新导入 baby/chibi 的站姿、坐姿、Friendswine slim 模型，无报错。
  - `buildTotemTexture(..., smallHand)` 的 `smallHand` 参数是兼容保留项，不需要靠重排贴图来适配细手臂；网页预览仍使用 `entry.data` 里的原始皮肤展开图（模型 UV 就是标准玩家皮肤布局），而不是二次导入的 16×16 图腾贴图（降采样含大量透明像素），这样卡片预览才和游戏里一致。
- 非头部部件做了 90% 的 X 轴压缩，贴图在左右方向会轻微压缩；UV 没有重映射，需要进游戏确认。
- 参考包原版只有头部有 overlay cube；本项目给 Baby / Chibi 的身体补了第二层 body overlay（`inflate: 0.5`），给 Chibi 左右腿补了 leg overlay（`inflate: 0.1`，贴近腿部，避免外扩过大）。Baby 腿原本就有内外两个 cube，保留原样。
- 参考包 Chibi 腿部的正面 UV 只有 2px 宽，会把中间 2px 拉伸到整条腿。本项目把 Chibi 左右腿的 UV 改为标准皮肤的 4px 腿布局，修复正面贴图。
- 参考包按 64×64 皮肤设计；128×128 皮肤可能需要进游戏确认 UV 是否仍然正确。
- 动画 position / scale 直接沿用参考包，尚未在基岩版游戏内重新校准。
- 这些文件是 All Rights Reserved 的二改，公开发布前必须取得作者授权。

## 模型检查流程（必须）

**每次修改 `bedrockSrc/model/` 下的模型后，必须使用 [Blockbench Web 版](https://web.blockbench.net/) 打开检查，确认几何能正常导入、cube 结构完整、姿势正确，之后才算完成。** 网页自带的 `bedrock-skin` 预览渲染器能力有限（例如不支持 per-face UV 的负 `uv_size`），不能作为唯一验收依据。

检查方法：打开 `https://web.blockbench.net/`，点「文件 → 打开模型」导入对应的 `*.geo.json`，在 3D 视图里确认模型结构、骨骼分组与姿势无误且无报错。

本次（2026-11-27）已用 Blockbench 检查以下模型，全部正常导入、无报错；第二轮 UV 修复后又重新导入 `baby_slim_totem_left_sit.geo.json` 复核，脚面 UV 分区正常、无导入错误：

| 模型 | 结果 |
| --- | --- |
| `totem_left_slim_sit.geo.json` | 正常（12 cube，头/身体/张开的双臂/抬起的双腿） |
| `baby_slim_totem_left_sit.geo.json` | 正常（13 cube，结构完整，脚掌 up/down 面修复后复核） |
| `chibi_slim_totem_left_sit.geo.json` | 正常（13 cube，结构完整） |
| `totem_left_slim_friendswine.geo.json` | 正常（12 cube，横躺造型） |

## 许可提醒

All Rights Reserved 意味着不能直接再分发这些模型/动画。当前二改仅用于本项目工作区；如果要公开发布包含这些文件的生成器或资源包，请先联系 NeBux 取得授权，或把这些文件替换成自己重写的模型。
