/**
 * 导出 .mcpack 材质包
 * 从 app.js 拆出：依赖 skin-state.js、skin-texture.js。
 */
'use strict';

/** Android WebView（系统 WebView / 应用内浏览器）UA 带 "; wv)" */
const isAndroidWebView = () => /;\s*wv\)/i.test(navigator.userAgent);

/** WebView 下载会丢掉文件名（宿主 App 只能按 MIME 猜成 .bin），提示用户手动改名 */
const notifyWebViewFileName = (filename) => {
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
const saveBlob = (blob, filename) => {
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
const MODEL_STYLES = {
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

const currentModelStyle = () => MODEL_STYLES[skinOptions.modelStyle] || MODEL_STYLES.standard;

/**
 * 皮肤对应的图腾几何 identifier
 * standard：按手臂类型选择 asa_slim_* / asa_small_*
 * baby/chibi：所有皮肤共用同一个幼年几何
 * @param {Object} data 皮肤条目
 * @returns {{totem_left: string, totem_right: string}}
 */
const totemGeometry = (data) => {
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

const buildPack = () => {
    const keys = Object.keys(skinData);
    if (keys.length === 0) { toast(t('uploadFirst')); return; }

    const packname = skinOptions.packname === 'Pack name...'
        ? `${skinData[keys[0]].name}${t('defaultPackSuffix')}`
        : skinOptions.packname;

    const uuid = "$$$$$$$$-$$$$-$$$$-$$$$-$$$$$$$$$$$$".replace(/\$/g, () => Math.floor(Math.random() * 16).toString(16));

    const subpacks = {};
    keys.forEach((key) => {
        const data = skinData[key];
        subpacks[key] = {
            'totem.png': [data.data.split(',')[1]],
            'texts': { 'en_US.lang': `item.totem.name=${data.name}` },
            'textures': { items: { 'totem.png': [data.texture] } }
        };
    });

    // multiFetch 的第二个参数是路径基准；本页位于仓库根目录，用 '.' 即可。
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
                    return JSON.stringify(data);
                },
                animations,
                attachables: {
                    'totem.json': async (v) => JSON.stringify(await v.json())
                },
                render_controllers: {
                    'totem.render_controllers.json': async (v) => JSON.stringify(await v.json())
                }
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
            description.scripts.animate = [
                { friendswine_fp: 'c.is_first_person' },
                { friendswine: '!c.is_first_person' }
            ];
        }
        v.bedrockSrc.packs.attachables['totem.json'] = JSON.stringify(rootTotem);

        keys.forEach((key) => {
            const data = skinData[key];
            if (!data.smallHand) {
                const totem = JSON.parse(v.bedrockSrc.packs.attachables['totem.json']);
                totem['minecraft:attachable'].description.geometry = totemGeometry(data);
                subpacks[key]['attachables'] = {
                    'totem.json': JSON.stringify(totem)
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
};

['download', 'downloadBottom'].forEach((id) => {
    const button = $(id);
    if (button) button.addEventListener('click', buildPack);
});
