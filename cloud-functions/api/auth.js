// 登录接口：POST /api/auth
// 校验表单中的 password 是否等于环境变量 ACCESS_PASSWORD，成功后写入 HttpOnly Cookie。
// 会话 Cookie 值与 middleware.js 中的 sessionToken() 保持一致。

const COOKIE_NAME = 'skyland_auth';
const COOKIE_MAX_AGE = 7 * 24 * 60 * 60; // 7 天
const SESSION_SALT = 'skyland-sign-session-v1';
const encoder = new TextEncoder();

function jsonResponse(body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body, null, 2), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, max-age=0',
      'X-Content-Type-Options': 'nosniff',
      ...extra,
    },
  });
}

async function sha256Hex(text) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(text));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function safeEqual(a, b) {
  const left = encoder.encode(String(a));
  const right = encoder.encode(String(b));
  let diff = left.length ^ right.length;
  const max = Math.max(left.length, right.length);
  for (let i = 0; i < max; i += 1) {
    diff |= (left[i] || 0) ^ (right[i] || 0);
  }
  return diff === 0;
}

export async function onRequestPost(context) {
  const request = context && context.request;
  const env = { ...process.env, ...(context && context.env ? context.env : {}) };
  const password = typeof env.ACCESS_PASSWORD === 'string' ? env.ACCESS_PASSWORD.trim() : '';

  let url;
  try {
    url = new URL(request.url);
  } catch {
    url = new URL('http://localhost/');
  }
  const host = url.hostname;
  const isLocalHost = host === 'localhost' || host === '127.0.0.1' || host === '::1';
  const isHttps = !isLocalHost;

  if (!password) {
    return jsonResponse({
      ok: false,
      error: 'AccessPasswordNotConfigured',
      message: '站点未配置 ACCESS_PASSWORD，请先在 EdgeOne 环境变量中设置后重新部署',
    }, 503);
  }

  let provided = '';
  try {
    const text = await request.text();
    provided = (new URLSearchParams(text).get('password') || '').trim();
  } catch {
    provided = '';
  }

  let ok = false;
  if (provided) {
    const [a, b] = await Promise.all([sha256Hex(provided), sha256Hex(password)]);
    ok = safeEqual(a, b);
  }

  if (!ok) {
    return new Response(null, {
      status: 303,
      headers: {
        Location: '/?error=1',
        'Cache-Control': 'no-store, max-age=0',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  const token = await sha256Hex(`${SESSION_SALT}:${password}`);
  const cookie = `${COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${COOKIE_MAX_AGE}${isHttps ? '; Secure' : ''}`;

  return new Response(null, {
    status: 303,
    headers: {
      Location: '/',
      'Set-Cookie': cookie,
      'Cache-Control': 'no-store, max-age=0',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

export async function onRequest(context) {
  const method = context && context.request ? context.request.method : 'GET';
  if (method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Method Not Allowed' }, 405, { Allow: 'POST' });
  }
  return onRequestPost(context);
}
