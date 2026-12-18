import { $, applyColorScheme, skinData, skinOptions } from '../core/state.js';
import { ready as languageReady } from '../../../src/i18n/i18n.js';
import { renderTotemPreview } from '../preview/totem-preview.js';
import { updateSkinCounter } from '../skins/list.js';

/**
 * 页面杂项：包名输入 / 顶栏跳转按钮 / 暗色主题 / 初始化
 * 从 app.js 拆出。
 */
'use strict';

/** 包名输入写回配置 */
export const packNameInput = $('packName');
if (packNameInput) {
    packNameInput.addEventListener('input', () => {
        skinOptions.packname = packNameInput.value === '' ? 'Pack name...' : packNameInput.value;
    });
}

/** 顶栏「获取皮肤」按钮：滚动到对应卡片 */
export const getSkinJump = $('getSkinJump');
if (getSkinJump) {
    getSkinJump.addEventListener('click', () => {
        $('get-skin-section').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
}

/** 模型风格/动作切换：切走幼年或导入非水桶包时，in-bucket 自动回退到站着 */
export const modelStyleButtons = Array.from(document.querySelectorAll('[data-model-style]'));
export const inBucketPoseButton = document.querySelector('[data-model-pose="in-bucket"]');
export const packSourceNote = $('packSource');
/** “在桶里”动作对应的水桶包来源说明，仅在选中该动作时显示 */
export const updatePackSourceNote = () => {
    if (!packSourceNote) return;
    if (skinOptions.modelPose === 'in-bucket') packSourceNote.removeAttribute('hidden');
    else packSourceNote.setAttribute('hidden', '');
};
export const rerenderAllTotemPreviews = () => {
    document.querySelectorAll('.skin-items').forEach((item) => {
        const entry = skinData[item.getAttribute('skinID')];
        const canvas = item.querySelector('#skinPreview');
        if (entry && canvas) renderTotemPreview(canvas, entry);
    });
};
export const applyModelStyle = (style) => {
    skinOptions.modelStyle = style;
    modelStyleButtons.forEach((button) => {
        if (button.dataset.modelStyle === style) button.setAttribute('selected', '');
        else button.removeAttribute('selected');
    });
    // 手持物品 UI 仅 baby 模式显示；切走时保留配置，切回时由卡片恢复
    // “在桶里”只在幼年模式可用；切走幼年时自动退回站着
    if (style !== 'baby' && skinOptions.modelPose === 'in-bucket') {
        skinOptions.modelPose = 'standing';
        document.querySelectorAll('[data-model-pose]').forEach((button) => {
            if (button.dataset.modelPose === 'standing') button.setAttribute('selected', '');
            else button.removeAttribute('selected');
        });
    }
    if (inBucketPoseButton) {
        if (style === 'baby') inBucketPoseButton.removeAttribute('hidden');
        else inBucketPoseButton.setAttribute('hidden', '');
    }
    document.querySelectorAll('.skin-items').forEach((item) => {
        if (typeof item._applyHandItemVisibility === 'function') item._applyHandItemVisibility();
    });
    updatePackSourceNote();
    rerenderAllTotemPreviews();
};
modelStyleButtons.forEach((button) => {
    button.addEventListener('click', () => applyModelStyle(button.dataset.modelStyle));
});
if (modelStyleButtons.length) applyModelStyle(skinOptions.modelStyle);

/** 全局动作姿势：站着 / 坐着 / 模组，切换后重绘所有卡片预览 */
export const modelPoseButtons = Array.from(document.querySelectorAll('[data-model-pose]'));
export const applyModelPose = (pose) => {
    skinOptions.modelPose = pose;
    modelPoseButtons.forEach((button) => {
        if (button.dataset.modelPose === pose) button.setAttribute('selected', '');
        else button.removeAttribute('selected');
    });
    // 手持物品 UI 仅 baby 形态 + 坐姿显示，切姿势时同步刷新
    document.querySelectorAll('.skin-items').forEach((item) => {
        if (typeof item._applyHandItemVisibility === 'function') item._applyHandItemVisibility();
    });
    updatePackSourceNote();
    rerenderAllTotemPreviews();
};
modelPoseButtons.forEach((button) => {
    button.addEventListener('click', () => {
        const pose = button.dataset.modelPose;
        if (pose === 'in-bucket' && skinOptions.modelStyle !== 'baby') return;
        applyModelPose(pose);
    });
});
if (modelPoseButtons.length) {
    applyModelPose(skinOptions.modelPose);
}

/** 暗色主题 + 初始计数刷新 */
// 语言词典是异步加载的，等就绪后再刷新计数，避免首屏闪现词条键名
document.documentElement.classList.add('mdui-theme-dark');
document.body.classList.add('mdui-theme-dark');
if (window.mdui && mdui.setTheme) mdui.setTheme('dark');
applyColorScheme();
languageReady.then(updateSkinCounter);
