// локальний сервер: API подій + статичні файли застосунку (модуль http, без залежностей)
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 3000;
const ROOT = path.join(__dirname, '..');
const events = require('./events.json');

const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon'
};

function sendJson(res, status, data) {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(data));
}

function sendFile(res, urlPath) {
    const filePath = path.join(ROOT, urlPath === '/' ? 'index.html' : urlPath);

    // не віддаємо файли поза проєктом, теку server і приховані файли (.git)
    if (!filePath.startsWith(ROOT + path.sep) || urlPath.startsWith('/server') || urlPath.includes('/.')) {
        sendJson(res, 404, { error: 'Не знайдено' });
        return;
    }

    fs.readFile(filePath, (error, content) => {
        if (error) {
            sendJson(res, 404, { error: 'Не знайдено' });
            return;
        }
        const type = MIME_TYPES[path.extname(filePath)] || 'application/octet-stream';
        res.writeHead(200, { 'Content-Type': type });
        res.end(content);
    });
}

const server = http.createServer((req, res) => {
    const { pathname } = new URL(req.url, `http://${req.headers.host}`);

    if (req.method === 'GET' && pathname === '/api/events') {
        sendJson(res, 200, events);
        return;
    }

    const match = pathname.match(/^\/api\/events\/([^/]+)$/);
    if (req.method === 'GET' && match) {
        const item = events.find(event => String(event.id) === match[1]);
        if (item) {
            sendJson(res, 200, item);
        } else {
            sendJson(res, 404, { error: 'Подію не знайдено' });
        }
        return;
    }

    if (pathname.startsWith('/api/')) {
        sendJson(res, 404, { error: 'Не знайдено' });
        return;
    }

    try {
        sendFile(res, decodeURIComponent(pathname));
    } catch {
        sendJson(res, 400, { error: 'Некоректна адреса' });
    }
});

server.listen(PORT, () => {
    console.log(`Сервер запущено на http://localhost:${PORT}`);
});