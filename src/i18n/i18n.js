/**
 * 多语言支持（ES module 版）
 * 语言集合与词典结构对齐 mc-skin-wallpapers-creator/static/js/i18n：
 * 每种语言一份扁平 JSON 词典，t(key, params) 取文案，data-i18n* 绑定静态文本，
 * 切语言时统一刷新并通过 Cookie 记住选择。
 * 词典 JSON 仍放在 src/i18n/（nginx 的 $mc_lang_dict 指向这里，路径不能动）。
 */
import { toSimplified } from './simplified.js';
import { toast } from '../../static/js/core/state.js';

    const DICTIONARY_BASE = new URL('./', import.meta.url);

    // 语言代码 → BCP 47（写进 <html lang>，也用于字体回退）
    const locales = {
        zh_hans: 'zh-CN',
        zh_meme: 'zh-CN',
        zh_hant: 'zh-TW',
        yue: 'yue-Hant-HK',
        lzh: 'lzh-Hant',
        lzh_hans: 'lzh-Hans',
        ja: 'ja-JP',
        ko: 'ko-KR',
        en_us: 'en-US',
        ru: 'ru-RU',
        id: 'id-ID',
        de: 'de-DE'
    };
    // 简体文言不单独维护词典：加载时把 lzh 词典逐字转换成简体
    const derivedLanguages = { lzh_hans: 'lzh' };
    // 同一域名（host）下的工具共用一份语言记录：Path=/ 且不带 Domain（host-only），
    // 当前主机名所有路径都能读取，不同子域之间互不干扰。
    const LANGUAGE_COOKIE = 'mcnekoLanguage';
    const LANGUAGE_COOKIE_SECONDS = 60 * 60 * 24 * 365;
    // 迁移用：兼容各工具历史上各自的 Cookie 名，老用户保留此前选过的语言。
    const LEGACY_LANGUAGE_COOKIES = ['wallpaperLanguage', 'achievementLanguage', 'langKeyLanguage', 'skinpackLanguage'];
    // 切换语言时借 localStorage 的 storage 事件即时广播给同源其它标签页；
    // 页面重新可见/获焦时再重读共享 Cookie 兜底（Cookie 本身没有变更事件）。
    // Chrome 85 / Firefox 79 / Safari 14.1 均支持。
    const LANGUAGE_SYNC_KEY = 'mcnekoLanguageSync';
    let sharedLanguageBaseline = '';
    const LANGUAGE_LABELS = {
        zh_hans: '简体中文',
        zh_meme: '梗体中文',
        zh_hant: '繁體中文',
        yue: '粵語',
        lzh: '文言',
        lzh_hans: '简体文言',
        ja: '日本語',
        ko: '한국어',
        en_us: 'English (US)',
        ru: 'Русский',
        id: 'Bahasa Indonesia',
        de: 'Deutsch'
    };

    let language = 'zh_hans';
    let loading = 0;
    // 词典全部加载失败时（例如直接以 file:// 打开被 CORS 拦截）保留 HTML 里的中文原文，
    // 不能把整页文案替换成词条键名。
    let dictionaryLoaded = false;
    const dictionaries = new Map();
    const bindings = new WeakMap();
    const targets = new Set();
    const languageListeners = new Set();
    // WeakRef 要 Chromium 84+：旧内核退回强引用，只多遍历一些离屏节点
    const Ref = typeof WeakRef === 'function' ? WeakRef : class { constructor(value) { this.value = value; } deref() { return this.value; } };
    const hasOwn = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

    const sourceLanguage = (code) => derivedLanguages[code] || code;
    const locale = () => locales[language];
    const currentLanguage = () => language;
    const isLanguage = (code) => hasOwn(locales, code);

    // ---------- 文言数字：展示层转汉字，计算与存储仍用阿拉伯数字 ----------
    const DIGITS = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
    const UNITS = ['', '十', '百', '千'];
    const GROUPS = ['', '萬', '億'];
    function hanGroup(value, leading) {
        const digits = [];
        while (value > 0) { digits.push(value % 10); value = Math.floor(value / 10); }
        const highest = digits.length - 1;
        let result = '', pending = false;
        for (let unit = highest; unit >= 0; unit--) {
            const digit = digits[unit];
            if (digit) {
                if (pending) { result += '〇'; pending = false; }
                const omitOne = leading && digit === 1 && unit === 1 && unit === highest;
                result += omitOne ? '十' : `${DIGITS[digit]}${UNITS[unit]}`;
            } else if (digits.slice(0, unit).some(d => d)) pending = true;
        }
        return result;
    }
    function hanNumber(value) {
        if (!Number.isFinite(value)) return String(value);
        const negative = value < 0;
        const integer = Math.floor(Math.abs(value));
        if (integer === 0) return `${negative ? '負' : ''}〇`;
        const sections = [];
        let rest = integer;
        while (rest > 0) { sections.push(rest % 10000); rest = Math.floor(rest / 10000); }
        let result = '', pending = false;
        for (let group = sections.length - 1; group >= 0; group--) {
            const section = sections[group];
            if (section) {
                const leading = !result;
                if (pending || (result && section < 1000)) { result += '〇'; pending = false; }
                result += hanGroup(section, leading) + GROUPS[group];
            } else if (result) pending = true;
        }
        return `${negative ? '負' : ''}${result}`;
    }
    function displayNumber(value) {
        if (language !== 'lzh' && language !== 'lzh_hans') return String(value);
        const text = String(value);
        if (!/^-?\d+(\.\d+)?$/.test(text)) return text;
        const result = hanNumber(Number(text));
        return language === 'lzh_hans' ? toSimplified(result) : result;
    }

    // ---------- 文案 ----------
    function t(key, params = {}) {
        // 缺键回退简体中文，再回退键名；缺参数保留 {name} 占位，任何情况都不抛错
        const current = dictionaries.get(language);
        let text = current ? current[key] : undefined;
        if (typeof text !== 'string') {
            const fallback = dictionaries.get('zh_hans');
            text = fallback ? fallback[key] : undefined;
        }
        if (typeof text !== 'string') text = key;
        return text.replace(/\{(\w+)\}/g, (match, name) => {
            if (!(name in params)) return match;
            const value = params[name];
            return typeof value === 'number' ? displayNumber(value) : String(value);
        });
    }

    function refreshHostSelect(element) {
        const select = element.closest ? element.closest('mdui-select') : null;
        if (select && typeof select.requestUpdate === 'function') select.requestUpdate();
    }

    function bind(element, property, value) {
        let properties = bindings.get(element);
        if (!properties) {
            bindings.set(element, properties = new Map());
            targets.add(new Ref(element));
        }
        properties.set(property, value);
        const text = value();
        if (property.startsWith('aria-')) element.setAttribute(property, text);
        else element[property] = text;
        // MDUI select 收起态文案在 Lit render() 里读取 menu-item 文本，需要刷新宿主
        refreshHostSelect(element);
        return text;
    }

    function refreshTranslations() {
        const selects = new Set();
        for (const target of targets) {
            const element = target.deref();
            if (!element) { targets.delete(target); continue; }
            for (const [property, value] of bindings.get(element)) {
                try { bind(element, property, value); } catch { /* 离屏节点取值失败时跳过 */ }
            }
            const select = element.closest ? element.closest('mdui-select') : null;
            if (select) selects.add(select);
        }
        for (const select of selects) {
            if (typeof select.requestUpdate === 'function') select.requestUpdate();
        }
    }

    // data-i18n / data-i18n-html / data-i18n-<property>
    const STATIC_PROPERTIES = ['aria-label', 'title', 'label', 'headline', 'placeholder', 'content'];
    function bindStaticText(root = document) {
        for (const element of root.querySelectorAll('[data-i18n]')) {
            bind(element, 'textContent', () => t(element.dataset.i18n));
        }
        for (const element of root.querySelectorAll('[data-i18n-html]')) {
            bind(element, 'innerHTML', () => t(element.dataset.i18nHtml));
        }
        for (const property of STATIC_PROPERTIES) {
            for (const element of root.querySelectorAll(`[data-i18n-${property}]`)) {
                bind(element, property, () => t(element.getAttribute(`data-i18n-${property}`)));
            }
        }
    }

    // ---------- 词典加载 ----------
    // 文案改动后递增，避免浏览器沿用旧词典缓存。
    const DICTIONARY_VERSION = 6;
    async function loadDictionaryFile(code) {
        const url = new URL(`${sourceLanguage(code)}.json?v=${DICTIONARY_VERSION}`, DICTIONARY_BASE);
        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        // 历史文件可能被编辑器写入多层 UTF-8 BOM；Response.json() 只剥离一层，
        // 这里手动解码并去掉所有 BOM，避免整份词典解析失败导致语言菜单无法绑定。
        const text = await response.text();
        const dictionary = JSON.parse(text.replace(/^\uFEFF+/, ''));
        if (!derivedLanguages[code]) return dictionary;
        const simplified = {};
        Object.keys(dictionary).forEach((key) => {
            const value = dictionary[key];
            simplified[key] = typeof value === 'string' ? toSimplified(value) : value;
        });
        return simplified;
    }

    async function setLanguage(code) {
        if (!hasOwn(locales, code)) throw new Error(`Unsupported language: ${code}`);
        const ticket = ++loading;
        const dictionary = dictionaries.get(code) || await loadDictionaryFile(code);
        if (ticket !== loading) return false;
        const firstLoad = !dictionaryLoaded;
        dictionaries.set(code, dictionary);
        dictionaryLoaded = true;
        language = code;
        // 首份词典就绪时要补绑静态文案：初始化加载失败后用户再通过菜单切换也会走到这里
        if (firstLoad) bindStaticText();
        refreshTranslations();
        updateDocumentMeta();
        for (const listener of languageListeners) {
            try { listener(code); } catch { /* 单个视图刷新失败不影响切换 */ }
        }
        return true;
    }

    function onLanguageChange(listener) {
        languageListeners.add(listener);
        return () => languageListeners.delete(listener);
    }

    // 语言标签 → 内部代码；无法识别时返回空串
    function resolveLanguage(tag) {
        const [languageTag, ...rest] = String(tag).toLowerCase().split('-').filter(Boolean);
        if (languageTag === 'yue' || (languageTag === 'zh' && rest.includes('yue'))) return 'yue';
        if (languageTag === 'zh' && rest.includes('meme')) return 'zh_meme';
        if (languageTag === 'lzh') return rest.includes('hans') ? 'lzh_hans' : 'lzh';
        if (languageTag === 'ja') return 'ja';
        if (languageTag === 'ko') return 'ko';
        if (languageTag === 'en') return 'en_us';
        if (languageTag === 'ru') return 'ru';
        if (languageTag === 'de') return 'de';
        if (languageTag === 'id' || languageTag === 'in') return 'id';
        if (languageTag === 'zh') return rest.includes('hant') || rest.some(part => ['tw', 'hk', 'mo'].includes(part)) ? 'zh_hant' : 'zh_hans';
        return '';
    }

    function matchLanguage(tags) {
        for (const tag of tags || []) {
            const code = resolveLanguage(tag);
            if (code) return code;
        }
        return 'en_us';
    }

    // 页面地址上的 ?lang= 优先于 Cookie，支持内部代码（zh_hans）与 BCP 47（ja-JP）
    function readLanguageQuery() {
        try {
            const value = new URLSearchParams(location.search).get('lang');
            if (!value) return '';
            const tag = value.trim().toLowerCase().replace(/_/g, '-');
            const code = tag.replace(/-/g, '_');
            return isLanguage(code) ? code : resolveLanguage(tag);
        } catch { return ''; }
    }

    // ---------- Cookie / 页面标题 ----------
    function readLanguageCookie() {
        try {
            const cookies = document.cookie.split('; ');
            const valueOf = name => {
                const part = cookies.find(item => item.startsWith(`${name}=`));
                try { return part ? decodeURIComponent(part.slice(name.length + 1)) : ''; } catch { return ''; }
            };
            const shared = valueOf(LANGUAGE_COOKIE);
            if (isLanguage(shared)) return shared;
            for (const name of LEGACY_LANGUAGE_COOKIES) {
                const code = valueOf(name);
                if (isLanguage(code)) {
                    // 提升到共享 Cookie，让同域名下其它工具也能沿用此前的选择。
                    try { saveLanguage(code); } catch { }
                    return code;
                }
            }
            return '';
        } catch { return ''; }
    }

    function saveLanguage(code) {
        try {
            document.cookie = `${LANGUAGE_COOKIE}=${encodeURIComponent(code)}; Max-Age=${LANGUAGE_COOKIE_SECONDS}; Path=/; SameSite=Lax; Secure`;
            sharedLanguageBaseline = code;
            try { localStorage.setItem(LANGUAGE_SYNC_KEY, `${code}:${Date.now()}`); } catch { }
        } catch { /* Cookie 写入失败不影响当前会话 */ }
    }

    // 跟随其它标签页的切换：apply 只刷新本页文案/URL/菜单/元信息，
    // 不能再写 Cookie 或广播，否则会在同源标签页之间来回弹。
    function watchSharedLanguage(apply) {
        sharedLanguageBaseline = readLanguageCookie();
        const follow = code => {
            if (!isLanguage(code) || code === currentLanguage()) return;
            sharedLanguageBaseline = code;
            Promise.resolve(apply(code)).catch(() => { });
        };
        window.addEventListener('storage', event => {
            if (event.key === LANGUAGE_SYNC_KEY && event.newValue) follow(String(event.newValue).split(':')[0]);
        });
        const recheck = () => {
            const code = readLanguageCookie();
            if (code && code !== sharedLanguageBaseline) follow(code);
        };
        document.addEventListener('visibilitychange', () => { if (!document.hidden) recheck(); });
        window.addEventListener('focus', recheck);
    }

    // Open Graph 的 og:locale 取值，与壁纸生成器的 SEO 规则一致
    const OG_LOCALES = {
        zh_hans: 'zh_CN', zh_meme: 'zh_CN', zh_hant: 'zh_TW', yue: 'yue_HK',
        lzh: 'lzh', lzh_hans: 'lzh_Hans', ja: 'ja_JP', ko: 'ko_KR',
        en_us: 'en_US', ru: 'ru_RU', id: 'id_ID', de: 'de_DE'
    };

    function setMetaContent(selector, value) {
        if (typeof value !== 'string' || value === '') return;
        const element = document.querySelector(selector);
        if (element) element.setAttribute('content', value);
    }

    function updateDocumentMeta() {
        document.documentElement.lang = locale();
        // 界面像素字体按语言切换区域字形（fonts.css 消费 data-font-lang）
        document.documentElement.dataset.fontLang = isLanguage(language) ? language : '';
        // 标题结尾与壁纸生成器保持一致，统一带上站点署名后缀。
        const title = `${t('title')} - Minecraft(我的世界)MCNeko中文论坛`;
        const description = t('metaDescription');
        document.title = title;
        // 整组 SEO 元信息随语言同步，结构对齐壁纸生成器 / 成就生成器
        setMetaContent('meta[name="description"]', description);
        setMetaContent('meta[name="keywords"]', t('metaKeywords'));
        setMetaContent('meta[property="og:title"]', title);
        setMetaContent('meta[property="og:description"]', description);
        setMetaContent('meta[property="og:site_name"]', t('appTitle'));
        setMetaContent('meta[property="og:locale"]', OG_LOCALES[language]);
        setMetaContent('meta[name="twitter:title"]', title);
        setMetaContent('meta[name="twitter:description"]', description);
        const structured = document.getElementById('structuredData');
        if (structured) {
            try {
                const data = JSON.parse(structured.textContent);
                data.name = t('appTitle');
                data.description = description;
                structured.textContent = JSON.stringify(data);
            } catch { /* JSON-LD 解析失败时保留静态内容 */ }
        }
    }

    function updateLanguageMenu() {
        const trigger = document.querySelector('.language-dropdown [slot="trigger"]');
        if (trigger) {
            const label = LANGUAGE_LABELS[language] || LANGUAGE_LABELS.zh_hans;
            const text = dictionaryLoaded ? t('language', { name: label }) : `语言：${label}`;
            const tooltip = trigger.querySelector('mdui-tooltip');
            if (tooltip) tooltip.setAttribute('content', text);
            trigger.setAttribute('aria-label', text);
        }
        const menu = document.querySelector('.language-menu');
        if (menu && menu.value !== language) menu.value = language;
    }

    // 把当前语言写回地址栏的 ?lang=；force 用于进入页面时的自动识别结果
    function syncLanguageQuery(code, force = false) {
        try {
            const url = new URL(location.href);
            if (!force && !url.searchParams.has('lang')) return;
            url.searchParams.set('lang', code);
            history.replaceState(history.state, '', url);
        } catch { /* 地址栏替换失败不影响切换 */ }
    }

    function setupLanguageMenu() {
        updateLanguageMenu();
        // 词典资源失败也不能让语言菜单变成摆设：先绑定事件，
        // 选择后按需加载；加载失败时回滚到当前语言并给出提示。
        const menu = document.querySelector('.language-menu');
        if (menu) {
            menu.addEventListener('change', async () => {
                const code = menu.value;
                if (!code || code === language || !isLanguage(code)) return;
                try {
                    if (await setLanguage(code) !== false) {
                        saveLanguage(code);
                        syncLanguageQuery(code);
                        updateLanguageMenu();
                    } else {
                        menu.value = language;
                    }
                } catch (error) {
                    menu.value = language;
                    if (typeof toast === 'function') toast(t('languageFailed', { reason: error.message }));
                }
            });
        }
        updateLanguageMenu();
    }

    // ---------- 初始化 ----------
    const ready = (async () => {
        const languages = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ''];
        const initial = readLanguageQuery() || readLanguageCookie() || matchLanguage(languages);
        try {
            await setLanguage(initial);
        } catch {
            // 语言资源只影响文案：首选语言失败就退回简体中文，仍失败也继续渲染
            try { await setLanguage('zh_hans'); } catch { }
        }
        // 进入页面即把自动识别的语言填进链接，复制分享或刷新都能保持当前语言
        if (dictionaryLoaded) syncLanguageQuery(currentLanguage(), true);
    })();

    function start() {
        ready.then(() => {
            if (dictionaryLoaded) {
                bindStaticText();
                updateDocumentMeta();
            }
            setupLanguageMenu();
            // 词典完全加载失败时保留 HTML 中文原文，但语言菜单仍可重试加载。
            // 跟随其它标签页的切换：setLanguage 内部已刷新绑定文案与元信息，
            // 这里只补齐 URL 与菜单；不回写 Cookie/广播，避免在同源标签页之间来回弹。
            watchSharedLanguage(async code => {
                if (await setLanguage(code) === false) return;
                syncLanguageQuery(code);
                updateLanguageMenu();
            });
        });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();

    // 其它模块按需 import，例如：import { t, onLanguageChange, ready } from '../../src/i18n/i18n.js'
    export {
        t,
        bind,
        bindStaticText,
        refreshTranslations,
        setLanguage,
        currentLanguage,
        locale,
        isLanguage,
        matchLanguage,
        onLanguageChange,
        displayNumber,
        sourceLanguage,
        updateLanguageMenu,
        ready
    };
