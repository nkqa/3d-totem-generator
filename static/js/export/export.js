import { $, getHandItem, skinData, skinOptions, toast } from '../core/state.js';
import { buildHeldItemGeometry, buildHeldItemTexture, injectHeldItemAttachable, injectHeldItemRenderControllers, resolveHandItemImage } from '../preview/hand-item.js';
import { readZipJson } from '../pack/brarchive.js';
import { t } from '../../../src/i18n/i18n.js';

/**
 * 导出 .mcpack 材质包
 * 从 app.js 拆出：依赖 skin-state.js、skin-texture.js。
 */
'use strict';

/** Android WebView（系统 WebView / 应用内浏览器）UA 带 "; wv)" */
export const isAndroidWebView = () => /;\s*wv\)/i.test(navigator.userAgent);

/** WebView 下载会丢掉文件名（宿主 App 只能按 MIME 猜成 .bin），提示用户手动改名 */
export const notifyWebViewFileName = (filename) => {
    const message = t('exportWebViewHint', { filename });
    if (typeof mdui !== 'undefined' && typeof mdui.snackbar === 'function') {
        mdui.snackbar({ message, timeout: 8000 });
    } else {
        alert(message);
    }
};

/**
 * 触发浏览器下载。
 * Android WebView / 应用内浏览器不会响应“游离” a 标签的 click，
 * 所以必须把 a 标签挂到文档里；同时不能在 click 后立刻 revokeObjectURL，
 * 否则下载请求还没发出 URL 就失效了（表现为点了没反应）。
 * @param {Blob} blob 要保存的内容
 * @param {string} filename 文件名
 */
export const saveBlob = (blob, filename) => {
    if (navigator.msSaveOrOpenBlob) {
        navigator.msSaveOrOpenBlob(blob, filename);
        return;
    }
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.rel = 'noopener';
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    setTimeout(() => {
        if (anchor.parentNode) anchor.parentNode.removeChild(anchor);
        URL.revokeObjectURL(url);
    }, 60000);
};

/**
 * 全局模型风格
 * standard 用现有 slim/small 几何；baby/chibi 用参考包的幼年/Chibi 几何。
 * 风格是包级选择，切换时所有皮肤共用同一套模型。
 */
export const MODEL_STYLES = {
    standard: {
        animations: ['totem_firstperson.json', 'totem.json'],
        models: [
            'totem_left_slim.geo.json',
            'totem_left_small.geo.json',
            'totem_right_slim.geo.json',
            'totem_right_small.geo.json',
            'totem_left_slim_sit.geo.json',
            'totem_left_small_sit.geo.json',
            'totem_right_slim_sit.geo.json',
            'totem_right_small_sit.geo.json',
            'totem_left_slim_friendswine.geo.json',
            'totem_left_small_friendswine.geo.json',
            'totem_right_slim_friendswine.geo.json',
            'totem_right_small_friendswine.geo.json'
        ],
        geometry: null
    },
    baby: {
        animations: ['baby_totem_firstperson.json', 'baby_totem.json'],
        models: [
            'baby_totem_left.geo.json',
            'baby_totem_right.geo.json',
            'baby_slim_totem_left.geo.json',
            'baby_slim_totem_right.geo.json',
            'baby_totem_left_sit.geo.json',
            'baby_totem_right_sit.geo.json',
            'baby_slim_totem_left_sit.geo.json',
            'baby_slim_totem_right_sit.geo.json',
            'baby_totem_left_friendswine.geo.json',
            'baby_totem_right_friendswine.geo.json',
            'baby_slim_totem_left_friendswine.geo.json',
            'baby_slim_totem_right_friendswine.geo.json'
        ],
        geometry: {
            slim: {
                standing: {
                    totem_left: 'geometry.asa_baby_slim_totem_left',
                    totem_right: 'geometry.asa_baby_slim_totem_right'
                },
                sitting: {
                    totem_left: 'geometry.asa_baby_slim_sit_totem_left',
                    totem_right: 'geometry.asa_baby_slim_sit_totem_right'
                },
                friendswine: {
                    totem_left: 'geometry.asa_baby_slim_friendswine_totem_left',
                    totem_right: 'geometry.asa_baby_slim_friendswine_totem_right'
                }
            },
            small: {
                standing: {
                    totem_left: 'geometry.asa_baby_totem_left',
                    totem_right: 'geometry.asa_baby_totem_right'
                },
                sitting: {
                    totem_left: 'geometry.asa_baby_sit_totem_left',
                    totem_right: 'geometry.asa_baby_sit_totem_right'
                },
                friendswine: {
                    totem_left: 'geometry.asa_baby_friendswine_totem_left',
                    totem_right: 'geometry.asa_baby_friendswine_totem_right'
                }
            }
        }
    },
    chibi: {
        animations: ['chibi_totem_firstperson.json', 'chibi_totem.json'],
        models: [
            'chibi_totem_left.geo.json',
            'chibi_totem_right.geo.json',
            'chibi_slim_totem_left.geo.json',
            'chibi_slim_totem_right.geo.json',
            'chibi_totem_left_sit.geo.json',
            'chibi_totem_right_sit.geo.json',
            'chibi_slim_totem_left_sit.geo.json',
            'chibi_slim_totem_right_sit.geo.json',
            'chibi_totem_left_friendswine.geo.json',
            'chibi_totem_right_friendswine.geo.json',
            'chibi_slim_totem_left_friendswine.geo.json',
            'chibi_slim_totem_right_friendswine.geo.json'
        ],
        geometry: {
            slim: {
                standing: {
                    totem_left: 'geometry.asa_chibi_slim_totem_left',
                    totem_right: 'geometry.asa_chibi_slim_totem_right'
                },
                sitting: {
                    totem_left: 'geometry.asa_chibi_slim_sit_totem_left',
                    totem_right: 'geometry.asa_chibi_slim_sit_totem_right'
                },
                friendswine: {
                    totem_left: 'geometry.asa_chibi_slim_friendswine_totem_left',
                    totem_right: 'geometry.asa_chibi_slim_friendswine_totem_right'
                }
            },
            small: {
                standing: {
                    totem_left: 'geometry.asa_chibi_totem_left',
                    totem_right: 'geometry.asa_chibi_totem_right'
                },
                sitting: {
                    totem_left: 'geometry.asa_chibi_sit_totem_left',
                    totem_right: 'geometry.asa_chibi_sit_totem_right'
                },
                friendswine: {
                    totem_left: 'geometry.asa_chibi_friendswine_totem_left',
                    totem_right: 'geometry.asa_chibi_friendswine_totem_right'
                }
            }
        }
    }
};

export const currentModelStyle = () => MODEL_STYLES[skinOptions.modelStyle] || MODEL_STYLES.standard;

/**
 * 皮肤对应的图腾几何 identifier
 * standard：按手臂类型选择 asa_slim_* / asa_small_*
 * baby/chibi：所有皮肤共用同一个幼年几何
 * @param {Object} data 皮肤条目
 * @returns {{totem_left: string, totem_right: string}}
 */
export const totemGeometry = (data) => {
    const style = currentModelStyle();
    const pose = skinOptions.modelPose || 'standing';
    const arm = data.smallHand ? 'slim' : 'small';
    if (style.geometry) return { ...style.geometry[arm][pose] };
    const poseToken = pose === 'sitting' ? '_sit' : pose === 'friendswine' ? '_friendswine' : '';
    return {
        totem_left: `geometry.asa_${arm}${poseToken}_totem_left`,
        totem_right: `geometry.asa_${arm}${poseToken}_totem_right`
    };
};

/**
 * 找出图腾 attachable 的路径（identifier 为 minecraft:totem_of_undying）。
 * @param {JSZip} zip 资源包
 * @returns {Promise<string[]>}
 */
export const findBucketAttachablePaths = async (zip) => {
    const files = Object.keys(zip.files).filter((path) => /^attachables\/.*\.json$/i.test(path) && !zip.files[path].dir);
    const paths = [];
    for (const path of files) {
        const json = await readZipJson(zip, path);
        const description = json && json['minecraft:attachable'] && json['minecraft:attachable'].description;
        if (description && description.identifier === 'minecraft:totem_of_undying') paths.push(path);
    }
    return paths;
};

/**
 * 从 attachable 里找出玩家皮肤贴图路径（不含 .png）。
 * 内置模板已合并成一张 skin；用户手动导入的原包仍是 alex/steve，两种都要兼容。
 * @param {JSZip} zip 资源包
 * @returns {Promise<string[]>}
 */
export const findBucketTexturePaths = async (zip) => {
    const paths = [];
    const attachablePaths = await findBucketAttachablePaths(zip);
    for (const path of attachablePaths) {
        const json = await readZipJson(zip, path);
        const description = json && json['minecraft:attachable'] && json['minecraft:attachable'].description;
        if (!description) continue;
        const textures = description.textures || {};
        Object.keys(textures).forEach((key) => {
            const value = String(textures[key]);
            if (value.indexOf('totem [ Skin Player ] By Ancxliy') !== -1 && paths.indexOf(value) === -1) paths.push(value);
        });
    }
    return paths;
};

/**
 * manifest 的 version / min_engine_version 必须是 [主,次,修订] 数组。
 * 原包用的是 "0.4.3" 这样的字符串，基岩版会判定包信息无效（包 ID 全 0）。
 * @param {*} value 原值
 * @param {number[]} fallback 兜底数组
 * @returns {number[]}
 */
export const normalizePackVersion = (value, fallback) => {
    if (Array.isArray(value)) return value.map((n) => parseInt(n, 10) || 0);
    if (typeof value === 'string') {
        const parts = value.split('.').map((n) => parseInt(n, 10));
        if (parts.length && parts.every((n) => !isNaN(n))) return parts;
    }
    return fallback;
};

/**
 * 原包依赖 manifest v3 的实验性 settings（模型选择 / 臂部样式 / 动画风格）。
 * 非预览版基岩版会因此判定整包无效（包 ID 全 0、版本 0.0.0），
 * 所以导出时去掉 settings，把脚本里的查询替换成对应默认值。
 */
export const BUCKET_SETTING_DEFAULTS = [
    ["q.is_pack_setting_selected('ancxliy:animation_style','vanilla')", '1'],
    ["q.is_pack_setting_selected('ancxliy:animation_style','act')", '0'],
    ["q.is_pack_setting_selected('oreville_ans:fxwjdy','enabled')", '0'],
    ["q.get_pack_setting('ancxliy:rot_y')", '0'],
    ["q.is_pack_setting_selected('ancxliy:ufvaklr','bucket')", '0'],
    ["q.is_pack_setting_selected('ancxliy:ufvaklr','foot_wide')", '0'],
    ["q.is_pack_setting_selected('ancxliy:ufvaklr','foot_slim')", '0'],
    ["q.get_pack_setting('ancxliy:fp_s')", '0.9'],
    ["q.is_pack_setting_selected('ancxliy:jyuhzq','slim')", '0']
];

/**
 * 把 attachable 里的包设置查询替换成默认值，兼容去掉 settings 后的包。
 * @param {JSZip} zip 资源包
 */
export const hardcodeBucketPackSettings = async (zip) => {
    const files = Object.keys(zip.files).filter((path) => /^attachables\/.*\.json$/i.test(path) && !zip.files[path].dir);
    for (const path of files) {
        const json = await readZipJson(zip, path);
        if (!json) continue;
        let text = JSON.stringify(json);
        let changed = false;
        BUCKET_SETTING_DEFAULTS.forEach((pair) => {
            if (text.indexOf(pair[0]) !== -1) {
                text = text.split(pair[0]).join(pair[1]);
                changed = true;
            }
        });
        if (changed) zip.file(path, text);
    }
};

/**
 * 导出外部 3D 水桶图腾包：每个皮肤一个 subpack。
 * 根目录保留原包完整资源，subpack 内只放该皮肤自己的实体贴图做覆盖，
 * 这样游戏内可以像普通包一样逐个切换皮肤。
 */
export const exportBucketTotemPack = async () => {
    const source = skinOptions.bucketPackSource;
    const keys = Object.keys(skinData);
    const packname = skinOptions.packname === 'Pack name...'
        ? `${skinData[keys[0]].name}${t('defaultPackSuffix')}`
        : skinOptions.packname;
    const uuid = '$$$$$$$$-$$$$-$$$$-$$$$-$$$$$$$$$$$$'.replace(/\$/g, () => Math.floor(Math.random() * 16).toString(16));
    const moduleUuid = '$$$$$$$$-$$$$-$$$$-$$$$-$$$$$$$$$$$$'.replace(/\$/g, () => Math.floor(Math.random() * 16).toString(16));

    // 深拷贝模板：直接改 bucketPackSource 会让下次导出残留上一次的贴图
    const zip = new JSZip();
    const sourcePaths = Object.keys(source.files).filter((path) => !source.files[path].dir);
    await Promise.all(sourcePaths.map(async (path) => {
        zip.file(path, await source.file(path).async('uint8array'));
    }));

    const manifest = await readZipJson(zip, 'manifest.json') || {};
    if (manifest.header) {
        manifest.header.name = packname;
        manifest.header.uuid = uuid;
        // 描述与普通模式一致，按当前界面语言生成
        manifest.header.description = t('packDescription');
        // 版本号与其它模式导出的包保持一致（bedrockSrc/packs/manifest.json）
        manifest.header.version = [3, 0, 0];
        manifest.header.min_engine_version = normalizePackVersion(manifest.header.min_engine_version, [1, 21, 0]);
    }
    if (manifest.modules && manifest.modules[0]) manifest.modules[0].uuid = moduleUuid;
    (manifest.modules || []).forEach((module) => {
        module.version = [0, 0, 1];
    });
    // 每个皮肤一个子包，folder_name 与下方 subpacks/<folder> 目录一一对应
    manifest.subpacks = keys.map((key) => ({
        folder_name: key,
        name: skinData[key].name,
        memory_tier: 1
    }));
    // 已转成普通资源包，不再带优化归档标记
    delete manifest.pack_optimization_version;
    // manifest v3 的 settings 属于实验特性，非预览版会整包判定无效，这里退回 v2 并去掉设置
    manifest.format_version = 2;
    delete manifest.settings;
    delete manifest.capabilities;
    zip.file('manifest.json', JSON.stringify(manifest));
    await hardcodeBucketPackSettings(zip);

    // 细手臂皮肤改用窄臂几何：给对应 subpack 覆盖 attachable，把 v.psjlus 置为 1
    const attachableTexts = [];
    for (const path of await findBucketAttachablePaths(zip)) {
        attachableTexts.push({ path, text: await zip.file(path).async('string') });
    }

    // subpack 是覆盖式叠加：只放该皮肤的实体贴图，根目录原贴图保留作默认
    const texturePaths = await findBucketTexturePaths(zip);
    const skinPaths = texturePaths.length ? texturePaths : ['textures/entity/totem [ Skin Player ] By Ancxliy/skin'];
    keys.forEach((key) => {
        const entry = skinData[key];
        const data = entry.bucketTexture || entry.data || (entry.texture ? 'data:image/png;base64,' + entry.texture : '');
        // 物品栏图标：与普通模式一致，覆盖原版图腾物品贴图
        if (entry.texture) {
            zip.file(`subpacks/${key}/textures/items/totem.png`, entry.texture, { base64: true });
        }
        // 手臂几何按皮肤设置：窄臂 v.psjlus=1，宽臂保持 0；导入时也据此还原臂型
        attachableTexts.forEach((item) => {
            const text = entry.smallHand ? item.text.split('v.psjlus=0').join('v.psjlus=1') : item.text;
            zip.file(`subpacks/${key}/${item.path}`, text);
        });
        const commaAt = typeof data === 'string' ? data.indexOf(',') : -1;
        const base64 = commaAt !== -1 ? data.slice(commaAt + 1) : data;
        if (!base64) return;
        skinPaths.forEach((skinPath) => {
            zip.file(`subpacks/${key}/${skinPath}.png`, base64, { base64: true });
        });
    });

    const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
    const filename = `${packname}.mcpack`;
    // application/octet-stream 让浏览器保留 .mcpack 扩展名，与普通模式一致
    saveBlob(new Blob([blob], { type: 'application/octet-stream' }), filename);
    if (isAndroidWebView()) notifyWebViewFileName(filename);
};

export const buildPack = async () => {
    const keys = Object.keys(skinData);
    if (keys.length === 0) { toast(t('uploadFirst')); return; }

    // 外部水桶图腾包：保留原包资源，直接替换玩家皮肤贴图后导出。
    if (skinOptions.bucketPackSource && skinOptions.modelPose === 'in-bucket') {
        return exportBucketTotemPack();
    }

    const packname = skinOptions.packname === 'Pack name...'
        ? `${skinData[keys[0]].name}${t('defaultPackSuffix')}`
        : skinOptions.packname;

    const uuid = "$$$$$$$$-$$$$-$$$$-$$$$-$$$$$$$$$$$$".replace(/\$/g, () => Math.floor(Math.random() * 16).toString(16));

    const subpacks = {};
    const isBaby = skinOptions.modelStyle === 'baby';
    // baby 模式下预生成每张图腾的 held_item.png（异步）
    return Promise.all(keys.map(async (key) => {
        const image = await resolveHandItemImage(getHandItem(skinData[key]));
        return buildHeldItemTexture(image);
    })).then((heldItemTextures) => {
    keys.forEach((key, index) => {
            const data = skinData[key];
            const subpack = {
                'totem.png': [data.data.split(',')[1]],
                'texts': { 'en_US.lang': `item.totem.name=${data.name}` },
                'textures': { items: { 'totem.png': [data.texture] } }
            };
            if (isBaby) {
                subpack['held_item.png'] = [heldItemTextures[index]];
                subpack['held_item.json'] = JSON.stringify({
                    id: getHandItem(data).id,
                    source: getHandItem(data).source || 'vanilla'
                });
            }
            subpacks[key] = subpack;
        });

    const style = currentModelStyle();
    const animations = {};
    style.animations.forEach((name) => {
        animations[name] = async (v) => JSON.stringify(await v.json());
    });
    // Friendswine 动作是动态的（果冻压扁 + 绕 Y 轴自转），选它时额外导出动画文件。
    if (skinOptions.modelPose === 'friendswine') {
        animations['friendswine.json'] = async (v) => JSON.stringify(await v.json());
    }
    const models = {};
    style.models.forEach((name) => {
        models[name] = async (v) => JSON.stringify(await v.json());
    });
    // baby 模式：额外写入平面物品薄片几何
    if (isBaby) {
        models['held_item_flat.geo.json'] = async () => buildHeldItemGeometry();
    }

    return multiFetch({
        bedrockSrc: {
            packs: {
                'manifest.json': async (v) => {
                    const data = await v.json();
                    keys.forEach((key) => {
                        data.subpacks.push({
                            folder_name: key,
                            name: skinData[key].name,
                            memory_tier: 1
                        });
                    });
                    data.header.name = packname;
                    data.header.uuid = uuid;
                    data.header.description = t('packDescription');
                    return JSON.stringify(data);
                },
                animations,
                attachables: {
                    'totem.json': async (v) => JSON.stringify(await v.json())
                },
                render_controllers: {
                    'totem.render_controllers.json': async (v) => JSON.stringify(await v.json())
                },
                ...(skinOptions.modelPose === 'friendswine' ? {
                    sounds: {
                        'sound_definitions.json': async (v) => JSON.stringify(await v.json()),
                        // 覆盖基岩版图腾保命触发时的原版音效事件 random.totem：
                        // 仅在图腾被使用（死亡保护生效）时播放，拿在手里不会响。
                        // ObjectToZip 把 [base64] 数组按 base64 写入二进制；先读 blob 再转 base64
                        'bang_friend_wine.ogg': async (v) => {
                            const blob = await v.blob();
                            const base64 = await new Promise((resolve) => {
                                const reader = new FileReader();
                                reader.onloadend = () => resolve(String(reader.result).split(',')[1]);
                                reader.readAsDataURL(blob);
                            });
                            return [base64];
                        }
                    }
                } : {})
            },
            model: models
        }
    }, '.').then((v) => {
        // 根 attachable 统一用细手臂几何；宽手臂在对应 subpack 里覆盖。
        const rootTotem = JSON.parse(v.bedrockSrc.packs.attachables['totem.json']);
        rootTotem['minecraft:attachable'].description.geometry = totemGeometry({ smallHand: true });
        if (skinOptions.modelPose === 'friendswine') {
            const description = rootTotem['minecraft:attachable'].description;
            description.animations.friendswine = 'animation.totem.friendswine';
            // 第一人称也要有果冻 + 自转：以对应风格的静态 first_person 变换为基础，
            // 保留原 position/rotation（第一人称视角专用），叠加 Y 轴 360° 自转与缩放果冻。
            const firstPersonFile = style.animations[0];
            const firstPersonJson = JSON.parse(v.bedrockSrc.packs.animations[firstPersonFile]);
            const sourceBones = firstPersonJson.animations['animation.totem.first_person'].bones;
            const dynamicBones = {};
            Object.keys(sourceBones).forEach((boneName) => {
                const transform = sourceBones[boneName];
                const base = Array.isArray(transform.scale)
                    ? transform.scale
                    : [transform.scale, transform.scale, transform.scale];
                const round = (n) => Math.round(n * 1000) / 1000;
                const squash = [round(base[0] * 1.5), round(base[1] * 0.5), base[2]];
                dynamicBones[boneName] = {
                    position: transform.position,
                    rotation: {
                        '0.0': transform.rotation,
                        '0.91667': [transform.rotation[0], transform.rotation[1] + 360, transform.rotation[2]]
                    },
                    scale: {
                        '0.0': base,
                        '0.25': squash,
                        '0.45833': base,
                        '0.70833': squash,
                        '0.91667': base
                    }
                };
            });
            v.bedrockSrc.packs.animations['friendswine_firstperson.json'] = JSON.stringify({
                format_version: '1.10.0',
                animations: {
                    'animation.totem.friendswine.first_person': {
                        loop: true,
                        bones: dynamicBones
                    }
                }
            });
            description.animations.friendswine_fp = 'animation.totem.friendswine.first_person';
            // 音效直接覆盖原版 random.totem 事件：图腾被使用（保命）时才播放。
            // 果冻/自转动画仍按视角分支，不参与音效触发。
            description.scripts.animate = [
                { friendswine_fp: 'c.is_first_person' },
                { friendswine: '!c.is_first_person' }
            ];
        }
        v.bedrockSrc.packs.attachables['totem.json'] = JSON.stringify(rootTotem);

        // baby 模式：注入手持物品的贴图 / 几何 / controller 触发条件
        if (isBaby) {
            let totemJson = v.bedrockSrc.packs.attachables['totem.json'];
            totemJson = injectHeldItemAttachable(totemJson);
            v.bedrockSrc.packs.attachables['totem.json'] = totemJson;

            let rcJson = v.bedrockSrc.packs.render_controllers['totem.render_controllers.json'];
            rcJson = injectHeldItemRenderControllers(rcJson);
            v.bedrockSrc.packs.render_controllers['totem.render_controllers.json'] = rcJson;
        }

        keys.forEach((key) => {
            const data = skinData[key];
            if (!data.smallHand) {
                let totemJson = v.bedrockSrc.packs.attachables['totem.json'];
                const totem = JSON.parse(totemJson);
                totem['minecraft:attachable'].description.geometry = totemGeometry(data);
                // 覆盖 geometry 会清掉 held_item 短名映射，baby 模式下重新注入（幂等）
                if (isBaby) totemJson = injectHeldItemAttachable(JSON.stringify(totem));
                else totemJson = JSON.stringify(totem);
                subpacks[key]['attachables'] = {
                    'totem.json': totemJson
                };
            }
        });
        return new ObjectToZip({
            ...v.bedrockSrc.packs,
            models: { entity: { ...v.bedrockSrc.model } },
            'pack_icon.png': [skinData[keys[0]].texture],
            subpacks
        }).generateAsync();
    }).then((blob) => {
        // application/octet-stream 让浏览器保留 .mcpack 扩展名
        const filename = `${packname}.mcpack`;
        saveBlob(new Blob([blob], { type: 'application/octet-stream' }), filename);
        if (isAndroidWebView()) notifyWebViewFileName(filename);
    }).catch((error) => {
        // WebView 里看不到控制台，失败必须给出可见提示，避免“点了没反应”
        console.error(error);
        toast(t('exportFailed'));
    });
    });
};

['download', 'downloadBottom'].forEach((id) => {
    const button = $(id);
    if (button) button.addEventListener('click', buildPack);
});
