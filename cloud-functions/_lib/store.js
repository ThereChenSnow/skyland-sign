import { getStore } from '@edgeone/pages-blob';

// Blob 命名空间：首次调用 getStore 时平台会自动为当前项目创建
const STORE_NAME = 'skyland-sign';
const RUNS_PREFIX = 'runs/';
const MAX_RUNS = 120; // 最多保留最近 120 条记录
const TIMEZONE = 'Asia/Shanghai';

export function beijingDate(value) {
  const date = value instanceof Date ? value : new Date(value);
  try {
    return new Intl.DateTimeFormat('sv-SE', { timeZone: TIMEZONE }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export function getBlobStore() {
  return getStore(STORE_NAME);
}

function buildRunKey(ts) {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${RUNS_PREFIX}${String(ts).padStart(13, '0')}-${rand}.json`;
}

/**
 * 持久化一次签到结果，并清理超出上限的旧记录。
 * 返回写入的记录对象。
 */
export async function saveRun(_env, result, source, durationMs) {
  const store = getBlobStore();
  const ts = Date.now();
  const record = {
    id: `${ts}-${Math.random().toString(36).slice(2, 8)}`,
    time: new Date(ts).toISOString(),
    ts,
    date: beijingDate(ts),
    source,
    success: Boolean(result && result.success),
    push_success: result && result.push_success !== undefined ? result.push_success : null,
    duration_ms: durationMs,
    logs: result && Array.isArray(result.logs) ? result.logs.map((item) => String(item)) : [],
  };
  await store.setJSON(buildRunKey(ts), record, { cacheControl: 'no-store' });

  // 清理旧记录（失败不影响本次结果）
  try {
    const list = await store.list({ prefix: RUNS_PREFIX, consistency: 'strong' });
    const keys = list.blobs.map((b) => b.key).sort();
    if (keys.length > MAX_RUNS) {
      const stale = keys.slice(0, keys.length - MAX_RUNS);
      await Promise.all(stale.map((key) => store.delete(key).catch(() => {})));
    }
  } catch {
    // ignore prune errors
  }
  return record;
}

/**
 * 读取最近的签到记录（按时间倒序）。
 */
export async function loadRuns(limit = 40) {
  const store = getBlobStore();
  const list = await store.list({ prefix: RUNS_PREFIX, consistency: 'strong' });
  const keys = list.blobs.map((b) => b.key).sort().reverse();
  const selected = keys.slice(0, Math.max(1, limit));
  const rows = await Promise.all(
    selected.map(async (key) => {
      try {
        const record = await store.get(key, { type: 'json', consistency: 'strong' });
        return record && typeof record === 'object' ? record : null;
      } catch {
        return null;
      }
    }),
  );
  return { total: keys.length, records: rows.filter(Boolean) };
}

/**
 * 简单节流：同一时间窗口内只允许触发一次手动签到。
 */
export async function checkAndStampThrottle(minIntervalMs) {
  const store = getBlobStore();
  const now = Date.now();
  try {
    const last = await store.get('state/throttle.json', { type: 'json', consistency: 'strong' });
    if (last && typeof last.ts === 'number') {
      const elapsed = now - last.ts;
      if (elapsed >= 0 && elapsed < minIntervalMs) {
        return {
          allowed: false,
          retry_after: Math.max(1, Math.ceil((minIntervalMs - elapsed) / 1000)),
        };
      }
    }
    await store.setJSON('state/throttle.json', { ts: now }, { cacheControl: 'no-store' });
    return { allowed: true };
  } catch {
    // 存储异常时不阻塞签到
    return { allowed: true };
  }
}

const ACCOUNT_RE = /^\[([^\]]+)\]角色(.+?)\(([^)]+)\)(.*)$/;
const ACCOUNT_FAIL_RE = /^\[账号 (\d+)\/(\d+)\] 签到失败/;

/**
 * 从日志中解析角色签到信息：
 * [明日方舟]角色名#1234(官服)今日已签到
 * 多账号时还会解析 [账号 2/3] 签到失败...
 */
export function parseAccounts(logs) {
  const out = [];
  const seen = new Set();
  for (const raw of logs || []) {
    const line = String(raw).trim();
    const failMatch = ACCOUNT_FAIL_RE.exec(line);
    if (failMatch) {
      const key = `fail|${failMatch[1]}/${failMatch[2]}`;
      if (!seen.has(key)) {
        seen.add(key);
        out.push({ game: '账号', name: `${failMatch[1]}/${failMatch[2]}`, channel: '', signed: false });
      }
      continue;
    }
    const match = ACCOUNT_RE.exec(line);
    if (!match) continue;
    const key = `${match[1]}|${match[2]}|${match[3]}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const rest = match[4] || '';
    out.push({
      game: match[1],
      name: match[2],
      channel: match[3],
      signed: /已签到|签到成功/.test(rest),
    });
  }
  return out;
}