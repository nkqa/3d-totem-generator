# 手持效果对齐 TotemDoll（1.3.3）：可行性分析与改动清单

> 目标：把本项目生成的基岩版 3D 图腾资源包，在“手持”时的朝向、位置、大小和待机动作，尽量对齐 `totemdoll-fabric-1.3.3-mc26.3.jar` 的效果。
>
> 结论：**持握变换和待机摆动可以做，但“完全一样”取决于是否连模型一起改**。模组的娃娃是“坐姿 + 大头”的 chibi 模型，本项目是标准玩家比例的站立模型；只改动画可以让“拿法”接近，不能让轮廓和头身比一致。
>
> 配套提取物：`docs/reference/totemdoll-1.3.3/`（原始 style/geometry/animations、默认配置，以及转换后的基岩动画初值）。

## 0. 结论速览

| 目标 | 可行性 | 说明 |
| --- | --- | --- |
| 第三人称持握朝向/位置/大小 | 可以 | 改 `bedrockSrc/packs/animations/totem.json`，数值需要按本项目模型换算并在游戏内校准 |
| 第一人称持握朝向/位置/大小 | 可以 | 改 `bedrockSrc/packs/animations/totem_firstperson.json`，左右手要分别写 |
| 第一/第三人称、左手/右手 | 可以 | 基岩 attachable 的 `leftitem` / `rightitem` 是两根独立骨骼 |
| 手持待机摆动 | 可以 | 需要新增循环动画，并挂到 attachable 的 `scripts.animate` |
| 模组的 `firstperson` / `punchy` 兼容覆盖 | 做不到 | 基岩端没有等价模组检测，且上下文不同 |
| Java 第一人称手臂、3D 皮肤层 | 部分 | 基岩 attachable 的手臂表现不同；外层皮肤已在模型里用 `inflate` 表达 |
| 坐姿、头身比、腿部贴图方向 | 需要改模型 | 只改骨骼旋转会让腿的 UV 方向不对，头身比也无法靠动画改变 |
| 物品栏 GUI 里的 3D 效果 | 不需要/做不到 | 基岩包 GUI 用平面物品图标，不走 attachable 3D 模型 |

## 1. 模组侧是怎么实现的

### 1.1 变换载体：Java 物品 `display`

模组用的是 Minecraft Java 的物品模型 `display` 语义：`rotation`（角度）、`translation`（模型单位，读取时除以 16）、`scale`（倍率）。内置样式在 `assets/totemdoll/styles/*/models/geometry.json` 的 `display` 里写了这些值。

所有内置样式共用同一组 display：

| 上下文 | rotation | translation | scale |
| --- | --- | --- | --- |
| `thirdperson_righthand` | `[70, 0, 0]` | `[0, 1.5, 1.5]` | `[0.5, 0.5, 0.5]` |
| `thirdperson_lefthand` | `[70, 0, 0]` | `[0, 1.5, 1.5]` | `[0.5, 0.5, 0.5]` |
| `firstperson_righthand` | `[0, 135, 0]` | `[0, 3.25, 0]` | `[0.5, 0.5, 0.5]` |
| `firstperson_lefthand` | `[0, 135, 0]` | `[0, 3.25, 0]` | `[0.5, 0.5, 0.5]` |
| `ground` | 无 | `[0, 4.5, 0]` | `[0.5, 0.5, 0.5]` |
| `gui` | `[15, 150, 0]` | 无 | `[0.9, 0.9, 0.9]` |
| `head` | 无 | `[0, 14, 0]` | 无（默认 1） |
| `fixed` | 无 | `[0, 0, -2.75]` | 无（默认 1） |
| `on_shelf` | `[0, 180, 0]` | 无 | 无（默认 1） |

左手不是单独写一套值，而是由原版 `ItemTransform.apply(leftHand)` 做镜像；所以上表里左右手写的是同一组，实际渲染时左手会自动镜像。

### 1.2 代码路径

对应源码（GitHub `RethinkQAQ/TotemDoll`，1.3.3）：

- `common/src/main/java/com/rethinkqaq/totemdoll/doll/bone/DollBoneModelLoader.java`
  - `readDisplay`：从 `style.json` 或 `geometry.json` 读 `display`，`translation` 除以 16。
- `common/src/main/java/com/rethinkqaq/totemdoll/client/DollBoneRenderer.java`
  - `displayContext`：把 `ItemDisplayContext` 映射到 `firstperson_righthand` 等字符串。
  - `firstPersonPerspective`：第一/第三人称手部上下文时，判断当前相机是不是第一人称。
  - `buildDisplayTransforms`：为每个上下文生成 `ItemTransform`。
  - `prepare` → `applyDisplayTransform`：在渲染前应用 `ItemTransform`。
- 原版 `ItemTransform.apply` 的顺序是 `translate(T) → rotate(R) → scale(S) → translate(-0.5, -0.5, -0.5)`。
  - 最后的 `-0.5` 会把 0..16 的 Java 物品模型**居中**，所以 `display` 的旋转/缩放中心是**模型中心**，不是脚底。
  - 左手镜像规则：`translation.x`、`rotation.y`、`rotation.z` 取反，`translation.y/z` 和 `rotation.x` 不变。
- `common/src/main/java/com/rethinkqaq/totemdoll/doll/bone/DollDisplayContext.java`
  - 支持 `gui`、`ground`、`fixed`、`firstperson(_righthand/_lefthand)`、`thirdperson(_righthand/_lefthand)`、`head`、`on_shelf`。
  - 找不到具体手时，会回退到 `thirdperson` / `firstperson`，再回退到 `fixed`。

### 1.3 `firstperson` / `punchy` 兼容覆盖

`assets/totemdoll/styles/alex/style.json` 里还有一段：

```json
"compatibility": {
  "display_overrides": [{
    "mods": ["firstperson", "punchy"],
    "match": "any",
    "perspective": "firstperson",
    "contexts": {
      "thirdperson_righthand": {
        "rotation": [0, -180, 0],
        "translation": [0, 3.5, 0],
        "scale": [0.5, 0.5, 0.5]
      },
      "thirdperson_lefthand": {
        "rotation": [0, -180, 0],
        "translation": [0, 3.5, 0],
        "scale": [0.5, 0.5, 0.5]
      }
    }
  }]
}
```

含义：当检测到 `firstperson` 或 `punchy` 模组，且当前相机是第一人称时，连 `thirdperson_*` 上下文也要换成“面向镜头、抬高”的姿势。这是 Java 模组生态特有的兼容层，基岩资源包没有等价物，**本次不迁移**。

### 1.4 手持待机动作

`assets/totemdoll/styles/animated_*/models/animations.json` 里的 `idle_head_shake` 是循环动作，长度 80 tick（4 秒），只改旋转，不改位置/缩放：

| 骨骼 | 轴 | t=0, 10, 20, 30, 40, 50, 60, 70, 80 的角度 |
| --- | --- | --- |
| `head` | Z | 0, -2.5, 0, 2.5, 0, -2.5, 0, 2.5, 0 |
| `body` | Z | 0, -5, 0, 5, 0, -5, 0, 5, 0 |
| `left_arm` | Z | 0, 5, 0, -5, 0, 5, 0, -5, 0 |
| `right_arm` | Z | 0, 5, 0, -5, 0, 5, 0, -5, 0 |
| `left_leg` | X | 0, 5, 0, -5, 0, 5, 0, -5, 0 |
| `right_leg` | X | 0, -5, 0, 5, 0, -5, 0, 5, 0 |

插值：`head`、`right_arm`、两条腿用 `bezier`，`body`、`left_arm` 用 `catmullrom`。基岩版动画不支持 `bezier`，需要转成 `catmullrom` 或 `linear`，幅度小的话视觉差异可以接受。

这个动作在模组里是 `trigger: "loop"`，不管第一人称、第三人称还是 GUI 预览都会播放。

### 1.5 模组模型的实际姿态（关键）

对 `assets/totemdoll/styles/steve/models/geometry.json` 做包围盒统计：

- 整体约 **8.3 × 15.1 × 10.5** 模型单位（宽 × 高 × 深）。
- 头是 **8.3³** 的大方块，约占整体高度的一半。
- 身体约 5.3 × 6.5 × 3.3。
- 手臂 2.5 × 6.5 × 2.5，垂在身体两侧。
- 腿是 **2.5 × 2.5 × 6.5，沿 Z 轴向前伸**，也就是**坐姿**，不是站立。

因此，模组第一人称 GIF 里“一个大头娃娃怼在镜头前”的效果，来自三件事叠加：

1. 坐姿、大头的 chibi 模型；
2. `firstperson` 的 `[0, 135, 0]` 朝向镜头；
3. `scale 0.5` 后模型总高只有约 7.5 像素（0.47 格），但离镜头很近。

本项目现有模型是 **32 像素高的站立玩家比例**（头 8、身体 12、腿 12），头只占 25%。只改手持变换，无法得到同样的“大头怼脸”轮廓。

## 2. 本项目现状

### 2.1 文件与调用链

生成基岩包时，`src/script/main.js` 的 `multiFetch` 会读取：

- `bedrockSrc/packs/attachables/totem.json`
- `bedrockSrc/packs/animations/totem.json`
- `bedrockSrc/packs/animations/totem_firstperson.json`
- `bedrockSrc/packs/render_controllers/totem.render_controllers.json`
- `bedrockSrc/model/totem_{left,right}_{slim,small}.geo.json`

attachable 里按第一人称/非第一人称切换动画：

```json
"animations": {
  "first_person": "animation.totem.first_person",
  "totem_animation": "animation.totem.animation"
},
"scripts": {
  "animate": [
    { "first_person": "c.is_first_person" },
    { "totem_animation": "!c.is_first_person" }
  ]
}
```

### 2.2 当前动画参数

`bedrockSrc/packs/animations/totem.json`（非第一人称）：

| 骨骼 | position | rotation | scale |
| --- | --- | --- | --- |
| `rightitem` | `[0.5, -3, -6]` | `[90, 0, 180]` | `0.4` |
| `leftitem` | `[-0.5, -3, -6]` | `[90, 0, 180]` | `0.4` |

`bedrockSrc/packs/animations/totem_firstperson.json`（第一人称）：

| 骨骼 | position | rotation | scale |
| --- | --- | --- | --- |
| `rightitem` | `[6, -13, 17]` | `[28, -25, 200]` | `0.9` |
| `leftitem` | `[-100, -33, 93]` | `[-5, -55, 2]` | `2.6` |

这两组值是“经验值”，不是从模组 display 推出来的；第一人称左右手完全不对称，说明左手是为了把模型挪进画面单独调过。

### 2.3 本项目模型坐标

以 `bedrockSrc/model/totem_left_slim.geo.json` 为例：

- `leftitem` 的 pivot 是 `[0, 15, 0]`，可以理解为“手握位置”。
- 头 `totem_head` pivot `[0, 24, 0]`，身体 `totem_body` pivot `[0, -2, 0]`。
- 工作区里已经把手/腿的 pivot 调到了肩部/髋部（slim 手臂 `[±5.5, 24, 0]`、small 手臂 `[±6, 24, 0]`、腿 `[0, 12, 0]`，以当前 git 工作区为准），手臂从肩部、腿从髋部旋转。
- 整体包围盒：slim 约 **14 × 32 × 8**，small 约 **16 × 32 × 8**。
- 模型是站姿，腿沿 Y 轴向下；没有待机动画。

### 2.4 网站预览

`src/script/totem-preview.js` 用 `bedrock-skin` 渲染卡片预览：

- 只渲染 `leftitem` 这一支；
- 相机 `yaw: 30, pitch: 8, fov: 32`；
- 不播放动画；
- 有 `TOTEM_GEOMETRY_VERSION` 缓存版本号。

如果只改手持动画，卡片预览不会变；如果改模型 bind pose（例如把腿改成坐姿），卡片预览会跟着变，需要重新看构图。

## 3. 差异对照

| 项目 | TotemDoll 模组 | 本项目基岩包 | 影响 |
| --- | --- | --- | --- |
| 变换载体 | Java 物品 `display` | attachable 骨骼动画 | 不能直接复制 JSON 块 |
| 旋转中心 | 模型中心（原版 `-0.5` 居中） | `leftitem`/`rightitem` 骨骼 pivot（约在模型中心下方 1 像素） | 差异很小，但手部基础朝向仍需校准 |
| 模型姿态 | 坐姿、腿向前 | 站姿、腿向下 | 轮廓不同 |
| 头身比 | 头约占一半高度 | 头约占四分之一 | 第一人称“大头怼脸”无法复刻 |
| 缩放 | `0.5`（模型高约 15） | 当前 `0.4` / `0.9` / `2.6`（模型高 32） | 要按物理高度换算 |
| 左手 | `ItemTransform` 自动镜像 | 左右两根骨骼分别写 | 左手要单独填镜像值 |
| 待机动作 | 80 tick 循环，全上下文 | 无 | 需要新增动画 |
| 兼容覆盖 | `firstperson` / `punchy` | 无 | 不可迁移 |
| 插值 | `bezier` / `catmullrom` | 基岩支持 `catmullrom` / `linear` | `bezier` 要近似 |
| GUI | `display.gui` 参与 3D 预览 | GUI 用平面物品图标 | GUI 不受影响 |

## 4. 可行性判断

### 方案 A：只对齐“拿法”（推荐先做）

改两个动画文件，让娃娃的朝向、位置、大小尽量接近模组。优点：改动小、不碰模型、不影响卡片预览；缺点：娃娃仍是站姿、小头，第一人称看起来不会像模组 GIF 那么“怼脸”。

### 方案 B：拿法 + 坐姿

在 A 的基础上，把腿骨绕髋部转约 90°，让娃娃坐下来。优点：轮廓会更像模组的“坐在手上”；缺点：现有腿部 UV 是按站姿画的，旋转后腿的贴图方向可能不对，需要接受或重做腿的 UV。

### 方案 C：拿法 + 坐姿 + chibi 比例

新增一套“大头坐姿”模型变体（或改造现有模型），头放大到接近模组的比例，腿重做 UV。这是唯一能让第一人称轮廓也接近模组的方案，但属于新模型功能，不是单纯的手持效果调整。

### 方案 D：新增 Java 版资源包输出

如果最终目标是 Java 版和模组 1:1，最直接的是让生成器额外输出 Java 资源包，直接复用 `display` 块。这样持握姿势可以精确一致，但 Java 原版物品模型没有循环待机动画，且这是一个新的输出格式，工作量和影响面都比 A/B 大。

## 5. 改动清单

### 5.1 先确定范围

建议按以下顺序决策：

1. 只要“拿法”接近 → 做 A。
2. 还想要“坐在手上”的轮廓 → 做 A + B。
3. 要求第一人称也像模组 GIF → 必须做 C。
4. 目标是 Java 版 → 走 D，不要在基岩动画上硬调。

下面按 A + B + 待机动作列出所有可能改到的文件；实际实施时按选定范围裁剪。

### 5.2 第三人称静态持握

文件：`bedrockSrc/packs/animations/totem.json`

改动：

- 把 `rightitem` / `leftitem` 的 `rotation` 从 `[90, 0, 180]` 改为模组语义的 `[70, 0, 0]`。
  - 当前的 `180°` Z 可能是为了修正本项目模型的正面方向；如果改成 `[70, 0, 0]` 后娃娃背对镜头，优先试 `[70, 0, 180]`，再试 `[70, 180, 0]`。
- 把 `scale` 从 `0.4` 改为与模型高度匹配的值（见第 6 节，建议先试 `0.23` 左右）。
- 把 `position` 从 `[0.5, -3, -6]` 改为按模组 display 换算的初值（见第 6 节），再在游戏内校准。
- 左右手分别写：模组第三人称没有 Y/Z 旋转，左右手可以先用同一组值；如果左手朝向不对，再按 X 镜像微调。

注意：模组的 `[70, 0, 0]` 是绕“模型中心”转（原版 `ItemTransform` 末尾的 `-0.5` 会先把模型居中），本项目动画是绕“手部 pivot”转。本项目的 `leftitem` pivot 是 `[0, 15, 0]`，模型包围盒中心约 `[0, 16, 0]`，两者只差 1 像素，所以旋转中心差异很小。第 6 节给了一个 1 像素级的补偿公式；如果不想算，也可以直接用模组的 `translation` 作为 `position` 初值，再在游戏里校准。

### 5.3 第一人称静态持握

文件：`bedrockSrc/packs/animations/totem_firstperson.json`

改动：

- 右手：`rotation` 改为 `[0, 135, 0]`（模组语义，面向镜头）。
  - 如果娃娃背对镜头，先试 `[0, -45, 0]`（加 180°），再试 `[0, 135, 180]`；这通常是模型正面方向不同导致的。
- 左手：`rotation` 改为 `[0, -135, 0]`（右手 Y 轴镜像；基岩的左手默认值也是这个方向）。
- `scale`：与第三人称使用同一个值（建议先试 `0.23`）。
- `position`：先用 `[0, 3.25, 0]`（或第 6 节的 1 像素补偿值），再校准。
- 不要再沿用当前 `leftitem` 的 `[-100, -33, 93]` / `scale 2.6`；那是为了把左手模型挪进画面的旧经验值，和模组“左右对称”的目标不一致。

第一人称要重点检查：

- 娃娃是否被近裁剪面切掉；
- 娃娃是否挡住准星；
- 左手是否穿进头部/手臂；
- 手臂是否显示；如果基岩端不显示手臂，娃娃会看起来悬空，这属于平台差异，需要额外补手臂模型才能完全一致。

### 5.4 坐姿（可选，决定“像不像”）

有两种做法：

**做法 1：改模型 bind pose（推荐如果确定要坐姿）**

文件（4 个都要改）：

- `bedrockSrc/model/totem_left_slim.geo.json`
- `bedrockSrc/model/totem_left_small.geo.json`
- `bedrockSrc/model/totem_right_slim.geo.json`
- `bedrockSrc/model/totem_right_small.geo.json`

给 `totem_left_foot` / `totem_right_foot` 加 `rotation: [90, 0, 0]` 左右（方向反了就用 `-90`），让腿从髋部向前伸。这样待机动画只需要在坐姿基础上加 ±5°。

风险：

- 腿部 UV 是按站姿画的，转 90° 后腿的正面/侧面贴图方向会变，可能看起来“腿的图案横过来了”；
- 卡片预览会变成坐姿，需要重新看 `totem-preview.js` 的相机/构图；
- 四个模型的 pivot 目前在工作区里刚改过，改完要重新检查手臂和腿的旋转中心。

**做法 2：只在手持动画里转腿**

在 `totem.json` / `totem_firstperson.json` 里给两条腿加 `rotation [90,0,0]`。这样卡片预览保持站姿，但会和待机动画抢同一根骨骼，需要把坐姿角度合并进待机腿部的关键帧，维护起来更麻烦。

### 5.5 手持待机动作

如果只要“拿法”，这一步可以不做；如果要模组 GIF 里的轻微摇摆，需要新增循环动画。

文件：`bedrockSrc/packs/animations/totem.json`（追加一个动画定义，避免新增文件）

动画名：`animation.totem.idle`

参数：

- `loop: true`
- `animation_length: 4.0`（80 tick ÷ 20）
- 关键帧时间：`0.0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0`
- 骨骼映射与关键帧见下表。

| 模组骨骼 | 本项目骨骼 | 轴 | 关键帧值（对应上面 9 个时间点） |
| --- | --- | --- | --- |
| `head` | `totem_head` | Z | 0, -2.5, 0, 2.5, 0, -2.5, 0, 2.5, 0 |
| `body` | `totem_body` | Z | 0, -5, 0, 5, 0, -5, 0, 5, 0 |
| `left_arm` | `totem_left_hand` | Z | 0, 5, 0, -5, 0, 5, 0, -5, 0 |
| `right_arm` | `totem_right_hand` | Z | 0, 5, 0, -5, 0, 5, 0, -5, 0 |
| `left_leg` | `totem_left_foot` | X | 0, 5, 0, -5, 0, 5, 0, -5, 0 |
| `right_leg` | `totem_right_foot` | X | 0, -5, 0, 5, 0, -5, 0, 5, 0 |

左右手/左右腿的命名在模组和本项目里可能是反的；如果摆动方向看起来“同手同脚”，把 `totem_left_*` 和 `totem_right_*` 的值对调。

插值：基岩统一用 `catmullrom`（或 `linear`）即可；模组的 `bezier` 只影响缓入缓出，肉眼差异很小。

挂载：`bedrockSrc/packs/attachables/totem.json`

```json
"animations": {
  "first_person": "animation.totem.first_person",
  "totem_animation": "animation.totem.animation",
  "idle": "animation.totem.idle"
},
"scripts": {
  "animate": [
    { "first_person": "c.is_first_person" },
    { "totem_animation": "!c.is_first_person" },
    "idle"
  ]
}
```

注意：

- 手持动画只改 `leftitem` / `rightitem`，待机动画只改头/身体/四肢，互不抢骨骼，可以同时播放。
- 如果 5.4 选择“只在手持动画里转腿”，待机动画的腿部关键帧要写成“坐姿 90° ± 5°”，否则会冲突。
- 模组的待机动作在第一人称也会播放；如果只想在第三人称播放，把 `idle` 改成 `{ "idle": "!c.is_first_person" }`。这一点需要确认。

### 5.6 导出与缓存

- 如果待机动画追加到现有 `totem.json`，`src/script/main.js` 的 `multiFetch` 不需要新增文件项。
- 如果新建 `totem_idle.json` 之类的文件，需要同步改：
  - `src/script/main.js` 的 `animations` 对象；
  - `service-worker.js` 的 `urlsToCache`；
  - 如果部署路径带 `/tools/3dtotem/`，按现有风格补全。
- 如果改的是模型 bind pose（5.4 做法 1），把 `src/script/totem-preview.js` 的 `TOTEM_GEOMETRY_VERSION` 加 1，避免浏览器继续用旧几何缓存。
- 如果只改动画，卡片预览不播放动画，不需要动 `totem-preview.js`。

### 5.7 测试与校准

基岩 attachable 的手部基础变换和 Java 物品不完全一样，**第一次填完数值几乎一定要在游戏里校准**。建议按下面的矩阵测试并记录最终值：

| 视角 | 右手 | 左手 |
| --- | --- | --- |
| 第一人称 | 朝向、大小、是否穿模、是否挡准星 | 镜像是否正确、是否在画面内 |
| 第三人称（背后） | 朝向、拿在手上的位置 | 镜像是否正确 |
| 第三人称（正面/侧面） | 是否像模组“坐在手上” | 同左 |
| 掉落物 / 展示框 | 是否继承第三人称姿势、是否过大 | 同左 |

校准方法：

1. 先用一张带方向标记的测试皮肤（正面画箭头），这样能一眼看出朝向。
2. 固定一个第三人称视角，先只调 `rotation`，让娃娃面朝正确方向。
3. 再调 `scale`，让娃娃高度接近模组（约 0.47 格高）。
4. 最后调 `position`，让手握位置落在娃娃身体中段。
5. 第一人称重复一遍；左手用右手的镜像值开始，再微调。

如果第 6 节的理论位置把娃娃挪出画面，不要怀疑公式，直接以当前 `position` 为起点，只改旋转和缩放，再慢慢挪。

### 5.8 文档与许可

- 模组是 **LGPL-3.0-or-later**，本项目是 **MIT**。本次只参考 display 数值和动作思路，不直接复制模组的 geometry/animations 文件。
- 如果最终决定把模组的待机关键帧或坐姿几何原样搬进项目，需要单独评估 LGPL 合规和署名；建议至少在新文档/README 里注明参考来源。
- 本文件本身就是这次调研的产出，实施时可以把最终校准值补到第 6 节。

## 6. 参数初值表（待游戏内校准）

### 6.1 模组原始值

| 上下文 | rotation | translation | scale |
| --- | --- | --- | --- |
| 第三人称 | `[70, 0, 0]` | `[0, 1.5, 1.5]` | `0.5` |
| 第一人称右手 | `[0, 135, 0]` | `[0, 3.25, 0]` | `0.5` |
| 第一人称左手 | `[0, -135, 0]`（镜像） | `[0, 3.25, 0]` | `0.5` |

### 6.2 换算到本项目模型

原版 `ItemTransform.apply` 的最后一步是 `translate(-0.5, -0.5, -0.5)`，等价于**绕模型中心**旋转/缩放，而不是绕脚底。模组的模型中心约在 `(8, 8, 8)` 像素（0.5 格）；本项目模型的包围盒中心约 `C = [0, 16, 0]`，动画 pivot 是 `H = [0, 15, 0]`，两者只差 1 像素。

若忽略基岩 attachable 与 Java 物品的基础差异，并让两个模型的中心对齐，则：

```text
position_bedrock = translation_mod + scale * R * (H - C)
```

其中 `H - C = [0, -1, 0]`，`R` 是模组的 `rotation`。代入：

| 上下文 | scale | 等效 position | rotation | 说明 |
| --- | --- | --- | --- | --- |
| 第三人称（按模组物理大小） | `0.234` | `[0, 1.42, 1.28]` | `[70, 0, 0]` | `0.234 × 32 ≈ 7.5` 像素高，和模组 `0.5 × 15` 接近 |
| 第三人称（保持现在的大小） | `0.4` | `[0, 1.36, 1.12]` | `[70, 0, 0]` | 娃娃约 0.8 格高，比模组大 |
| 第一人称右手（按模组物理大小） | `0.234` | `[0, 3.02, 0]` | `[0, 135, 0]` | 绕 Y 轴旋转不改变 `[0, -1, 0]`，只补偿 Y |
| 第一人称左手（按模组物理大小） | `0.234` | `[0, 3.02, 0]` | `[0, -135, 0]` | 右手镜像 |

由于 1 像素补偿很小，实际也可以直接用模组的 `[0, 1.5, 1.5]`（第三人称）和 `[0, 3.25, 0]`（第一人称）作为初值。

再强调一次：这些值没有修正基岩 attachable 的手部基础变换。实际进游戏后，如果整体偏移，优先保持 rotation/scale，改 position。

### 6.3 校准回退方案

如果 6.2 的位置不可用：

- 第三人称：从当前 `[0.5, -3, -6]` 开始，只把 rotation 改成 `[70, 0, 0]`、scale 改成目标值，再按 ±1 像素挪 position。
- 第一人称右手：从当前 `[6, -13, 17]` 开始，rotation 改 `[0, 135, 0]`，scale 改目标值，再挪 position。
- 第一人称左手：不要从 `[-100, -33, 93]` 开始，先用右手镜像值，再按需偏移。

## 7. 风险与限制

1. **模型姿态不同**：模组是坐姿大头娃娃，本项目是站姿玩家比例。只改动画时，第一人称的“大头怼脸”和第三人称的“坐在手上”都无法完全复刻。
2. **手部基础变换未知**：基岩 attachable 的 item bone 基础朝向和 Java 物品不同，所有数值都需要游戏内校准；文档里的理论值只是起点。
3. **左右手不自动镜像**：基岩要分别写 `leftitem` / `rightitem`，写错会出现一只手朝向不对。
4. **待机动画与坐姿冲突**：如果坐姿写在手持动画里，待机动画不能直接覆盖同一根腿骨，需要合并关键帧或改 bind pose。
5. **腿部 UV 方向**：站姿腿转 90° 后，贴图可能横过来；要完全正确需要重做腿的 UV/模型。
6. **第一人称手臂**：模组 GIF 里能看到玩家手臂；基岩 attachable 是否显示手臂取决于原版渲染，可能需要额外补模型。
7. **兼容覆盖不可迁移**：`firstperson` / `punchy` 的 `display_overrides` 是 Java 模组生态特性，基岩包没有等价物。
8. **GUI 不受影响**：基岩包 GUI 使用平面物品图标，改 attachable 动画不会改变物品栏里的样子。
9. **工作区模型刚改过**：当前 git 工作区里四个 geometry 的 pivot 已经和已提交版本不同；任何动画值都要以工作区模型为准重新测。
10. **许可**：模组 LGPL-3.0-or-later，本项目 MIT；不要直接搬运模组的模型/动画文件而不处理许可。

## 8. 建议实施顺序

1. 用当前代码生成一个基线包，截第一/第三人称、左右手、掉落物四组图。
2. 只改 `totem.json` 的第三人称 rotation/scale，校准到“朝向和大小”正确。
3. 再改 `totem_firstperson.json` 的第一人称 rotation/scale，校准左右手。
4. 决定是否要坐姿；如果要，先做 5.4 做法 1（bind pose），再看腿部 UV。
5. 加待机动画，挂到 attachable，确认和手持动画不抢骨骼。
6. 回归测试：slim/small、第一/第三、左右手、GUI、掉落物/展示框。
7. 把最终校准值写回第 6 节，并同步更新 `service-worker.js` / `TOTEM_GEOMETRY_VERSION`（如有新文件或模型改动）。

## 9. 需要确认的点

1. **范围**：只要“拿法”接近（方案 A），还是也要“坐姿/大头”轮廓（方案 B/C）？
2. **待机动作**：要不要把模组的 80 tick 摇摆一起做？只在第三人称，还是第一人称也播放？
3. **大小**：按模组物理大小（约 0.47 格高，scale ≈ 0.23），还是保持现在大约 0.8 格高（scale 0.4）？
4. **目标版本**：只做基岩版，还是也要 Java 版输出？如果要 Java 版 1:1，建议走方案 D，直接复用 `display`。
5. **许可**：待机关键帧/坐姿几何是参考后重写，还是允许按 LGPL 搬运？

## 10. 现成方案调研（2026-11-27）

结论：有可以直接给玩家用的“成品包”，但没有找到许可宽松、能直接并进本项目 MIT 代码/资源包的实现。

| 方案 | 类型 | 许可 | 能否直接用 | 备注 |
| --- | --- | --- | --- | --- |
| [Totem 3D V4](https://www.curseforge.com/minecraft-bedrock/texture-packs/totem-3d)（MossValeMC） | Bedrock 资源包 | All Rights Reserved | 玩家可安装；不能并入本项目 | 3D Skin Doll（Classic / Chibi / Minecart）、Slim / Wide、替换 `skin.png` 用自定义皮肤、14 种手势、掉落/入水动作、每只手可调 position / rotation / scale |
| [My Totem Doll](https://www.curseforge.com/minecraft-bedrock/texture-packs/my-totem-doll-by-ancxliy)（Ancxliy） | Bedrock 资源包 | All Rights Reserved | 玩家可安装；不能并入本项目 | 玩家皮肤 3D 图腾、Slim / Wide、眨眼、可调大小、第一人称物品缩放、支持 HMI / JUSTANIMATION+ / XNOVA / Action & Stuff 动画 |
| [Minecraft Custom Totem Generator](https://www.minecraftmaps.com/tools/custom-totem-maker?style=3d) | 网页生成器 | 未标注/专有 | 玩家可在线生成 | Bedrock attachable 3D；实验性，手持之外会回退平面 |
| [MCToolLab Totem Maker](https://mctoollab.com/totem) | 网页生成器 | 未标注 | 玩家可在线生成 | Bedrock 手持 3D 皮肤模型；实验性，手持位置未测试 |
| [Xilillusion Totem Maker](https://github.com/Xilillusion/Minecraft-BE-Totem-Maker) | 网页生成器（开源） | GPL-3.0 | 可研究，但不能直接并入 MIT | 反向工程自 `AsakiYuki/3d-totem-generator`，动画值与本项目旧版相同，没有提供新方案 |
| [Origin-Animated-items-maker](https://github.com/Sukrisus/Origin-Animated-items-maker) | 网页生成器 | 未标注 | 不建议 | 有 totem attachable JSON，但仓库里缺少动画定义，许可不明 |
| [Microsoft Learn: Using Attachables](https://learn.microsoft.com/en-us/minecraft/creator/documents/attachables) | 官方文档 | 文档 | 可参考 | 官方手持 attachable 动画流程 |
| [Blockbench: Java → Bedrock 转换](https://blockbench.org/converting-blockbench-models-to-minecraft/) | 文档 | 文档 | 可参考 | Java 逐面 UV 与 Bedrock Box UV 的差异 |

建议：

- 如果目标是“让玩家现在就有类似效果”：推荐 Totem 3D V4 / My Totem Doll，但它们是 All Rights Reserved，不能打包进本项目的生成包。
- 如果目标是“本项目自己生成”：继续用第 5 节的转换/校准路线；把这两个成品包作为视觉对照，不要复制其 JSON/贴图。
- 想复用成品包的精确参数：需要联系作者取得授权。
- Xilillusion 的 GPL-3.0 生成器虽然是开源的，但它是本项目的反向工程、动画值没有改进，且 MIT → GPL 的许可证变更影响很大，不建议为了它改许可证。

### 支持幼年 / Chibi 形态的成品

| 成品 | 幼年相关样式 | 平台 / 版本 | 许可 | 备注 |
| --- | --- | --- | --- | --- |
| [NeBux Custom 3D Totems](https://www.curseforge.com/minecraft-bedrock/texture-packs/nebux-custom-3d-totems) | **Baby**（迷你婴儿体型）、**Chibi**（大头小身）、Tiny Java | Bedrock 1.21.90–1.21.100 | All Rights Reserved | 5 种模型，Subpacks 切换；替换 `Totem41.png` 或使用 [mctotem.kesug.com](https://mctotem.kesug.com/) 生成 |
| [My Chibi Totem](https://www.curseforge.com/minecraft-bedrock/texture-packs/my-chibi-totem) | Chibi（3D 大头小身） | Bedrock 1.19–1.21.101 | All Rights Reserved | 专门做 Chibi 的独立包，替换 `skin.png` |
| [My Mini 3D Totem](https://mcpedl.com/my-mini-3d-totem/) | Mini（3D 迷你玩家） | Bedrock | 未标注 | 迷你版，不一定是婴儿比例 |
| [Totem 3D V4](https://www.curseforge.com/minecraft-bedrock/texture-packs/totem-3d) | Chibi Skin Doll（更小、更可爱、大头） | Bedrock 26.30–26.50 | All Rights Reserved | 另有 Classic / Minecart；14 种手势、每只手位置 / 旋转 / 缩放 |
| [Relic Totems 3D](https://www.curseforge.com/minecraft-bedrock/texture-packs/relic-totems-3d) | Mini（迷你图腾复刻） | Bedrock 26.10–26.60 | All Rights Reserved | 更偏 mini，不是明确的婴儿比例 |
| [Custom 3D Totem With Player Skin](https://getmcpe.com/custom-3d-totem-with-player-skin/) | Tiny（小号 3D 玩家） | Bedrock 1.21.40+ | 未标注 | 只有 Slim / Steve 两种手型，不一定是婴儿比例 |

注意：`Baby skin totem`（racepro）是 **Java 版**资源包（1.12.2–26.2 的 `.zip`），不是基岩版，别混用。

优先顺序建议：

1. 明确要“婴儿形态” → **NeBux Custom 3D Totems** 的 Baby 样式最直接。
2. 只要“大头小身/幼态” → **My Chibi Totem** 或 **Totem 3D V4** 的 Chibi。
3. 想要更多动作和每只手微调 → **Totem 3D V4**。
4. 以上全部是 All Rights Reserved；可以推荐给玩家、做视觉对照，但不能把它们的模型/动画/贴图直接打进本项目的 MIT 生成包。

## 11. 参考包分析：`3D-Totems.mcpack`（NeBux 3D Totems）

来源：`D:\Downloads\3D-Totems.mcpack`，SHA-256 `33A4B10D032490F8ACCF204D040FEC1DD9950FDA078F4AAA6E2387C21B5C0CB4`。许可为 **All Rights Reserved**，这里只做结构/数值参考，不复制其 geometry、贴图或文件。

### 11.1 结构

- `manifest.json` 用 **subpacks** 提供 5 种风格：`Baby`、`Chibi`、`TinyJava`、`ThinFullPlayer`、`ThickFullPlayer`。
- `attachables/totem.json` 和 `render_controllers/totem.render_controllers.json` 与本项目当前结构几乎一致：
  - 同一个 `minecraft:totem_of_undying`；
  - 同一组 `geometry.totem_left` / `geometry.totem_right`；
  - 同一组 `animation.totem.animation` / `animation.totem.first_person`；
  - 同样用 `c.is_first_person` 切换。
- 每个 subpack 用**相同的 geometry identifier 和 animation 名称**覆盖根目录的资源；贴图共用 `NeBux/GamerBunny41/Totem41.png`，是标准 **64×64** 皮肤。
- 也就是说：**切换风格不需要改 attachable，只需要换 geometry + animation 文件**。这一点可以直接借鉴到本项目的导出管线。

### 11.2 手持动画值

所有风格共用同一组旋转，只改 position / scale：

| 风格 | 第三人称 position | 第三人称 scale | 第一人称右手 position / scale | 第一人称左手 position / scale |
| --- | --- | --- | --- | --- |
| Full（≈本项目当前） | `[0.5, -3, -6]` | `0.4` | `[6, -13, 17]` / `0.9` | `[-100, -33, 93]` / `2.6` |
| Baby | `[0, -1.5, -4.8]` | `0.4` | `[6, -9, 17]` / `0.9` | `[-100, -41, 93]` / `3.0` |
| Chibi | `[0, -1.5, -2.6]` | `0.5` | `[6, -7, 17]` / `0.9` | `[-100, -55, 93]` / `3.5` |
| TinyJava | `[0, 3, -7.2]` | `0.3333` | `[6, -13, 17]` / `0.9` | `[-101, -29, 93]` / `2.8`，左手 rotation `[-26, -61, 16]` |

旋转：

- 第三人称：`[90, 0, 180]`
- 第一人称右手：`[28, -25, 200]`
- 第一人称左手：`[-5, -55, 2]`（TinyJava 例外）

关键结论：**Baby/Chibi 不是靠改手持旋转实现的，而是靠模型比例 + position/scale 微调**。这和本项目当前使用的 `[90,0,180]` 体系完全兼容。

### 11.3 模型比例（参考）

| 风格 | 总体高度 | 头 | 身体 | 手臂 | 腿 | 备注 |
| --- | --- | --- | --- | --- | --- | --- |
| Full | 约 32 | 8×8×8 | 8×12×4 | 3~4×12×4 | 4×12×4 | 本项目当前形态，手臂下垂 |
| Baby | 约 21.6 | 8×8×8 | 约 7.5×7.5×3.7 | 约 3×6×2.7 | 约 3.5×6×4 | 头身比更大，手臂向外张开并带轻微旋转 |
| Chibi | 约 17 | 8×8×8 | 约 6.5×5.5×3.7 | 约 2×4×2~3 | 约 2.2×3×3.8 | 头更大、身体更小，手脚更短 |

共同点：

- 头保持 8×8×8，不缩小；身体和四肢缩短，所以看起来“幼年/大头”。
- 手臂不是垂直下垂，而是向外张开并带小角度旋转，形成“抱抱/图腾”姿态。
- 使用逐面 UV（`uv: { north/east/...)`）把标准 64×64 皮肤映射到缩短后的方块上；这也是不能直接套用本项目 Box UV 模型的原因。

### 11.4 对本项目的实现选项

**方案 A：新增 Baby / Chibi 几何（最接近参考包）**

- 新增 `bedrockSrc/model/totem_{left,right}_{slim,small}_baby.geo.json`（或把 Baby/Chibi 作为独立模型集）。
- 头保持 8×8×8；身体/四肢缩短；手臂向外旋转；逐面 UV 按标准皮肤布局重写。
- 同步新增 Baby/Chibi 的 `totem.json` / `totem_firstperson.json`，使用 11.2 的 position / scale。
- UI 增加“模型风格：标准 / 幼年 / Chibi”选择；导出时只打包所选风格，或像参考包一样做成多个 subpack。
- 需要改：模型文件、动画文件、`src/script/main.js` 导出列表、`service-worker.js`、`totem-preview.js` 预览、`index.html` + i18n。
- 优点：外观最接近参考包；缺点：模型和 UV 工作量大。

**方案 B：用骨骼缩放近似（改动小）**

- 不改 geometry，在动画里对 `totem_body`、`totem_left_hand`、`totem_right_hand`、`totem_left_foot`、`totem_right_foot` 做缩放（例如 Y 轴 0.5~0.6），头保持 1.0，并给手臂加外张旋转。
- 优点：不动模型、UV 不变、实现快；缺点：身体/腿的连接位置需要额外 position 补偿，轮廓不如参考包准确，非均匀缩放会让贴图轻微变形。
- 适合先做原型验证“幼年比例”是否受欢迎。

**方案 C：只推荐成品包**

- 不改本项目，直接推荐 NeBux 3D Totems 的 Baby/Chibi；适合只想让玩家立刻用上幼年形态的情况。

### 11.5 许可

参考包是 All Rights Reserved。可以学习它的**结构、比例思路、动画 position/scale 数值**，但不要直接复制它的 geometry JSON、贴图或打包文件到本项目的 MIT 生成包。若要 1:1 复用其模型，需要联系作者取得授权。

> 当前工作区已按该参考包把 Baby / Chibi 几何与动画接入 `bedrockSrc`，并在网页增加全局模型风格选择；来源与二改记录见 `docs/reference/neBux-3d-totems/README.md`。这些文件属于 ARR 二改，公开发布前需要取得作者授权。
