import { beijingDate, loadRuns, parseAccounts } from '../_lib/store.js';

const SCHEDULE_CRON = '0 9 * * *';
const SCHEDULE_TIMEZONE = 'Asia/Shanghai';
const DAY_MS = 24 * 60 * 60 * 1000;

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

function publicRecord(record) {
  const logs = Array.isArray(record.logs) ? record.logs.map((item) => String(item)) : [];
  const summary = logs.join(' / ').replace(/\s+/g, ' ').trim().slice(0, 180);
  return {
    id: record.id || '',
    time: record.time || new Date(record.ts || Date.now()).toISOString(),
    ts: typeof record.ts === 'number' ? record.ts : Date.parse(record.time) || 0,
    date: record.date || beijingDate(record.time || Date.now()),
    source: record.source === 'web' ? 'web' : 'cron',
    success: Boolean(record.success),
    push_success: record.push_success === undefined ? null : record.push_success,
    duration_ms: typeof record.duration_ms === 'number' ? record.duration_ms : null,
    summary: summary || (record.success ? '签到完成' : '签到失败'),
    logs,
  };
}

function buildSummary(records, now, env) {
  const today = beijingDate(now);
  const scheduledToday = new Date(`${today}T09:00:00+08:00`);
  const nextRun = now.getTime() < scheduledToday.getTime()
    ? scheduledToday
    : new Date(scheduledToday.getTime() + DAY_MS);

  const todayRuns = records.filter((r) => beijingDate(r.time) === today);
  const todayRun = todayRuns[0] || null;

  let todayStatus;
  if (todayRun) {
    todayStatus = todayRun.success ? 'success' : 'failed';
  } else if (now.getTime() < scheduledToday.getTime()) {
    todayStatus = 'waiting';
  } else {
    todayStatus = 'missed';
  }

  // 连续签到天数：从今天（若今天未成功则从昨天）往前数连续成功的天数
  const successDays = new Set();
  for (const r of records) {
    if (r.success) successDays.add(beijingDate(r.time));
  }
  let streak = 0;
  if (successDays.size) {
    let cursor = new Date(`${today}T00:00:00+08:00`).getTime();
    if (!successDays.has(today)) cursor -= DAY_MS;
    while (successDays.has(beijingDate(new Date(cursor)))) {
      streak += 1;
      cursor -= DAY_MS;
    }
  }

  const lastSuccess = records.find((r) => r.success) || null;
  const recent = records.slice(0, 30);
  const recentSuccess = recent.filter((r) => r.success).length;

  const accounts = parseAccounts([
    ...((lastSuccess && lastSuccess.logs) || []),
    ...((todayRun && todayRun.logs) || []),
  ]);

  return {
    today,
    today_status: todayStatus,
    today_run: todayRun,
    last_run: records[0] || null,
    last_success: lastSuccess,
    streak,
    recent_total: recent.length,
    recent_success: recentSuccess,
    accounts,
    push_configured: Boolean(env && (env.SERVERCHAN_SENDKEY || env.PUSHPLUS_TOKEN || env.QMSG_TOKEN)),
    schedule: {
      cron: SCHEDULE_CRON,
      timezone: SCHEDULE_TIMEZONE,
      next_run: nextRun.toISOString(),
    },
  };
}

export async function onRequest(context) {
  const request = context && context.request;
  const method = request ? request.method : 'GET';
  if (method !== 'GET' && method !== 'HEAD') {
    return jsonResponse({ ok: false, error: 'Method Not Allowed' }, 405, { Allow: 'GET, HEAD' });
  }

  const env = { ...process.env, ...(context && context.env ? context.env : {}) };
  try {
    const { total, records } = await loadRuns(40);
    const now = new Date();
    const normalized = records.map(publicRecord);
    const summary = buildSummary(normalized, now, env);

    return jsonResponse({
      ok: true,
      now: now.toISOString(),
      today: summary.today,
      schedule: summary.schedule,
      summary: {
        today_status: summary.today_status,
        today_run: summary.today_run,
        last_run: summary.last_run,
        last_success: summary.last_success,
        streak: summary.streak,
        total_runs: total,
        recent_total: summary.recent_total,
        recent_success: summary.recent_success,
        accounts: summary.accounts,
        push_configured: summary.push_configured,
      },
      records: normalized,
    });
  } catch (err) {
    return jsonResponse(
      { ok: false, error: 'StatusUnavailable', message: String((err && err.message) || err) },
      500,
    );
  }
}