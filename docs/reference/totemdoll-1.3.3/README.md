# TotemDoll 1.3.3 配置提取

本目录是从以下模组包中提取的**参考配置**，不参与本项目的构建，也不随生成的资源包发布。

- 源文件：`D:\Downloads\totemdoll-fabric-1.3.3-mc26.3.jar`
- SHA-256：`F5E5AD554AAA164BDDB8B85F343FEB5757E0D7ADC23F1EC74687BE9E6F5BD59F`
- 模组版本：1.3.3（Fabric，Minecraft 26.3）
- 许可：**LGPL-3.0-or-later**

## 目录说明

```text
totemdoll-1.3.3/
├── fabric.mod.json                 # 模组元数据
├── config.default.json             # TotemDollConfigModel 的默认设置
├── lang/                           # 模组语言文件
├── mod-assets/README.txt           # 模组自带的样式格式说明
├── styles/                         # 原始样式配置、几何和动画
│   ├── alex/
│   │   ├── style.json
│   │   └── models/geometry.json
│   ├── steve/
│   ├── animated_alex/
│   │   ├── style.json
│   │   └── models/{geometry,animations}.json
│   ├── animated_steve/
│   ├── animated_blink_alex/
│   └── blink_alex/
└── converted/                      # 转换后的基岩版参考文件
    ├── display-effective.json      # 合并左右手镜像后的 display
    └── bedrock/
        ├── totem.json              # 第三人称持握 + 待机动作
        ├── totem_firstperson.json  # 第一人称持握
        └── attachables/totem.json  # 带 idle 的 attachable 示例
```

## 没有提取的内容

- `textures/`：PNG 贴图属于美术资源，不属于配置；需要时从原 jar 中取。
- `.class`、`META-INF/jars`、mixin/refmap：代码和依赖，不是配置。
- 完整的 `animations.json` 中除 `idle_head_shake` 外的动作仍保留在 `styles/*/models/animations.json` 原始文件里。

## 重复文件说明

为了保留模组原始目录结构，`styles/` 下没有去重：

- `alex`、`animated_alex`、`animated_blink_alex`、`blink_alex` 的 `geometry.json` 相同（SHA-256 前缀 `F9D4E08374`）。
- `steve`、`animated_steve` 的 `geometry.json` 相同（SHA-256 前缀 `355C53A890`）。
- `animated_alex`、`animated_blink_alex`、`animated_steve` 的 `animations.json` 相同（SHA-256 前缀 `8A5A8A5C6A`）。

如果只想看差异，可以只保留 `alex` / `steve` 的 geometry 和一份 animations；转换所需的 `display` 与 `idle_head_shake` 已经在 `converted/` 里单独整理。

## 转换说明

`converted/bedrock/` 下的文件是把模组的 Java `display` 和骨骼动作换算成本项目 attachable 动画的**初始值**，不是最终可直接发布的值。

### 持握

- 原始值：第三人称 `rotation [70, 0, 0]`、`translation [0, 1.5, 1.5]`、`scale 0.5`；第一人称 `rotation [0, 135, 0]`、`translation [0, 3.25, 0]`、`scale 0.5`。
- 缩放按模型高度换算：模组模型约 15 像素高，本项目约 32 像素高，所以 `0.5 × 15 / 32 ≈ 0.234`（精确值约 `0.2352`，差异 <1%）。
  - 如果要保持本项目现在约 0.8 格高的尺寸，把 `scale` 改成 `0.4`。
- 位置做了 1 像素的旋转中心补偿：模组绕模型中心旋转，本项目动画绕 `leftitem`/`rightitem` 的 pivot 旋转；`converted` 里第三人称用 `[0, 1.42, 1.28]`，第一人称用 `[0, 3.02, 0]`。
  - 也可以直接用原始 `[0, 1.5, 1.5]` / `[0, 3.25, 0]`，差异很小。
- 左手：原版 `ItemTransform` 会镜像 `translation.x`、`rotation.y`、`rotation.z`；转换文件已经写成右手 `[0, 135, 0]`、左手 `[0, -135, 0]`。

**重要**：基岩 attachable 的手部基础变换和 Java 物品不同，以上数值进游戏后大概率需要微调。校准方法见 [`docs/totemdoll-handheld-review.md`](../../totemdoll-handheld-review.md)。

### 待机动作

- 原始动作 `idle_head_shake`：80 tick 循环，只改旋转。
- 转换为基岩格式：`animation_length: 4.0` 秒，关键帧 `0.0 ~ 4.0`，每 0.5 秒一个。
- 骨骼映射：`head → totem_head`、`body → totem_body`、`left_arm → totem_left_hand`、`right_arm → totem_right_hand`、`left_leg → totem_left_foot`、`right_leg → totem_right_foot`。
- 原始 `bezier` 插值在基岩版不支持，转换文件使用线性关键帧；需要更柔和时可以改成 `catmullrom`。
- 如果左右手/腿的相位看起来反了，把 `totem_left_*` 和 `totem_right_*` 的值对调。
- 转换后的 `totem_head` 等骨骼名是**本项目模型**的骨骼名；原始模组 geometry 的骨骼名是 `head` / `body` / `left_arm` / `right_arm` / `left_leg` / `right_leg`，不要把这套 idle 直接套回模组原始 geometry。

### 已知差异

- 模组自带的 `mod-assets/README.txt` 描述的是旧路径 `dolls/<style-id>/doll.json`，实际 1.3.3 jar 使用 `styles/<style-id>/style.json`；以实际文件为准。
- 原始模组模型是坐姿、腿向前；本项目是站姿。转换文件没有改模型姿态。
- `converted/bedrock/` 的数值是换算初值，尚未做基岩版游戏内校准。

### 坐姿

模组模型是坐姿大头娃娃（腿沿 Z 轴向前），本项目是站立模型。转换文件**没有**改模型姿态；只改动画时，娃娃仍然是站姿。坐姿方案、腿部 UV 和头身比限制见审查文档。

## 校验结果（2026-11-27）

- 19 个复制文件与源 jar 内文件 SHA-256 一致。
- `converted/display-effective.json` 的 9 个上下文（含左手镜像）与源 `geometry.display` 一致。
- `animation.totem.idle` 的 6 根骨骼关键帧与源 `idle_head_shake` 逐点一致（tick → 秒换算后）。
- 转换后的 idle 骨骼名在 `bedrockSrc/model` 的四个模型中全部存在。
- 转换后的 attachable 与项目现有 attachable 相比，只新增 `idle` 动画项和 `scripts.animate` 里的 `idle`；geometry / materials / textures / render_controllers 均未改变。
- 已知差异：源动画的 `bezier` 插值被线性化；转换数值尚未做基岩游戏内校准。

## 使用方式

1. 先备份 `bedrockSrc` 下现有的动画和 attachable。
2. 把 `converted/bedrock/totem.json`、`totem_firstperson.json`、`attachables/totem.json` 复制到对应位置。
3. 生成测试包，在基岩版里按审查文档的测试矩阵校准。
4. 校准完成前不要把 `converted` 里的数值当作最终值。

## 许可提醒

模组是 LGPL-3.0-or-later，本项目是 MIT。本目录仅作研究和参考；不要把模组的模型、动画或贴图原样打进对外发布的 MIT 资源包而不处理 LGPL 合规和署名。
