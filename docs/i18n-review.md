# i18n 翻译审查与修改清单

> 范围：`src/i18n/*.json`（10 个语言）
> 参考基准：`D:\repos\mc-skin-wallpapers-creator\static\js\i18n`
> 说明：文言文（lzh）不允许保留英文品牌名与阿拉伯数字，品牌名一律中译，数字一律中文。

## 一、全局规范

### 1. 游戏名

| 文件 | 参考名称 | 当前 | 处理 |
| --- | --- | --- | --- |
| zh_hans | 我的世界 | 我的世界 | 保持 |
| zh_hant | 當個創世神 | 我的世界 | 修改 |
| zh_meme | 我的世界 | 我的世界 | 保持 |
| ja | マインクラフト | Minecraft / MINECRAFT | 修改 |
| ko | 마인크래프트 | 마인크래프트 | 保持 |
| ru | Minecraft | Minecraft | 保持 |
| en_us | Minecraft | Minecraft | 保持 |
| id | Minecraft | Minecraft | 保持 |
| lzh | 礦藝 | 我的世界 | 修改 |
| yue | Minecraft | 我的世界 | 修改 |

涉及 key：`title`、`metaDescription`、`eyebrow`、`intro`、`whatIsText`。

### 2. 来源与品牌名

| key | 规范 |
| --- | --- |
| sourceOfficial | 中文用「官方服务／官方服務／公式役務／官署」，不再用「正版」 |
| sourceNeko | 统一为 `NekoSkin（skin.mcneko.com）`（lzh 除外，保持中译） |
| sourceMcskin | 统一为「红石皮肤站／Redstone Skin（mcskin.com.cn）」（lzh 保持「紅石皮站」） |
| onlineTitle | 参考写法是「获取玩家皮肤（由第三方服务提供）」，不再用「在线皮肤」 |
| 基岩互通服务器 | 专有服务名，统一写 Geyser（lzh 写「間歇泉」，不允许英文） |
| Xbox 用户名 | 改为「Xbox 玩家代号（Gamertag）」 |
| Mojang | 中文（zh_hans/zh_hant/yue）写 Mojang，不用「魔赞」 |

## 二、按文件修改项

### zh_hans.json
- [x] `onlineTitle` → 获取玩家皮肤（由第三方服务提供）
- [x] `sourceOfficial` → 官方服务
- [x] `sourceNeko` → NekoSkin（skin.mcneko.com）
- [x] `sourceMcskin` → 红石皮肤站（mcskin.com.cn）
- [x] `playerBedrockPlaceholder`、`getSkinStep1` → Xbox 玩家代号（Gamertag）
- [x] `noBedrockSkin`、`getSkinStep1` → Geyser 服务器
- [x] `packNamePlaceholder` → 包名...
- [x] `footerFirst` → Mojang
- [x] `githubOriginal` → 代码仓库（原文未翻译）

### zh_hant.json
- [x] 游戏名 → 當個創世神
- [x] `onlineTitle` → 取得玩家皮膚（由第三方服務提供）
- [x] `sourceOfficial` → 官方服務
- [x] `sourceNeko` → NekoSkin（skin.mcneko.com）
- [x] `sourceMcskin` → 紅石皮膚站（mcskin.com.cn）
- [x] `playerBedrockPlaceholder`、`getSkinStep1` → Xbox 玩家代號（Gamertag）
- [x] `noBedrockSkin`、`getSkinStep1` → Geyser 伺服器
- [x] `packNamePlaceholder` → 包名...
- [x] `footerFirst` → Mojang
- [x] 大陆用词替换：拉取 → 取得、內核 → 核心
- [x] 语法：取得到的皮膚 → 取得的皮膚

### zh_meme.json
- [x] `onlineTitle` → 获取玩家皮肤（第三方服务提供，真的）
- [x] `sourceOfficial` → 官方直营
- [x] `sourceNeko` → NekoSkin（skin.mcneko.com）
- [x] `sourceMcskin` → 红石皮肤站（mcskin.com.cn）
- [x] `playerBedrockPlaceholder`、`getSkinStep1` → Xbox 玩家代号（Gamertag）
- [x] `noBedrockSkin`、`getSkinStep1` → Geyser 服务器
- [x] `packNamePlaceholder` → 包名...
- [x] `footerFirst` → Bugjump、巨硬

### ja.json
- [x] 游戏名 → マインクラフト
- [x] `onlineTitle` → プレイヤーのスキンを取得（外部サービス）
- [x] `sourceNeko` → NekoSkin（skin.mcneko.com）
- [x] `sourceMcskin` → RedstoneSkin（mcskin.com.cn）
- [x] Bedrock 版 → 統合版（含 `onlineHint`）
- [x] `bigHand` → クラシック、`smallHand` → スリム、`tipsText` 同步
- [x] `bodyBaby` → 子供
- [x] `getSkinStep1` → Java 版は正規アカウントの ID
- [x] `siteNoAvailableSkin` → {site} には {name} の利用可能なスキンがありません
- [x] `packNamePlaceholder` → パック名...

### ko.json
- [x] `onlineTitle` → 플레이어 스킨 가져오기 (제3자 서비스 제공)
- [x] `sourceNeko` → NekoSkin (skin.mcneko.com)
- [x] `sourceMcskin` → 레드스톤 스킨 사이트 (mcskin.com.cn)
- [x] `packNamePlaceholder` → 팩 이름...
- [x] `bodyBaby` → 아기
- [x] `tipsText` 语法 → 선택된 상태 / 선택되지 않은 상태
- [x] `dropHere` 语法 → 스킨 파일을 가져오려면 여기에 놓으세요
- [x] `translator` → 번역자:
- [x] `nameBedrock` → 베드락 (Xbox)
- [x] Github → GitHub

### ru.json
- [x] `onlineTitle` → Получить скин игрока (через сторонние сервисы)
- [x] `sourceNeko` → NekoSkin (skin.mcneko.com)
- [x] `sourceMcskin` → Redstone Skin Station (mcskin.com.cn)
- [x] `packNamePlaceholder` → Название набора...
- [x] `tipsText` → «выбрано» / «не выбрано»
- [x] `feedbackLink` → в репозиторий автора
- [x] Github → GitHub

### en_us.json
- [x] `onlineTitle` → Get a player skin (provided by third-party services)
- [x] `sourceNeko` → NekoSkin (skin.mcneko.com)
- [x] `sourceMcskin` → Redstone Skin (mcskin.com.cn)
- [x] `bigHand` → Classic arms、`tipsText` 同步
- [x] Github → GitHub

### id.json
- [x] `onlineTitle` → Ambil skin pemain (disediakan layanan pihak ketiga)
- [x] `sourceNeko` → NekoSkin (skin.mcneko.com)
- [x] `sourceMcskin` → Redstone Skin Station (mcskin.com.cn)
- [x] `packNamePlaceholder` → Nama paket...
- [x] `whyFailTitle` → kamu（人称统一）
- [x] `getSkinStep2` → karakter Tionghoa
- [x] Github → GitHub

### lzh.json
- [x] 游戏名 → 礦藝
- [x] `onlineTitle` → 取戲者之皮膚（第三方之所供）
- [x] `sourceOfficial` → 官署
- [x] Geyser → 間歇泉
- [x] `playerBedrockPlaceholder` → 乂匣戲者之號…
- [x] 網路 → 網絡（统一）
- [x] 請逾時 → 所請逾時
- [x] 玩家 → 戲者
- [x] 皮膚站 → 皮站
- [x] 見方 → 乘（六十四乘六十四 / 一百二十八乘一百二十八）
- [x] `editionLabel` → 戲之版本

### yue.json
- [x] 游戏名 → Minecraft
- [x] `onlineTitle` → 攞玩家皮膚（由第三方服務提供）
- [x] `sourceOfficial` → 官方服務
- [x] `sourceNeko` → NekoSkin（skin.mcneko.com）
- [x] `sourceMcskin` → 紅石皮膚站（mcskin.com.cn）
- [x] `playerBedrockPlaceholder`、`getSkinStep1` → Xbox 玩家代號（Gamertag）
- [x] `packNamePlaceholder` → 包名...
- [x] `footerFirst` → Mojang
- [x] `dropHere` → 放開就會匯入皮膚檔案

## 三、本次不修改（风格/低优先）

- 半角冒号 `platform` / `translator` / `community` / `sourceCode` 与全角「语言：」混排
- 占位提示里的英文省略号 `...` 与中文 `……`
- `zh_meme` 全量梗化（仅改本清单列出的条目）
- `yue` 的 `bodyBaby`、`poseStand`、`siteInfo` 等口语化细节
- `ko` 括号前空格

## 四、执行记录

- 已按清单完成 11 个语言文件的修改。

- 额外统一：`ja` 的 Github 改为 GitHub，其余语言同步。
- 校验：全部 JSON 可解析，key 与占位符与 `zh_hans` 完全一致。

## 五、文言去拉丁化（2026-11-15）

- 规则：除域名、路径、`{}` 占位符与 HTML 标签外，不出现拉丁字母。
- lzh：PNG → 無損圖；.mcpack / .zip → 基岩皮包、壓縮包；WebView → 內嵌瀏覽器；.bin → 其綴；Asaki Yuki → 阿薩基·優紀；English (US) → 英語（美國）；Bahasa Indonesia → 印尼語。
- 保留：域名、`/csl/` 路径、`{}` 占位符。
- 校验：该文件无剩余拉丁文字，键与占位符与 `zh_hans` 一致。

## 六、GitHub 与译者署名（2026-11-24）

- GitHub：`lzh` 用「碼庫」，其余语言一律保留「GitHub」，`githubOriginal` 同步。
- 译者署名：中文系（zh_hans／zh_hant／zh_meme／yue／lzh）用「喵可酱／喵可醬」并按字形切换；`ja` 用「ねこかわ」；`ko`／`ru`／`en_us`／`id` 保留原名「MeowcoQAQ」。
- `translator` 只保留标签，新增 `translatorName` 承载译名；`index.html` 与 12 个 `lang-pages` 的译者名改为 `translatorName` 链接，指向 https://meowco.cn。
- `lang-pages` 的静态回退文案同步为「GitHub」，避免未加载 JS 时仍显示旧译名。
- 俄语译者标签由「Перевод」修正为「Переводчик」。
- 校验：全部 JSON 的 key 与占位符保持一致。

## 七、文言版 Chibi 翻译（2026-11-27）

- `lzh.json`：`modelStyleChibi` 由 `Chibi` 改为文言/汉字表达 `小人`。
- `lzh_hans` 从 `lzh` 派生，`小人` 无需简繁转换，会同步生效。
- 校验：文言词典已无 `Chibi` 残留，key 与占位符不变。

