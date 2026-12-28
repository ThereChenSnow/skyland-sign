import { exitFailed, run } from '../../_lib/main.js';
import { checkAndStampThrottle, saveRun } from '../../_lib/store.js';

const MANUAL_THROTTLE_MS = 15000;

function jsonResponse(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body, null, 2), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  });
}

// EdgeOne Makers 定时任务（edgeone.json 的 schedules）会以 POST 请求触发该路径。
// 手动触发：curl -X POST https://<项目域名>/api/cron/sign
// 网页按钮：POST /api/cron/sign?source=web
export async function onRequestPost(context) {
  const env = { ...process.env, ...(context && context.env ? context.env : {}) };
  const request = context && context.request;
  let url = null;
  try {
    url = new URL(request.url);
  } catch {
    url = null;
  }
  const source = url && url.searchParams.get('source') === 'web' ? 'web' : 'cron';

    // 可选保护：若配置了 TRIGGER_KEY，网页手动触发时还需提供相同的 key。
  // 定时任务（不带 source=web）不校验 TRIGGER_KEY，避免定时调用无法携带密钥而失败。
  const triggerKey = String(env.TRIGGER_KEY || '').trim();
  if (triggerKey && source === 'web') {
    const provided = (request && request.headers.get('x-trigger-key'))
      || (url && url.searchParams.get('key'))
      || '';
    if (provided !== triggerKey) {
      return jsonResponse({ success: false, error: 'Unauthorized', message: '触发密钥不正确' }, 401);
    }
  }

  // 网页手动触发做简单节流，避免连续点击刷接口（定时任务不受影响）
  if (source === 'web') {
    const gate = await checkAndStampThrottle(MANUAL_THROTTLE_MS);
    if (!gate.allowed) {
      return jsonResponse(
        {
          success: false,
          error: 'Too Many Requests',
          message: `操作太频繁，请 ${gate.retry_after} 秒后再试`,
          retry_after: gate.retry_after,
        },
        429,
        { 'Retry-After': String(gate.retry_after) },
      );
    }
  }

  const started = Date.now();
  const result = await run(env);
  const durationMs = Date.now() - started;

  let recorded = false;
  let recordId = null;
  let storageError;
  try {
    const record = await saveRun(env, result, source, durationMs);
    recorded = true;
    recordId = record.id;
  } catch (err) {
    storageError = String((err && err.message) || err);
  }

  const failed = exitFailed(env, result);
  const body = {
    ...result,
    source,
    duration_ms: durationMs,
    recorded,
    record_id: recordId,
  };
  if (storageError) body.storage_error = storageError;
  return jsonResponse(body, failed ? 500 : 200);
}

export async function onRequest(context) {
  const method = context && context.request ? context.request.method : 'GET';
  if (method !== 'POST') {
    return jsonResponse({ error: 'Method Not Allowed', hint: '请使用 POST 触发签到' }, 405, { Allow: 'POST' });
  }
  return onRequestPost(context);
}