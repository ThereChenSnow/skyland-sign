import { httpRequest } from './http.js';
import { errorText, logError, logInfo, redact, registerSecret } from './util.js';

// push/ 目录的 Node.js 移植：Server酱 Max、PushPlus、Qmsg

const MAX_DESP_BYTES = 32768;
const TRUNCATION_SUFFIX = '\n\n...(内容过长已截断)';
const SENDKEY_RE = /^scx-([1-9][0-9]{0,19})-([A-Za-z0-9]+)$/;

function todayString(env) {
  const tz = env && env.TZ ? env.TZ : 'Asia/Shanghai';
  try {
    return new Intl.DateTimeFormat('sv-SE', { timeZone: tz }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function decodeUtf8Ignore(buffer) {
  let end = buffer.length;
  let i = end - 1;
  while (i >= 0 && (buffer[i] & 0xc0) === 0x80) i--;
  if (i >= 0) {
    const b = buffer[i];
    let need = 1;
    if ((b & 0xe0) === 0xc0) need = 2;
    else if ((b & 0xf0) === 0xe0) need = 3;
    else if ((b & 0xf8) === 0xf0) need = 4;
    if (end - i < need) end = i;
  }
  return buffer.subarray(0, end).toString('utf-8');
}

function truncateUtf8(text, maxBytes = MAX_DESP_BYTES) {
  if (Buffer.byteLength(text, 'utf-8') <= maxBytes) return text;
  const suffixBytes = Buffer.byteLength(TRUNCATION_SUFFIX, 'utf-8');
  if (maxBytes < suffixBytes) {
    return decodeUtf8Ignore(Buffer.from(text, 'utf-8').subarray(0, maxBytes));
  }
  const budget = maxBytes - suffixBytes;
  const prefix = decodeUtf8Ignore(Buffer.from(text, 'utf-8').subarray(0, budget)).replace(/\s+$/u, '');
  return prefix + TRUNCATION_SUFFIX;
}

function formatServerchanDesp(allLogs) {
  if (!allLogs.length) return '今日无可用账号或无输出';
  const lines = [];
  for (const item of allLogs) {
    for (const line of String(item).replace(/\r\n/g, '\n').split('\n')) lines.push(line);
  }
  return truncateUtf8(lines.map((line) => line.replace(/\s+$/u, '')).join('  \n'));
}

function formatHttpError(env, response) {
  const parts = [`HTTP ${response.status}`];
  let data = null;
  try {
    data = response.json();
  } catch {
    data = null;
  }
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    const code = data.code || data.error;
    const scope = data.scope;
    const message = data.message;
    if (code) parts.push(`code=${code}`);
    if (scope) parts.push(`scope=${scope}`);
    if (message) parts.push(`message=${message}`);
  }
  const retryAfter = response.headers && response.headers.get ? response.headers.get('retry-after') : null;
  if (retryAfter) parts.push(`Retry-After=${retryAfter}s`);
  const requestId = response.headers && response.headers.get ? response.headers.get('x-request-id') : null;
  if (requestId) parts.push(`X-Request-ID=${requestId}`);
  return redact(env, parts.join(', '));
}

async function checkResponse(env, response, channel, field, expected) {
  const data = response.json();
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error(`${channel} 返回格式不正确`);
  }
  if (data[field] !== expected) {
    const message = data.message || data.msg || '未知业务错误';
    logError(env, `${channel} 推送请求被拒绝：${redact(env, message)}`);
    return false;
  }
  logInfo(env, `${channel} 推送请求已被服务端接受`);
  return true;
}

async function pushServerchanMax(env, allLogs) {
  const sendkey = String(env.SERVERCHAN_SENDKEY || '').trim();
  if (!sendkey) return null;
  registerSecret(sendkey);
  const match = SENDKEY_RE.exec(sendkey);
  if (!match) throw new Error('Server酱 Max SendKey 格式应为 scx-<uid>-<token>');
  const api = `https://${match[1]}.max.ft07.com/v1/send`;
  const payload = {
    title: `森空岛自动签到结果 - ${todayString(env)}`,
    desp: formatServerchanDesp(allLogs),
  };
  const body = Buffer.from(JSON.stringify(payload), 'utf-8');
  const response = await httpRequest(env, 'POST', api, {
    headers: {
      Authorization: `Bearer ${sendkey}`,
      'Content-Type': 'application/json; charset=utf-8',
    },
    body,
    raiseForStatus: false,
  });
  if (!(response.status >= 200 && response.status < 300)) {
    logError(env, `Server酱 Max 推送失败：${formatHttpError(env, response)}`);
    return false;
  }
  const data = response.json();
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('Server酱 Max 返回格式不正确');
  }
  const messageId = data.message_id || data.pushid;
  const hasError =
    Boolean(data.error) ||
    (data.code !== undefined && data.code !== null && data.code !== 0 && data.code !== '0');
  if (hasError || typeof messageId !== 'string' || !messageId.trim()) {
    const message = data.message || data.error || data.code || '未知业务错误';
    logError(env, `Server酱 Max 推送请求被拒绝：${redact(env, message)}`);
    return false;
  }
  logInfo(env, 'Server酱 Max 推送请求已被服务端接受');
  return true;
}

async function pushPushplus(env, allLogs) {
  const token = String(env.PUSHPLUS_TOKEN || '').trim();
  if (!token) return null;
  registerSecret(token);
  const payload = {
    token,
    title: `森空岛自动签到结果 - ${todayString(env)}`,
    content: allLogs.join('\n') || '今日无可用账号或无输出',
    topic: String(env.TOPIC || '').trim(),
    template: 'txt',
  };
  const response = await httpRequest(env, 'POST', 'https://www.pushplus.plus/send', { json: payload });
  return checkResponse(env, response, 'PushPlus', 'code', 200);
}

async function pushQmsg(env, allLogs) {
  const token = String(env.QMSG_TOKEN || '').trim();
  if (!token) return null;
  registerSecret(token);
  const title = `森空岛自动签到结果 - ${todayString(env)}`;
  const payload = {
    msg: title + '\n' + (allLogs.join('\n') || '今日无可用账号或无输出'),
    qq: String(env.QQ || '').trim(),
    bot: String(env.BOT || '').trim(),
  };
  const api = `https://qmsg.zendee.cn/jsend/${encodeURIComponent(token).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase())}`;
  const response = await httpRequest(env, 'POST', api, { json: payload });
  return checkResponse(env, response, 'Qmsg', 'success', true);
}

export async function push(env, allLogs) {
  let success = true;
  const logs = allLogs.map((line) => redact(env, line));
  const pushers = [
    ['serverchan_max', pushServerchanMax],
    ['pushplus', pushPushplus],
    ['qmsg', pushQmsg],
  ];
  for (const [name, pusher] of pushers) {
    try {
      const accepted = await pusher(env, logs);
      if (accepted === false) success = false;
    } catch (exc) {
      logError(env, `[Push] ${name} 失败：${redact(env, errorText(exc))}`);
      success = false;
    }
  }
  return success;
}