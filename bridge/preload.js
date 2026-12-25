'use strict';

const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const https = require('node:https');

const SAFE_CACHE_KEY = /^[a-z0-9_-]{1,64}$/i;
const MAX_RESPONSE_BYTES = 4 * 1024 * 1024;
const MAX_CACHE_BYTES = 2 * 1024 * 1024;
const MAX_REDIRECTS = 3;
const DEFAULT_TIMEOUT_MS = 8000;

function getCacheDir() {
  const dir = path.join(utools.getPluginLocalDataPath(), 'cache');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

function getCacheFilePath(key) {
  if (typeof key !== 'string' || !SAFE_CACHE_KEY.test(key)) {
    return null;
  }
  return path.join(getCacheDir(), `${key}.json`);
}

function cacheRead(key) {
  try {
    const filePath = getCacheFilePath(key);
    if (!filePath || !fs.existsSync(filePath)) {
      return null;
    }
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function cacheWrite(key, value) {
  try {
    const filePath = getCacheFilePath(key);
    if (!filePath) {
      return false;
    }
    const raw = JSON.stringify(value);
    if (Buffer.byteLength(raw, 'utf-8') > MAX_CACHE_BYTES) {
      return false;
    }
    const tmpPath = `${filePath}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpPath, raw, 'utf-8');
    fs.renameSync(tmpPath, filePath);
    return true;
  } catch {
    return false;
  }
}

function cacheListKeys() {
  try {
    const dir = getCacheDir();
    return fs
      .readdirSync(dir)
      .filter((name) => name.endsWith('.json'))
      .map((name) => name.slice(0, -5))
      .filter((key) => SAFE_CACHE_KEY.test(key));
  } catch {
    return [];
  }
}

function cacheClear() {
  try {
    const dir = getCacheDir();
    for (const name of fs.readdirSync(dir)) {
      if (name.endsWith('.json') || name.endsWith('.tmp')) {
        try {
          fs.unlinkSync(path.join(dir, name));
        } catch {
          // 忽略单个文件删除失败，继续清理其余缓存
        }
      }
    }
    return true;
  } catch {
    return false;
  }
}

function parseAllowedUrl(rawUrl) {
  if (typeof rawUrl !== 'string') {
    return null;
  }
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }
  if (parsed.protocol === 'https:') {
    return parsed;
  }
  // 仅允许本地回环地址使用 http，便于调试自建 60s 实例
  if (
    parsed.protocol === 'http:' &&
    (parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1' ||
      parsed.hostname === '::1')
  ) {
    return parsed;
  }
  return null;
}

function decodeBuffer(buffer, encoding) {
  const target = encoding === 'gbk' ? 'gbk' : 'utf-8';
  const decoder = new TextDecoder(target);
  return decoder.decode(buffer);
}

function requestOnce(urlObj, options, redirectCount, startedAt) {
  const timeoutMs =
    typeof options.timeoutMs === 'number' && options.timeoutMs > 0
      ? Math.min(options.timeoutMs, 20000)
      : DEFAULT_TIMEOUT_MS;
  const encoding = options.encoding === 'gbk' ? 'gbk' : 'utf-8';
  const accept =
    typeof options.accept === 'string' && options.accept.length < 200
      ? options.accept
      : 'application/json, text/plain, */*';
  const client = urlObj.protocol === 'https:' ? https : http;

  return new Promise((resolve) => {
    let settled = false;
    const finish = (result) => {
      if (!settled) {
        settled = true;
        resolve(result);
      }
    };

    let req;
    try {
      const requestOptions = {
        protocol: urlObj.protocol,
        hostname: urlObj.hostname.replace(/^\[|\]$/g, ''),
        port: urlObj.port ? Number(urlObj.port) : undefined,
        path: `${urlObj.pathname || '/'}${urlObj.search || ''}`,
        method: 'GET',
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Pulse/0.1',
          Accept: accept,
          'Accept-Encoding': 'identity',
        },
        timeout: timeoutMs,
      };
      req = client.request(requestOptions, (res) => {
        const status = res.statusCode || 0;
        const location = res.headers.location;

        if (
          status >= 300 &&
          status < 400 &&
          location &&
          redirectCount < MAX_REDIRECTS
        ) {
          res.resume();
          const nextUrl = parseAllowedUrl(
            new URL(location, urlObj.toString()).toString()
          );
          if (!nextUrl) {
            finish({
              ok: false,
              status,
              text: '',
              url: urlObj.toString(),
              elapsedMs: Date.now() - startedAt,
              error: '重定向目标协议不受支持',
            });
            return;
          }
          requestOnce(nextUrl, options, redirectCount + 1, startedAt).then(
            finish
          );
          return;
        }

        const chunks = [];
        let total = 0;

        res.on('data', (chunk) => {
          total += chunk.length;
          if (total > MAX_RESPONSE_BYTES) {
            req.destroy();
            finish({
              ok: false,
              status,
              text: '',
              url: urlObj.toString(),
              elapsedMs: Date.now() - startedAt,
              error: '响应体超过大小限制',
            });
            return;
          }
          chunks.push(chunk);
        });

        res.on('end', () => {
          if (settled) return;
          try {
            const buf = Buffer.concat(chunks);
            const text = decodeBuffer(buf, encoding);
            finish({
              ok: status >= 200 && status < 300,
              status,
              text,
              url: urlObj.toString(),
              elapsedMs: Date.now() - startedAt,
              error:
                status >= 200 && status < 300 ? undefined : `HTTP ${status}`,
            });
          } catch (err) {
            finish({
              ok: false,
              status,
              text: '',
              url: urlObj.toString(),
              elapsedMs: Date.now() - startedAt,
              error: err && err.message ? err.message : '响应解码失败',
            });
          }
        });

        res.on('error', (err) => {
          finish({
            ok: false,
            status,
            text: '',
            url: urlObj.toString(),
            elapsedMs: Date.now() - startedAt,
            error: err && err.message ? err.message : '读取响应失败',
          });
        });
      });

      req.on('timeout', () => {
        req.destroy();
        finish({
          ok: false,
          status: 0,
          text: '',
          url: urlObj.toString(),
          elapsedMs: Date.now() - startedAt,
          error: '请求超时',
        });
      });

      req.on('error', (err) => {
        finish({
          ok: false,
          status: 0,
          text: '',
          url: urlObj.toString(),
          elapsedMs: Date.now() - startedAt,
          error: err && err.message ? err.message : '网络请求失败',
        });
      });

      req.end();
    } catch (err) {
      finish({
        ok: false,
        status: 0,
        text: '',
        url: urlObj.toString(),
        elapsedMs: Date.now() - startedAt,
        error: err && err.message ? err.message : '发起网络请求失败',
      });
    }
  });
}

function httpGetText(rawUrl, options = {}) {
  const startedAt = Date.now();
  const parsed = parseAllowedUrl(rawUrl);
  if (!parsed) {
    return Promise.resolve({
      ok: false,
      status: 0,
      text: '',
      url: String(rawUrl || ''),
      elapsedMs: 0,
      error: '仅支持 HTTPS 或本地回环 HTTP 地址',
    });
  }
  return requestOnce(parsed, options || {}, 0, startedAt);
}

window.services = {
  cacheRead,
  cacheWrite,
  cacheClear,
  cacheListKeys,
  httpGetText,
};
