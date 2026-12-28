import { push } from './push.js';
import { start } from './skyland.js';
import { envBool, errorText, logError, redact } from './util.js';

export async function run(env) {
  let success;
  let logs;
  try {
    [success, logs] = await start(env);
  } catch (exc) {
    success = false;
    logs = [`启动失败：${redact(env, errorText(exc))}`];
    logError(env, logs[0]);
  }
  logs = logs.map((item) => redact(env, item));
  let pushSuccess;
  try {
    pushSuccess = await push(env, logs);
  } catch (exc) {
    pushSuccess = false;
    logError(env, `[Push] 失败：${redact(env, errorText(exc))}`);
  }
  return { success, push_success: pushSuccess, logs };
}

export function exitFailed(env, result) {
  const failed = !result.success && envBool(env, 'EXIT_WHEN_FAIL', true);
  const pushFailed = !result.push_success && envBool(env, 'EXIT_WHEN_PUSH_FAIL', false);
  return failed || pushFailed;
}