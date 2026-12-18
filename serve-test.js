// 本地测试服务器：HTTPS(5175) + HTTP(5174) 按请求主机名跳转 HTTPS
// 规则：本地测试启用 mkcert 证书；HTTPS 不可用时保留在 HTTP（不跳转）
// 运行：node serve-test.js（需 Node.js）
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const HTTPS_PORT = 5175;
const HTTP_PORT = 5174;
const KEY = 'D:\\mkcert\\localhost-key.pem';
const CERT = 'D:\\mkcert\\localhost.pem';

const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.webp': 'image/webp',
    '.ico': 'image/x-icon',
    '.ttf': 'font/ttf',
    '.otf': 'font/otf',
    '.ogg': 'audio/ogg',
    '.md': 'text/markdown; charset=utf-8',
    '.7z': 'application/x-7z-compressed'
};

const serveFile = (req, res) => {
    const urlPath = decodeURIComponent(req.url.split('?')[0]);
    let filePath = path.join(ROOT, urlPath === '/' ? '/index.html' : urlPath);
    // 统一为小写再比较，避免 Windows 盘符大小写差异误判为越权访问
    if (!filePath.toLowerCase().startsWith(ROOT.toLowerCase())) {
        res.writeHead(403);
        return res.end('Forbidden');
    }
    fs.stat(filePath, (err, stat) => {
        if (err) {
            res.writeHead(404);
            return res.end('Not Found');
        }
        if (stat.isDirectory()) filePath = path.join(filePath, 'index.html');
        fs.readFile(filePath, (readErr, data) => {
            if (readErr) {
                res.writeHead(404);
                return res.end('Not Found');
            }
            res.writeHead(200, {
                'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
                'Cache-Control': 'no-cache'
            });
            res.end(data);
        });
    });
};

// HTTPS 探测：连不上说明 HTTPS 不可用（证书缺失/未启动），HTTP 直接提供页面，不跳转
const probeHttps = (host) => new Promise((resolve) => {
    const req = https.request({ host, port: HTTPS_PORT, path: '/', method: 'HEAD', rejectUnauthorized: false, timeout: 1500 }, (res) => {
        res.resume();
        resolve(true);
    });
    req.on('error', () => resolve(false));
    req.on('timeout', () => { req.destroy(); resolve(false); });
    req.end();
});
const probeCache = new Map();
const isHttpsAvailable = (host) => {
    const cached = probeCache.get(host);
    if (cached && Date.now() - cached.at < 2000) return cached.promise;
    const promise = probeHttps(host);
    probeCache.set(host, { at: Date.now(), promise });
    return promise;
};

// HTTP → HTTPS：按请求主机名跳转（不做 localhost 跨主机跳转）
http.createServer((req, res) => {
    const host = (req.headers.host || 'localhost').replace(/:\d+$/, '');
    void isHttpsAvailable(host).then((available) => {
        if (!available) return serveFile(req, res);
        res.writeHead(302, { Location: `https://${host}:${HTTPS_PORT}${req.url || '/'}` });
        res.end();
    });
}).listen(HTTP_PORT, () => {
    console.log(`HTTP  入口: http://localhost:${HTTP_PORT}（按主机名跳转 HTTPS，HTTPS 不可用时保留 HTTP）`);
});

if (fs.existsSync(KEY) && fs.existsSync(CERT)) {
    https.createServer({ key: fs.readFileSync(KEY), cert: fs.readFileSync(CERT) }, serveFile).listen(HTTPS_PORT, () => {
        console.log(`HTTPS 服务: https://localhost:${HTTPS_PORT}`);
    });
} else {
    console.warn(`证书不存在（${KEY} / ${CERT}），仅启用 HTTP: http://localhost:${HTTP_PORT}`);
}
