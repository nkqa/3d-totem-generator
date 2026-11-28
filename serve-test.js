// 本地测试服务器：HTTPS(5175) + HTTP(5174) 自动跳转 HTTPS
// 运行：node serve-test.js（需 Node.js）
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const HTTPS_PORT = 5175;
const HTTP_PORT = 5174;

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

const sslOptions = {
    key: fs.readFileSync('D:\\mkcert\\localhost-key.pem'),
    cert: fs.readFileSync('D:\\mkcert\\localhost.pem')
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

// HTTP → HTTPS 301 跳转（端口从 5174 → 5175）
http.createServer((req, res) => {
    res.writeHead(301, { Location: `https://localhost:${HTTPS_PORT}${req.url}` });
    res.end();
}).listen(HTTP_PORT, () => {
    console.log(`HTTP  跳转: http://localhost:${HTTP_PORT} -> https://localhost:${HTTPS_PORT}`);
});

https.createServer(sslOptions, serveFile).listen(HTTPS_PORT, () => {
    console.log(`HTTPS 服务: https://localhost:${HTTPS_PORT}`);
    console.log(`MDUI 页面:   https://localhost:${HTTPS_PORT}/`);
});
