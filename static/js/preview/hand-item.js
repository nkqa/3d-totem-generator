/**
 * 幼年图腾手持物品（平面物品版）
 * 方案 B：独立 held_item.png + 独立薄片几何 + 双 render controller。
 * 供 skins/list、export/export、preview/totem-preview 等模块 import。
 */
'use strict';

import { currentLanguage } from '../../../src/i18n/i18n.js';

export const HAND_ITEM_DATA_URL = './src/data/hand-items.json?v=1';
export const HAND_ITEM_IMAGE_BASE = './src/images/hand-items/';
// 文档约定：held_item.png 放 subpack 根目录，短名直接写文件名
export const HELD_ITEM_TEXTURE_NAME = 'held_item.png';

// 物品名多语言：复用 mc-achievement-generator 的做法，直接读 Minecraft 官方语言文件，
// 用 item.minecraft.<id> / block.minecraft.<id> 取本地化名称。
export const MC_LANGUAGE_FILES = {
    zh_hans: 'zh_cn', zh_meme: 'zh_cn', zh_hant: 'zh_tw', yue: 'zh_tw',
    lzh: 'lzh', lzh_hans: 'lzh', ja: 'ja_jp',
    ko: 'ko_kr', en_us: 'en_us', ru: 'ru_ru', id: 'id_id'
};
export const MC_LANGUAGE_BASE = 'https://cdn.jsdmirror.com/gh/InventivetalentDev/minecraft-assets@1.21.11/assets/minecraft/lang/';
// 梗体中文物品名对接 Teahouse-Studios/mcwzh-meme-resourcepack（CC BY-SA 4.0），
// 按 commit 固定版本；叠加 lang_sfw 模块（适合公开场合的替换），加载失败时回退原版 zh_cn
export const MC_MEME_LANGUAGE_URL = 'https://cdn.jsdmirror.com/gh/Teahouse-Studios/mcwzh-meme-resourcepack@5364f1ed1cf4c8c584862fa8a9641f1000463867/modules/meme_resourcepack/assets/minecraft/lang/zh_meme.json';
export const MC_MEME_SFW_URL = 'https://cdn.jsdmirror.com/gh/Teahouse-Studios/mcwzh-meme-resourcepack@5364f1ed1cf4c8c584862fa8a9641f1000463867/modules/lang_sfw/add.json';
export const mcLanguageCache = new Map();
export let handItemLangData = {};
export let handItemLangPromise = null;
export let handItemLangCode = '';
// 语言请求序号：快速连续切语言时，先发出的旧请求可能后返回，
// 用序号丢弃过期结果，避免旧语言数据覆盖新语言（对齐参考项目 languageTicket 做法）。
export let handItemLangTicket = 0;

/** 特殊项 */
export const HAND_ITEM_NONE = Object.freeze({ id: 'none', name: '无物品', source: 'none', flat: true });
// 默认手持物品：不死图腾（新导入的皮肤默认握着图腾）
export const DEFAULT_HAND_ITEM = Object.freeze({ id: 'totem_of_undying', source: 'vanilla', data: null });

export let handItemsPromise = null;
export const handItemImageCache = new Map();

/** 仅 baby 模式调用：加载全物品列表（id / 英文名 / 分类） */
export const loadHandItems = () => {
    if (!handItemsPromise) {
        handItemsPromise = fetch(HAND_ITEM_DATA_URL)
            .then((response) => {
                if (!response.ok) throw new Error('hand items load failed');
                return response.json();
            })
            .then((data) => (Array.isArray(data.items) ? data.items : [])
                // 只保留有平面物品图标的物品：方块/立体渲染类（flat=false）当前阶段不支持
                .filter((item) => item.flat === true)
                .map((item) => ({
                    id: item.id,
                    name: item.name || item.id,
                    category: item.categoryName || item.category || '',
                    flat: !!item.flat
                })));
    }
    return handItemsPromise;
};

/** 加载指定语言的 MC 官方语言文件，文言简体按文言语言文件逐字转简体 */
export const loadMinecraftLanguageData = (code) => {
    const file = MC_LANGUAGE_FILES[code] || 'en_us';
    // 梗体中文与简体中文共用 zh_cn 作为回退，但缓存键要独立，避免互相覆盖
    const cacheKey = code === 'zh_meme' ? 'zh_meme' : file;
    if (!mcLanguageCache.has(cacheKey)) {
        const request = code === 'zh_meme'
            ? Promise.all([
                fetch(MC_MEME_LANGUAGE_URL).then((response) => (response.ok ? response.json() : Promise.reject())),
                fetch(MC_MEME_SFW_URL).then((response) => (response.ok ? response.json() : {})).catch(() => ({})),
            ]).then(([meme, sfw]) => Object.assign({}, meme, sfw))
                .catch(() => fetch(MC_LANGUAGE_BASE + 'zh_cn.json')
                    .then((response) => (response.ok ? response.json() : {})))
            : fetch(MC_LANGUAGE_BASE + file + '.json')
                .then((response) => (response.ok ? response.json() : {}));
        mcLanguageCache.set(cacheKey, request.catch(() => ({})));
    }
    return mcLanguageCache.get(cacheKey).then((data) => {
        if (code !== 'lzh_hans' || typeof toSimplified !== 'function') return data;
        const simplified = {};
        Object.keys(data).forEach((key) => {
            simplified[key] = typeof data[key] === 'string' ? toSimplified(data[key]) : data[key];
        });
        return simplified;
    });
};

/** 确保物品语言数据与当前界面语言一致 */
export const ensureHandItemLanguage = () => {
    const code = currentLanguage();
    if (!handItemLangPromise || handItemLangCode !== code) {
        handItemLangCode = code;
        const ticket = ++handItemLangTicket;
        handItemLangPromise = loadMinecraftLanguageData(code).then((data) => {
            // 只有仍是最新请求才写入，过期的旧语言结果直接丢弃
            if (ticket === handItemLangTicket) handItemLangData = data;
            return data;
        });
    }
    return handItemLangPromise;
};

/** 物品显示名：MC 官方语言文件优先，回退英文名 / id */
export const handItemLabel = (item) => {
    if (!item) return '';
    const data = handItemLangData;
    return data['item.minecraft.' + item.id]
        || data['block.minecraft.' + item.id]
        || item.name || item.id;
};

/** 搜索：id / 英文名 / 本地化名 / 分类，大小写不敏感 */
export const searchHandItems = (query) => {
    const code = currentLanguage();
    return Promise.all([loadHandItems(), ensureHandItemLanguage()]).then(([items]) => {
        // 加载期间语言又变了：丢弃这份结果，按新语言重新搜索（序号机制在 ensure 内部保证数据不串）
        if (currentLanguage() !== code) return searchHandItems(query);
        const keyword = String(query || '').trim().toLowerCase();
        if (!keyword) return items;
        return items.filter((item) =>
            item.id.toLowerCase().includes(keyword) ||
            item.name.toLowerCase().includes(keyword) ||
            item.category.toLowerCase().includes(keyword) ||
            handItemLabel(item).toLowerCase().includes(keyword)
        );
    });
};

/** 加载内置 32px 物品图标 <img>，失败返回 null */
export const loadHandItemImage = (id) => {
    if (!id || id === 'none') return Promise.resolve(null);
    if (handItemImageCache.has(id)) return handItemImageCache.get(id);
    const promise = new Promise((resolve) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => resolve(null);
        image.src = HAND_ITEM_IMAGE_BASE + encodeURIComponent(id) + '.png';
    });
    handItemImageCache.set(id, promise);
    return promise;
};

/** dataURL / base64 → <img> */
export const loadHandItemDataUrl = (source) => new Promise((resolve, reject) => {
    if (!source) { resolve(null); return; }
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = source.startsWith('data:') ? source : `data:image/png;base64,${source}`;
});

/** 归一化自定义图片：解码并缩小到 32×32，返回 base64（不含前缀） */
export const normalizeCustomHandItemFile = (file) => new Promise((resolve, reject) => {
    if (!file || !/^image\//.test(file.type)) { reject(new Error('not an image')); return; }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('read failed'));
    reader.onload = () => {
        const image = new Image();
        image.onerror = () => reject(new Error('decode failed'));
        image.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = 32;
            canvas.height = 32;
            const context = canvas.getContext('2d');
            context.imageSmoothingEnabled = false;
            context.clearRect(0, 0, 32, 32);
            const side = Math.min(image.width, image.height);
            context.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, 32, 32);
            resolve(canvas.toDataURL('image/png').split(',')[1]);
        };
        image.src = reader.result;
    };
    reader.readAsDataURL(file);
});

/** 取皮肤当前手持物品对应的图标 Image（内置 id / 自定义 data / none） */
export const resolveHandItemImage = (handItem) => {
    if (!handItem || handItem.id === 'none') return Promise.resolve(null);
    if (handItem.id === 'custom' && handItem.data) {
        return loadHandItemDataUrl(handItem.data).catch(() => null);
    }
    return loadHandItemImage(handItem.id);
};

/**
 * 生成 held_item.png：64×32 透明画布，左半 32×32 画正面，右半画水平镜像背面。
 * 薄片几何的 south 面取右半贴图，因此正反面都能看到正确的物品朝向。
 * @param {HTMLImageElement|null} itemImage 物品图标
 * @returns {string} base64（不含 data: 前缀）
 */
export const buildHeldItemTexture = (itemImage) => {
    const size = 32;
    const canvas = document.createElement('canvas');
    canvas.width = size * 2;
    canvas.height = size;
    const context = canvas.getContext('2d');
    context.imageSmoothingEnabled = false;
    context.clearRect(0, 0, canvas.width, canvas.height);
    if (!itemImage) return canvas.toDataURL('image/png').split(',')[1];
    context.drawImage(itemImage, 0, 0, size, size);
    context.save();
    context.translate(size * 2, 0);
    context.scale(-1, 1);
    context.drawImage(itemImage, 0, 0, size, size);
    context.restore();
    return canvas.toDataURL('image/png').split(',')[1];
};

/** 全透明 held_item.png（none 用） */
export const makeTransparentHeldItemTexture = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 32;
    return canvas.toDataURL('image/png').split(',')[1];
};

/** 深拷贝 JSON */
export const cloneJson = (value) => JSON.parse(JSON.stringify(value));

// ---------- 方案 B：独立物品薄片几何 + 双 render controller ----------

/**
 * 方案 B：独立物品薄片几何 + 双 render controller。
 *
 * 关键点：物品几何的骨骼名必须和图腾根骨骼同名（rightitem / leftitem），
 * 这样 Bedrock 动画 animation.totem.animation / first_person / friendswine
 * 会按骨骼名把同一套位移、旋转、缩放施加到物品上。
 * 否则物品拿不到图腾的 [0,-1.5,-4.8] 位移、[90,0,180] 旋转、scale 0.4，
 * 就会出现在身体前方且异常巨大（Blockbench 里把两者放同一模型空间看却正常）。
 */
export const HELD_ITEM_GEOMETRY_RIGHT = 'geometry.asa_held_item_flat_right';
export const HELD_ITEM_GEOMETRY_LEFT = 'geometry.asa_held_item_flat_left';
export const HELD_ITEM_RC_RIGHT = 'controller.render.held_item_right';
export const HELD_ITEM_RC_LEFT = 'controller.render.held_item_left';

/**
 * 生成平面物品几何：参照原版 geometry.item_sprite 的零厚度平面物品做法。
 * - size 第三维为 0，不手工加厚；厚度交给基岩版 1.21 的 use_pixel_depth 默认行为。
 * - 只映射 north/south 两面：正面取贴图左半、背面取右半（已水平镜像）。
 * - 不列 east/west/up/down，避免侧面填充色块造成方形轮廓。
 * - 左右各一份，骨骼名与图腾根骨骼一致，pivot 也与图腾一致 [0,7,0]。
 */
export const buildHeldItemGeometry = () => {
    const front = { uv: [0, 0], uv_size: [32, 32] };
    const back = { uv: [32, 0], uv_size: [32, 32] };
    const makeGeometry = (boneName, identifier) => ({
        description: {
            identifier,
            texture_width: 64,
            texture_height: 32,
            visible_bounds_width: 8,
            visible_bounds_height: 8,
            visible_bounds_offset: [0, 8, 0]
        },
        bones: [{
            name: boneName,
            pivot: [0, 7, 0],
            cubes: [{
                origin: [-3, 8.5, -4.75],
                size: [6, 6, 0],
                uv: { north: front, south: back }
            }]
        }]
    });
    return JSON.stringify({
        format_version: '1.21.0',
        'minecraft:geometry': [
            makeGeometry('rightitem', HELD_ITEM_GEOMETRY_RIGHT),
            makeGeometry('leftitem', HELD_ITEM_GEOMETRY_LEFT)
        ]
    }, null, 4);
};

/**
 * 注入 attachable：新增 held_item 贴图、geometry 映射，以及与图腾一致的
 * 左右手物品 controller 触发条件。
 */
export const injectHeldItemAttachable = (attachableText) => {
    const json = cloneJson(JSON.parse(attachableText));
    const description = json['minecraft:attachable'].description;
    description.textures.held_item = HELD_ITEM_TEXTURE_NAME;
    description.geometry.held_item_right = HELD_ITEM_GEOMETRY_RIGHT;
    description.geometry.held_item_left = HELD_ITEM_GEOMETRY_LEFT;
    description.materials.held_item = 'entity_alphatest';
    const renderControllers = description.render_controllers || [];
    const isActive = (name) => renderControllers.some((entry) => Object.prototype.hasOwnProperty.call(entry, name));
    if (!isActive(HELD_ITEM_RC_RIGHT)) {
        renderControllers.push({ [HELD_ITEM_RC_RIGHT]: "query.get_equipped_item_name('main_hand') == 'totem_of_undying'" });
    }
    if (!isActive(HELD_ITEM_RC_LEFT)) {
        renderControllers.push({ [HELD_ITEM_RC_LEFT]: "query.get_equipped_item_name('off_hand') == 'totem_of_undying'" });
    }
    description.render_controllers = renderControllers;
    return JSON.stringify(json, null, 4);
};

/** 注入 render controller：新增左右手物品 controller，各自用 held_item 贴图 */
export const injectHeldItemRenderControllers = (renderControllerText) => {
    const json = cloneJson(JSON.parse(renderControllerText));
    const controllers = json.render_controllers || {};
    const makeController = (geometry) => ({
        geometry,
        materials: [{ '*': 'material.held_item' }],
        textures: ['texture.held_item']
    });
    controllers[HELD_ITEM_RC_RIGHT] = makeController('geometry.held_item_right');
    controllers[HELD_ITEM_RC_LEFT] = makeController('geometry.held_item_left');
    json.render_controllers = controllers;
    return JSON.stringify(json, null, 4);
};
