const secrets = new Set();

function pyQuote(value, plus = false) {
  const encoded = encodeURIComponent(value).replace(
    /[!'()*]/g,
    (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase(),
  );
  return plus ? encoded.replace(/%20/g, '+') : encoded;
}

export function registerSecret(value) {
  if (typeof value === 'string' && value) {
    secrets.add(value);
    secrets.add(pyQuote(value));
    secrets.add(pyQuote(value, true));
  }
  return value;
}

const ENV_SECRET_KEYS = ['TOKEN', 'SERVERCHAN_SENDKEY', 'PUSHPLUS_TOKEN', 'PUSHPLUSH_TOKEN', 'QMSG_TOKEN'];

export function redact(env, value) {
  if (env) {
    for (const key of ENV_SECRET_KEYS) registerSecret(env[key]);
  }
  let text = String(value);
  const sorted = [...secrets].sort((a, b) => b.length - a.length);
  for (const secret of sorted) {
    if (secret) text = text.split(secret).join('*****');
  }
  return text;
}

export function envBool(env, name, defaultValue = false) {
  const value = env ? env[name] : undefined;
  if (value === undefined || value === null) return defaultValue;
  const normalized = String(value).trim().toLowerCase();
  if (['1', 'true', 'yes', 'on'].includes(normalized)) return true;
  if (['0', 'false', 'no', 'off', ''].includes(normalized)) return false;
  throw new Error(`${name} 必须填写 on/off、true/false 或 1/0`);
}

function timestamp() {
  const d = new Date();
  const p = (n, w = 2) => String(n).padStart(w, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())},${p(d.getMilliseconds(), 3)}`;
}

export function logInfo(env, message) {
  console.log(`${timestamp()} - INFO - ${redact(env, message)}`);
}

export function logError(env, message) {
  console.error(`${timestamp()} - ERROR - ${redact(env, message)}`);
}

export function errorText(exc) {
  if (exc instanceof Error) return exc.message || exc.name || String(exc);
  return String(exc);
}