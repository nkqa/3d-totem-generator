const CACHE_NAME = 'my-site-cache-v33';
const urlsToCache = [
  '/',
  '/styles/main.css',
  '/font.css',
  '/index.html',
  '/favicon.ico',
  '/tools/3dtotem/favicon.ico',
  '/tools/3dtotem/manifest.json',
  '/tools/3dtotem/service-worker.js',
  '/tools/3dtotem/main.js',
  '/tools/3dtotem/bedrockSrc/model/totem_left_slim.geo.json',
  '/tools/3dtotem/bedrockSrc/model/totem_left_small.geo.json',
  '/tools/3dtotem/bedrockSrc/model/totem_right_slim.geo.json',
  '/tools/3dtotem/bedrockSrc/model/totem_right_small.geo.json',
  '/tools/3dtotem/bedrockSrc/model/totem_left_slim_sit.geo.json',
  '/tools/3dtotem/bedrockSrc/model/totem_left_small_sit.geo.json',
  '/tools/3dtotem/bedrockSrc/model/totem_right_slim_sit.geo.json',
  '/tools/3dtotem/bedrockSrc/model/totem_right_small_sit.geo.json',
  '/tools/3dtotem/bedrockSrc/model/totem_left_slim_friendswine.geo.json',
  '/tools/3dtotem/bedrockSrc/model/totem_left_small_friendswine.geo.json',
  '/tools/3dtotem/bedrockSrc/model/totem_right_slim_friendswine.geo.json',
  '/tools/3dtotem/bedrockSrc/model/totem_right_small_friendswine.geo.json',
  '/tools/3dtotem/bedrockSrc/model/baby_totem_left.geo.json',
  '/tools/3dtotem/bedrockSrc/model/baby_totem_right.geo.json',
  '/tools/3dtotem/bedrockSrc/model/baby_slim_totem_left.geo.json',
  '/tools/3dtotem/bedrockSrc/model/baby_slim_totem_right.geo.json',
  '/tools/3dtotem/bedrockSrc/model/baby_totem_left_sit.geo.json',
  '/tools/3dtotem/bedrockSrc/model/baby_totem_right_sit.geo.json',
  '/tools/3dtotem/bedrockSrc/model/baby_slim_totem_left_sit.geo.json',
  '/tools/3dtotem/bedrockSrc/model/baby_slim_totem_right_sit.geo.json',
  '/tools/3dtotem/bedrockSrc/model/baby_totem_left_friendswine.geo.json',
  '/tools/3dtotem/bedrockSrc/model/baby_totem_right_friendswine.geo.json',
  '/tools/3dtotem/bedrockSrc/model/baby_slim_totem_left_friendswine.geo.json',
  '/tools/3dtotem/bedrockSrc/model/baby_slim_totem_right_friendswine.geo.json',
  '/tools/3dtotem/bedrockSrc/model/chibi_totem_left.geo.json',
  '/tools/3dtotem/bedrockSrc/model/chibi_totem_right.geo.json',
  '/tools/3dtotem/bedrockSrc/model/chibi_slim_totem_left.geo.json',
  '/tools/3dtotem/bedrockSrc/model/chibi_slim_totem_right.geo.json',
  '/tools/3dtotem/bedrockSrc/model/chibi_totem_left_sit.geo.json',
  '/tools/3dtotem/bedrockSrc/model/chibi_totem_right_sit.geo.json',
  '/tools/3dtotem/bedrockSrc/model/chibi_slim_totem_left_sit.geo.json',
  '/tools/3dtotem/bedrockSrc/model/chibi_slim_totem_right_sit.geo.json',
  '/tools/3dtotem/bedrockSrc/model/chibi_totem_left_friendswine.geo.json',
  '/tools/3dtotem/bedrockSrc/model/chibi_totem_right_friendswine.geo.json',
  '/tools/3dtotem/bedrockSrc/model/chibi_slim_totem_left_friendswine.geo.json',
  '/tools/3dtotem/bedrockSrc/model/chibi_slim_totem_right_friendswine.geo.json',
  '/tools/3dtotem/bedrockSrc/packs/animations/totem.json',
  '/tools/3dtotem/bedrockSrc/packs/animations/totem_firstperson.json',
  '/tools/3dtotem/bedrockSrc/packs/animations/baby_totem.json',
  '/tools/3dtotem/bedrockSrc/packs/animations/baby_totem_firstperson.json',
  '/tools/3dtotem/bedrockSrc/packs/animations/chibi_totem.json',
  '/tools/3dtotem/bedrockSrc/packs/animations/chibi_totem_firstperson.json',
  '/tools/3dtotem/bedrockSrc/packs/attachables/totem.json',
  '/tools/3dtotem/bedrockSrc/packs/render_controllers/totem.render_controllers.json',
  '/tools/3dtotem/bedrockSrc/packs/mainfest.json',
  '/tools/3dtotem/libarries/FetchObject.min.js',
  '/tools/3dtotem/libarries/HTMNode.min.js',
  '/tools/3dtotem/libarries/jszip.min.js',
  '/tools/3dtotem/libarries/JSZipByObject.min.js',
  '/tools/3dtotem/libarries/share.js',
  '/tools/3dtotem/src/texture/hoz-background.png',
  '/tools/3dtotem/src/texture/icon.png',
  '/tools/3dtotem/src/texture/icon.webp',
  '/tools/3dtotem/src/texture/is_empty.ico',
  '/tools/3dtotem/src/texture/is_has_trash.ico',
  '/tools/3dtotem/src/texture/pen.png',
  '/tools/3dtotem/src/texture/ver-background.png',
  '/tools/3dtotem/src/style/main.css',
  '/tools/3dtotem/src/script/background.js',
  '/tools/3dtotem/src/script/main.js',
  '/tools/3dtotem/src/script/no.js',
  '/tools/3dtotem/src/sound/snes_pop.ogg',
  '/tools/3dtotem/src/sound/modal_hide.ogg',
  '/tools/3dtotem/src/sound/release.ogg',
  'https://cdn.jsdmirror.com/gh/azdyqwo/my-website@main/static/ChakraPetch-Bold.ttf',
  'https://cdn.jsdmirror.com/gh/azdyqwo/my-website@main/static/SingleDay-Regular.ttf',
  'https://cdn.jsdmirror.com/gh/azdyqwo/my-website@main/static/Stick-Regular.ttf',
  'https://cdn.jsdmirror.com/gh/azdyqwo/my-website@main/static/Pangolin-Regular.ttf',
  'https://cdn.jsdmirror.com/gh/azdyqwo/my-website@main/static/zcoolkl.ttf'
];

// 安装事件
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('Opened cache');
        return cache.addAll(urlsToCache);
      })
  );
});

// 激活事件
self.addEventListener('activate', event => {
  const cacheWhitelist = [CACHE_NAME];
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cacheName => {
          if (cacheWhitelist.indexOf(cacheName) === -1) {
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
});

// 拦截网络请求
self.addEventListener('fetch', event => {
  event.respondWith(
    caches.match(event.request)
      .then(response => {
        if (response) {
          return response;
        }
        return fetch(event.request);
      })
  );
});