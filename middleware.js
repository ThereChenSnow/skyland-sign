// EdgeOne Makers 中间件：站点访问密码保护
//
// 环境变量：
//   ACCESS_PASSWORD  站点访问密码（必填）
//
// 保护范围：
//   - 首页与静态资源：未登录返回密码登录页
//   - GET /api/status：未登录返回 401 JSON
//   - POST /api/cron/sign?source=web：未登录返回 401 JSON
//   - POST /api/cron/sign（定时任务调用，不带 source=web）：直接放行，保证每天自动签到正常执行

const COOKIE_NAME = 'skyland_auth';
const COOKIE_MAX_AGE = 7 * 24 * 60 * 60; // 7 天
const SESSION_SALT = 'skyland-sign-session-v1';
const encoder = new TextEncoder();

function readEnv(context) {
  const env = {};
  if (typeof process !== 'undefined' && process.env) {
    Object.assign(env, process.env);
  }
  if (context && context.env) {
    Object.assign(env, context.env);
  }
  return env;
}

function getPassword(context) {
  const env = readEnv(context);
  return typeof env.ACCESS_PASSWORD === 'string' ? env.ACCESS_PASSWORD.trim() : '';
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

async function sessionToken(password) {
  return sha256Hex(`${SESSION_SALT}:${password}`);
}

function readCookie(request, name) {
  const raw = request.headers.get('cookie') || '';
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    if (part.slice(0, idx).trim() === name) {
      return part.slice(idx + 1).trim();
    }
  }
  return '';
}

async function isAuthed(request, password) {
  const provided = readCookie(request, COOKIE_NAME);
  if (!provided) return false;
  const expected = await sessionToken(password);
  return safeEqual(provided, expected);
}

function baseHeaders(extra = {}) {
  return {
    'Cache-Control': 'no-store, max-age=0',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'X-Robots-Tag': 'noindex, nofollow',
    ...extra,
  };
}

function jsonResponse(body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body, null, 2), {
    status,
    headers: baseHeaders({
      'Content-Type': 'application/json; charset=utf-8',
      ...extra,
    }),
  });
}

function htmlResponse(html, status = 200, extra = {}) {
  return new Response(html, {
    status,
    headers: baseHeaders({
      'Content-Type': 'text/html; charset=utf-8',
      ...extra,
    }),
  });
}

const PAGE_STYLE = `
  *{box-sizing:border-box}
  html,body{margin:0;padding:0}
  body{
    min-height:100vh;display:grid;place-items:center;padding:24px;
    background:
      radial-gradient(900px 520px at 86% -10%, rgba(47,227,208,.12), transparent 62%),
      radial-gradient(760px 460px at -10% 22%, rgba(255,191,71,.08), transparent 58%),
      #0a0e13;
    color:#e8eef5;
    font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif;
    line-height:1.6;
  }
  .card{
    width:min(420px,100%);padding:30px 28px 26px;border-radius:16px;
    background:linear-gradient(180deg,rgba(23,32,44,.94),rgba(14,20,28,.96));
    border:1px solid rgba(148,180,210,.16);
    box-shadow:0 24px 60px rgba(0,0,0,.42);
  }
  .brand{display:flex;align-items:center;gap:12px;margin-bottom:20px}
  .mark{
    width:42px;height:42px;border-radius:12px;flex:none;display:grid;place-items:center;
    background:linear-gradient(145deg,rgba(47,227,208,.18),rgba(47,227,208,.04));
    border:1px solid rgba(47,227,208,.36);
  }
  .mark svg{width:24px;height:24px}
  .eyebrow{
    font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:10.5px;
    letter-spacing:.2em;text-transform:uppercase;color:#2fe3d0;opacity:.9;
  }
  h1{margin:1px 0 0;font-size:20px;letter-spacing:.02em}
  p.desc{margin:0 0 18px;color:#8b9bae;font-size:13px}
  label{display:block;margin-bottom:7px;color:#a9b8c8;font-size:12.5px;font-weight:600}
  input[type=password]{
    width:100%;padding:12px 14px;border-radius:11px;border:1px solid rgba(148,180,210,.22);
    background:#0b1118;color:#e8eef5;font-size:15px;outline:none;
  }
  input[type=password]:focus{border-color:#2fe3d0;box-shadow:0 0 0 3px rgba(47,227,208,.12)}
  button{
    width:100%;margin-top:14px;padding:12px 16px;border:0;border-radius:11px;cursor:pointer;
    color:#04211f;font-weight:700;font-size:14.5px;
    background:linear-gradient(135deg,#37eedb,#1fb9cc);
    box-shadow:0 10px 26px rgba(31,200,210,.25);
  }
  button:hover{filter:brightness(1.05)}
  .error{
    margin:0 0 14px;padding:9px 12px;border-radius:9px;font-size:12.5px;
    color:#ffc0c0;background:rgba(255,107,107,.1);border:1px solid rgba(255,107,107,.28);
  }
  .hint{margin:14px 0 0;color:#627284;font-size:11.5px;text-align:center}
`;

function loginPage(errorMessage = '') {
  const error = errorMessage
    ? `<div class="error" role="alert">${errorMessage}</div>`
    : '';
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="robots" content="noindex, nofollow">
<title>森空岛签到 · 访问验证</title>
<style>${PAGE_STYLE}</style>
</head>
<body>
  <main class="card">
    <div class="brand">
      <div class="mark" aria-hidden="true">
        <svg viewBox="0 0 32 32" fill="none"><path d="M16 3 28 16 16 29 4 16Z" stroke="#2fe3d0" stroke-width="2.2"/><circle cx="16" cy="16" r="3.4" fill="#ffbf47"/></svg>
      </div>
      <div>
        <div class="eyebrow">Private Panel</div>
        <h1>森空岛每日签到</h1>
      </div>
    </div>
    <p class="desc">请输入站点访问密码后查看签到状态与记录。</p>
    ${error}
    <form method="post" action="/api/auth">
      <label for="password">访问密码</label>
      <input id="password" name="password" type="password" autocomplete="current-password" placeholder="请输入访问密码" required autofocus>
      <button type="submit">进入面板</button>
    </form>
    <p class="hint">登录状态保持 7 天 · 可在面板内点击「退出」清除</p>
  </main>
</body>
</html>`;
}

function setupPage() {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="robots" content="noindex, nofollow">
<title>森空岛签到 · 未配置访问密码</title>
<style>${PAGE_STYLE}</style>
</head>
<body>
  <main class="card">
    <div class="brand">
      <div class="mark" aria-hidden="true">
        <svg viewBox="0 0 32 32" fill="none"><path d="M16 3 28 16 16 29 4 16Z" stroke="#2fe3d0" stroke-width="2.2"/><circle cx="16" cy="16" r="3.4" fill="#ffbf47"/></svg>
      </div>
      <div>
        <div class="eyebrow">Setup Required</div>
        <h1>需要配置访问密码</h1>
      </div>
    </div>
    <p class="desc">站点已启用访问保护，但当前项目尚未设置 <b>ACCESS_PASSWORD</b> 环境变量。</p>
    <p class="desc">请到 EdgeOne 项目 → 环境变量，添加 <b>ACCESS_PASSWORD</b> 并重新部署后再访问。</p>
  </main>
</body>
</html>`;
}

export async function middleware(context) {
  const request = context && context.request;
  if (!request) return new Response('Bad Request', { status: 400 });

  const url = new URL(request.url);
  const path = url.pathname;
  const host = url.hostname;
  const isLocalHost = host === 'localhost' || host === '127.0.0.1' || host === '::1';
  const isHttps = !isLocalHost;
  const password = getPassword(context);
  const isWebTrigger = path === '/api/cron/sign' && url.searchParams.get('source') === 'web';

  // 退出登录：清除 Cookie 并回到登录页
  if (path === '/api/logout') {
    const clear = `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${isHttps ? '; Secure' : ''}`;
    return new Response(null, {
      status: 303,
      headers: baseHeaders({ Location: '/', 'Set-Cookie': clear }),
    });
  }

  // 登录提交由云函数 /api/auth 处理（中间件拿不到 POST 正文）
  if (path === '/api/auth') {
    return context.next();
  }

  // 未配置密码：API 返回 503，页面显示配置指引；定时签到继续放行
  if (!password) {
    if (path === '/api/cron/sign' && !isWebTrigger) {
      return context.next();
    }
    if (path.startsWith('/api/')) {
      return jsonResponse({
        ok: false,
        error: 'AccessPasswordNotConfigured',
        message: '站点未配置 ACCESS_PASSWORD，请先在 EdgeOne 环境变量中设置后重新部署',
      }, 503);
    }
    return htmlResponse(setupPage(), 503);
  }

  // 定时任务调用（不带 source=web）不经过站点密码，保持每日自动签到可用
  if (path === '/api/cron/sign' && !isWebTrigger) {
    return context.next();
  }

  const authenticated = await isAuthed(request, password);

  if (authenticated) {
    return context.next();
  }

  // 未登录：API 返回 401 JSON，其余请求返回密码登录页
  if (path.startsWith('/api/')) {
    const message = isWebTrigger ? '请先输入访问密码后再触发签到' : '请先输入访问密码';
    return jsonResponse({ ok: false, success: false, error: 'Unauthorized', message }, 401);
  }
  return htmlResponse(loginPage(url.searchParams.get('error') === '1' ? '密码不正确，请重试' : ''), 200);
}

export const config = {
  matcher: ['/:path*'],
};
