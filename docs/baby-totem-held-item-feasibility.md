# 幼年图腾“双手捧物品”可行性方案（纯单资源包 / 独立图片文件版）

## 实现状态（平面物品版已完成，2026-11-28）

按用户“先开始做平面的物品，根据文档来”的要求，已完成**平面物品版**并通过浏览器端到端验证：

### 已知问题修复：细手臂手底部贴图偏移（2026-11-29）

现象：细手臂（slim）图腾模型的手底部（手掌 `down` 面）贴图看起来偏移了一格；用户实测描述为“细手臂用的还是粗手臂 UV，手底部贴图偏移了”。

根因：**不是 `buildTotemTexture()` 的贴图映射问题，而是 slim 模型自身的 `down` 面 UV 起点没跟着收窄**。标准 slim 手臂 cube 是 3px 宽，`down` 面起点应比 `north` 面右移 3px（例如 `[44,16]` 的 `down` 为 `[47,16]`）；但 Baby / Chibi 的 slim 变体在二改时只把 `down.uv_size[0]` 从 4 改成 3，起点却仍沿用粗手臂的 4px 布局（`[48,20]` 而不是 `[47,20]`），于是手底部实际采样到了偏右一格的像素。之前 `skin-texture.js` 里对 `x>=9` 整体右移的旧逻辑是为了绕过这个错误，但它会在图腾贴图正中间撕出空缝、导致手持材质裂开，所以已废弃，**不应恢复**。

修复：只改模型文件，不动贴图映射。把所有 slim 几何里手部 `down.uv_size[0] === 3` 的 cube 的 `down.uv[0]` 左移 1px（`48→47`、`56→55`、`40→39`），覆盖 baby / chibi × standing / sit / friendswine × left / right 共 12 个模型、42 处 `down` 面（standard 的 slim 模型本就用标准 box UV，未改动）。验证脚本确认每处 `downX - northX === 3`，与标准 slim 规则一致。UTF-8/JSON 格式校验通过。

按项目规则用 web.blockbench.net 打开 `baby_slim_totem_left_sit.geo.json`，模型正常导入、结构完整、无报错；截图存档：`docs/model-check/2026-11-29/baby_slim_totem_left_sit-downuv-fixed-preview.png`。

### 已知问题修复：主手/副手显示不一致（2026-11-29）

现象：游戏里主手持图腾和副手持图腾看起来不一样，比如左腿角度、手臂角度。

根因：**Baby / Chibi 的 right 模型和 left 模型骨骼不对称**。具体有三类问题：
1. right 模型里本该叫 `totem_left_hand` / `totem_left_foot` 的骨骼被误命名为重复的 `totem_right_hand` / `totem_right_foot`（一个模型里出现两个同名骨骼），导致其中一只手/腿的骨骼变换被覆盖或丢失。
2. sit / friendswine 的第二个 foot 骨骼 rotation 是 `[-90,0,-20]`，而对应的 left 模型是 `[-90,0,20]`，角度符号相反。
3. Baby 系列第二个 foot 的 `up` 面 UV 起点是 `[20,48]`，left 模型是 `[4,48]`，贴图错位。

动画文件（`baby_totem.json` 等）里 `rightitem` 与 `leftitem` 的 position/rotation/scale 完全一致，不是动画的问题。

修复：把 12 个 Baby/Chibi right 模型（baby/chibi × slim/small × standing/sit/friendswine）的骨骼数据按骨骼名对齐到对应 left 模型（只保留 root 名 `rightitem` 及其 `parent` 引用），与 standard 模型的做法一致。验证脚本按骨骼名对比 18 组左右模型（骨骼 pivot/rotation + cube origin/size/rotation/pivot/uv）全部 `ALL MATCH BY NAME`；36 个模型 JSON 格式校验全部通过；slim 手底部 UV 修复未被破坏（`ALL OK`）。

按项目规则用 web.blockbench.net 打开 `baby_totem_right_sit.geo.json`，模型正常导入、结构完整、无报错；截图存档：`docs/model-check/2026-11-29/baby_totem_right_sit-parity-fixed.png`。

### 已知问题修复：手持物品四条侧边也有贴图（2026-11-29）

现象：手持物品薄片的四条侧边也显示了贴图拉伸，用户要求只保留前后两面。

根因：`buildHeldItemGeometry()` 给 cube 的 6 个面（north/south/east/west/up/down）都映射了同一张 `held_item.png`，侧边自然也被铺满。

修复：根据 Bedrock geometry 规范，per-face UV 里**省略的面不会被绘制**，所以把 cube 的 UV 改成只保留 `north`/`south` 两面。后续用户反馈背面没有镜像，于是把 `held_item.png` 扩成 64×32：左半 32×32 是正面、右半是水平镜像背面，几何 `north` 取 `[0,0]`、`south` 取 `[32,0]`，贴图尺寸改成 64×32。`index.html` 里 `hand-item.js` 升到 `?v=5` 避免浏览器缓存旧脚本。验证：抽出实际导出的几何文件 `docs/model-check/2026-11-29/held_item_flat-sides-hidden.geo.json`，cube 的 uv keys 为 `[north, south]`，`texture_width=64`、`texture_height=32`，`north.uv=[0,0]`、`south.uv=[32,0]`；按项目规则用 web.blockbench.net 导入 right 几何，加载 64×32 镜像贴图并旋转到正/背两侧，3D 视图里薄片四条侧边为空白、只有前后有贴图，背面图案水平镜像（正面刀刃朝右上、背面朝左上；胡萝卜从右下镜像到左下）。截图存档 `docs/model-check/2026-11-29/held_item_flat-mirrored-blockbench.png`（正面）与 `held_item_flat-mirrored-blockbench-back.png`（背面）。另用 BedrockSkin 单独渲染正/背面薄片校验：`docs/model-check/2026-11-29/held-item-geo-front.png` 与 `held-item-geo-back.png`。

### 已知问题修复：前后背面中间空洞，改成 1 像素厚度（2026-11-29）

现象：只保留前后两面后，斜着看时前后贴图之间露出空洞，前后像两张分开的薄片，没有原版平面物品那种实心厚度。

用户建议：参考原版物品，把贴图加厚成 1 像素厚度。结论是**可行且已采用**，不是「不能加厚」。之前删掉侧面只是为了躲开「四个侧面用整张 32×32 图标会被乱拉伸」的问题，删面之后才暴露出中间空洞；正确做法是**加厚到 1 像素，并只取图标边缘 1 像素行/列来填充侧面**。

实现（都在 `src/script/hand-item.js` 的 `buildHeldItemGeometry()`）：

1. cube 厚度从 `0.5` 改成 `1`：`size: [6, 6, 1]`；
2. `origin` 从 `[-3, 8.5, -5]` 改成 `[-3, 8.5, -5.25]`，让厚度中心仍落在 `z=-4.75`，物品相对手的位置不变；
3. 恢复六个面的 UV，但 north/south 仍是全图标，四个侧面**只取正面图标边缘 1 像素**：
   - `east`：`uv=[31,0], uv_size=[1,32]`（右边缘列）
   - `west`：`uv=[0,0], uv_size=[1,32]`（左边缘列）
   - `up`：`uv=[0,0], uv_size=[32,1]`（顶边缘行）
   - `down`：`uv=[0,31], uv_size=[32,1]`（底边缘行）
   
   这样侧面是边缘颜色的实心拉伸，斜看时前后连成一体，又不会把整张图标拉伸进侧面。

为什么不采用其它做法：

- **不用整张贴图铺侧面**：四条侧面若都用 `[0,0,32,32]`，会出现额外碎片和乱拉伸（对比图 `thickness-compare-fullAngle.png`），不可接受。
- **不用 Bedrock 1.21 的 `use_pixel_depth: true`**：这是新特性，`libarries/bedrock-skin.min.js` 预览库不支持，游戏兼容性也更保守；显式 cube 厚度在所有目标版本都稳。
- **不恢复 0.5 厚 + 无侧面**：这正是空洞的根因（对比图 `thickness-compare-noneAngle.png`）。

### 对照原版平面物品模型：确认不该手动加厚（2026-11-29）

结论先行：**我们手动加厚 + 六面 UV 的方向跟原版不一样**。用户看到预览里出现方形、越改越乱后，已回退边缘补色改动（`hand-item.js` 回到 `?v=6`、`totem-preview.js` 回到 `?v=49`、`TOTEM_GEOMETRY_VERSION=49`），并去 Mojang 官方样例仓库拿原版模型做对比。

权威来源：Mojang 官方 `Mojang/bedrock-samples` 的 `resource_pack/models/entity/item_sprite.geo.json`，已存到 `docs/model-check/2026-11-29/vanilla_item_sprite.geo.json`。原版内容：

```json
{
  "format_version": "1.21.0",
  "minecraft:geometry": [{
    "description": { "identifier": "geometry.item_sprite", "texture_width": 8, "texture_height": 8 },
    "bones": [{ "name": "body", "pivot": [0,0,0], "cubes": [{
      "origin": [-4,-2,0], "size": [8,8,0], "uv": [0,0], "rotation": [0,0,0]
    }] }]
  }]
}
```

关键差异：

1. 原版是**零厚度 cube**（`size` 第三维是 `0`），不是我们手动写的 `1`。
2. 原版用**整体 UV** `uv: [0,0]`，由引擎按 cube 尺寸自动映射六面，没有手工列 `north/south/east/west/up/down`。
3. 原版的 1 像素深度来自 `geometry` 1.21.0 描述里的 **`use_pixel_depth=true` 默认行为**（微软文档：默认 `true`，几何在实体空间有 1 像素深度；`texture_meshes` 也有同名属性），不是靠手动加厚 cube。
4. 原版把这张 geometry 用在投射物实体上：`egg.entity.json`、`snowball.entity.json`、`ender_eye.entity.json`、`ender_pearl.entity.json`、`experience_bottle.entity.json`、`splash_potion.entity.json`、`lingering_potion.entity.json`，贴图是单张 16×16（如 `textures/items/egg.png`，已存 `vanilla_item_egg.png`），没有正反面镜像、没有侧面专用贴图。

按项目规则用 web.blockbench.net 打开原版 `item_sprite.geo.json` 并加载原版 egg 贴图，斜看/侧面截图：`vanilla_item_sprite-front.png`、`vanilla_item_sprite-side.png`、`vanilla_item_sprite-angle.png`。可以看到原版就是一个薄片，侧面没有额外填充色块；这也解释了为什么我们手动给四边填色后预览会出现方形轮廓。

**已采用（2026-11-29）**：按原版方式重做，`buildHeldItemGeometry()` 改成 `format_version: '1.21.0'`、`size: [6,6,0]`、`origin: [-3,8.5,-4.75]`，只保留 `north/south` 两面取镜像贴图（左半正面、右半背面），删除 `east/west/up/down` 手工侧面填充；厚度交给 1.21 的 `use_pixel_depth` 默认行为。预览库不支持数组式整体 `uv: [0,0]`（实测零像素），因此保留 per-face UV 写法，这是与文件字面上的唯一差异，几何形状与原版一致（零厚度平面）。缓存版本升到 `hand-item.js?v=7`、`totem-preview.js?v=50`、`TOTEM_GEOMETRY_VERSION=50`。

预览实测（BedrockSkin 实际渲染路径）：零厚度几何正常渲染、斜角没有方形轮廓；截图 `vanilla-geo-final-front.png`、`vanilla-geo-final-angle.png`。Blockbench 验证（web.blockbench.net）：导入导出几何 `held_item_flat-vanilla-zero-left.geo.json` 后确认 `from=[-3,8.5,-4.75]`、`to=[3,14.5,-4.75]`（z 完全相等，零厚度平面），north/south 贴图正确、四个侧面无贴图，侧视图完全空白；截图 `held_item_flat-vanilla-zero-blockbench-{front,back,side,angle}.png`。厚度探测证据在 `depth-probe/`（数组 uv 不渲染、per-face uv + z=0 才正常）。

验证：浏览器端抽出实际几何 `docs/model-check/2026-11-29/held_item_flat-1px-depth.geo.json` 与贴图 `held_item_flat-1px-depth.png`，确认 `size=[6,6,1]`、`origin=[-3,8.5,-5.25]`、六面 UV 齐全；版本 `hand-item.js?v=6`、`totem-preview.js?v=49`（`TOTEM_GEOMETRY_VERSION=49`，后续已回退边缘补色并对照原版模型，见下节）。BedrockSkin 高分辨率对比图：`thickness-compare-noneAngle.png`（空洞）、`thickness-compare-edgeAngle.png`（边缘填充正确）、`thickness-compare-fullAngle.png`（整图乱拉伸，弃用）。按项目规则用 web.blockbench.net 导入 1 像素厚度几何并加载 64×32 贴图，3D 视图确认侧面为实心边缘色、背面镜像正确；截图：`held_item_flat-1px-depth-blockbench-front.png`、`held_item_flat-1px-depth-blockbench-side.png`、`held_item_flat-1px-depth-blockbench-back.png`。

- 数据源：`src/data/hand-items.json`（1519 项）+ `src/images/hand-items/*.png`（1519 张 32px 图标），从参考仓库复制。
- 核心模块：`src/script/hand-item.js`，负责数据加载/搜索、图标处理、自定义图片归一化、`held_item.png` 生成、方案 B 几何与 controller 注入。
- UI：每张图腾卡片内新增手持物品选择器，**仅 baby 模式显示**；支持搜索（id/英文名/分类）、点选、自定义图片上传、清空、缩略图预览；切到 standard/chibi 隐藏但保留配置，切回自动恢复。
- 预览：按用户最新要求（2026-11-29），卡片预览里**重新显示手持物品**，仅 baby + 坐姿时叠加；细节见下方“预览加回手持物品”章节。
- 导出：baby 模式下每个 subpack 写入 `held_item.png` + `held_item.json`，全局写入 `models/entity/held_item_flat.geo.json`，并在 attachable 注入 `held_item` 贴图/几何短名、在 render controller 注入左右手物品 controller。非 baby 模式完全不写这些文件。
- 实现采用**方案 B（独立薄片几何 + 独立 PNG + 双 render controller）**，机制确定可行；薄片是 **6×6×1 的带厚度 cube**（前后全图标，四条侧边取图标边缘 1 像素填充），`held_item.png` 是 64×32（左半正面、右半水平镜像背面），正反面 UV 分别取对应半边。

端到端验证结果（ego-browser + 本地 HTTPS）：

- 预览加回手持物品（2026-11-29）：用 `BedrockSkin` 的 animated 叠加层实现。关键点是库只从主 `geometry` 数组里按 `geometry.animated_32x32` 前缀找 animated 几何（不会读取图层自带 geometry），并且 animated 层的 `texture` 必须传完整图像对象（`{ width, height, data }`），只传 `.data` 会让光栅化阶段拿到 `undefined` 并抛 `Cannot convert undefined to a BigInt`。实现时把物品薄片几何改成 `geometry.animated_32x32_held_item`，合并进传入 `BedrockSkin.render` 的 geometry 数组，主 `identifier` 仍指向图腾本体；贴图层传 `{ type: 2, texture: 图像对象 }`。只覆盖 baby + sitting，其它姿势/风格不叠加。`index.html` 的 `totem-preview.js?v=49` 与 `TOTEM_GEOMETRY_VERSION = 49`；镜像背面/1 像素厚度由 `hand-item.js?v=6` 提供（边缘补色已回退，原版模型对比见上节）。浏览器实测：选中 `carrot_on_a_stick` 后预览画布非透明像素 `16552 → 16638`、校验和变化，物品竖在双手之间。截图：`docs/model-check/2026-11-29/preview-held-item-restored.png` 与 `preview-held-item-canvas.png`。

- 导出 zip 内确认存在 `subpacks/<key>/held_item.png`、`held_item.json`、`models/entity/held_item_flat.geo.json`。
- `held_item.json` = `{"id":"apple","source":"vanilla"}`，attachable 含 `textures: [default, held_item]`、`geometry: [..., held_item]`、`render_controllers` 数量 4。
- render controller 的 `controller.render.held_item_right` 正确指向 `geometry.held_item` / `texture.held_item`。

**本阶段边界**：这是“平面物品”实现，物品用单张 2D 图标铺在有厚度的薄片上；不同物品的原版 3D 形状、方块六面贴图、原版 geometry 复用属于后续增量（见下方“方块类物品”和“直接复用原版方块模型”章节）。

### 已知问题：游戏内物品跑到身体前面 / 显得过大（Blockbench 却正常，2026-11-28）

现象：实机截图里 `held_item` 薄片悬在图腾身体正前方、明显偏大；但把同一份 `held_item_flat.geo.json` 和 baby 坐姿图腾一起放进 web.blockbench.net 打开时，`held_item` 稳稳竖在双手之间、位置正常。

根因：**Blockbench 与游戏对 `held_item` 应用的变换不同，最关键差异是“图腾专用动画变换”**：

1. Blockbench 里我们把 `held_item` 当作**图腾模型的一部分**，和 `baby_totem_left_sit.geo.json` 的骨骼放在同一个“图腾模型空间”里渲染。此时 `held_item` 的 `origin: [-3, 8.5, -5]` 是相对图腾自身的坐标，落在双手（z≈-0.75）前方一点，看起来正常。

2. 游戏里图腾能拿在手上，靠的不是几何自身坐标，而是 attachable 动画对根骨骼 `leftitem` / `rightitem` 施加的**专用变换**（`bedrockSrc/packs/animations/totem.json`）：

   ```json
   "leftitem": { "position": [-0.5, -3, -6], "rotation": [90, 0, 180], "scale": 0.4 }
   ```

   这套变换把整个图腾从“模型空间”搬到“手持物空间”：位移到手前、转 180°、整体缩小到 0.4。第一人称还有 `scale: 2.6` 等更夸张的变换。

3. 但 `held_item` 是**独立几何 + 独立 render controller**（`injectHeldItemRenderControllers`），它的骨骼名是 `held_item`，**不在 `animation.totem.animation` / `animation.totem.first_person` 的 bones 列表里**，所以拿不到上面那套 `leftitem` 的位移/旋转/缩放。它只能按 Bedrock 的 attachable 骨骼绑定规则落到手持插槽基准上，直接用 `origin: [-3, 8.5, -5]` 在自己的坐标原点渲染。

4. 两边相对基准不同，再加上缺少 `scale: 0.4` 的缩小，结果就是同一个坐标在 Blockbench 正常、在游戏里"跑到身体前方还特别大"。

补充：微软官方文档《Using Attachables》/ geometry `binding` 字段也说明，attachable geometry 的骨骼若无 `binding`，会优先找父实体里的同名骨骼作为根变换；都找不到才退回 local/parent hierarchy，最后落到实体 root transform。原版推荐做法是给物品骨骼加 `binding: q.item_slot_to_bone_name(context.item_slot)` 或复制持有者骨骼名/父子关系。当前 `held_item` 既没有 `binding`，也没有匹配图腾的骨骼名，因此同样拿不到图腾的空间基准。

结论：**不能用 Blockbench 里"图腾模型 + held_item"同空间的效果来判断游戏内位置**。要修实机位置，必须让 `held_item` 在游戏里承受和图腾一致的变换，可行方向：

- 给 `held_item` 骨骼也加上和图腾 `leftitem` 相同的动画变换（位移/旋转/scale），或把它命名为 `leftitem` 并加入动画 bones；
- 给 `held_item` 骨骼加 `binding` / 复制图腾骨骼命名，让它继承图腾的空间基准；
- 更彻底：把物品薄片并回 baby 图腾几何、作为 `leftitem` 的子骨骼由同一个 render controller 渲染，而不是独立 controller + 独立坐标基准。

### 已采用方案：物品几何骨骼名与图腾根骨骼同名（2026-11-28 已实现）

采纳的是上面第二种思路的“骨骼名对齐”做法。改动都在 `src/script/hand-item.js`：

1. `buildHeldItemGeometry()` 不再只生成一份 `geometry.asa_held_item_flat`，而是生成两份几何：
   - `geometry.asa_held_item_flat_right`：骨骼名 `rightitem`
   - `geometry.asa_held_item_flat_left`：骨骼名 `leftitem`
   
   两份的 pivot 都是 `[0,7,0]`，与 baby 图腾几何的根骨骼 pivot 完全一致；cube `origin` 仍是图腾模型空间里的 `[-3, 8.5, -5]`。
2. `injectHeldItemAttachable()` 相应把 attachable 的 geometry 短名映射改成 `held_item_right` / `held_item_left`。
3. `injectHeldItemRenderControllers()` 让左右手 controller 分别使用 `geometry.held_item_right` / `geometry.held_item_left`。

**为什么这样能修好**：Bedrock 的动画是按骨骼名匹配的。图腾之所以能被正确拿到手里，是因为 `animation.totem.animation` / `animation.totem.first_person` / Friendswine 动画都对 `rightitem`、`leftitem` 骨骼施加了位移、旋转和缩放。物品几何改用同名骨骼后，这三套动画会**自动施加到物品上**，于是物品和图腾共用同一套坐标基准和变换，位置、大小、朝向都会跟着图腾走，不再“跑到身体前面还特别大”。

**已验证**：
- 浏览器内调用 `buildHeldItemGeometry()` / `injectHeldItemAttachable()` / `injectHeldItemRenderControllers()`，确认左右几何骨骼名、pivot、短名映射、controller 均正确；
- Friendswine 动画同样按 `leftitem`/`rightitem` 驱动，物品会自动跟随果冻压扁/自转动画；
- 按项目规则用 web.blockbench.net 打开“图腾 + 物品”验证，物品竖直落在双手中间（截图：`docs/model-check/2026-11-28/held-item-fixed-transform.png`）。

**说明**：`origin` 的 `[-3, 8.5, -5]` 现在是“图腾模型空间”坐标，不是游戏里的绝对位置，因此不要再按实机截图去调这个数值；要改物品相对手的位置，仍按 Blockbench 里图腾模型空间调整即可。

## 背景与目标

用户希望给当前项目的 **baby / 幼年图腾** 增加“图腾自己双手捧着物品”的功能，物品选择按每张图腾/皮肤独立配置。物品希望覆盖“几乎所有 Minecraft 物品”，并支持自定义图片；自定义图片分辨率过大时自动缩小。**物品列表只在选择幼年形态（baby）时显示并可选择；standard/chibi 形态下隐藏且不加载。** 交付形式必须是 **单个 `.mcpack` 资源包**，不额外下载第二个包，也不要求玩家额外启用增量包。

本版按用户新要求调整：**物品优先使用单独的图片文件，不再把物品图案合成进原皮肤 `totem.png`。**

用户还希望支持“几乎所有 Minecraft 物品”，并参考 `D:\repos\mc-achievement-generator`。该参考仓库确实提供了 1519 个物品 ID/名称/分类、1519 张单物品 32px PNG、搜索选择器和资源同步脚本，可作为“几乎所有物品”的数据源和 UI 范本。但它面向 Java 成就图生成，图标是 2D 渲染图，不是 Bedrock attachable 可直接使用的 3D 模型。

用户进一步要求：**图腾手持的物品要有原版厚度**。这表示不能只做一张平面贴图薄片，必须为物品准备有体积的 Bedrock geometry；图片仍然可以独立成文件，但几何要根据物品类型提供厚度、侧面和大致形状。

结论先行：**纯单资源包里做独立物品图片是可探索的，但要做“原版厚度”，推荐落点改为“保留原 `totem.png`，新增每个 subpack 独立的 `held_item.png`，再让 baby 几何里的 `held_item` 骨骼显示有厚度的物品几何”。材质叠层和几何映射是关键验证点；如果叠层不稳定，再退到“第二个 render controller + 独立物品几何”的方案。对于“几乎所有物品”，采取“全物品选择器 + 分物品/分类几何库”的路线；高常用物品做接近原版厚度的几何，其余物品用分类模板几何保证有厚度。**

---

## 关键约束

1. 当前项目导出的 attachable 使用 `minecraft:totem_of_undying`，每张皮肤/图腾通过 subpack 切换资源。
2. 当前 `bedrockSrc/packs/attachables/totem.json` 只有一套材质 `default: blaze_head`、一张 `totem.png`、左右图腾几何和两个 render controller。
3. 当前 `bedrockSrc/packs/render_controllers/totem.render_controllers.json` 只渲染 `geometry.totem_left/right` 与 `texture.default`。
4. Bedrock render controller 支持 texture layering，但通常需要能处理多图层的材质，例如 `villager_v2_masked` 或自定义 masked 材质；仅把第二张贴图写进 `textures` 数组不一定足够。
5. Bedrock render controller 的 `geometry` 只能选择一个 geometry identifier，不能直接像贴图一样叠多个几何；但可以靠多个 render controller 同时渲染来模拟“几何分层”。
6. 为了让独立图片文件和原皮肤共用同一套 UV，`held_item.png` 应该和当前 subpack 的 `totem.png` 保持同一画布尺寸：64 皮肤用 64×64，128 皮肤用 128×128。物品图标放在透明画布的保留区域里。
7. `mc-achievement-generator` 的 1519 张 PNG 是 32px 2D 物品图；它们可作为物品选择器和贴图来源，但“原版厚度”必须靠 Bedrock geometry 的 cube 深度/多层 cube 实现，不能靠 2D PNG 本身。
8. 全物品数据来自 Java `1.21.11`/`26.2` 风格资源，不是 Bedrock 物品注册表；Java/Bedrock 的 ID、贴图、模型并不完全一一对应。
9. Bedrock 原版物品 3D 模型数据不在 `mc-achievement-generator` 里；若要逐物品精确还原，需要从 Minecraft 原版资源或 Bedrock 资源提取 geometry/model 映射，这属于另一个数据工程。当前项目可先做分类几何近似。

---

## 参考仓库可复用资源

来源：`D:\repos\mc-achievement-generator`

高价值可复用内容：

- `static\data\items.json`：1519 项物品 ID/英文名称/分类/渲染字段。
- `static\images\items\{id}.png`：1519 张 32px 单物品 PNG，和 `items.json` 一一对应。
- `static\js\items.js`：搜索、分页、MDUI chip、按 ID/英文名/中文名匹配、`itemLabel()` 本地化。
- `static\css\items.css`：chip 网格、懒加载、当前图标预览样式。
- `static\js\icon.js`：`loadIcon()`、`showCurrent()`、自定义图片读取。
- `static\js\item-cdn-map.js` / `static\data\item-cdn-map.json`：ID → Java 原版物品贴图文件名。
- `scripts\download-textures.js`：下载、PNG 校验、失败重试、并发池、资源报告。

不能直接复用：

- 它生成的最终 PNG 成就图逻辑。
- Java attachable/物品模型思路。
- 2D 生物 sprite sheet。
- 任何“每个物品都有 Bedrock 3D geometry”的数据；参考仓库没有这种资源。

复用策略：**立即复用物品数据、图标和选择器交互；谨慎复用 Java 贴图映射； Bedrock 侧继续走本单包方案的 `held_item.png` + baby 几何挂点。**

---

## 联网补充结论：能否直接引用游戏内原版贴图而不打包 PNG

用户希望“图腾手持物品直接用游戏内贴图，不依赖资源包里的图片文件”。联网核查后的结论是：

**没有官方支持的“引用原版贴图而不把 PNG 放进资源包”的方法。**

依据：

- 官方 [Using Attachables](https://learn.microsoft.com/en-us/minecraft/creator/documents/attachables?view=minecraft-bedrock-stable) 明确：attachable 的 `textures` 键要么写纹理路径，要么映射到材质名；示例是 `"default": "textures/items/wrench"`。文档没有提供“引用原版物品贴图短名”的机制。
- 官方 [Overwriting Vanilla Assets](https://learn.microsoft.com/de-de/minecraft/creator/documents/overwritingassets?view=minecraft-bedrock-stable) 说明纹理这类资源是通过**相同路径同名覆盖**原版资源，而不是从资源包里“引用”原版文件。
- Molang 侧可以用 `query.get_equipped_item_name(...)` 判断当前手持物，但没有“按物品名动态拼出纹理路径/图集 UV”的官方接口；render controller 只能分支到预先定义好的 texture 短名。

因此，如果 attachable 里写 `"default": "textures/items/apple"`，而资源包里没有 `textures/items/apple.png`，游戏不会自动回退到原版苹果贴图，通常会显示缺失材质。只要物品纹理要参与自定义 geometry 的 UV 映射， PNG 就必须存在于包内。

### 唯一接近“不塞 PNG”的近似路线

原版把所有物品图标放在一张图集里，通常是 `textures/atlas/items.png`。理论上可以：

1. attachable 的 texture 指向原版物品图集路径。
2. 自定义 geometry 的 UV 直接指向图集中某个物品的 sprite 区域。
3. 用 Molang 按手持物品名切换不同 UV 分支。

但这有三个硬伤：

- 需要维护每个物品在图集里的 sprite UV 坐标，数据量大。
- items 图集布局会随 Minecraft 版本变化，跨版本非常脆。
- attachable geometry 能否稳定用这张 atlas 路径做 UV 映射尚未被官方示例证明，必须实机验证。

### 结论

- **完全不依赖资源包图片文件：不可行。**
- **只带一份原版图集，不逐物品塞 PNG：理论上可探索，但风险和验证成本高。**
- **当前项目最稳路线仍然是：每个 subpack 带独立 `held_item.png`，通过 Molang/render controller 分支选择贴图。**

如果后续要追求“尽量不重复打包原版贴图”，可优先探索“单张 items 图集 + 固定 UV 表”的最小原型；但在原型通过前，不建议把它作为主线。

## 推荐方案 A：单几何 + 纹理分层（优先验证）

### 核心思路

- 原皮肤 `totem.png` 保持不动，不再合成物品图案。
- 每个 subpack 新增独立透明图片 `held_item.png`。
- baby 几何新增 `held_item` 骨骼和**有厚度的物品几何**：
  - 扁平物品（唱片、纸、旗帜）：1–2 px 厚 cube。
  - 工具/武器（剑、镐、斧）：3–5 px 厚 cube，柄和头部分开。
  - 宝石/食物（钻石、苹果）：立方体或圆角多 cube。
  - 方块类物品：标准 8–16 px 立方体，带顶/侧/底 UV 分区。
- UV 指向 `held_item.png` 的保留区域；`held_item.png` 除物品区域外透明。
- attachable 的 render controller 使用两层贴图：
  - 第一层：`texture.default`，即原 `totem.png`
  - 第二层：`texture.held_item`，即独立 `held_item.png`
- `none` 时导出一张全透明 `held_item.png`，几何仍存在但完全透明。

### 数据结构

```text
资源包根目录
├── attachables/totem.json
├── render_controllers/totem.render_controllers.json
├── models/entity/baby_totem_*.geo.json
└── subpacks/<skinKey>/
    ├── totem.png              原皮肤，不合成
    ├── held_item.png          独立物品图片
    ├── textures/items/totem.png
    └── texts/en_US.lang
```

### attachable 需要新增的概念

```json
{
  "materials": {
    "default": "villager_v2_masked"
  },
  "textures": {
    "default": "totem.png",
    "held_item": "held_item.png"
  }
}
```

render controller 大概会变成：

```json
{
  "textures": [
    "texture.default",
    "texture.held_item"
  ]
}
```

注意：这只是方案草案，`villager_v2_masked` 是否会改变图腾本身光照和渲染风格，必须在实机验证。如果风格不对，需要改成基于 `blaze_head` 或 `entity_alphatest` 的 masked 材质。

### 优点

- 真正使用独立图片文件，符合用户偏好。
- 原皮肤贴图 `totem.png` 不被污染。
- 几何只加一个 `held_item` 骨骼，不需要额外物品几何文件。
- 每个 subpack 一张 `held_item.png`，天然支持每张图腾独立物品。
- 仍然是单个 `.mcpack`。

### 风险

- 材质叠层是当前最大风险点，需要在基岩客户端实测。
- `villager_v2_masked` 可能改变材质表现，导致图腾和原版包不一致。
- `held_item.png` 必须和 `totem.png` 同一尺寸，否则 UV 会错位。
- 自定义图片需要被绘制进透明画布的保留区域，不能整张任意贴满。

---

## 备选方案 B：两个 render controller + 独立物品几何（叠层失败时使用）

### 核心思路

如果方案 A 的纹理分层在 attachable 上不稳定，就改成两个渲染层：

- `controller.render.totem_right/left` 继续渲染图腾本体。
- 新增 `controller.render.held_item_right/left` 渲染单独物品几何。
- 物品几何使用自己的 `held_item.png`。
- attachable 的 `render_controllers` 数组里让图腾 controller 和物品 controller 同时为 true。

概念结构：

```json
"render_controllers": [
  { "controller.render.totem_right": "query.get_equipped_item_name('main_hand') == 'totem_of_undying'" },
  { "controller.render.held_item_right": "query.get_equipped_item_name('main_hand') == 'totem_of_undying'" },
  { "controller.render.totem_left": "query.get_equipped_item_name('off_hand') == 'totem_of_undying'" },
  { "controller.render.held_item_left": "query.get_equipped_item_name('off_hand') == 'totem_of_undying'" }
]
```

render controller 侧：

```json
"controller.render.held_item_right": {
  "geometry": "geometry.held_item_right",
  "materials": [{ "*": "material.held_item" }],
  "textures": ["texture.held_item"]
}
```

### 优点

- 不依赖 masked 纹理叠层。
- 物品 PNG 可以真正做成 16×16 或 32×32 独立贴图。
- 物品几何和贴图完全独立，后续扩展空间更大。

### 风险

- 需要验证多个 render controller 同时 active 是否稳定渲染两层。
- 需要新增物品几何，且要按站姿、坐姿、Friendswine、粗/细手臂校准位置。
- 几何数量会明显增加，导出逻辑更复杂。
- 左右手判断条件必须和图腾 controller 完全一致，否则可能出现图腾有、物品没有，或反过来。

---

## 不推荐方案

### 方案 C：把物品合成进 `totem.png`

这不是本次优先方案，因为用户明确表示物品用单独图片更好。可作为最低风险兜底：如果方案 A 和 B 都在基岩端失败，再回到合成贴图方案。

### 方案 D：两个 `.mcpack` 或一个 zip 装两个包

与用户最新要求冲突，废弃。

### 方案 E：只做网页预览，不进 `.mcpack`

不满足实际使用需求，废弃。

---

## 实施步骤

### 1. 新增物品定义与状态

新增 `src/script/hand-item.js`：

- `HAND_ITEMS`：由 `mc-achievement-generator/static/data/items.json` 复制/裁剪生成的全物品列表，保留 `id`、`name`、`category`、`zh` 等字段；另加 `custom`、`none` 两个特殊项。
- `DEFAULT_HAND_ITEM`：`{ id: 'none', data: null }`。
- `loadItemData()`：加载全物品 JSON。
- `searchItems(query)`：按 id、英文名、中文名、分类筛选。
- `loadHandItemImage(id)`：加载 `static/images/items/{id}.png` 或自定义 dataURL。
- `normalizeCustomHandItemFile(file)`：解码并缩小图片。
- `buildHeldItemTexture(skinWidth, skinHeight, itemImage)`：生成与原皮肤同尺寸的透明画布，把物品图标绘制到保留 UV 区域。
- `makeTransparentHeldItemTexture(skinWidth, skinHeight)`：给 `none` 使用。

物品数据建议复制到目标项目自己的目录，例如：

```text
src/data/hand-items.json
src/images/hand-items/{id}.png
```

不建议运行时直接依赖 `D:\repos\mc-achievement-generator` 的路径，因为部署后不存在。为了减少体积，可优先复制 `items.json` 和需要的 PNG；若真要“几乎所有物品”，就复制全部 1519 张 PNG。

状态层在 `skin-state.js` 的 `SkinEntry` 增加：

```js
handItem: { id: 'none', data: null }
```

旧数据或导入包缺失该字段时按 `none` 处理。

### 2. 修改 baby 几何并新增物品几何库

baby 本体几何：

- 在 12 套 baby 几何中新增 `held_item` 骨骼，parent 为 `leftitem` 或双手中间挂点。
- 骨骼位置放在双手中间，按站姿/坐姿/Friendswine 微调。
- 不改原身体 cube 的 UV，保证原 `totem.png` 仍然正常显示。

物品几何库：

- 新增 `bedrockSrc/model/held-items/` 目录，分类存放有厚度的物品 geometry。
- 每个物品/分类几何至少包含一个带 depth 的 cube，而不是零厚度平面。
- 建议几何按类别分层：
  - `flat_*.geo.json`：纸、唱片、旗帜、地图等薄物品，1–2 px。
  - `tool_*.geo.json`：剑、镐、斧、铲、锄，3–5 px，柄和头分开。
  - `gem_food_*.geo.json`：钻石、苹果、金锭等，立体小方块。
  - `block_*.geo.json`：方块类，标准立方体，顶/侧/底 UV 分区。
- `held_item.json` 保存 id → geometry identifier 的映射。
- 高优先常用物品做接近原版厚度的几何；其余物品按分类模板近似。
- 方块类物品不走平面图标，应该显示为真正的六面立方体或接近原版方块形状 geometry。

如果走备选方案 B，则改为新增独立 `held_item_*.geo.json`，并把 cube 放到对应手臂/姿势位置。

### 2.1 方块类物品：显示方块而不是平面

用户要求“如果是方块的话能不能显示方块而不是平面”。答案是：**可以做，而且方块类是最适合做 3D 的类别**，但要注意数据来源和 Bedrock 机制边界。

可行做法：

- 为方块类物品单独建立 `block_*.geo.json`：
  - 标准方块：一个 16×16×16 的 cube，六面 UV 分别对应 top / bottom / side 纹理。
  - 半砖、台阶、楼梯、门、活板门：用 2–4 个 cube 组合近似。
  - 栅栏、玻璃、树叶等：用带透明材质的 cube 或分类模板。
- `held_item.json` 里把方块 id 映射到对应 `geometry.block_*`。
- `held_item.png` 不再只画一张 2D 图标，而是画该方块的六面贴图；64 或 128 画布里预留一块 48×32 或 64×64 区域即可容纳六面。
- 对无法取得六面贴图的方块，可用 2D 图标临时贴到六面，但效果会显得重复，不作为最终目标。

官方机制参考：

- Bedrock 1.21.30 起，`item_display_transforms` 可以控制方块 geometry 在 UI、玩家手上、地面掉落状态的显示变换；文档要求 geometry `format_version` 为 1.21.0 并启用实验开关。
- 这说明 Bedrock 官方已经把“方块 geometry 的手持显示”纳入方块渲染系统，但它属于**方块自身的 block geometry / blocks.json 体系**，不是“图腾 attachable 自动把任意物品变成 3D”的开关。
- 对本项目而言，最稳做法仍然是：在图腾 attachable 的 `held_item` 骨骼下挂一个我们自己的立方体 geometry，手动摆放位置和缩放；`item_display_transforms` 只作为手持姿态参数参考。

限制：

- 参考仓库的 `{id}.png` 是 32px 2D 渲染图标，不是方块六面纹理。要真正显示方块表面，需要从 Bedrock 原版资源（`bedrock-samples/resource_pack/textures/blocks/`）或 Java 资源（`minecraft-assets/textures/block/`）提取 top/side/bottom 纹理，仍然需要打包进资源包。
- Java/Bedrock 方块纹理和命名不完全一一对应，方块 id 列表需要单独维护，可用 Bedrock 原版 `blocks.json` 或 bedrock-samples 生成。
- 方块状态变体很多，例如原木方向、台阶上下、活塞状态；本功能先按物品 id 显示一个代表形态，不展开所有 block states。

结论：**方块类可以显示真正的方块，而不是平面；但必须自建方块 geometry 和六面纹理数据，不能靠“引用游戏内贴图”自动完成。**

### 2.2 能否直接复用原版的方块模型

用户问“能不能直接复用原版的方块模型”。联网核查结论：

**不能让 attachable 直接引用原版方块 geometry identifier；但可以把原版 geometry 数据复制进单包后复用。**

依据：

- 官方 [Block Components - minecraft:geometry](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/blockreference/examples/blockcomponents/minecraftblock_geometry?view=minecraft-bedrock-stable) 说明：block 的 geometry identifier 必须匹配“当前已加载资源包里的 geometry”，或仅有两个保留的原版 identifier：`minecraft:geometry.full_block` 和 `minecraft:geometry.cross`。
- 官方 [Attachables Documentation](https://learn.microsoft.com/gl-es/minecraft/creator/reference/content/attachablereference/examples/attachabledefinitions/attachable?view=minecraft-bedrock-stable) 的 `geometry` 字段只写 identifier，示例都是自定义 `geometry.wrench`；没有提供“引用原版方块模型”的官方机制。
- 也就是说，那两个保留 identifier 只在 **block component** 里有保证，不能想当然地塞进 attachable 的 `geometry` 里用。

可复用路线（推荐）：

1. 从 `bedrock-samples` 的原版资源包提取方块 geometry JSON。
2. 复制进本项目 `bedrockSrc/model/held-items/vanilla/`，改名为自己的 identifier，例如 `geometry.held_block_oak_log`。
3. 按 attachable 规则调整：
   - 加 `held_item` 骨骼挂点。
   - 保留原版 cube 结构，只调整 pivot/scale 让它落在图腾双手之间。
   - 如果有 `item_display_transforms`，只作为手持姿态参数参考；attachable 侧靠骨骼 pivot 摆放。
4. 从 `bedrock-samples/resource_pack/textures/blocks/` 提取对应六面纹理，复制进 `held_item.png` 的保留区域。
5. `held_item.json` 建立方块 id → 复制后的 geometry identifier 映射。

这样仍然满足“单个 `.mcpack`”，因为 geometry 和纹理都是从原版样本复制进同一个包里，不依赖外部资源。

优势：

- 方块形状、比例、UV 都和原版一致，比手写 cube 更还原。
- 楼梯、门、栅栏、活塞等复杂方块也能复用现成几何，不必自己搭。

限制与工作量：

- 需要为大量方块逐一建立 id → geometry / texture 映射，是数据工程而非魔法开关。
- bedrock-samples 的原版方块 geometry 不一定全部公开覆盖每个 block state；复杂方块可能需要挑选常用形态。
- 原版 geometry 使用的材质实例可能与 attachable 的 material 不兼容，需要转成 attachable 能用的 material 短名或 masked 材质，并在实机验证。
- 纹理仍要打包，不能只引用游戏内文件。

结论：**“直接引用”不行，“复制后复用”可行。** 用户已确认：就是把对应的原版模型文件塞进我们自己的单包里。正式方案按此锁定：

**主线方案（已确认）：导出 `.mcpack` 时，把所选物品对应的模型文件（geometry JSON）和贴图文件（PNG）一并写入包内。**

- 方块类：写入从 `bedrock-samples` 复制的原版方块 geometry + 六面纹理。
- 物品类：写入对应的原版物品 geometry（能从 bedrock-samples/官方样本取到就用原版，取不到才用分类模板近似）+ 物品纹理。
- 自定义图片：只写入用户上传的 PNG，geometry 用通用分类模板。
- `none`：不写入任何额外模型/贴图，baby 几何里的 `held_item` 骨骼保持空。
- 每个 subpack 只写当前图腾选中的那一个物品的模型文件，不是把 1519 套全塞进包；包体积可控。
- `held_item.json` 记录 id → geometry identifier + 贴图路径的映射，供 attachable / render controller 引用。

这样完全不依赖运行时的游戏内资源引用，也不依赖外部包，符合“纯单资源包”要求。

建议先拿 1 个标准方块（如石头）和 1 个复杂方块（如橡木楼梯）做原型，验证 geometry 映射、材质和手持位置，再批量提取。

### 3. 修改 attachable 与 render controller

方案 A：

- `attachables/totem.json` 增加 `textures.held_item`。
- `materials.default` 改为可叠层的 masked 材质，或新增可叠层材质。
- `totem.render_controllers.json` 的 `textures` 改为 `[texture.default, texture.held_item]`。

方案 B：

- `attachables/totem.json` 增加 `materials.held_item`、`textures.held_item`、物品 geometry 映射。
- `totem.render_controllers.json` 新增左右手物品 controller。
- 导出时为不同姿势/手臂映射正确的物品 geometry。

### 4. 预览接入

在 `totem-preview.js`：

- baby 且 `handItem.id !== 'none'` 时，加载或生成 `held_item.png` 对应的 RGBA。
- 如果预览库支持多图层，直接叠层渲染。
- 如果预览库不支持多图层，则在网页预览里临时合成一张预览贴图，只用于 canvas；导出仍然使用独立 `held_item.png`。
- non-baby 风格保持原逻辑。
- 继续用现有 `previewToken` 防止旧渲染覆盖新渲染。

### 5. UI 接入

在 `skin-list.js` 每张皮肤卡片新增：

- 物品选择控件。
- 自定义上传按钮。
- 当前物品缩略图。
- 清空物品按钮。
- **仅当全局模型风格选择为 `baby`（幼年形态）时显示整组物品 UI。**
- 切换到 `standard` 或 `chibi` 时隐藏整组 UI，并禁用物品选择；已保存的 `handItem` 配置保留，切回 `baby` 时恢复显示。
- 不要在每张皮肤卡片里单独判断当前 skin 的样式；本项目的模型风格是包级设置，由 `skinOptions.modelStyle` 决定，和 `MODEL_STYLES` 一致。

物品列表本身只在 `baby` 模式下加载与初始化，避免非 baby 模式下加载 1519 项数据/图片造成浪费。

动态 DOM 插入后继续调用 `i18n.bindStaticText(item)`。

### 6. 导出接入

在 `skin-export.js`：

- `subpacks[key]` 新增 `held_item.png`。
- `totem.png` 继续写成原皮肤，不合成物品。
- 全物品图标从 `src/images/hand-items/{id}.png` 读取后写入 `held_item.png`。
- 自定义图片先归一化，再写入 `held_item.png`。
- 根据 `held_item.json` 的映射，把对应物品 geometry 写入包内；常用物品使用专用几何，其他物品使用分类几何。
- 如果方案 A 的纹理分层成功，物品 geometry 作为 baby 几何的 `held_item` 骨骼子几何显示；如果走方案 B，物品 geometry 由独立 controller 渲染。
- `none` 写全透明 PNG。
- 方案 B 还要写入独立物品 geometry，并改 attachable 的 geometry 映射。

### 7. 导入恢复

由于物品现在是独立 PNG，导入时需要识别：

- 如果包里有 `held_item.png`，尝试读取为当前皮肤的手持物品图片。
- 如果同时有元数据文件，例如 `held_item.json`，则恢复内置物品 id。
- 如果没有元数据，但 `held_item.png` 非全透明，则导入为自定义物品。
- 如果全透明或不存在，则识别为 `none`。

对于 1519 个内置物品，建议 `held_item.json` 写成：

```json
{
  "id": "apple",
  "source": "vanilla"
}
```

自定义物品写：

```json
{
  "id": "custom",
  "source": "custom"
}
```

这仍然属于同一个 `.mcpack`，不破坏“单资源包”要求。

### 8. i18n 与缓存

新增 i18n key：

- `handItemLabel`
- `handItemNone`
- `handItemCustom`
- `handItemCustomHint`
- `handItemScaled`
- `handItemSearch`
- `handItemCategoryAll`

物品名称不要为每个 ID 单独写 i18n key。复用参考仓库的本地化思路：加载 Minecraft 语言文件里的 `item.minecraft.{id}`、`block.minecraft.{id}`，找不到时回退英文名。`).toLowerCase()` 用于搜索匹配。

所有 `src/i18n/*.json` 补充文案，派生语言文件按现有规则处理。

`service-worker.js`：

- 把全物品图标目录或内置物品 PNG 路径加入 `urlsToCache`。
- 递增 `CACHE_NAME`。

注意：1519 张 PNG 全部加入 SW 预缓存会明显增大离线缓存体积；如果只做在线选择器，可以让图标按需加载，只把 `items.json` 和常用物品图标加入预缓存。

`index.html`：

- 引入 `hand-item.js`。
- 递增相关脚本版本参数。

---

## 最小原型建议

先验证“独立图片文件”能不能在单包里正确显示。

### 原型 A1：纹理分层

1. 只做一张 baby / standing / slim 图腾。
2. 只改 `baby_totem_left.geo.json`。
3. 加一个 `held_item` 骨骼和一个**有厚度的 cube**（例如 8×8×2）。
4. attachable 增加 `held_item.png` 贴图。
5. render controller 尝试两层贴图。
6. 导出单个 `.mcpack`，进基岩客户端看物品是否显示、有没有厚度、图腾是否变样。

### 原型 B1：双 render controller

如果 A1 失败：

1. 保持 `totem.png` 不变。
2. 新增一个独立 `held_item_left.geo.json`。
3. 新增 `held_item.png`。
4. attachable 同时启用图腾 controller 和物品 controller。
5. 导出单个 `.mcpack` 实测。

哪个原型在基岩端稳定，就按哪个推广到完整 UI。推广时先接全物品选择器，再验证 1519 个 PNG 的加载/搜索/导出性能；若体积或性能过高，可按分类分批加载，但保留搜索到全物品的能力。

---

## 全物品支持的实现边界

- 可以做到：**选择、预览、导出几乎所有 Minecraft 物品的图标贴图 + 有厚度的近似几何**。
- 不容易做到：**在 Bedrock 包里为 1519 个物品逐一提供完全准确、和原版一模一样的 3D 手持模型**。那需要 1519 套 Bedrock geometry/material/texture/attachable 映射，而且许多物品有方块状态、附魔、药水、染色、NBT 变体，参考仓库没有这些数据。
- 本方案承诺“物品有厚度、侧面可见、形状按类别或常用物品近似”，不承诺和原版 3D 手持物品模型完全一致。
- 若要进一步接近原版，后续可单独建立“原版物品 geometry 抓取/转换管线”，从 Bedrock 原版资源直接提取模型，但这是独立工程，建议本功能先以上述分类几何上线。

---

## 验证清单

浏览器验证：

1. 物品选择器能加载 1519 项，搜索 id、英文名、中文名都能命中。
2. 多张图腾逐张选择任意物品、自定义、无，确认每张图腾独立。
3. 上传 1024×1024 图片，确认自动缩小并写入透明画布。
4. 切换 baby/standing/sitting/friendswine/slim/small，确认物品位置正确。
5. 切换 standard/chibi，确认物品 UI 整组隐藏、无法选择，且导出不带 `held_item.png` 和物品 geometry；切回 baby 后已选物品恢复显示。
6. 确认原皮肤 `totem.png` 没有被物品图案污染。

导出验证：

1. 生成单个 `.mcpack`。
2. 解压后确认每个 subpack 都有独立 `held_item.png`。
3. 确认 `totem.png` 与原皮肤一致。
4. 确认 attachable/render controller 没有引用包外路径。
5. 确认导入包时能恢复 `none`、内置物品或自定义物品。

基岩实机验证：

1. 主手和副手都测试。
2. 第一人称和第三人称都测试。
3. standing、sitting、friendswine 都测试。
4. 粗手臂和细手臂都测试。
5. 确认不会因为 masked 材质导致图腾整体变暗、透明或闪烁。

---

## 当前推荐结论

优先做 **方案 A：单几何 + 纹理分层**，因为它最符合“独立图片文件”和“单资源包”的要求，且几何改动最小。

但是必须先把材质叠层做成最小原型进基岩验证；如果叠层材质影响图腾本体或物品不显示，就切换到 **方案 B：双 render controller + 独立物品几何**。
