// Service Worker 注册（原为 index.html 内联脚本）
(function () {
  if (!('serviceWorker' in navigator)) return;
  var host = location.hostname;
  if (location.protocol !== 'https:' && host !== 'localhost' && host !== '127.0.0.1') return;
  if (window.top !== window.self) return;
  var base = (typeof SITEURL === 'string' && SITEURL) ? SITEURL : '/';
  if (base.charAt(base.length - 1) !== '/') base += '/';
  window.addEventListener('load', function () {
    navigator.serviceWorker.register(base + 'static/js/sw.js', { scope: base }).catch(function () {});
  });
})();
