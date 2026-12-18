import { $, getHandItem, randomSkinID, skinData, skinOptions, toast } from '../core/state.js';
import { buildTotemTexture } from '../texture/skin-texture.js';
import { handItemLabel, normalizeCustomHandItemFile, resolveHandItemImage, searchHandItems } from '../preview/hand-item.js';
import { openSkinEditor } from './editor.js';
import { renderTotemPreview } from '../preview/totem-preview.js';
import { t, onLanguageChange, bindStaticText } from '../../../src/i18n/i18n.js';

/**
 * 皮肤列表：计数 / 空状态 / 新增与删除列表项
 * 从 app.js 拆出：依赖 skin-state.js、skin-texture.js、skin-editor.js（openSkinEditor）。
 */
'use strict';

/** 刷新皮肤计数 chip 与空状态占位 */
export const updateSkinCounter = () => {
    const skinAmount = Object.keys(skinData).length;
    const counter = $('skinCounter');
    if (counter) {
        counter.textContent = skinAmount === 0
            ? t('skinCounterNone')
            : t('skinCounter', { count: skinAmount });
    }
    // 空状态占位：有皮肤时隐藏（删除到 0 张时恢复显示）
    const empty = $('skinEmpty');
    if (empty) empty.style.display = skinAmount === 0 ? '' : 'none';
};

/**
 * 新增一条皮肤记录并渲染列表项
 * @param {string} data 皮肤预览图 dataURL（原始皮肤展开图）
 * @param {string} texture 图腾贴图 base64（不含前缀）
 * @param {string} name 皮肤名
 * @param {boolean} isSmallHand 细手臂
 * @param {boolean} isSize64 64/128 归一化基准（true=64）
 * @param {string} skinID 皮肤 ID
 */
export const addSkin = (data, texture, name, isSmallHand, isSize64, skinID = randomSkinID()) => {
    skinData[skinID] = {
        name,
        data,
        texture,
        smallHand: isSmallHand,
        skinSize: isSize64,
        lightPixel: {},
        handItem: { id: 'totem_of_undying', source: 'vanilla', data: null }
    };
    updateSkinCounter();

    const container = $('skin-items-container');
    const item = document.createElement('div');
    item.className = 'skin-items';
    item.setAttribute('skinID', skinID);
    item.innerHTML = `
        <canvas id="skinPreview" width="96" height="96" aria-label="${name}"></canvas>
        <input id="skinName" type="text" class="skinName" value="${name}" placeholder="皮肤名称" data-i18n-placeholder="skinNamePlaceholder">
        <div class="skin-option-section">
            <mdui-segmented-button-group class="hand-type-group" selects="single" value="big_hand" data-hand-type>
                <mdui-segmented-button value="big_hand" id="big_hand"><span data-i18n="bigHand">粗手臂</span></mdui-segmented-button>
                <mdui-segmented-button value="small_hand" id="small_hand"><span data-i18n="smallHand">细手臂</span></mdui-segmented-button>
            </mdui-segmented-button-group>
            <mdui-button-icon class="removeTotem" id="remove" variant="standard" aria-label="删除皮肤" data-i18n-aria-label="removeSkin">
                <mdui-tooltip content="删除皮肤" data-i18n-content="removeSkin"><span class="material-symbols-outlined">delete</span></mdui-tooltip>
            </mdui-button-icon>
        </div>
        <div class="hand-item-section" data-hand-item-section>
            <div class="hand-item-head">
                <span class="hand-item-label" data-i18n="handItemLabel">手持物品</span>
                <img class="hand-item-thumb" data-hand-item-thumb width="32" height="32" alt="" hidden>
            </div>
            <div class="hand-item-controls">
                <mdui-button class="hand-item-pick" data-hand-item-pick variant="tonal" fullwidth><span class="material-symbols-outlined" slot="icon">search</span><span data-i18n="handItemPick">选择物品…</span></mdui-button>
                <mdui-button-icon class="hand-item-clear" data-hand-item-clear variant="standard" aria-label="清空物品" data-i18n-aria-label="handItemClear"><span class="material-symbols-outlined">delete</span></mdui-button-icon>
            </div>
        </div>
    `;

    const entry = skinData[skinID];
    const previewCanvas = item.querySelector('#skinPreview');
    const nameInput = item.querySelector('#skinName');
    const handTypeGroup = item.querySelector('[data-hand-type]');

    // 手臂类型：单选切换，同时重算图腾贴图（皮肤包导入的条目没有原始像素，无法重建）
    // 预览画布显示的是按当前手臂类型渲染的 3D 模型，不再是平面展开图
    const applyHandType = async (smallHand) => {
        entry.smallHand = smallHand;
        const nextValue = smallHand ? 'small_hand' : 'big_hand';
        if (handTypeGroup.value !== nextValue) handTypeGroup.value = nextValue;
        if (entry.rawImageData) {
            entry.texture = await buildTotemTexture(entry.rawImageData, entry.skinSize, smallHand);
        }
        renderTotemPreview(previewCanvas, entry);
    };
    handTypeGroup.addEventListener('change', () => applyHandType(handTypeGroup.value === 'small_hand'));
    applyHandType(isSmallHand);

    // 命名写回
    nameInput.addEventListener('input', () => entry.name = nameInput.value);

    // ---- 手持物品（仅 baby 模式显示，包级设置）----
    const handSection = item.querySelector('[data-hand-item-section]');
    const handThumb = item.querySelector('[data-hand-item-thumb]');
    const handPick = item.querySelector('[data-hand-item-pick]');
    const handClear = item.querySelector('[data-hand-item-clear]');

    /** 根据当前 handItem 刷新缩略图 + 触发预览重绘 */
    const refreshHandItem = async () => {
        const handItem = getHandItem(entry);
        const image = await resolveHandItemImage(handItem);
        if (image) {
            handThumb.src = image.src;
            handThumb.hidden = false;
        } else {
            handThumb.removeAttribute('src');
            handThumb.hidden = true;
        }
        renderTotemPreview(previewCanvas, entry);
    };

    /** 应用选择结果（内置物品 / 自定义图片 / 清空），刷新缩略图并关闭对话框 */
    const applyHandItem = async (handItem) => {
        entry.handItem = handItem;
        await refreshHandItem();
        closeHandItemDialog();
    };

    handPick.addEventListener('click', () => openHandItemDialog(entry, applyHandItem));

    /** 清空 */
    handClear.addEventListener('click', () => applyHandItem({ id: 'none', source: 'none', data: null }));

    /** baby 形态 + 坐姿才显示；切走时保留配置，切回时恢复 */
    const applyHandItemVisibility = () => {
        const bucketInBucket = skinOptions.modelPose === 'in-bucket';
        const visible = !bucketInBucket && skinOptions.modelStyle === 'baby' && skinOptions.modelPose === 'sitting';
        handSection.style.display = visible ? '' : 'none';
    };
    applyHandItemVisibility();
    item._applyHandItemVisibility = applyHandItemVisibility;
    onLanguageChange(applyHandItemVisibility);
    refreshHandItem();

    // 删除（带退场动画）
    item.querySelector('#remove').addEventListener('click', () => {
        delete skinData[skinID];
        updateSkinCounter();
        item.style.transition = 'opacity .15s ease, height .25s ease, padding .25s ease, margin .25s ease';
        item.style.overflow = 'hidden';
        item.style.opacity = '0';
        item.style.height = '0px';
        item.style.minHeight = '0px';
        item.style.padding = '0px';
        item.style.margin = '0px';
        setTimeout(() => item.remove(), 300);
    });

    // 打开编辑器（skin-editor.js 的 openSkinEditor；入口按钮已按需求移除）

    container.appendChild(item);
    // 列表项是动态生成的：接入 i18n 绑定，切语言时无需重建列表即可刷新文案
    bindStaticText(item);
};

// 计数 chip 由 JS 维护，切语言后重新渲染。注意别和静态 data-i18n 绑定混用，
// 否则语言切换时会被重置成「没有皮肤」。
onLanguageChange(updateSkinCounter);

// ---------- 手持物品选择对话框 ----------
export let handItemDialogTarget = null;

/** 打开物品选择对话框：记录当前皮肤与选择回调，清空搜索框并展示全部物品 */
export const openHandItemDialog = (entry, onPick) => {
    handItemDialogTarget = onPick;
    const dialog = $('handItemDialog');
    const search = $('handItemDialogSearch');
    search.value = '';
    renderHandItemGrid('');    if (dialog) dialog.open = true;
};

/** 关闭物品选择对话框 */
export const closeHandItemDialog = () => {
    const dialog = $('handItemDialog');
    if (dialog) dialog.open = false;
    handItemDialogTarget = null;
};

// ---------- 物品网格：分批懒加载（对齐 mc-achievement-generator 的 items.js） ----------
export const HAND_ITEM_PAGE_SIZE = 120;
export let handItemGridTicket = 0;
export let handItemResultList = [];
export let handItemRenderedCount = 0;
// 哨兵：滚动到列表底部附近时触发下一批渲染，避免一次创建上千个 chip
export const handItemSentinel = document.createElement('div');
handItemSentinel.className = 'hand-item-sentinel';
handItemSentinel.setAttribute('aria-hidden', 'true');
export let handItemObserver = null;

/** 创建单个物品 chip（图标 + 本地化名称，点击后回传选择结果） */
export const createHandItemChip = (candidate) => {
    const chip = document.createElement('mdui-chip');
    chip.className = 'hand-item-chip';
    chip.selectable = false;
    const icon = document.createElement('img');
    icon.slot = 'icon';
    icon.width = 20;
    icon.height = 20;
    icon.alt = '';
    icon.loading = 'lazy';
    icon.src = `./src/images/hand-items/${encodeURIComponent(candidate.id)}.png`;
    icon.onerror = () => { icon.style.visibility = 'hidden'; };
    const label = document.createElement('span');
    label.textContent = handItemLabel(candidate);
    chip.appendChild(icon);
    chip.appendChild(label);
    chip.addEventListener('click', () => {
        if (handItemDialogTarget) {
            handItemDialogTarget({ id: candidate.id, source: 'vanilla', data: null });
        }
    });
    return chip;
};

/** 渲染下一批（最多 HAND_ITEM_PAGE_SIZE 个） */
export const renderHandItemBatch = () => {
    const results = $('handItemDialogResults');
    if (!results) return;
    if (handItemRenderedCount >= handItemResultList.length) {
        handItemSentinel.hidden = true;
        return;
    }
    handItemSentinel.hidden = false;
    const fragment = document.createDocumentFragment();
    const end = Math.min(handItemResultList.length, handItemRenderedCount + HAND_ITEM_PAGE_SIZE);
    for (let i = handItemRenderedCount; i < end; i++) {
        fragment.appendChild(createHandItemChip(handItemResultList[i]));
    }
    handItemRenderedCount = end;
    results.insertBefore(fragment, handItemSentinel);
    if (handItemRenderedCount >= handItemResultList.length) {
        handItemSentinel.hidden = true;
    } else if (handItemObserver) {
        // 重新 observe 让哨兵重新计算相交状态：布局刚变化时（如批量插入后）也能连续补齐，
        // 直到内容超出一屏才等待下次滚动。
        handItemObserver.unobserve(handItemSentinel);
        handItemObserver.observe(handItemSentinel);
    }
};

/** 渲染物品网格入口：重置分页、挂哨兵并渲染首批 */
export const renderHandItemGrid = async (query) => {
    const results = $('handItemDialogResults');
    if (!results) return;
    const ticket = ++handItemGridTicket;
    let items = [];
    try { items = await searchHandItems(query || ''); }
    catch (error) { items = []; }
    // 期间又发起了新的渲染（如再次输入或切换语言）：丢弃这次结果，避免旧内容覆盖新内容
    if (ticket !== handItemGridTicket) return;
    handItemResultList = items;
    handItemRenderedCount = 0;
    results.innerHTML = '';
    results.scrollTop = 0;
    // 先解除再重新观察：重新插入的哨兵会重新触发一次初始回调，避免停在第一批
    if (handItemObserver) handItemObserver.unobserve(handItemSentinel);
    results.appendChild(handItemSentinel);
    renderHandItemBatch();
    if (typeof IntersectionObserver === 'function') {
        if (!handItemObserver) {
            handItemObserver = new IntersectionObserver((entries) => {
                if (entries.some((entry) => entry.isIntersecting)) renderHandItemBatch();
            }, { root: results, rootMargin: '0px 0px 240px 0px' });
        }
        handItemObserver.observe(handItemSentinel);
    }
};

export let handItemDialogBound = false;
export function bindHandItemDialog() {
    if (handItemDialogBound) return;
    const dialog = $('handItemDialog');
    const search = $('handItemDialogSearch');
    const file = $('handItemDialogFile');
    const upload = $('handItemDialogUpload');
    const clear = $('handItemDialogClear');
    const closeBtn = dialog && dialog.querySelector('[data-hand-item-dialog-close]');
    if (!dialog || !search || !file || !upload || !clear) return;
    handItemDialogBound = true;

    search.addEventListener('input', () => renderHandItemGrid((search.value || '').trim()));
    if (closeBtn) closeBtn.addEventListener('click', closeHandItemDialog);
    upload.addEventListener('click', () => file.click());
    clear.addEventListener('click', () => {
        if (handItemDialogTarget) {
            handItemDialogTarget({ id: 'none', source: 'none', data: null });
        }
    });
    file.addEventListener('change', async () => {
        const picked = file.files && file.files[0];
        if (!picked) return;
        try {
            const data = await normalizeCustomHandItemFile(picked);
            if (handItemDialogTarget) {
                handItemDialogTarget({ id: 'custom', source: 'custom', data });
            }
        } catch (error) {
            toast(t('handItemUploadFailed'));
        }
        file.value = '';
    });
}

/** 对话框事件绑定（只绑定一次） */
(() => {
    document.addEventListener('DOMContentLoaded', bindHandItemDialog);
    if (document.readyState !== 'loading') bindHandItemDialog();
})();

// 切语言时若物品对话框正开着，按新语言重新渲染物品名（名称来自 MC 官方语言文件）
onLanguageChange(() => {
    const dialog = $('handItemDialog');
    if (!dialog || !dialog.open) return;
    const search = $('handItemDialogSearch');
    renderHandItemGrid(((search && search.value) || '').trim());
});
