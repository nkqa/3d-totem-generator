import { buildHeldItemGeometry, buildHeldItemTexture, resolveHandItemImage } from './hand-item.js';
import { getHandItem, skinOptions } from '../core/state.js';

'use strict';

/**
 * 皮肤卡片预览：用 bedrock-skin（纯软件光栅化）渲染 3D 图腾模型。
 * 依据当前手臂类型挑选几何，再套上该皮肤的原始展开图，
 * 这样卡片上看到的就是游戏里实际会出现的模型，而不是平面展开图。
 * 依赖 libarries/bedrock-skin.min.js 暴露的全局 BedrockSkin。
 */

export const TOTEM_PREVIEW_SIZE = 192;
/** 略俯视的侧前方视角：能同时看到正面和右侧面，又不会像等距视角那样把头压扁 */
export const TOTEM_PREVIEW_CAMERA = { yaw: 30, pitch: 8, fov: 32, margin: 1.2 };
/**
 * 各姿势的取景角度：
 * 坐姿双腿朝前伸，正视角会被身体挡住，需要更大的偏航角从侧面看；
 * Friendswine 动作基于坐姿叠加果冻压扁/回弹与整体自转，取景同样从侧前方看。
 */
export const TOTEM_PREVIEW_CAMERAS = {
    bucket: { yaw: 30, pitch: 16, fov: 32, margin: 1.6 },
    sitting: { yaw: 58, pitch: 20, fov: 32, margin: 1.15 },
    friendswine: { yaw: 58, pitch: 20, fov: 38, margin: 1.45 }
};
export const TOTEM_PREVIEW_MODELS = {
    slim: 'totem_left_slim.geo.json',
    small: 'totem_left_small.geo.json',
    slimSit: 'totem_left_slim_sit.geo.json',
    smallSit: 'totem_left_small_sit.geo.json',
    slimFriendswine: 'totem_left_slim_friendswine.geo.json',
    smallFriendswine: 'totem_left_small_friendswine.geo.json',
    baby: 'baby_totem_left.geo.json',
    babySlim: 'baby_slim_totem_left.geo.json',
    babySit: 'baby_totem_left_sit.geo.json',
    babySlimSit: 'baby_slim_totem_left_sit.geo.json',
    babyFriendswine: 'baby_totem_left_friendswine.geo.json',
    babySlimFriendswine: 'baby_slim_totem_left_friendswine.geo.json',
    chibi: 'chibi_totem_left.geo.json',
    chibiSlim: 'chibi_slim_totem_left.geo.json',
    chibiSit: 'chibi_totem_left_sit.geo.json',
    chibiSlimSit: 'chibi_slim_totem_left_sit.geo.json',
    chibiFriendswine: 'chibi_totem_left_friendswine.geo.json',
    chibiSlimFriendswine: 'chibi_slim_totem_left_friendswine.geo.json',
    bucket: '../water-bucket-totem/source/models/entity/Ancxliy1.json',
    bucketPlayerWide: '../water-bucket-totem/source/models/entity/Ancxliy3.json',
    bucketPlayerSlim: '../water-bucket-totem/source/models/entity/Ancxliy4.json'
};

export const totemPreviewGeometries = new Map();
export const totemPreviewTextures = new Map();
/** 几何文件版本号：改动模型文件或手持物品预览逻辑时同步递增，避免浏览器沿用旧缓存 */
export const TOTEM_GEOMETRY_VERSION = 53;

/**
 * 手持物品预览：把导出的物品薄片几何当作 BedrockSkin 的 animated 层叠加渲染。
 * animated 层与主几何共用同一套骨骼变换，因此物品会像游戏里一样跟随图腾动画。
 * 库的 wi() 只认 identifier 以 geometry.animated_32x32 开头的几何（type=2）。
 */
export const TOTEM_PREVIEW_HELD_GEOMETRY_ID = 'geometry.animated_32x32_held_item';
export let totemPreviewHeldGeometryPromise = null;
export const totemPreviewHeldTextures = new Map();

/** 解析物品薄片几何，取 leftitem 那份并改成 animated identifier（预览只用左手模型） */
export const loadTotemPreviewHeldGeometry = () => {
    if (!totemPreviewHeldGeometryPromise) {
        totemPreviewHeldGeometryPromise = Promise.resolve().then(() => {
            if (typeof buildHeldItemGeometry !== 'function' || typeof BedrockSkin.parseGeometry !== 'function') return null;
            const parsed = BedrockSkin.parseGeometry(buildHeldItemGeometry());
            const geo = parsed.find((g) => (g.bones || []).some((b) => b.name === 'leftitem')) || parsed[0];
            if (!geo) return null;
            return [{ ...geo, identifier: TOTEM_PREVIEW_HELD_GEOMETRY_ID }];
        }).catch(() => null);
    }
    return totemPreviewHeldGeometryPromise;
};

/** 读取并缓存物品贴图像素（64×32 base64 PNG → RGBA，左半正面、右半镜像背面） */
export const loadTotemPreviewHeldTexture = (base64) => {
    if (!totemPreviewHeldTextures.has(base64)) {
        totemPreviewHeldTextures.set(base64, new Promise((resolve, reject) => {
            try { resolve(BedrockSkin.decodeImage(decodeTotemBase64(base64))); }
            catch (error) { reject(error); }
        }));
    }
    return totemPreviewHeldTextures.get(base64);
};

/** Friendswine 动作：果冻压扁/回弹 + 绕 Y 轴自转，周期与模组一致（0.91667 秒） */
export const TOTEM_FRIENDSWINE_ANIMATION = `{"format_version":"1.8.0","animations":{"animation.totem.friendswine":{"loop":true,"animation_length":0.91667,"bones":{${['leftitem', 'rightitem'].map((bone) => `"${bone}":{"rotation":{"0.0":[0,0,0],"0.91667":[0,360,0]},"scale":{"0.0":[1,1,1],"0.25":[1.5,0.5,1],"0.45833":[1,1,1],"0.70833":[1.5,0.5,1],"0.91667":[1,1,1]}}`).join(',')}}}}}`;
export let totemFriendswineAnimation;
/** 每张画布当前的动画帧循环状态 */
export const totemPreviewAnimations = new WeakMap();

/** 读取并缓存解析后的几何（取左手的两个模型即可，左右几何互为镜像） */
export const loadTotemPreviewGeometry = (key) => {
    if (!totemPreviewGeometries.has(key)) {
        totemPreviewGeometries.set(key,
            fetch(`./bedrockSrc/model/${TOTEM_PREVIEW_MODELS[key]}?v=${TOTEM_GEOMETRY_VERSION}`)
                .then((response) => response.text())
                .then((text) => BedrockSkin.parseGeometry(text.trim())));
    }
    return totemPreviewGeometries.get(key);
};

export const decodeTotemBase64 = (base64) => {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
};

/** 读取并缓存图腾贴图（base64 PNG → RGBA 像素） */
export const loadTotemPreviewTexture = (base64) => {
    if (!totemPreviewTextures.has(base64)) {
        totemPreviewTextures.set(base64, new Promise((resolve, reject) => {
            try {
                resolve(BedrockSkin.decodeImage(decodeTotemBase64(base64)));
            } catch (error) {
                reject(error);
            }
        }));
    }
    return totemPreviewTextures.get(base64);
};

/** 水桶本体贴图（textures/entity/bucket.png），与人物皮肤贴图分开加载 */
export const BUCKET_PREVIEW_TEXTURE_PATH = '../water-bucket-totem/source/textures/entity/bucket.png';
export let bucketPreviewTexturePromise = null;
export const loadBucketPreviewTexture = () => {
    if (!bucketPreviewTexturePromise) {
        bucketPreviewTexturePromise = fetch(`./bedrockSrc/model/${BUCKET_PREVIEW_TEXTURE_PATH}?v=${TOTEM_GEOMETRY_VERSION}`)
            .then((response) => response.arrayBuffer())
            .then((buffer) => {
                const bytes = new Uint8Array(buffer);
                let binary = '';
                for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
                return loadTotemPreviewTexture(btoa(binary));
            });
    }
    return bucketPreviewTexturePromise;
};

/**
 * 预览用的贴图：优先用原始皮肤展开图。
 * 导出到游戏的 16×16 图腾贴图是降采样结果（含大量透明像素），直接渲染会缺块；
 * 模型的 UV 本身就是标准玩家皮肤布局，用原始皮肤渲染才能还原出完整的立体人偶。
 * 只有拿不到原始皮肤时才退回图腾贴图。
 */
export const totemPreviewTextureSource = (entry) => {
    const data = typeof entry.data === 'string' ? entry.data : '';
    const mark = data.indexOf('base64,');
    if (mark !== -1) return data.slice(mark + 7);
    return entry.texture || '';
};

/**
 * 渲染到卡片画布
 * @param {HTMLCanvasElement} canvas 目标画布
 * @param {Array} geometry 解析后的几何
 * @param {Object} texture 图腾贴图 RGBA
 * @param {Object} camera 取景参数
 * @param {Object} animation BedrockSkin 动画对象（Friendswine 动态预览时传入）
 */
export const drawTotemPreview = (canvas, geometry, texture, camera, animation, animatedLayer) => {
    // 库的 animated 层不会读取图层自带的 geometry：它会从主 geometry 数组里按
    // identifier 前缀 geometry.animated_32x32 找对应几何，并把贴图层叠加上去。
    // 所以要把物品几何合并进 geometry，主 identifier 仍然指向图腾本体。
    const renderGeometry = animatedLayer ? geometry.concat(animatedLayer.geometry) : geometry;
    const animated = animatedLayer ? [{ type: animatedLayer.type, texture: animatedLayer.texture }] : undefined;
    if (animation) {
        // 动态预览：同一画布按固定帧率循环播放，切换选项时由 token 停掉旧循环。
        // 用 setInterval 而非 rAF：后台标签页/无头环境里 rAF 会被限速甚至暂停。
        const state = totemPreviewAnimations.get(canvas) || {};
        const startedAt = performance.now();
        state.stopped = false;
        totemPreviewAnimations.set(canvas, state);
        state.timer = setInterval(() => {
            if (!canvas.isConnected || state.stopped) { clearInterval(state.timer); return; }
            const t = ((performance.now() - startedAt) / 1000) % animation.duration();
            const image = BedrockSkin.render({
                texture,
                geometry: renderGeometry,
                identifier: geometry[0] ? geometry[0].identifier : undefined,
                parts: ['leftitem'],
                size: TOTEM_PREVIEW_SIZE,
                camera: camera || TOTEM_PREVIEW_CAMERA,
                pose: animation.pose(t),
                animated
            });
            canvas.width = image.width;
            canvas.height = image.height;
            const context = canvas.getContext('2d');
            const pixels = context.createImageData(image.width, image.height);
            pixels.data.set(image.data);
            context.putImageData(pixels, 0, 0);
        }, 1000 / 12);
        return;
    }
    const stopAnimation = (canvas) => {
        const state = totemPreviewAnimations.get(canvas);
        if (state) { state.stopped = true; clearInterval(state.timer); totemPreviewAnimations.delete(canvas); }
    };
    stopAnimation(canvas);
    const image = BedrockSkin.render({
        texture,
        geometry: renderGeometry,
        identifier: geometry[0] ? geometry[0].identifier : undefined,
        parts: ['leftitem'],
        size: TOTEM_PREVIEW_SIZE,
        camera: camera || TOTEM_PREVIEW_CAMERA,
        animated
    });
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d');
    const pixels = context.createImageData(image.width, image.height);
    pixels.data.set(image.data);
    context.putImageData(pixels, 0, 0);
};

/**
 * 渲染（或重绘）一张皮肤卡片的模型预览
 * @param {HTMLCanvasElement} canvas 卡片里的画布
 * @param {Object} entry 皮肤条目
 */
export const renderTotemPreview = (canvas, entry) => {
    if (!canvas || !entry || typeof BedrockSkin === 'undefined') return;
    if (skinOptions.modelPose === 'in-bucket') {
        const textureSource = totemPreviewTextureSource(entry);
        if (!textureSource) return;
        const playerModel = entry.smallHand ? 'bucketPlayerSlim' : 'bucketPlayerWide';
        Promise.all([
            loadTotemPreviewGeometry('bucket'),
            loadTotemPreviewGeometry(playerModel),
            loadBucketPreviewTexture(),
            loadTotemPreviewTexture(textureSource)
        ]).then((results) => {
            if (!canvas.isConnected) return;
            const bucketGeometry = results[0];
            const playerGeometry = results[1];
            const bucketTexture = results[2];
            const skinTexture = results[3];
            // 人物几何改名成 animated 前缀，作为第二层用皮肤贴图叠到水桶上；
            // identifier 必须指向水桶本体，否则库会按体积挑中人物几何当主体。
            const playerLayer = playerGeometry.map((geo) => ({ ...geo, identifier: 'geometry.animated_32x32_bucket_player' }));
            const image = BedrockSkin.render({
                texture: bucketTexture,
                geometry: bucketGeometry.concat(playerLayer),
                identifier: 'geometry.ancxliy.bucket',
                size: TOTEM_PREVIEW_SIZE,
                camera: TOTEM_PREVIEW_CAMERAS.bucket,
                animated: [{ type: 2, texture: skinTexture }]
            });
            canvas.width = image.width;
            canvas.height = image.height;
            const context = canvas.getContext('2d');
            const pixels = context.createImageData(image.width, image.height);
            pixels.data.set(image.data);
            context.putImageData(pixels, 0, 0);
        }).catch(() => {});
        return;
    }
    const textureSource = totemPreviewTextureSource(entry);
    if (!textureSource) return;
    // 连续切换选项时只保留最后一次渲染结果，同时停掉上一轮动态预览。
    const token = (entry.previewToken || 0) + 1;
    entry.previewToken = token;
    const previous = totemPreviewAnimations.get(canvas);
    if (previous) { previous.stopped = true; clearInterval(previous.timer); totemPreviewAnimations.delete(canvas); }
    const style = skinOptions.modelStyle || 'standard';
    const pose = skinOptions.modelPose || 'standing';
    const poseKey = pose === 'sitting' ? 'Sit' : pose === 'friendswine' ? 'Friendswine' : '';
    const key = style === 'standard'
        ? `${entry.smallHand ? 'slim' : 'small'}${poseKey}`
        : `${style}${entry.smallHand ? 'Slim' : ''}${poseKey}`;

    const showHeldItem = style === 'baby'
        && pose === 'sitting'
        && typeof getHandItem === 'function'
        && typeof resolveHandItemImage === 'function'
        && typeof buildHeldItemTexture === 'function';

    const loadHeldLayer = () => {
        if (!showHeldItem) return null;
        const item = getHandItem(entry);
        if (!item) return null;
        return Promise.resolve()
            .then(() => resolveHandItemImage(item))
            .then((image) => image && Promise.all([
                loadTotemPreviewHeldGeometry(),
                loadTotemPreviewHeldTexture(buildHeldItemTexture(image))
            ]))
            .then((result) => result && result[0] && result[1]
                ? { texture: result[1], geometry: result[0], type: 2 }
                : null)
            .catch(() => null);
    };

    Promise.all([
        loadTotemPreviewGeometry(key),
        loadTotemPreviewTexture(textureSource),
        pose === 'friendswine' ? (totemFriendswineAnimation || (totemFriendswineAnimation = Promise.resolve(
            BedrockSkin.parseAnimations(TOTEM_FRIENDSWINE_ANIMATION).get('animation.totem.friendswine')
        ))) : null,
        loadHeldLayer()
    ])
        .then(([geometry, texture, animation, heldLayer]) => {
            if (!canvas.isConnected || entry.previewToken !== token) return;
            drawTotemPreview(canvas, geometry, texture, TOTEM_PREVIEW_CAMERAS[pose], animation, heldLayer);
        })
        .catch(() => { /* 预览失败不影响导出 */ });
};
