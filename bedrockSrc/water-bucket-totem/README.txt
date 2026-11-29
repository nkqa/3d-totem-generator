# 3D 水桶图腾资源目录

从 `3D水桶图腾汉化版.mcpack` 提取，供“幼年 + 在桶里”动作使用。

- `source/`：网页实际加载的普通资源包结构（brarchive 已离线展开成普通 JSON）。
- `textures/`：原包贴图副本。
- 玩家皮肤贴图已合并为一张 `textures/entity/totem [ Skin Player ] By Ancxliy/skin.png`，
  attachable 的 `slim` / `wide` 都指向它。
- `manifest.json` 已移除 `pack_optimization_version`，并退回 `format_version: 2`、去掉实验性 `settings`
  （设置界面只在预览版基岩版可用，正式版会整包判定无效）。
- attachable 里对包设置的查询已改成默认值：原版动画、水桶样式、宽臂、旋转 0°、第一人称缩放 0.9。
