# 3D 水桶图腾 mcpack 接入检查报告

日期：2026-11-29  
检查对象：`D:\Downloads\3D水桶图腾汉化版.mcpack`  
目标项目：`D:\repos\3d-totem-generator`  
性质：**只做检查与方案评估，未修改业务代码**

## 1. 结论

这个 mcpack **可以接入**，但不是“直接丢进现有导入流程就能用”的类型。它和当前生成器能识别的普通图腾包不是同一种结构：

- 当前生成器期待的是**未优化资源包**：`subpacks/<name>/totem.png`、`textures/items/totem.png`、`attachables/totem.json`、`models/entity/*.geo.json` 等文件都直接存在于 zip 里。
- 这个包是 Bedrock 的 **pack optimization / brarchive 优化资源包**：核心模型、动画、attachable、render controller、文本都不再是普通 JSON 文件，而是被打包进 `__brarchive/*.brarchive`。
- 因此如果现在直接把包拖进网页，会在导入阶段失败；即使绕过导入，预览和导出也不会保留这个包的“水桶 / 花盆 / 脚部 / 臂部”等外部模型资源。

建议接入方向：**先做“读出 brarchive + 作为独立模型风格导入/保留”**，不要一开始就把原包的全部设置项都搬进网页。

资源落位约定：后续实现时，这个包相关的模板、解包验证产物、贴图映射和资源清单应统一放到 `bedrockSrc` 下新建的专用文件夹中；不要混进现有 `bedrockSrc/model/` 或根模板目录。建议目录名用 `bedrockSrc/water-bucket-totem/`。

网页 UI 约定：新增的“在桶里”动作只在模型风格选择“幼年（`baby`）”时加入到动作选项里；标准（`standard`）和 Chibi（`chibi`）不显示该选项。切换模型风格时要同步刷新动作选项；如果当前动作是“在桶里”但用户切到非幼年风格，应自动回退到默认动作“站着”。对应资源继续放在 `bedrockSrc/water-bucket-totem/`。

## 2. 检查到的 mcpack 内容

### 2.1 manifest

`manifest.json` 关键点：

| 字段 | 值 | 含义 |
|---|---|---|
| name | `3D 水桶图腾` | 包显示名 |
| version | `0.4.3` | 包版本 |
| min_engine_version | `1.21.50` | 游戏最低版本比当前项目模板高很多 |
| pack_optimization_version | `0.1.0` | 使用 brarchive 优化 |
| modules.type | `resources` | 纯资源包 |
| capabilities | `pbr` | 使用 PBR 能力声明 |
| subpacks | 不存在 | 当前生成器强依赖 `manifest.subpacks`，这里是硬卡点 |

manifest 的 settings 提供了这些外部选项：

- 模型选择：`flower` / `bucket` / `foot_wide` / `foot_slim`
  - 注意：manifest 文案里 `flower` 显示“水桶样式”，`bucket` 显示“花盆样式”，内部名和显示名像是反过来了，接入时不要按中文名猜文件。
- 臂部样式：`wide` / `slim`
- 动画材质包：`vanilla` / `act`
- 向上旋转角度：`rot_y`，0 到 15
- 第一人称物品缩放：`fp_s`，0.75 到 1.5

这些设置是 Minecraft/Bedrock 资源包设置，网页端现在没有对应概念。

### 2.2 zip 目录

包内可见文件：

```text
manifest.json
pack_icon.png
__brarchive/animation_controllers.brarchive
__brarchive/animations.brarchive
__brarchive/attachables.brarchive
__brarchive/models/entity.brarchive
__brarchive/render_controllers.brarchive
__brarchive/texts.brarchive
textures/entity/bucket.png                    32x16
textures/entity/flowers.png                   32x32
textures/entity/totem [ Skin Player ] By Ancxliy/alex.png   64x64
textures/entity/totem [ Skin Player ] By Ancxliy/steve.png  64x64
```

普通 PNG 只有 4 张，贴图路径不是当前生成器期待的 `textures/items/totem.png`。

### 2.3 brarchive

6 个 `.brarchive` 的文件头都以同一组 magic 开头：

```text
7d 27 25 b1 a0 52 70 26
```

随后是条目数和版本字段。可读出的条目示例：

- `Ancxliy.txt`
- `Ancxliy.json`
- `en_US.lang`

从 brarchive 中抽出的可见标识：

- attachable identifier：`minecraft:totem_of_undying`
- geometry：
  - `geometry.ancxliy.alex`
  - `geometry.ancxliy.steve`
  - `geometry.ancxliy.bucket`
  - `geometry.ancxliy.bunga`
  - `geometry.ancxliy.foot_alex`
  - `geometry.ancxliy.foot_steve`
- animation：
  - `animation.ancxliy.vanilla_main`
  - `animation.ancxliy.vanilla_off`
  - `animation.ancxliy.act`
  - `animation.ancxliy.qpoqjp`
  - 以及大量 `animation.oreville_ans.*`
- render controller：
  - `controller.render.ancxliy.mcngjr`
  - `controller.render.ancxliy.pjrmex`

这说明原包不是简单改了贴图，而是完整替换了图腾的 attachable、模型、动画和渲染逻辑。

## 3. 当前项目的接入瓶颈

### 3.1 导入阶段

入口：`src/script/skin-import.js`

`onSkinImported()` 只按扩展名分流：

- 图片：走 `importPngSkin()`
- `.mcpack` / `.zip`：走 `importPackFile()`

`importPackFile()` 的流程是：

1. `JSZip.loadAsync(blob)`
2. 读根 `manifest.json`
3. 检查 `manifest.header.version[0] >= 2`
4. 清空当前皮肤列表
5. 遍历 `manifest.subpacks`
6. 硬读取：
   - `subpacks/<folder_name>/totem.png`
   - `subpacks/<folder_name>/textures/items/totem.png`
7. 尝试读 `subpacks/<folder_name>/attachables/totem.json`
8. 再尝试读根 `attachables/totem.json` 推断风格/姿势

这个包的问题：

- 没有 `manifest.subpacks`，`for (const skin of manifest.subpacks)` 会直接抛错。
- 没有 `subpacks/.../totem.png`。
- 没有 `textures/items/totem.png`。
- attachable 在 brarchive 里，不在普通目录里。
- geometry identifier 不是当前代码识别的 `geometry.asa_*` 系列。

所以现状下会被 `packImportFailed` 提示捕获，无法完成导入。

### 3.2 状态模型

状态定义在 `src/script/skin-state.js`，每个皮肤条目主要保存：

- `data`：原始皮肤展开图
- `texture`：生成出来的 16x16/32x32 图腾贴图
- `smallHand`
- `skinSize`
- `rawImageData`
- `handItem`

它没有字段保存“外部模型包资源”“外部 attachable”“外部动画集合”“外部 brarchive 原始文件”。即使导入阶段硬塞进去，后续切换手臂、重绘、导出时也没有稳定位置保留这些资源。

### 3.3 预览阶段

预览在 `src/script/totem-preview.js`。

现在的预览输入是：

- 纹理：优先用 `entry.data`（原始皮肤展开图），否则用 `entry.texture`
- 几何：只从 `bedrockSrc/model/*.geo.json` 里按 `TOTEM_PREVIEW_MODELS` 取固定文件
- 渲染：`libarries/bedrock-skin.min.js`

它不会读取资源包里的 attachable，也不会根据 attachable 选择 geometry，更不会读 brarchive。也就是说，就算把原包的 brarchive 解出 JSON，现有预览仍然会显示项目内置图腾，而不是水桶图腾。

另外，原包有 `geometry.ancxliy.alex/steve/bucket/bunga/foot_*`，这些不是标准 64x64 玩家皮肤 UV 命名体系；`BedrockSkin` 是否能完整渲染这些模型，需要实际拿解包后的 geometry 做一次小样本验证。

### 3.4 导出阶段

导出在 `src/script/skin-export.js`。

`MODEL_STYLES` 写死了 standard / baby / chibi 三套资源清单：

- animations：固定文件名
- models：固定文件名
- geometry：固定 `geometry.asa_*` identifier

`buildPack()` 会用 `multiFetch()` 从 `bedrockSrc` 拉模板，然后写入：

- `manifest.json`
- `animations/*.json`
- `attachables/totem.json`
- `render_controllers/totem.render_controllers.json`
- `models/entity/*.geo.json`
- 每个 subpack 的 `totem.png` 与 `textures/items/totem.png`

这里没有“导入的外部模型资源”参与合成，所以导出包会丢掉原包的 brarchive、动画控制器、PBR 声明和外部模型。

## 4. brarchive 现有工具调研

### 4.1 格式

brarchive 是 Bedrock Dedicated Server 的 pack optimization 产物，不是 Blockbench 格式。

检查到的共同文件头：

```text
7d 27 25 b1 a0 52 70 26
```

公开资料显示结构大致是：

- 8 字节 magic
- 条目数量
- 版本字段
- 每个条目一个固定大小目录项，含文件名长度、文件名、offset、length
- 后面是数据块
- 内容可能是 UTF-8 JSON / lang，也可能是 Minecraft Binary（MCB）
- 支持去重

### 4.2 可复用项目

| 项目 | 语言/许可证 | 能力 | 适合度 |
|---|---|---|---|
| `brarchive-rs` / `brarchive-cli` | Rust，Apache-2.0 | `list` / `decode` / `encode --recursive --pretty` | 最适合做离线预处理和验证 |
| `mcbe-brarchive-ts` | TypeScript，MIT | `readArchive` / `writeArchive` / `generate` / `extract` | 可参考格式，偏 Node 生态 |
| tryashtar 的 brarchive format gist | 文档 | 描述条目布局 | 适合自己写最小浏览器解码器 |

参考链接：

- Microsoft：Pack Optimization Using Dedicated Server  
  <https://learn.microsoft.com/en-us/minecraft/creator/documents/bedrockserver/pack-optimization?view=minecraft-bedrock-stable>
- brarchive-rs  
  <https://github.com/bedrock-crustaceans/brarchive>
- brarchive crate  
  <https://crates.io/crates/brarchive/0.5.0>
- mcbe-brarchive-ts  
  <https://www.npmjs.com/package/mcbe-brarchive-ts>
- brarchive format gist  
  <https://gist.github.com/tryashtar/4e62280c1611d744b6aa5d752ab69c15>

### 4.3 浏览器端可行性

可行，但建议先做“只读解码”：

- 用 `DataView` 读 headers 和目录项。
- 用 `TextDecoder` 解 UTF-8 文本。
- 遇到 MCB 二进制条目先跳过或提示不支持。
- 解码后将 JSON 字符串作为虚拟文件内容提供给后续逻辑。

不建议一开始就引入 WASM：

- 目标浏览器最低到 Chrome 85 / Firefox 79 / Safari 14.1。
- WASM/ESM 加载和打包会增加兼容负担。
- 这个包里 attachable、geometry、render controller 大概率是 JSON 文本，最小解码器够用。

## 5. 接入方案比较

### 方案 A：要求用户提供“展开后的资源包”

做法：让用户先用工具把 brarchive 解成普通 JSON，再导入网页。

优点：

- 网页端改动最少。
- 现有 `JSZip` 流程可以直接读普通文件。

缺点：

- 用户体验差。
- 当前生成器仍然不认识外部 geometry / attachable / subpacks 缺失问题。
- 仍然需要改导入逻辑，不能真正“零改动”。

适合：作为临时验证手段，不作为最终方案。

### 方案 B：网页端只读 brarchive，提取资源用于预览和导出

做法：

1. 导入 zip 时检测 `__brarchive/*.brarchive`。
2. 解码 brarchive 目录，提取 JSON/lang。
3. 把虚拟文件映射成类似普通资源包结构。
4. 识别 `minecraft:totem_of_undying` attachable。
5. 读取其 geometry / texture / animation / render controller。
6. 导出时保留这些资源，或转换成当前生成器可写的普通资源包结构。

优点：

- 用户仍然只上传 `.mcpack`。
- 和现有 `JSZip` 架构兼容。
- 可以先只支持 JSON 条目，复杂度可控。

缺点：

- 需要新增 brarchive 解码器。
- 要改状态模型，保存外部资源。
- 要改预览，让预览能按外部 geometry 渲染。
- 要改导出，让外部资源进入输出包。
- manifest settings（`rot_y`、`fp_s`、动画风格）Mapping 工作量较大。

这是推荐的最终方向。

### 方案 C：服务端/命令行预处理

做法：上传后用 `brarchive-cli` 解码/编码，网页只处理普通 JSON。

优点：

- 工具成熟，格式细节不用自己维护。
- 能处理 MCB 二进制等复杂条目。

缺点：

- 当前项目是静态网页，没有后端。
- 需要部署服务，增加运维和隐私成本。
- 不符合当前“本地浏览器生成”的产品形态。

适合：如果后续要处理更多优化包，可作为增强方案。

### 方案 D：只保留 brarchive 原样，不解析

做法：导出时把原 brarchive 二进制原封不动塞回新包，只替换贴图文件。

优点：

- 实现最简单。
- 不破坏原包高级动画。

缺点：

- 很难把用户新皮肤正确对应到原包贴图，因为原包用的是 `textures/entity/totem [ Skin Player ] By Ancxliy/{alex,steve}.png`，不是当前生成器的 16x16 `textures/items/totem.png`。
- 网页无法准确预览。
- 多皮肤需要额外按“阶段 4 补充”的 subpack 方案登记，否则只会剩最后一张贴图。

适合：只做“套皮导出”，不适合完整接入生成器。

## 6. 推荐落地路线

### 阶段 0：先做解包验证，不改业务代码

先在 `bedrockSrc/water-bucket-totem/` 建立专用目录，后续这个包的资源都只放这里。推荐结构：

```text
bedrockSrc/water-bucket-totem/
  source/                 原 mcpack 解出的普通文件和 brarchive 解码产物
  textures/               从原包提取、确认可用的贴图
  models/entity/          从 brarchive 解出并验证过的 geometry JSON
  animations/             从 brarchive 解出并验证过的动画 JSON
  animation_controllers/  从 brarchive 解出并验证过的动画控制器 JSON
  render_controllers/     从 brarchive 解出并验证过的渲染控制器 JSON
  attachables/            从 brarchive 解出并验证过的 attachable JSON
  manifest.json           原 manifest 副本，供识别和映射设置项
  pack_icon.png           原图标副本
  README.txt              可选：记录来源、版本、映射规则
```

用 `brarchive-cli` 或临时只读脚本把这个包解出到该目录，确认：

- attachable JSON 是否是纯文本。
- geometry JSON 是否是纯文本。
- geometry 是否可被 `BedrockSkin.parseGeometry()` 解析。
- 贴图引用路径是什么。
- `flower` / `bucket` / `foot_wide` / `foot_slim` 分别对应哪些 geometry/贴图。

这一步只产出检查证据，不改网页业务代码。

### 阶段 1：浏览器 brarchive 只读解码

新增一个经典脚本模块，负责：

- 检测 `__brarchive/*.brarchive`
- 解析 header / entry table
- 提取 UTF-8 条目
- 返回 `{ [virtualPath]: text }`
- 遇到 MCB 或无法解析条目时给出明确提示

解码器可以放在 `src/script/`；但原包提取出来的静态资源仍统一放 `bedrockSrc/water-bucket-totem/`，保持代码和资源分离。

注意兼容性：

- 使用 `DataView`、`Uint8Array`、`TextDecoder`
- `TextDecoder` 在目标浏览器可用
- 不使用可选链以外的新语法，避免老 Safari 解析失败

### 阶段 2：外部包识别层

在导入时新增“外部优化包模式”：

- 如果 `manifest.subpacks` 存在：走现有普通包逻辑。
- 如果 `pack_optimization_version` 存在且 `__brarchive` 存在：走新逻辑。
- 从虚拟 attachable 中找 `minecraft:totem_of_undying`。
- 收集 geometry / textures / animations / controllers。
- 把用户选中的皮肤文件映射到原包可识别的贴图路径。

网页动作选项接入：

- 现有动作在 `index.html` 的 `model-pose-row` 中，由 `mdui-chip[data-model-pose]` 提供，当前是“站着 / 坐着 / 朋友的酒”。
- 模型风格由 `mdui-chip[data-model-style]` 控制，`skin-misc.js` 的 `applyModelStyle()` 只改 `skinOptions.modelStyle` 并重绘预览。
- “在桶里”应新增为 `data-model-pose="in-bucket"` 的动作 chip，但默认隐藏，不在非幼年风格下参与选择。
- `applyModelStyle()` 后续需要负责显示/隐藏该 chip；当从 `baby` 切到 `standard`/`chibi` 且当前动作是 `in-bucket` 时，自动把动作改回 `standing`。
- 导出和预览都要识别 `in-bucket`，并从 `bedrockSrc/water-bucket-totem/` 读取对应几何、动画和贴图；不要把它做成只改文案的假动作。

这里必须先确认贴图映射规则：当前生成器产出的 `totem.png` 是 16x16/32x32 图腾贴图，而原包使用 64x64 玩家皮肤风格贴图 `alex.png` / `steve.png`。如果直接替换，模型 UV 很可能对不上。

### 阶段 3：预览接入

让 `renderTotemPreview()` 支持“外部 geometry + 外部 texture”：

- 不再固定从 `TOTEM_PREVIEW_MODELS` 取几何。
- 如果当前条目带外部 geometry，则优先用外部 geometry。
- `in-bucket` 动作只在 `skinOptions.modelStyle === 'baby'` 下生效，预览使用 `bedrockSrc/water-bucket-totem/` 中对应的桶模型与动画。
- 如果 `BedrockSkin` 不支持 PBR 或某些模型特性，降级为静态预览或提示“预览有限”。

### 阶段 4：导出接入

导出阶段的模板来源应从当前固定目录扩展为“内置模板 + 外部模板”：

- 内置模板继续从 `bedrockSrc/` 现有目录读取。
- 本水桶图腾包的模板从 `bedrockSrc/water-bucket-totem/` 读取。
- 导出逻辑通过模型风格选择对应模板根目录，不要把外部文件散落到现有 `bedrockSrc/model/` 或根模板目录。

导出时要决定输出形态：

1. **普通资源包形态**：把 brarchive 解成普通 JSON 写回 zip。  
   优点：透明、易调试；缺点：体积变大，设置项不保留。
2. **优化包形态**：重新生成 brarchive。  
   优点：保留原包形态；缺点：需要 encode，复杂度高。
3. **混合形态**：保留原 brarchive，同时覆盖贴图 PNG。  
   优点：改动最小；缺点：只能做很受限的套皮。

建议第一阶段选 **普通资源包形态**，先把“能生成、能预览、游戏里能显示”跑通，再考虑 brarchive encode。

### 阶段 4 补充：直接复用本项目自身的 subpack 导出机制

本项目自己的普通资源包导出（`buildPack()`，`src/script/skin-export.js`）本身就是“1 个皮肤 1 个 subpack”。水桶包不要另造一套逻辑，照搬同一套规则即可。

本项目现有布局：

```text
<包根>/
  manifest.json                                根 manifest：header / modules / subpacks 数组
  animations/*.json                            所有皮肤共享
  attachables/totem.json                       根附实体（默认细手臂）
  render_controllers/*.json                    所有皮肤共享
  models/entity/*.geo.json                     所有皮肤共享
  pack_icon.png
  subpacks/<skinKey>/totem.png                 该皮肤的差异文件
  subpacks/<skinKey>/textures/items/totem.png  该皮肤的差异文件
  subpacks/<skinKey>/texts/en_US.lang          该皮肤的差异文件
  subpacks/<skinKey>/attachables/totem.json    仅宽手臂需要覆盖时写入
```

四条规则：

1. 共享资源只放根目录，不为每个 subpack 复制一份。
2. 每个皮肤一个 `subpacks/<skinKey>/`，只放该皮肤真正不同的文件。
3. `manifest.subpacks` 用 `{ folder_name: skinKey, name: 皮肤名, memory_tier: 1 }` 逐项登记，`folder_name` 必须与目录名完全一致。
4. `skinKey` 直接用皮肤 key（`randomSkinID()` 生成的 15 位小写字符），避免空格和中文。

水桶包套用同一套规则：

| 文件 | 位置 | 原因 |
|---|---|---|
| `manifest.json` | 根 | 写入新包名、新 uuid、`subpacks` 列表；不再带 `pack_optimization_version` |
| `animations/`、`animation_controllers/`、`attachables/`、`models/entity/`、`render_controllers/`、`texts/` | 根 | 从 brarchive 离线展开的普通 JSON，所有皮肤共享 |
| `textures/entity/bucket.png`、`flowers.png` | 根 | 水桶与花的通用贴图 |
| `textures/entity/totem [ Skin Player ] By Ancxliy/skin.png` | 根 + 每个 subpack | 根目录留默认图，subpack 内覆盖成该皮肤 |
| `pack_icon.png` | 根 | 保持原包图标 |

目录示例（2 个皮肤）：

```text
manifest.json
animations/Ancxliy0.json
animations/Ancxliy1.json
animation_controllers/Ancxliy1.json
attachables/Ancxliy1.json
models/entity/Ancxliy0..5.json
render_controllers/Ancxliy0.json
texts/en_US.lang
texts/languages.json
textures/entity/bucket.png
textures/entity/flowers.png
textures/entity/totem [ Skin Player ] By Ancxliy/skin.png
pack_icon.png
subpacks/<skinKey1>/textures/entity/totem [ Skin Player ] By Ancxliy/skin.png
subpacks/<skinKey2>/textures/entity/totem [ Skin Player ] By Ancxliy/skin.png
```

为什么必须用 subpack，而不是直接替换根目录贴图：

- 根目录只有一张 `skin.png`，直接覆盖会让多张皮肤互相覆盖，最终只剩最后一张。
- 附实体、模型、动画对所有皮肤完全相同，不需要进 subpack。

实现要点（`exportBucketTotemPack()`）：

1. 先 `new JSZip()` 深拷贝 `skinOptions.bucketPackSource` 的全部文件，不能直接改写内置模板，否则第二次导出会残留上一次的贴图和 subpacks。
2. `manifest.header.uuid` 与 `modules[0].uuid` 使用两个不同的 uuid；`header.version` 固定为 `[3,0,0]`、`modules[].version` 固定为 `[0,0,1]`，与普通模式导出的包一致。
3. `manifest.subpacks` 直接覆盖为当前皮肤列表，并兜底 `delete manifest.pack_optimization_version`。
4. 用 `findBucketTexturePaths()` 从 attachable 反查玩家皮肤贴图路径：内置模板返回一张 `skin`，用户手动导入的原包返回 `alex` / `steve` 两张，两种模板都能正确覆盖。
5. 每个 subpack 只写这些路径对应的 PNG，再用 `DEFLATE` 压缩成 `.mcpack`。

实测（2 个皮肤）：`manifest.subpacks` 2 项、每个 subpack 内只有 1 张 `skin.png`、根目录 1 张默认图，导出包共 20 个文件。

### 阶段 4 补充二：能否把 alex.png / steve.png 合并成一张

#### 现状事实

- 只有 attachable 引用这两张贴图（原来是 `__brarchive/attachables.brarchive` → `Ancxliy1.json`，现已转成普通文件 `attachables/Ancxliy1.json`）：

```json
"textures": {
  "bucket": "textures/entity/bucket",
  "flower": "textures/entity/flowers",
  "slim": "textures/entity/totem [ Skin Player ] By Ancxliy/skin",
  "wide": "textures/entity/totem [ Skin Player ] By Ancxliy/skin"
}
```

- 贴图由两个 render controller 按变量选择：
  - `controller.render.ancxliy.mcngjr`：`textures: Array.ncyhyp[v.psjlus]`，数组为 `["Texture.wide","Texture.slim"]`
  - `controller.render.ancxliy.pjrmex`：`textures: Array.ncyhyp[v.lrwhsj]`，数组为 `[bucket, flower, wide, slim]`
  - `v.psjlus` / `v.lrwhsj` 由设置项 `ancxliy:jyuhzq`（臂部样式）与 `ancxliy:ufvaklr`（模型选择）决定
- 两张原图都是 64×64 玩家皮肤展开图，UV 体系一致，所以同一张图可以同时充当 slim 和 wide。

#### 结论

可以合并。最终采用的方案是把 brarchive 离线转成普通资源包，让 attachable 的 `textures.slim` / `textures.wide` 都指向同一张 `skin.png`，整个包只保留一张玩家皮肤贴图。

#### 方案对比

| 方案 | 做法 | 每皮肤贴图 | 根目录贴图 | 状态 |
|---|---|---|---|---|
| A | subpack 同时写 alex + steve | 2 | 2 | 已废弃 |
| B | subpack 按臂型只写 alex 或 steve | 1 | 2 | 备选 |
| C | 离线转普通包，attachable 两个键指向 `.../skin` | 1 | 1 | 已采用 |
| D | 保留 brarchive 再写普通 attachable | 1 | 1 | 未验证 |

#### 方案 C 的落地记录

离线转换（一次性，产物提交到 `bedrockSrc/water-bucket-totem/source/`）：

1. 按 brarchive 目录表解出 13 个文件：`animation_controllers/Ancxliy1.json`、`animations/Ancxliy0.json`、`animations/Ancxliy1.json`、`attachables/Ancxliy1.json`、`models/entity/Ancxliy0..5.json`、`render_controllers/Ancxliy0.json`、`texts/en_US.lang`、`texts/languages.json`。另有 4 个 `.txt` 只是作者署名注释，直接跳过。
2. 清洗规则：对每条内容取第一个 `{`（或 `[`）到最后一个 `}`（或 `]`）的区间，`JSON.parse` 验证后用 2 空格 `JSON.stringify` 重新输出。这样同时去掉了 `\uXXXX` 转义、`//Original Code By FC Hanzz` 注释和多文档拼接。
3. 删除 `__brarchive/` 整个目录，并移除 `manifest.json` 里的 `pack_optimization_version`。
4. `attachables/Ancxliy1.json` 的 `textures.slim` / `textures.wide` 都改成 `textures/entity/totem [ Skin Player ] By Ancxliy/skin`。
5. 贴图只留 `skin.png`（用原 `alex.png` 内容，64×64），删除 `alex.png` / `steve.png`。
6. 预览几何路径从 `source/__brarchive/models/entity/Ancxliy1.json` 改为 `source/models/entity/Ancxliy1.json`（对应 `geometry.ancxliy.bucket`）。
7. `manifest.json` 从 `format_version: 3` 退回 `2`，并删除实验性 `settings` 与 `capabilities`。原包的设置界面只在预览版基岩版可用，正式版会判定整包无效（包 ID 全 0、版本 0.0.0、提示“包错误”）。attachable 里对包设置的查询同时改成默认值：原版动画、水桶样式、宽臂、旋转 0°、第一人称缩放 0.9。

导出侧（`skin-export.js`）：

- 新增 `findBucketTexturePaths(zip)`，从 attachable 反查玩家皮肤贴图路径。内置模板只返回一张 `skin`；用户手动导入的原包仍返回 `alex` / `steve`，两种模板都能兼容。
- 每个 subpack 按这些路径写 PNG，一张皮肤对应一张图。
- 每个 subpack 额外写 `textures/items/totem.png`（取 `entry.texture`），与普通模式一致，用来替换物品栏里的图腾图标。
- 细手臂（`smallHand`）皮肤会在 subpack 内覆盖 `attachables/Ancxliy1.json`，把 `v.psjlus` 由 0 改成 1，让模型切到窄臂几何（`geometry.ancxliy.alex`）。

实测（2 个皮肤）：

- 导出包共 20 个文件，无 `__brarchive/`、无 `alex.png` / `steve.png`
- 根目录 1 张 `skin.png`，每个 subpack 1 张 `skin.png`
- `manifest.subpacks` 2 项，`pack_optimization_version` 已移除，`format_version` 为 2、无 `settings`
- attachable 的 `slim` / `wide` 都指向 `textures/entity/totem [ Skin Player ] By Ancxliy/skin`，且不再包含任何 `pack_setting` 查询
- 预览能正常渲染 `geometry.ancxliy.bucket`

仍需实机验证：

- 宽 / 窄臂两档设置切换后贴图是否都正确
- 四种模型选择（水桶 / 花盆 / 宽脚部 / 窄脚部）
- 第一人称 / 第三人称动画是否与优化包一致
- 包设置项（`ancxliy:*`）是否正常显示

## 7. 风险清单

| 风险 | 影响 | 处理建议 |
|---|---|---|
| brarchive 条目可能是 MCB 二进制 | 只读 JSON 解析会失败 | 先检测并跳过，给出提示；必要时用 Rust 工具 |
| 原包最低版本 1.21.50 | 当前模板 1.18.10，功能可能不兼容 | 外部包模式继承原 manifest 的 min_engine_version |
| `capabilities: pbr` | 当前生成器/预览库不支持 PBR | 先忽略或保留声明，不保证预览一致 |
| geometry identifier 不是 `asa_*` | 现有风格识别失败 | 新增外部包 identifier 映射表 |
| 贴图路径与尺寸不同 | 替换后模型花屏 | 阶段 0 必须验证 UV 和贴图映射 |
| manifest 设置无法表达 | rot_y / fp_s / 动画风格丢失 | 第一版可不暴露，固定原默认值 |
| 多 skin / subpack 差异 | 当前状态模型是单资源包多皮肤卡片 | 明确外部包是“模型模板”还是“完整资源包导入” |
| 浏览器最低版本 | 新 API 不能用 | 用经典脚本 + DataView + Promise |

## 8. 文档结论

这个包接入的关键不是“把文件复制进项目”，而是补一层**外部优化资源包适配层**：

1. 先能读 brarchive。
2. 再能识别 attachable/geometry/texture。
3. 再能让预览用外部 geometry。
4. 最后让导出保留外部资源。

如果只做最小可用版本，建议先支持：

- 页面启动时从 `bedrockSrc/water-bucket-totem/source/` 自动加载内置水桶图腾模板
- 用户上传普通皮肤即可使用“在桶里”动作，无需导入原 `.mcpack`
- 只读 brarchive JSON
- 固定使用原包默认的 `flower`/`bucket` 资源
- 保留原包动画和 render controller
- 替换皮肤贴图并导出混合形态资源包（保留原 brarchive，同时按“1 皮肤 1 subpack”覆盖贴图 PNG）
- “在桶里”动作仅在幼年（`baby`）模型风格下出现，其他风格自动回退到“站着”

完整还原 manifest settings、重新编码 brarchive、PBR 预览一致性，都可以放到后续阶段。

## 9. 检查阶段的边界

以下记录的是最初“只检查不写代码”阶段的边界，后续实现阶段已按本方案落地：

- 未修改 `index.html`
- 未修改 `src/script/*`
- 未修改 `bedrockSrc/*`
- 未新建 `bedrockSrc/water-bucket-totem/`
- 未生成新的业务资源文件
- 未启动本地服务器或浏览器测试

本次只完成检查、调研和方案文档撰写；`bedrockSrc/water-bucket-totem/` 是文档约定的后续落位，不在本次执行。
