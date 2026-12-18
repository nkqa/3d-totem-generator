import { applyModelStyle } from '../ui/misc.js';
import { importPackFile } from '../skins/import.js';
import { skinOptions } from '../core/state.js';

/**
 * .brarchive 只读解码：Bedrock pack optimization 生成的未压缩文本归档。
 * 依赖：JSZip（传入的 zip 对象）。
 */
'use strict';

export const BRARCHIVE_MAGIC = [0x7d, 0x27, 0x25, 0xb1, 0xa0, 0x52, 0x70, 0x26];

/**
 * 解码一个 brarchive 文件。
 * @param {Uint8Array} bytes 文件内容
 * @returns {Object<string, Uint8Array>} 条目名 → 内容
 */
export const decodeBrarchive = (bytes) => {
    if (!bytes || bytes.length < 16) throw new Error('brarchive too short');
    for (let i = 0; i < BRARCHIVE_MAGIC.length; i++) {
        if (bytes[i] !== BRARCHIVE_MAGIC[i]) throw new Error('bad brarchive magic');
    }
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const count = view.getUint32(8, true);
    const version = view.getUint32(12, true);
    if (version !== 1) throw new Error('unsupported brarchive version: ' + version);
    const entryTableSize = 16 + count * 256;
    if (entryTableSize > bytes.length) throw new Error('bad brarchive entry count');
    const result = {};
    for (let i = 0; i < count; i++) {
        const base = 16 + i * 256;
        const nameLength = bytes[base];
        if (nameLength === 0 || nameLength > 247) throw new Error('bad brarchive entry name');
        let name = '';
        for (let j = 0; j < nameLength; j++) name += String.fromCharCode(bytes[base + 1 + j]);
        const offset = view.getUint32(base + 248, true);
        const length = view.getUint32(base + 252, true);
        const start = entryTableSize + offset;
        if (offset < 0 || length < 0 || start + length > bytes.length) throw new Error('bad brarchive entry range: ' + name);
        result[name] = bytes.subarray(start, start + length);
    }
    return result;
};

/**
 * 把 importPackFile 可识别的 brarchive 虚拟文件写入 zip 对象。
 * @param {JSZip} zip 原始资源包
 * @returns {Promise<number>} 解码出的条目数
 */
export const expandBrarchives = async (zip) => {
    const archives = Object.keys(zip.files).filter((name) => /^__brarchive\/.*\.brarchive$/i.test(name) && !zip.files[name].dir);
    if (archives.length === 0) return 0;
    const folderMap = {
        'animation_controllers.brarchive': 'animation_controllers',
        'animations.brarchive': 'animations',
        'attachables.brarchive': 'attachables',
        'models/entity.brarchive': 'models/entity',
        'render_controllers.brarchive': 'render_controllers',
        'texts.brarchive': 'texts'
    };
    let decoded = 0;
    for (const archivePath of archives) {
        const fileName = archivePath.replace('__brarchive/', '');
        const folder = folderMap[fileName];
        if (!folder) continue;
        const bytes = await zip.file(archivePath).async('uint8array');
        const entries = decodeBrarchive(bytes);
        const dataDecoder = new TextDecoder('utf-8');
        Object.keys(entries).forEach((name) => {
            const virtualPath = folder + '/' + name;
            zip.file(virtualPath, dataDecoder.decode(entries[name]).replace(/\0+$/, ''));
        });
        decoded += Object.keys(entries).length;
    }
    return decoded;
};

/** 读取 zip 里的 JSON 虚拟文件；失败时返回 null */
export const readZipJson = async (zip, path) => {
    const file = zip.file(path);
    if (!file) return null;
    try {
        return JSON.parse(await file.async('string'));
    }
    catch (error) { return null; }
};

/**
 * 判断是否为 3D 水桶图腾包（attachable 使用 geometry.ancxliy.*）。
 * @param {JSZip} zip 已展开 brarchive 的资源包
 * @returns {Promise<boolean>}
 */
export const isBucketTotemPack = async (zip) => {
    const files = Object.keys(zip.files).filter((path) => /^attachables\/.*\.json$/i.test(path) && !zip.files[path].dir);
    for (const path of files) {
        const json = await readZipJson(zip, path);
        const description = json && json['minecraft:attachable'] && json['minecraft:attachable'].description;
        if (!description || description.identifier !== 'minecraft:totem_of_undying') continue;
        const geometries = description.geometry || {};
        const textures = description.textures || {};
        const hasBucketGeometry = Object.keys(geometries).some((key) => String(geometries[key]).indexOf('geometry.ancxliy.') === 0);
        const hasSkinTextures = /totem \[ Skin Player \] By Ancxliy/.test(JSON.stringify(textures));
        if (hasBucketGeometry && hasSkinTextures) return true;
    }
    return false;
};

/**
 * 内置 3D 水桶图腾模板：页面启动时自动加载，用户无需手动导入原 mcpack。
 * 原包已离线把 brarchive 转成普通 JSON，并把 alex.png / steve.png 合并为 skin.png。
 */
export const BUCKET_PACK_BASE = './bedrockSrc/water-bucket-totem/source/';
export const BUCKET_PACK_FILES = [
    'manifest.json',
    'pack_icon.png',
    'textures/entity/bucket.png',
    'textures/entity/flowers.png',
    'textures/entity/totem [ Skin Player ] By Ancxliy/skin.png',
    'attachables/Ancxliy1.json',
    'animations/Ancxliy0.json',
    'animations/Ancxliy1.json',
    'animation_controllers/Ancxliy1.json',
    'models/entity/Ancxliy.json',
    'models/entity/Ancxliy1.json',
    'models/entity/Ancxliy2.json',
    'models/entity/Ancxliy3.json',
    'models/entity/Ancxliy4.json',
    'models/entity/Ancxliy5.json',
    'render_controllers/Ancxliy0.json',
    'texts/en_US.lang',
    'texts/languages.json'
];

export const loadBuiltinBucketPack = async () => {
    const zip = new JSZip();
    await Promise.all(BUCKET_PACK_FILES.map(async (path) => {
        const url = BUCKET_PACK_BASE + path.split('/').map(encodeURIComponent).join('/') + '?v=1';
        const response = await fetch(url);
        if (!response.ok) throw new Error('无法加载内置水桶图腾资源：' + path);
        zip.file(path, await response.arrayBuffer());
    }));
    return zip;
};

export const startBuiltinBucketPack = () => {
    loadBuiltinBucketPack().then((zip) => {
        skinOptions.bucketPack = true;
        skinOptions.bucketPackSource = zip;
        const refresh = () => {
            if (typeof applyModelStyle === 'function') applyModelStyle(skinOptions.modelStyle);
        };
        refresh();
    }).catch((error) => {
        console.warn('内置水桶图腾资源加载失败', error);
    });
};
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startBuiltinBucketPack);
else startBuiltinBucketPack();
