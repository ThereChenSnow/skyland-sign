import { errorText } from './util.js';

const DEFAULT_TIMEOUT_MS = 20000;

function requestErrorName(err) {
  if (!err) return 'RequestException';
  if (err.name === 'TimeoutError' || err.name === 'AbortError') return 'Timeout';
  if (err.cause && err.cause.code) return err.cause.code;
  if (err.code) return err.code;
  return err.name || 'RequestException';
}

/**
 * Minimal fetch wrapper returning a Python-requests-like response object:
 * { status, ok, headers, text(), json() }
 */
export async function httpRequest(env, method, url, options = {}) {
  const {
    headers = {},
    json,
    body,
    raiseForStatus = true,
    timeoutMs = DEFAULT_TIMEOUT_MS,
  } = options;

  const host = new URL(url).hostname || 'remote service';
  const finalHeaders = { ...headers };
  let payload = body;

  if (json !== undefined && json !== null) {
    payload = JSON.stringify(json);
    const hasContentType = Object.keys(finalHeaders).some((k) => k.toLowerCase() === 'content-type');
    if (!hasContentType) finalHeaders['Content-Type'] = 'application/json';
  }

  let res;
  try {
    res = await fetch(url, {
      method,
      headers: finalHeaders,
      body: method === 'GET' || method === 'HEAD' ? undefined : payload,
      redirect: 'follow',
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    throw new Error(`${host} 请求失败（${requestErrorName(err)}）`);
  }

  const text = await res.text();
  const response = {
    status: res.status,
    ok: res.ok,
    headers: res.headers,
    text: () => text,
    json: () => JSON.parse(text),
  };

  if (raiseForStatus && !(res.status >= 200 && res.status < 300)) {
    throw new Error(`${host} 请求失败（HTTP ${res.status}）`);
  }
  return response;
}

export async function safeErrorMessage(exc) {
  return errorText(exc);
}