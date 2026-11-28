// Material Symbols 图标字体兜底：页面里的 <link> 请求失败（样式表或字体文件任一失败）时自动重试，
// 总共最多请求 10 次；一旦确认字体可用就停止，之后不再发任何请求。
// 与 mc-skin-wallpapers-creator 的 icon-font.js 保持同一机制。
(function () {
  'use strict';
  var CSS_URL = 'https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:FILL@0..1&display=swap';
  var FAMILY = 'Material Symbols Outlined';
  var MAX_ATTEMPTS = 10;
  var RETRY_DELAY = 1000;
  var FIRST_WAIT = 3000;
  var attempts = 0;
  var done = false;
  var retryTimer, waitTimer;

  function stop() {
    done = true;
    clearTimeout(retryTimer);
    clearTimeout(waitTimer);
  }

  // 只有 @font-face 声明的字体文件也真的取到才算成功：CSS 加载成功但 woff2 失败同样要重试。
  function fontLoaded() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve(true);
    return document.fonts.load('24px "' + FAMILY + '"', 'search').then(function (faces) {
      return faces.length > 0;
    }, function () {
      return false;
    });
  }

  function verify(link) {
    if (done) return;
    fontLoaded().then(function (ok) {
      if (done) return;
      if (ok) { stop(); return; }
      // 字体文件失败后 FontFace 会一直停在 error 状态，必须连同样式表一起移除，
      // 下次重试才会生成新的 FontFace 重新请求字体文件。
      if (link.parentNode) link.remove();
      scheduleRetry();
    });
  }

  function scheduleRetry() {
    if (done) return;
    // 已经请求满 10 次就不再重试。
    if (attempts >= MAX_ATTEMPTS) { stop(); return; }
    retryTimer = setTimeout(request, RETRY_DELAY);
  }

  function request() {
    if (done) return;
    attempts++;
    var link = document.createElement('link');
    link.rel = 'stylesheet';
    link.media = 'print';
    // 带递增参数重试，避开上一次失败请求留下的缓存记录。
    link.href = CSS_URL + '&iconRetry=' + attempts;
    link.onload = function () {
      link.media = 'all';
      verify(link);
    };
    link.onerror = function () {
      link.remove();
      scheduleRetry();
    };
    document.head.appendChild(link);
  }

  function watchInitial(link) {
    var finished = false;
    function loaded() {
      if (finished) return;
      finished = true;
      clearTimeout(waitTimer);
      link.media = 'all';
      verify(link);
    }
    function failed() {
      if (finished) return;
      finished = true;
      clearTimeout(waitTimer);
      link.remove();
      scheduleRetry();
    }
    if (link.sheet) {
      loaded();
      return;
    }
    link.addEventListener('load', loaded);
    link.addEventListener('error', failed);
    // 失败发生在脚本执行之前时不会再触发 error 事件：等一小会儿仍没有样式表就按失败处理。
    waitTimer = setTimeout(failed, FIRST_WAIT);
  }

  var initial = document.querySelector('link[data-icon-font]');
  if (initial) {
    attempts = 1; // 页面自带的 <link> 就是第 1 次请求
    watchInitial(initial);
  } else {
    request();
  }
})();
