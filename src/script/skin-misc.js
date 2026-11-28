/**
 * 页面杂项：包名输入 / 顶栏跳转按钮 / 暗色主题 / 初始化
 * 从 app.js 拆出。
 */
'use strict';

/** 包名输入写回配置 */
const packNameInput = $('packName');
if (packNameInput) {
    packNameInput.addEventListener('input', () => {
        skinOptions.packname = packNameInput.value === '' ? 'Pack name...' : packNameInput.value;
    });
}

/** 顶栏「获取皮肤」按钮：滚动到对应卡片 */
const getSkinJump = $('getSkinJump');
if (getSkinJump) {
    getSkinJump.addEventListener('click', () => {
        $('get-skin-section').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
}

/** 全局模型风格：标准 / 幼年 / Chibi，切换后重绘所有卡片预览 */
const modelStyleButtons = Array.from(document.querySelectorAll('[data-model-style]'));
const rerenderAllTotemPreviews = () => {
    document.querySelectorAll('.skin-items').forEach((item) => {
        const entry = skinData[item.getAttribute('skinID')];
        const canvas = item.querySelector('#skinPreview');
        if (entry && canvas) renderTotemPreview(canvas, entry);
    });
};
const applyModelStyle = (style) => {
    skinOptions.modelStyle = style;
    modelStyleButtons.forEach((button) => {
        if (button.dataset.modelStyle === style) button.setAttribute('selected', '');
        else button.removeAttribute('selected');
    });
    rerenderAllTotemPreviews();
};
modelStyleButtons.forEach((button) => {
    button.addEventListener('click', () => applyModelStyle(button.dataset.modelStyle));
});
if (modelStyleButtons.length) applyModelStyle(skinOptions.modelStyle);

/** 全局动作姿势：站着 / 坐着 / 模组，切换后重绘所有卡片预览 */
const modelPoseButtons = Array.from(document.querySelectorAll('[data-model-pose]'));
const applyModelPose = (pose) => {
    skinOptions.modelPose = pose;
    modelPoseButtons.forEach((button) => {
        if (button.dataset.modelPose === pose) button.setAttribute('selected', '');
        else button.removeAttribute('selected');
    });
    rerenderAllTotemPreviews();
};
modelPoseButtons.forEach((button) => {
    button.addEventListener('click', () => applyModelPose(button.dataset.modelPose));
});
if (modelPoseButtons.length) applyModelPose(skinOptions.modelPose);

/** 暗色主题 + 初始计数刷新 */
// 语言词典是异步加载的，等就绪后再刷新计数，避免首屏闪现词条键名
if (window.i18n) i18n.ready.then(updateSkinCounter);
else updateSkinCounter();
document.documentElement.classList.add('mdui-theme-dark');
document.body.classList.add('mdui-theme-dark');
