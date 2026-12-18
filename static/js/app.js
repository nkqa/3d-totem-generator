// 3D 图腾生成器入口：只负责引用各功能模块，具体实现按功能分目录存放。
// 目录约定：
//   core/    共享状态、DOM 快捷查询与 toast
//   export/  .mcpack 材质包导出
//   pack/    brarchive 解包与水桶图腾包
//   preview/ 图腾 3D 预览与手持物品
//   skins/   皮肤列表、导入、在线获取与像素编辑器
//   texture/ 皮肤展开图裁切与图腾贴图生成
//   ui/      模型风格 / 姿势等界面状态
//   i18n/    界面词典与翻译（保留在原 src/i18n，nginx 词典路径不能动）

import './core/state.js';
import './pack/brarchive.js';
import './preview/hand-item.js';
import './texture/skin-texture.js';
import './preview/totem-preview.js';
import './skins/list.js';
import './skins/import.js';
import './skins/online.js';
import './skins/editor.js';
import './export/export.js';
import './ui/misc.js';
