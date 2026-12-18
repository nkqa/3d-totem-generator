import { DEFAULT_HAND_ITEM } from '../preview/hand-item.js';

/**
 * 共享状态与通用工具
 * 从 app.js 拆出：全局状态、皮肤数据、DOM 快捷查询、toast 提示。
 * 本文件是 ES module，其它模块按需 import。
 */
'use strict';

// 与壁纸站统一：MDUI 从品牌橙生成整套深色色板（暖棕表面、高亮主色）。
// 原先手写的紫色系 token 覆盖已移除，组件颜色全部跟随这一套色阶。
// 页面初始 class 为 mdui-theme-dark，若库晚于本脚本就绪，DOMContentLoaded 后补设一次。
export const applyColorScheme = () => {
    if (window.mdui && mdui.setColorScheme) mdui.setColorScheme('#ff9800');
};
applyColorScheme();
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', applyColorScheme);

export const skinOptions = {
    isJava: true,
    packname: 'Pack name...',
    /** 全局模型风格：standard | baby | chibi */
    modelStyle: 'standard',
    /** 全局动作姿势：standing | sitting | friendswine | in-bucket */
    modelPose: 'standing',
    /** 本次导入是否为外部水桶图腾包 */
    bucketPack: false,
    /** 已展开 brarchive 的导入包 zip，供“在桶里”导出复用（不持久化） */
    bucketPackSource: null
};

/**
 * 皮肤数据表：skinID → 皮肤条目
 * @typedef {Object} SkinEntry
 * @property {string} name 皮肤名
 * @property {string} data 皮肤预览图 dataURL（原始皮肤展开图）
 * @property {string} texture 图腾贴图 base64（不含 data: 前缀）
 * @property {boolean} smallHand true=细手臂（slim）
 * @property {boolean} skinSize true=64 基准皮肤（false=128 基准）
 * @property {number} [rawImageSize] 归一化后的贴图基准边长（64 或 128）
 * @property {Object} lightPixel 已点亮像素表：index → 1
 * @property {?Uint8Array|?Array} rawImageData 原始像素（皮肤包导入时为 null，无法重建贴图）
 * @property {string} [bucketTexture] 外部水桶包导入时保存的原始玩家皮肤贴图 dataURL
 * @property {Object} handItem 手持物品 { id, source, data }，缺失按 none 处理
 */
/** @type {Record<string, SkinEntry>} */
export const skinData = {};

/** 取皮肤手持物品配置，旧数据缺失时按 none 处理 */
export const getHandItem = (data) => (data && data.handItem) || DEFAULT_HAND_ITEM;

/** DOM 快捷查询 */
export const $ = (id) => document.getElementById(id);

/** mdui-snackbar 提示，SDK 缺失时回退 alert */
export const toast = (message) => {
    if (typeof mdui !== 'undefined' && typeof mdui.snackbar === 'function') {
        mdui.snackbar({ message, timeout: 3000 });
    } else {
        alert(message);
    }
};

/** 15 位随机皮肤 ID（原版 skinID 生成规则） */
export const randomSkinID = () =>
    Array.from({ length: 15 }, () => Math.floor(Math.random() * 15).toString(15)).join('');
