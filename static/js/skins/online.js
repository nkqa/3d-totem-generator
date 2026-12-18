import { $, toast } from '../core/state.js';
import { ensurePngDataUrl } from '../texture/skin-texture.js';
import { onSkinImported } from './import.js';
import { t, ready as languageReady, onLanguageChange } from '../../../src/i18n/i18n.js';

/**
 * 在线获取皮肤：官方服务（Java 版 MineTools / 基岩版 GeyserMC）与皮肤站
 * 皮肤站取自 mc-skin-wallpapers-creator 的获取方式：Blessing Skin 系站点统一走
 * CustomSkinLoader 兼容接口（/csl/<玩家名>.json → /textures/<哈希>）。
 */
'use strict';

export const editionSelect = $('getSkinEdition'),
    editionWrap = $('getSkinEditionWrap'),
    siteSelect = $('getSkinSite'),
    customSiteWrap = $('getSkinCustomWrap'),
    customSiteInput = $('getSkinCustomSite'),
    userInput = $('getSkinName'),
    fetchButton = $('getSkinButton'),
    fetchText = fetchButton ? fetchButton.querySelector('a') : null;
export let isBedrock = false;
// 来源以下拉框的 change 事件为准：只读取 value 在某些浏览器/缓存旧脚本的情况下
// 可能与界面显示不一致，导致明明选了皮肤站却仍去请求正版接口。
export let currentSite = 'official';

// 内置 Blessing Skin 系皮肤站；自定义皮肤站直接填完整站点地址（可带部署子路径）。
export const SKIN_SITES = { littleskin: 'https://littleskin.cn', neko: 'https://skin.mcneko.com', mcskin: 'https://mcskin.com.cn' };
export const CUSTOM_SITE_KEY = 'customSkinSite';
export const REQUEST_TIMEOUT = 20000;

/** 把用户填写的地址规范化为 origin + 子路径 */
export const normalizeSkinSite = (value) => {
    const raw = String(value || '').trim();
    if (!raw) return '';
    let url;
    try { url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`); } catch { return ''; }
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return '';
    return `${url.origin}${url.pathname.replace(/\/+$/, '')}`;
};

/**
 * 带超时的 fetch
 * AbortSignal.timeout / any 在旧浏览器缺失，这里手动合成超时。
 */
export const fetchWithTimeout = async (url) => {
    // Safari 12.0 等旧内核没有 AbortController：退化为不带超时的普通请求
    if (typeof AbortController !== 'function') return fetch(url, { credentials: 'omit' });
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);
    try {
        return await fetch(url, { signal: controller.signal, credentials: 'omit' });
    } finally {
        clearTimeout(timer);
    }
};

/** 统一网络错误提示：超时与跨域/断网区分开 */
export const requestError = (error, site) => {
    if (error && error.name === 'AbortError') return new Error(t('requestTimeout'));
    return new Error(site ? t('siteUnreachable', { site }) : t('networkFailed'));
};

/** 下载皮肤图片字节（格式不限，后续统一转 PNG） */
export const fetchSkinPng = async (url, site) => {
    let response;
    try { response = await fetchWithTimeout(url); }
    catch (error) { throw requestError(error, site); }
    if (!response.ok) throw new Error(t('imageDownloadFailed', { status: response.status }));
    return new Uint8Array(await response.arrayBuffer());
};

// Java 版：MineTools 查 UUID → 官方纹理地址
export const fetchJavaSkin = async (name) => {
    let uuidResponse;
    try { uuidResponse = await fetchWithTimeout(`https://api.minetools.eu/uuid/${encodeURIComponent(name)}`); }
    catch (error) { throw requestError(error); }
    if (!uuidResponse.ok) throw new Error(t('uuidServiceUnavailable'));
    const uuidInfo = await uuidResponse.json();
    if (!uuidInfo.id || uuidInfo.status === 'ERR' || !/^[a-fA-F0-9]{32}$/.test(uuidInfo.id)) {
        throw new Error(t('userNotFound', { name }));
    }

    let profileResponse;
    try { profileResponse = await fetchWithTimeout(`https://api.minetools.eu/profile/${uuidInfo.id}`); }
    catch (error) { throw requestError(error); }
    if (!profileResponse.ok) throw new Error(t('profileUnavailable'));
    const profile = await profileResponse.json();
    const decoded = profile && profile.decoded;
    const textures = decoded && decoded.textures;
    const textureUrl = textures && textures.SKIN ? textures.SKIN.url : undefined;
    if (!textureUrl) throw new Error(t('noJavaSkin', { name }));
    return fetchSkinPng(textureUrl.replace(/^http:\/\//, 'https://'));
};

// 基岩版：GeyserMC 查 xuid → 取转换后的皮肤纹理
export const fetchBedrockSkin = async (name) => {
    let xuidResponse;
    try { xuidResponse = await fetchWithTimeout(`https://api.geysermc.org/v2/xbox/xuid/${encodeURIComponent(name)}`); }
    catch (error) { throw requestError(error); }
    if (xuidResponse.status === 503) throw new Error(t('bedrockServiceUnavailable'));
    if (!xuidResponse.ok) throw new Error(t('bedrockPlayerNotFound', { name }));
    const { xuid } = await xuidResponse.json().catch(() => ({}));
    if (!xuid) throw new Error(t('bedrockPlayerNotFound', { name }));

    let skinResponse;
    try { skinResponse = await fetchWithTimeout(`https://api.geysermc.org/v2/skin/${xuid}`); }
    catch (error) { throw requestError(error); }
    if (!skinResponse.ok) throw new Error(t('profileUnavailable'));
    const skin = await skinResponse.json();
    if (!/^[a-fA-F0-9]{32,64}$/.test(skin.texture_id || '')) {
        throw new Error(t('noBedrockSkin', { name }));
    }
    return fetchSkinPng(`https://textures.minecraft.net/texture/${skin.texture_id}`);
};

// 皮肤站：读 CustomSkinLoader 兼容接口（/csl/<玩家名>.json），
// 响应里的皮肤哈希再按 /textures/<哈希> 取图；也兼容直接给纹理 URL 的站点。
export const fetchSiteSkin = async (name, site) => {
    const siteBase = site === 'custom' ? normalizeSkinSite(customSiteInput ? customSiteInput.value : '') : SKIN_SITES[site];
    if (!siteBase) throw new Error(t('invalidSiteUrl'));
    // 皮肤站用户名规则与正版不同（可能含中文），只挡住空值、超长与控制字符
    if (!name || name.length > 64 || /[\u0000-\u001f]/.test(name)) throw new Error(t('invalidSiteName'));

    let response;
    try { response = await fetchWithTimeout(`${siteBase}/csl/${encodeURIComponent(name)}.json`); }
    catch (error) { throw requestError(error, siteBase); }
    if (response.status === 204) throw new Error(t('siteNoSkin', { site: siteBase, name }));
    if (!response.ok) throw new Error(t('siteHttpError', { status: response.status }));
    const profile = await response.json().catch(() => undefined);
    const profiles = profile || {};
    const skins = profiles.skins;
    const skinTextures = profiles.textures;
    const hash = skins ? (skins.default || skins.slim) : undefined;
    const direct = skinTextures && skinTextures.SKIN ? skinTextures.SKIN.url : undefined;

    let texture;
    if (typeof direct === 'string' && /^https?:\/\//i.test(direct)) texture = direct;
    else if (typeof hash === 'string' && /^https?:\/\//i.test(hash)) texture = hash;
    else if (typeof hash === 'string' && /^[a-fA-F0-9]{32,128}$/.test(hash)) texture = `${siteBase}/textures/${hash}`;
    else throw new Error(t('siteNoAvailableSkin', { name, site: siteBase }));
    return fetchSkinPng(texture.replace(/^http:\/\//i, 'https://'), siteBase);
};

/** 通用图片尺寸校验与转 PNG：浏览器解码后按 IHDR 判断，非正方形或无法解码都拒绝 */
export const prepareSkinImage = async (data) => {
    const dataUrl = await toDataURL(data);
    let pngDataUrl;
    try { pngDataUrl = await ensurePngDataUrl(dataUrl); }
    catch (error) { throw new Error(t('imageDecodeFailed', { name: 'skin' })); }
    const bytes = await (await fetch(pngDataUrl)).arrayBuffer();
    const view = new DataView(bytes);
    const width = view.getUint32(16), height = view.getUint32(20);
    if (width !== height) throw new Error(t('unsupportedSize', { name: 'skin' }));
    return pngDataUrl;
};

/** Uint8Array → dataURL */
export const toDataURL = (data) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(new Blob([data], { type: 'image/png' }));
});

/** 皮肤站来源固定走 Java 版，版本下拉隐藏 */
export const syncSite = () => {
    const official = currentSite === 'official';
    if (editionWrap) editionWrap.style.display = official ? '' : 'none';
    // 皮肤站只提供 Java 版皮肤；切回官方时按版本下拉恢复状态
    isBedrock = official && editionSelect ? editionSelect.value === 'bedrock' : false;
    if (customSiteWrap) customSiteWrap.style.display = currentSite === 'custom' ? '' : 'none';
    if (userInput) {
        userInput.placeholder = official
            ? (isBedrock ? t('playerBedrockPlaceholder') : t('playerPlaceholder'))
            : t('playerSitePlaceholder');
    }
};

/** 拉取皮肤并送入导入链 */
export const getSkin = async () => {
    // NFKC 规范化：全角字母/数字自动转半角
    const name = userInput.value.trim().normalize('NFKC');
    // 双向兜底：DOM 值为非正版时优先用它，否则用 change 事件记录下来的来源
    const domSite = siteSelect ? siteSelect.value : '';
    const site = domSite && domSite !== 'official' ? domSite : currentSite;
    const isSite = site !== 'official';
    if (!name) { toast(t('enterName', { edition: isSite ? t('nameSite') : (isBedrock ? t('nameBedrock') : t('nameJava')) })); return; }
    fetchButton.disabled = true;
    fetchButton.loading = true;
    if (fetchText) fetchText.textContent = t('gettingSkin');
    try {
        // 自定义皮肤站地址记到本机，下次打开自动回填
        if (site === 'custom' && customSiteInput) {
            customSiteInput.value = customSiteInput.value.trim();
            if (customSiteInput.value) { try { localStorage.setItem(CUSTOM_SITE_KEY, customSiteInput.value); } catch { } }
        }
        const data = isSite
            ? await fetchSiteSkin(name, site)
            : (isBedrock ? await fetchBedrockSkin(name) : await fetchJavaSkin(name));
        onSkinImported(await prepareSkinImage(data), `${name}.png`);
    } catch (error) {
        toast(error.message || t('getSkinFailed'));
    } finally {
        fetchButton.loading = false;
        fetchButton.disabled = false;
        if (fetchText) fetchText.textContent = t('getSkin');
    }
};

if (fetchButton) fetchButton.addEventListener('click', getSkin);
if (userInput) userInput.addEventListener('keydown', (event) => { if (event.key === 'Enter') getSkin(); });
if (customSiteInput) {
    try { customSiteInput.value = localStorage.getItem(CUSTOM_SITE_KEY) || ''; } catch { }
    customSiteInput.addEventListener('keydown', (event) => { if (event.key === 'Enter') getSkin(); });
}
if (editionSelect) editionSelect.addEventListener('change', () => {
    isBedrock = editionSelect.value === 'bedrock';
    userInput.placeholder = isBedrock ? t('playerBedrockPlaceholder') : t('playerPlaceholder');
});
if (siteSelect) {
    siteSelect.addEventListener('change', () => {
        currentSite = siteSelect.value || 'official';
        syncSite();
    });
    // 浏览器可能恢复上次的下拉值，初始化时同步一次
    currentSite = siteSelect.value || 'official';
}
// 先按当前状态同步界面；词典异步加载完成后再同步一次占位文案，切语言时同样刷新
syncSite();
languageReady.then(syncSite);
onLanguageChange(syncSite);
