import { $, randomSkinID, skinData, skinOptions, toast } from '../core/state.js';
import { addSkin, updateSkinCounter } from './list.js';
import { applyModelPose, applyModelStyle, packNameInput } from '../ui/misc.js';
import { buildTotemTexture, detectSmallHand, ensurePngDataUrl, normalizeSkinImageData } from '../texture/skin-texture.js';
import { expandBrarchives, isBucketTotemPack } from '../pack/brarchive.js';
import { t } from '../../../src/i18n/i18n.js';

/**
 * 皮肤导入：PNG 皮肤展开图 / .mcpack / .zip 皮肤包
 * 从 app.js 拆出：依赖 skin-state.js、skin-texture.js、skin-list.js。
 */
'use strict';

/**
 * 导入皮肤展开图（任意浏览器可解码的图片格式，内部统一转 PNG）
 * @param {string} data 皮肤 dataURL
 * @param {string} name 文件名
 */
export const importPngSkin = async (data, name) => {
    let pngData;
    try { pngData = await ensurePngDataUrl(data); }
    catch (error) { toast(t('imageDecodeFailed', { name })); return; }
    ImageHandle.getImageData(pngData, async (imageData, size) => {
        if (size.width !== size.height) {
            toast(t('sizeUnsupported', { name }));
            return;
        }
        const normalized = normalizeSkinImageData(imageData, size.width);
        const skinImageData = normalized.data;
        const isSize64 = normalized.size === 64;

        const isSmallHand = detectSmallHand(skinImageData, normalized.size);
        const texture = await buildTotemTexture(skinImageData, isSize64, isSmallHand);
        const skinID = randomSkinID();
        addSkin(pngData, texture, name.replace(/\.[^/.]+$/g, ''), isSmallHand, isSize64, skinID);
        skinData[skinID].rawImageData = skinImageData;
        skinData[skinID].rawImageSize = normalized.size;
    });
};

/**
 * 导入 .mcpack / .zip 皮肤包
 * @param {string} data 皮肤包 dataURL
 * @param {string} name 文件名
 */
export const importPackFile = async (data, name) => {
    try {
        const blob = await fetch(data).then(res => res.blob());
        const zip = await new JSZip().loadAsync(blob);
        const manifest = JSON.parse(await zip.file('manifest.json').async('string'));
        if (typeof expandBrarchives === 'function') {
            try { await expandBrarchives(zip); }
            catch (error) { console.warn('brarchive expand failed', error); }
        }
        let importedBucketPack = false;
        try { importedBucketPack = await isBucketTotemPack(zip); }
        catch (error) { importedBucketPack = false; }

        if (!(manifest.header.version[0] >= 2)) {
            toast(t('packVersionUnsupported'));
            return;
        }
        // 清空旧列表（与原版一致）
        Object.keys(skinData).forEach(key => delete skinData[key]);
        $('skin-items-container').innerHTML = '';
        skinOptions.packname = manifest.header.name;
        const packNameInput = $('packName');
        if (packNameInput) packNameInput.value = skinOptions.packname;

        for (const skin of (importedBucketPack ? [] : (manifest.subpacks || []))) {
            const { name: subName, folder_name } = skin,
                skinFolder = zip.folder('subpacks').folder(folder_name),
                skinBlob = await skinFolder.file('totem.png').async('blob'),
                textureBlob = await skinFolder.folder('textures').folder('items').file('totem.png').async('blob');

            // 皮肤包里的展开图也可能是任意图片格式，统一转 PNG 后再做贴图裁切
            const rawSkinDataURL = await new Promise((resolve) => {
                const reader = new FileReader();
                reader.onload = (e) => resolve(e.target.result);
                reader.readAsDataURL(skinBlob);
            });
            let skinDataURL;
            try { skinDataURL = await ensurePngDataUrl(rawSkinDataURL); }
            catch (error) { toast(t('imageDecodeFailed', { name: subName })); continue; }
            const normalizedSkin = await new Promise((resolve) => {
                ImageHandle.getImageData(skinDataURL, (pixels, originalSize) => {
                    resolve(originalSize.width === originalSize.height
                        ? normalizeSkinImageData(pixels, originalSize.width)
                        : null);
                });
            });
            if (!normalizedSkin) {
                toast(t('sizeUnsupported', { name: subName }));
                continue;
            }
            // 皮肤包里的展开图保持原样导出（Minecraft 只要求正方形），贴图无法重新裁切
            const skinURL = skinDataURL;
            const isSize64 = normalizedSkin.size === 64;

            const rawTextureURL = await new Promise((resolve) => {
                const reader = new FileReader();
                reader.onload = (e) => resolve(e.target.result);
                reader.readAsDataURL(textureBlob);
            });
            let textureURL;
            try { textureURL = await ensurePngDataUrl(rawTextureURL); }
            catch (error) { toast(t('imageDecodeFailed', { name: subName })); continue; }

            // 从 subpack 的覆盖文件还原手臂类型：
            // attachable 的 geometry 能看出手臂类型（无覆盖＝细手臂默认）
            const attachablesFolder = skinFolder.folder('attachables');
            const attachableFile = attachablesFolder ? attachablesFolder.file('totem.json') : null;

            let isSmallHand = true;
            if (attachableFile) {
                const attachable = JSON.parse(await attachableFile.async('string'));
                const identifier = ((attachable['minecraft:attachable'] || {}).description || {}).geometry
                    ? attachable['minecraft:attachable'].description.geometry.totem_left
                    : '';
                isSmallHand = String(identifier).indexOf('_slim_') !== -1;
            }

            const skinID = randomSkinID();
            addSkin(skinURL, textureURL.split(',')[1], subName, isSmallHand, isSize64, skinID);
            // 导入的皮肤包不含原始展开图像素，禁用重建（切手臂时保留原贴图）
            skinData[skinID].rawImageData = null;
            skinData[skinID].rawImageSize = normalizedSkin.size;
        }

        // 从根 attachable 还原模型风格：asa_baby_* / asa_chibi_* / asa_slim_*|asa_small_*
        // 外部 3D 水桶图腾包（brarchive）没有根 attachable，按包标识切换到幼年 + 在桶里。
        let importedStyle = null;
        let importedPose = null;
        const rootAttachableFile = zip.folder('attachables') ? zip.folder('attachables').file('totem.json') : null;
        if (rootAttachableFile) {
            try {
                const rootAttachable = JSON.parse(await rootAttachableFile.async('string'));
                const geometry = ((rootAttachable['minecraft:attachable'] || {}).description || {}).geometry || {};
                const identifier = String(geometry.totem_left || geometry.totem_right || '');
                if (identifier.indexOf('geometry.asa_baby') === 0) importedStyle = 'baby';
                else if (identifier.indexOf('geometry.asa_chibi') === 0) importedStyle = 'chibi';
                else if (identifier.indexOf('geometry.asa_') === 0) importedStyle = 'standard';
                if (identifier.indexOf('_sit_totem_') !== -1) importedPose = 'sitting';
                else if (identifier.indexOf('_friendswine_totem_') !== -1) importedPose = 'friendswine';
                else if (identifier.indexOf('_totem_') !== -1) importedPose = 'standing';
            } catch (error) {
                // 外部包或旧包没有可读的根 attachable，保持当前风格
            }
        }
        if (importedStyle && typeof applyModelStyle === 'function') applyModelStyle(importedStyle);
        if (importedPose && typeof applyModelPose === 'function') applyModelPose(importedPose);
        // 水桶包：优先按 subpack 取每张皮肤的实体贴图与物品栏图标；
        // 原优化包没有 subpacks，退回根目录贴图。
        const bucketDir = 'textures/entity/totem [ Skin Player ] By Ancxliy/';
        const skinEntries = [];
        if (importedBucketPack) {
            const sources = [];
            const findSkinFile = (prefix) => Object.keys(zip.files).find(
                (path) => !zip.files[path].dir && path.indexOf(prefix + bucketDir) === 0 && /\.png$/i.test(path)
            );
            (manifest.subpacks || []).forEach((sub) => {
                const prefix = `subpacks/${sub.folder_name}/`;
                const skinPath = findSkinFile(prefix);
                if (skinPath) sources.push({ name: sub.name || sub.folder_name, skinPath, prefix });
            });
            if (!sources.length) {
                Object.keys(zip.files)
                    .filter((path) => !zip.files[path].dir && path.indexOf(bucketDir) === 0 && /\.png$/i.test(path))
                    .forEach((path) => sources.push({
                        name: path.split('/').pop().replace(/\.png$/i, ''),
                        skinPath: path,
                        prefix: ''
                    }));
            }
            for (const source of sources) {
                const blob = await zip.file(source.skinPath).async('blob');
                const dataUrl = await new Promise((resolve) => {
                    const reader = new FileReader();
                    reader.onload = (event) => resolve(event.target.result);
                    reader.readAsDataURL(blob);
                });
                let pngDataUrl;
                try { pngDataUrl = await ensurePngDataUrl(dataUrl); }
                catch (error) { toast(t('imageDecodeFailed', { name: source.name })); continue; }
                const normalized = await new Promise((resolve) => {
                    ImageHandle.getImageData(pngDataUrl, (pixels, originalSize) => resolve(
                        originalSize.width === originalSize.height
                            ? normalizeSkinImageData(pixels, originalSize.width)
                            : null
                    ));
                });
                if (!normalized) continue;
                // 细手臂判断：subpack 覆盖的 attachable 会把 v.psjlus 置 1
                const attachablePath = Object.keys(zip.files).find(
                    (path) => !zip.files[path].dir && path.indexOf(source.prefix + 'attachables/') === 0 && /\.json$/i.test(path)
                );
                let isSmallHand = detectSmallHand(normalized.data, normalized.size);
                if (attachablePath) {
                    const text = await zip.file(attachablePath).async('string');
                    if (/v\.psjlus\s*=\s*1/.test(text)) isSmallHand = true;
                    else if (/v\.psjlus\s*=\s*0/.test(text)) isSmallHand = false;
                }
                // 物品栏图标：导出包自带 textures/items/totem.png，没有就现场生成
                let texture = null;
                const iconFile = zip.file(source.prefix + 'textures/items/totem.png');
                if (iconFile) {
                    try {
                        const iconBlob = await iconFile.async('blob');
                        const iconDataUrl = await new Promise((resolve) => {
                            const reader = new FileReader();
                            reader.onload = (event) => resolve(event.target.result);
                            reader.readAsDataURL(iconBlob);
                        });
                        texture = (await ensurePngDataUrl(iconDataUrl)).split(',')[1];
                    } catch (error) { texture = null; }
                }
                if (!texture) texture = await buildTotemTexture(normalized.data, normalized.size === 64, isSmallHand);
                const skinID = randomSkinID();
                addSkin(pngDataUrl, texture, source.name, isSmallHand, normalized.size === 64, skinID);
                // 保存导入包里的原始玩家皮肤贴图，导出水桶包时直接写回
                skinData[skinID].bucketTexture = pngDataUrl;
                skinData[skinID].rawImageData = normalized.data;
                skinData[skinID].rawImageSize = normalized.size;
                skinEntries.push(skinID);
            }
        }
        if (importedBucketPack) {
            skinOptions.bucketPack = true;
            skinOptions.bucketPackSource = zip;
        }
        if (skinEntries.length && typeof applyModelStyle === 'function') applyModelStyle('baby');
        if (skinEntries.length && typeof applyModelPose === 'function') applyModelPose('in-bucket');
        updateSkinCounter();
    } catch (error) {
        toast(t('packImportFailed', { reason: error.message || error }));
    }
};

/** 按扩展名分发导入入口：图片格式交给浏览器解码并统一转 PNG，皮肤包单独处理 */
export const onSkinImported = (data, name) => {
    const fTyp = (name.match(/\.[^/.]+$/g) || [''])[0].toLowerCase();
    if (['.mcpack', '.zip'].includes(fTyp)) importPackFile(data, name);
    else importPngSkin(data, name);
};

// 整页拖放导入（ImportFile.setup 对非 input 元素只绑 drop 事件）
ImportFile.setup(
    document.body,
    onSkinImported,
    undefined,
    false,
    false,
    80,
    () => { $('drop-file-here').style.display = 'block'; },
    () => { $('drop-file-here').style.display = 'none'; }
);

// 按钮触发文件选择
// 注意：ImportFile.setup 只对原生 <input type="file"> 生效（内部读 element.type === 'file'），
// 挂在 mdui-button 上只会绑拖放而不会弹出系统选择框，因此必须放一个隐藏 input，
// 并让按钮点击时转发给 input.click()。
export const importButton = $('importImage');
if (importButton) {
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.id = 'skinFileInput';
    fileInput.multiple = true;
    fileInput.accept = 'image/*,.mcpack,.zip';
    fileInput.style.display = 'none';
    document.body.appendChild(fileInput);
    ImportFile.setup(fileInput, onSkinImported, undefined, false, true, 80);
    importButton.addEventListener('click', () => fileInput.click());
}
