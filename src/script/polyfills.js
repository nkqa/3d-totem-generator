/**
 * 旧浏览器补丁（目标下限：Chrome 85 / Firefox 79 / Safari 12）
 * 必须在本页面其它脚本（尤其是 libarries/mdui.global.js）之前加载：
 * MDUI 2 内部会直接读取 globalThis、ResizeObserver 等 API。
 * 这里全部用 ES5 写法，避免补丁自身在老内核上解析失败。
 */
(function () {
    'use strict';

    // Safari 12.0 没有 globalThis
    if (typeof globalThis === 'undefined') {
        window.globalThis = window;
    }

    // Safari 12.0 没有 Object.fromEntries（MDUI 的 dialog / alert / confirm 会用到）
    if (typeof Object.fromEntries !== 'function') {
        Object.fromEntries = function (entries) {
            var result = {};
            if (entries == null) return result;
            var iterator = entries[Symbol.iterator]();
            for (var step = iterator.next(); !step.done; step = iterator.next()) {
                var pair = step.value;
                if (pair == null) continue;
                result[pair[0]] = pair[1];
            }
            return result;
        };
    }

    // Safari 12.1 之前没有 String.prototype.replaceAll
    if (typeof String.prototype.replaceAll !== 'function') {
        String.prototype.replaceAll = function (search, replacement) {
            if (Object.prototype.toString.call(search) === '[object RegExp]') {
                if (!search.global) throw new TypeError('replaceAll must be called with a global RegExp');
                return this.replace(search, replacement);
            }
            var escaped = String(search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            return this.replace(new RegExp(escaped, 'g'), replacement);
        };
    }

    // Safari 12.1 之前没有 Element.prototype.toggleAttribute（Lit 绑定布尔属性时会调用）
    if (typeof Element.prototype.toggleAttribute !== 'function') {
        Element.prototype.toggleAttribute = function (name, force) {
            var has = this.hasAttribute(name);
            var target = force === undefined ? !has : !!force;
            if (target === has) return has;
            if (target) this.setAttribute(name, '');
            else this.removeAttribute(name);
            return target;
        };
    }

    // Safari 13.1 之前没有 Web Animations API（MDUI 的过渡动画会调用）。
    // 这里退化为“直接写入最后一帧”，动画库拿到的 finish 事件立即触发，保证流程不断。
    if (typeof Element.prototype.animate !== 'function') {
        Element.prototype.animate = function (keyframes, options) {
            var element = this;
            var frame = Array.isArray(keyframes) ? keyframes[keyframes.length - 1] : keyframes;
            if (frame) {
                Object.keys(frame).forEach(function (key) {
                    if (key === 'offset' || key === 'easing' || key === 'composite') return;
                    try { element.style[key] = frame[key]; } catch (error) { /* 忽略不支持的属性 */ }
                });
            }
            var duration = options && typeof options === 'object' ? (options.duration || 0) : (options || 0);
            var listeners = { finish: [], cancel: [] };
            var finished = false;
            var animationTimer;
            var fire = function (type) {
                if (finished) return;
                finished = true;
                var list = listeners[type];
                for (var i = 0; i < list.length; i++) list[i]({ type: type, target: element });
            };
            animationTimer = setTimeout(function () { fire('finish'); }, duration);
            return {
                playState: 'running',
                addEventListener: function (type, listener) {
                    if (listeners[type]) listeners[type].push(listener);
                },
                removeEventListener: function (type, listener) {
                    var list = listeners[type];
                    if (!list) return;
                    var index = list.indexOf(listener);
                    if (index > -1) list.splice(index, 1);
                },
                cancel: function () {
                    clearTimeout(animationTimer);
                    fire('cancel');
                },
                finish: function () {
                    clearTimeout(animationTimer);
                    fire('finish');
                }
            };
        };
    }
    if (typeof Element.prototype.getAnimations !== 'function') {
        Element.prototype.getAnimations = function () { return []; };
    }

    // Safari 13.1 之前没有 ResizeObserver：用低频轮询实现最小可用版本，
    // 只覆盖 MDUI 需要的“尺寸变化时回调”语义。
    if (typeof window.ResizeObserver !== 'function') {
        var observers = [];
        var observerTimer = null;

        var sizeOf = function (target) {
            var rect = target.getBoundingClientRect ? target.getBoundingClientRect() : null;
            return {
                width: rect ? rect.width : (target.offsetWidth || 0),
                height: rect ? rect.height : (target.offsetHeight || 0)
            };
        };

        var run = function () {
            observerTimer = null;
            var active = false;
            for (var i = 0; i < observers.length; i++) {
                var observer = observers[i];
                if (!observer.targets.length) continue;
                active = true;
                var entries = [];
                for (var j = 0; j < observer.targets.length; j++) {
                    var target = observer.targets[j];
                    var size = sizeOf(target);
                    var last = observer.sizes.get(target);
                    if (!last || last.width !== size.width || last.height !== size.height) {
                        observer.sizes.set(target, size);
                        entries.push({
                            target: target,
                            contentRect: {
                                x: 0, y: 0, top: 0, left: 0,
                                right: size.width, bottom: size.height,
                                width: size.width, height: size.height
                            },
                            borderBoxSize: [{ inlineSize: size.width, blockSize: size.height }],
                            contentBoxSize: [{ inlineSize: size.width, blockSize: size.height }]
                        });
                    }
                }
                if (entries.length) observer.callback(entries, observer);
            }
            // 所有观察目标都移除后停止轮询
            if (active) schedule();
        };

        var schedule = function () {
            if (observerTimer === null) observerTimer = setTimeout(run, 200);
        };

        var ResizeObserver = function (callback) {
            this.callback = callback;
            this.targets = [];
            this.sizes = new Map();
            observers.push(this);
        };

        ResizeObserver.prototype.observe = function (target) {
            if (this.targets.indexOf(target) > -1) return;
            this.targets.push(target);
            this.sizes.set(target, null);
            schedule();
        };

        ResizeObserver.prototype.unobserve = function (target) {
            var index = this.targets.indexOf(target);
            if (index > -1) this.targets.splice(index, 1);
            this.sizes.delete(target);
        };

        ResizeObserver.prototype.disconnect = function () {
            this.targets = [];
            this.sizes.clear();
        };

        window.ResizeObserver = ResizeObserver;
    }

    // flex 布局的 gap 需要 Safari 14.1+：检测失败时给 <html> 打标记，
    // 由 mdui-layout.css 里的 margin 兜底规则接管间距。
    // 必须等 body 可布局后再测，避免误判导致现代浏览器被套上兜底间距。
    var detectFlexGap = function () {
        try {
            var probe = document.createElement('div');
            probe.style.cssText = 'position:absolute;top:-9999px;left:-9999px;display:flex;flex-direction:column;gap:1px;visibility:hidden';
            var first = document.createElement('div');
            var second = document.createElement('div');
            first.style.height = '10px';
            second.style.height = '10px';
            probe.appendChild(first);
            probe.appendChild(second);
            document.body.appendChild(probe);
            var height = probe.getBoundingClientRect().height;
            document.body.removeChild(probe);
            // 支持 gap 时高度为 21px；不支持时是 20px；量不到高度就不作判断
            if (height > 0 && height <= 20) document.documentElement.classList.add('no-flex-gap');
        } catch (error) {
            // 检测失败时保持现代布局，不启用 margin 兜底
        }
    };
    if (document.body) detectFlexGap();
    else document.addEventListener('DOMContentLoaded', detectFlexGap);
})();
