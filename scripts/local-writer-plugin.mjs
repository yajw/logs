import { randomUUID } from 'node:crypto';
import { access, mkdir, readFile, readdir, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse as parseYaml, stringify as stringifyYaml } from 'yaml';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LOGS_DIR = path.join(ROOT, 'logs');
const IMAGES_DIR = path.join(LOGS_DIR, 'images');
const WRITER_DIR = path.join(ROOT, 'scripts/writer');
const MAX_JSON_BYTES = 2 * 1024 * 1024;
const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
const LOOPBACK_ADDRESSES = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
const IMAGE_TYPES = new Map([
  ['image/png', 'png'],
  ['image/jpeg', 'jpg'],
  ['image/webp', 'webp'],
  ['image/gif', 'gif'],
  ['image/avif', 'avif'],
]);

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function isLoopback(req) {
  return LOOPBACK_ADDRESSES.has(req.socket.remoteAddress ?? '');
}

function hasSameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;

  try {
    return new URL(origin).host === req.headers.host;
  } catch {
    return false;
  }
}

function send(res, status, body, contentType = 'text/plain; charset=utf-8') {
  res.statusCode = status;
  res.setHeader('Content-Type', contentType);
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(body);
}

function sendJson(res, status, payload) {
  send(res, status, JSON.stringify(payload), 'application/json; charset=utf-8');
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;

    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(new RequestError(413, '请求内容过大'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

async function readJsonBody(req) {
  const raw = await readBody(req, MAX_JSON_BYTES);

  try {
    const value = JSON.parse(raw.toString('utf8') || '{}');
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new Error('invalid');
    }
    return value;
  } catch {
    throw new RequestError(400, '无效的 JSON 请求');
  }
}

function validatePostFile(value) {
  if (
    typeof value !== 'string' ||
    value.length <= 3 ||
    !value.endsWith('.md') ||
    value.startsWith('.') ||
    /[\\/]/.test(value)
  ) {
    throw new RequestError(400, '无效的文章文件名');
  }

  return value;
}

function normalizedString(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function normalizedTags(value) {
  if (!Array.isArray(value)) return [];
  return [
    ...new Set(
      value
        .map((tag) => normalizedString(String(tag)))
        .filter(Boolean),
    ),
  ];
}

function normalizedDate(value) {
  const date = normalizedString(value);
  const parsed = new Date(`${date}T00:00:00Z`);

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== date
  ) {
    throw new RequestError(400, '日期必须是 YYYY-MM-DD 格式');
  }

  return date;
}

function toDateString(value) {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === 'string') {
    const match = value.trim().match(/^\d{4}-\d{2}-\d{2}/);
    if (match) return match[0];
  }
  return '';
}

function parseMarkdown(raw) {
  const source = raw.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const match = source.match(/^---\n([\s\S]*?)\n---(?:\n|$)/);

  if (!match) {
    return { frontmatter: {}, body: source };
  }

  const value = parseYaml(match[1]);
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('frontmatter 不是有效对象');
  }

  return {
    frontmatter: value,
    body: source.slice(match[0].length).replace(/^\n/, ''),
  };
}

function postSlug(file, frontmatter) {
  const explicit = typeof frontmatter.slug === 'string' ? frontmatter.slug.trim() : '';
  return (explicit || file.replace(/\.md$/, '')).replace(/^\/+|\/+$/g, '');
}

function postHref(file, frontmatter) {
  const slug = postSlug(file, frontmatter);
  const pathname = slug
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  return `/logs/${pathname}/`;
}

function postMeta(file, frontmatter) {
  const title = normalizedString(frontmatter.title) || file.replace(/\.md$/, '');
  return {
    file,
    title,
    description: normalizedString(frontmatter.description),
    date: toDateString(frontmatter.date),
    tags: Array.isArray(frontmatter.tags)
      ? frontmatter.tags.map((tag) => String(tag)).filter(Boolean)
      : [],
    draft: Boolean(frontmatter.draft),
    slug: postSlug(file, frontmatter),
    href: postHref(file, frontmatter),
  };
}

async function readPost(file) {
  try {
    const raw = await readFile(path.join(LOGS_DIR, file), 'utf8');
    try {
      return parseMarkdown(raw);
    } catch {
      throw new RequestError(422, '文章的 frontmatter 无法解析，已阻止覆盖');
    }
  } catch (error) {
    if (error instanceof RequestError) throw error;
    if (error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT') {
      throw new RequestError(404, '文章不存在');
    }
    throw error;
  }
}

function slugifyFilename(value) {
  const slug = value
    .normalize('NFKC')
    .trim()
    .toLowerCase()
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/[\s_]+/g, '-')
    .replace(/[^\p{L}\p{N}-]+/gu, '')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');

  return [...slug].slice(0, 80).join('') || 'untitled';
}

async function uniquePostFile(date, title) {
  const base = `${date}-${slugifyFilename(title)}`;
  let index = 1;

  while (true) {
    const file = index === 1 ? `${base}.md` : `${base}-${index}.md`;

    try {
      await access(path.join(LOGS_DIR, file));
      index += 1;
    } catch {
      return file;
    }
  }
}

async function writeAtomically(filePath, content) {
  const temporaryPath = `${filePath}.${randomUUID()}.tmp`;
  await writeFile(temporaryPath, content);
  await rename(temporaryPath, filePath);
}

function composeMarkdown(frontmatter, body) {
  const yaml = stringifyYaml(frontmatter, { lineWidth: 0 }).trimEnd();
  const normalizedBody = body.replace(/\r\n/g, '\n');
  const composed = `---\n${yaml}\n---\n\n${normalizedBody}`;

  return composed.endsWith('\n') ? composed : `${composed}\n`;
}

async function listPosts() {
  const entries = await readdir(LOGS_DIR, { withFileTypes: true });
  const files = entries
    .filter((entry) => entry.isFile() && entry.name.endsWith('.md'))
    .map((entry) => entry.name);

  const posts = await Promise.all(
    files.map(async (file) => {
      try {
        const { frontmatter } = parseMarkdown(
          await readFile(path.join(LOGS_DIR, file), 'utf8'),
        );
        return postMeta(file, frontmatter);
      } catch {
        return { ...postMeta(file, {}), error: true };
      }
    }),
  );

  return posts.sort(
    (a, b) => b.date.localeCompare(a.date) || a.file.localeCompare(b.file, 'zh-CN'),
  );
}

async function savePost(data) {
  const title = normalizedString(data.title);
  if (!title) throw new RequestError(400, '标题不能为空');

  const date = normalizedDate(data.date);
  const description = normalizedString(data.description);
  const tags = normalizedTags(data.tags);
  const draft = Boolean(data.draft);
  const body = typeof data.body === 'string' ? data.body : '';
  const originalFile = data.originalFile ? validatePostFile(data.originalFile) : null;
  const file = originalFile ?? (await uniquePostFile(date, title));
  const existing = originalFile ? await readPost(originalFile) : null;
  const frontmatter = { ...(existing?.frontmatter ?? {}) };

  frontmatter.title = title;

  if (description) {
    frontmatter.description = description;
  } else {
    delete frontmatter.description;
  }

  frontmatter.date = date;

  if (tags.length > 0) {
    frontmatter.tags = tags;
  } else {
    delete frontmatter.tags;
  }

  if (draft) {
    frontmatter.draft = true;
  } else {
    delete frontmatter.draft;
  }

  await writeAtomically(path.join(LOGS_DIR, file), composeMarkdown(frontmatter, body));

  return postMeta(file, frontmatter);
}

async function saveImage(req) {
  const contentType = (req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
  const extension = IMAGE_TYPES.get(contentType);

  if (!extension) {
    throw new RequestError(415, '只支持 PNG、JPEG、WebP、GIF 或 AVIF 图片');
  }

  const body = await readBody(req, MAX_IMAGE_BYTES);
  if (body.length === 0) throw new RequestError(400, '图片为空');

  await mkdir(IMAGES_DIR, { recursive: true });
  const file = `image-${Date.now()}-${randomUUID().slice(0, 8)}.${extension}`;
  await writeAtomically(path.join(IMAGES_DIR, file), body);

  return {
    url: `./images/${file}`,
    body: `![image](./images/${file})`,
  };
}

async function handleApi(req, res, url) {
  if (req.method === 'GET' && url.pathname === '/__write/api/posts') {
    sendJson(res, 200, { posts: await listPosts() });
    return;
  }

  if (req.method === 'GET' && url.pathname === '/__write/api/post') {
    const file = validatePostFile(url.searchParams.get('file'));
    const { frontmatter, body } = await readPost(file);
    sendJson(res, 200, { ...postMeta(file, frontmatter), body });
    return;
  }

  if (req.method === 'POST' && url.pathname === '/__write/api/post') {
    if (!hasSameOrigin(req)) throw new RequestError(403, '只接受同源请求');
    const meta = await savePost(await readJsonBody(req));
    sendJson(res, 200, meta);
    return;
  }

  if (req.method === 'POST' && url.pathname === '/__write/api/image') {
    if (!hasSameOrigin(req)) throw new RequestError(403, '只接受同源请求');
    sendJson(res, 200, await saveImage(req));
    return;
  }

  throw new RequestError(404, '接口不存在');
}

async function handleWriter(req, res, url) {
  if (req.method === 'GET' && (url.pathname === '/write' || url.pathname === '/write/')) {
    send(
      res,
      200,
      await readFile(path.join(WRITER_DIR, 'index.html'), 'utf8'),
      'text/html; charset=utf-8',
    );
    return;
  }

  if (req.method === 'GET' && url.pathname === '/__write/writer.css') {
    send(
      res,
      200,
      await readFile(path.join(WRITER_DIR, 'writer.css'), 'utf8'),
      'text/css; charset=utf-8',
    );
    return;
  }

  if (req.method === 'GET' && url.pathname === '/__write/writer.js') {
    send(
      res,
      200,
      await readFile(path.join(WRITER_DIR, 'writer.js'), 'utf8'),
      'text/javascript; charset=utf-8',
    );
    return;
  }

  if (url.pathname.startsWith('/__write/api/')) {
    await handleApi(req, res, url);
    return;
  }

  throw new RequestError(404, '页面不存在');
}

export default function localWriterPlugin() {
  return {
    name: 'local-writer',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url) {
          next();
          return;
        }

        let url;
        try {
          url = new URL(req.url, 'http://localhost');
        } catch {
          next();
          return;
        }

        const isWriterPage = url.pathname === '/write' || url.pathname === '/write/';
        const isWriterAsset = url.pathname.startsWith('/__write/');

        if (!isWriterPage && !isWriterAsset) {
          next();
          return;
        }

        if (!isLoopback(req)) {
          send(res, 403, '仅限本机访问');
          return;
        }

        handleWriter(req, res, url).catch((error) => {
          if (res.writableEnded) return;

          if (error instanceof RequestError) {
            sendJson(res, error.status, { error: error.message });
            return;
          }

          console.error('[local-writer]', error);
          sendJson(res, 500, { error: '写入失败，请检查终端日志' });
        });
      });
    },
  };
}
