import crypto from 'node:crypto';
import { getDId } from './did.js';
import { httpRequest } from './http.js';
import { errorText, logError, logInfo, redact, registerSecret } from './util.js';

// skyland.py 的 Node.js 移植：使用鹰角通行证 Token 获取 cred，再签到森空岛绑定的角色。

const APP_CODE = '4ca99fa6b56cc2ba';

const UA =
  'Mozilla/5.0 (Linux; Android 12; SM-A5560 Build/V417IR; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/101.0.4951.61 Safari/537.36; SKLand/1.52.1';

const BASE_HEADER = {
  cred: '',
  'User-Agent': UA,
  'X-Requested-With': 'com.hypergryph.skland',
};

const SIGN_URL = {
  arknights: 'https://zonai.skland.com/api/v1/game/attendance',
  endfield: 'https://zonai.skland.com/web/v1/game/endfield/attendance',
};
const BINDING_URL = 'https://zonai.skland.com/api/v1/game/player/binding';
const GRANT_CODE_URL = 'https://as.hypergryph.com/user/oauth2/v2/grant';
const CRED_CODE_URL = 'https://zonai.skland.com/web/v1/user/auth/generate_cred_by_code';

const ALREADY_SIGNED_MESSAGES = new Set([
  '请勿重复签到！',
  '请勿重复签到',
  '请勿重复签到!',
  '今日已签到',
  '今天已经签到了',
  'Please do not sign in again!',
]);

function parseUserToken(value) {
  if (typeof value !== 'string') throw new Error('Token 必须是字符串');
  const t = value.trim();
  let parsed;
  try {
    parsed = JSON.parse(t);
  } catch {
    if (t.startsWith('{') || t.startsWith('[')) throw new Error('Token JSON 格式不正确');
    return registerSecret(t);
  }
  if (typeof parsed === 'string') return registerSecret(parsed.trim());
  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && parsed.data && typeof parsed.data === 'object') {
    const content = parsed.data.content;
    if (typeof content === 'string' && content.trim()) return registerSecret(content.trim());
  }
  throw new Error('Token JSON 必须包含字符串 data.content');
}

function parseTokens(text) {
  let values;
  if (Array.isArray(text)) {
    values = text;
  } else {
    const raw = String(text ?? '').trim();
    if (!raw) return [];
    let parsed;
    let isJson = true;
    try {
      parsed = JSON.parse(raw);
    } catch {
      isJson = false;
    }
    if (isJson) {
      values = Array.isArray(parsed) ? parsed : [parsed];
    } else {
      values = [];
      for (const lineRaw of raw.split(/\r?\n/)) {
        const line = lineRaw.trim();
        if (!line) continue;
        if (line.startsWith('{') || line.startsWith('[') || line.startsWith('"')) {
          values.push(line);
        } else {
          values.push(...line.split(','));
        }
      }
    }
  }
  const result = [];
  for (let value of values) {
    if (value && typeof value === 'object') value = JSON.stringify(value);
    const token = parseUserToken(value);
    if (token && !result.includes(token)) result.push(token);
  }
  return result;
}

function alreadySigned(resp) {
  const message = resp && resp.message;
  return typeof message === 'string' && ALREADY_SIGNED_MESSAGES.has(message.trim());
}

class SkylandSession {
  constructor(env) {
    this.env = env;
    this.dId = '';
    this.token = '';
    this.header = { ...BASE_HEADER };
  }

  async ensureDid() {
    if (!this.dId) this.dId = await getDId(this.env);
    return this.dId;
  }

  async loginHeaders() {
    const did = await this.ensureDid();
    return {
      'User-Agent': UA,
      dId: did,
      'X-Requested-With': 'com.hypergryph.skland',
    };
  }

  generateSignature(path, bodyOrQuery) {
    const t = String(Math.floor(Date.now() / 1000));
    const headerCa = {
      platform: '3',
      timestamp: t,
      dId: this.dId,
      vName: '1.0.0',
    };
    const s = path + bodyOrQuery + t + JSON.stringify(headerCa);
    const hexS = crypto.createHmac('sha256', this.token).update(s, 'utf-8').digest('hex');
    const sign = crypto.createHash('md5').update(hexS, 'utf-8').digest('hex');
    return { sign, headerCa };
  }

  signHeaders(url, method, body, baseHeader) {
    const h = { ...baseHeader };
    const parsed = new URL(url);
    let bodyOrQuery;
    if (method.toLowerCase() === 'get') {
      bodyOrQuery = parsed.search ? parsed.search.slice(1) : '';
    } else {
      bodyOrQuery = body !== null && body !== undefined ? JSON.stringify(body) : '';
    }
    const { sign, headerCa } = this.generateSignature(parsed.pathname, bodyOrQuery);
    h.sign = sign;
    Object.assign(h, headerCa);
    return h;
  }

  async getGrantCode(token) {
    registerSecret(token);
    const response = await httpRequest(this.env, 'POST', GRANT_CODE_URL, {
      json: { appCode: APP_CODE, token, type: 0 },
      headers: await this.loginHeaders(),
      raiseForStatus: false,
    });
    if (response.status !== 200) throw new Error(`获得认证代码失败：HTTP ${response.status}`);
    const resp = response.json();
    if (resp.status !== 0) throw new Error(`获得认证代码失败：${resp.msg}`);
    return registerSecret(resp.data.code);
  }

  async getCred(grant) {
    const resp = await httpRequest(this.env, 'POST', CRED_CODE_URL, {
      json: { code: grant, kind: 1 },
      headers: await this.loginHeaders(),
    }).then((r) => r.json());
    if (resp.code !== 0) throw new Error(`获得cred失败：${resp.message}`);
    registerSecret(resp.data.cred);
    registerSecret(resp.data.token);
    return resp.data;
  }

  async getCredByToken(token) {
    const grant = await this.getGrantCode(token);
    return this.getCred(grant);
  }

  async getBindingList() {
    const headers = this.signHeaders(BINDING_URL, 'get', null, this.header);
    const resp = await httpRequest(this.env, 'GET', BINDING_URL, { headers }).then((r) => r.json());
    if (resp.code !== 0) {
      throw new Error(`请求角色列表失败：${resp.message ?? '未知错误'}；请检查账号凭据`);
    }
    const list = [];
    for (const item of resp.data.list || []) {
      if (!['arknights', 'endfield'].includes(item.appCode)) continue;
      for (const binding of item.bindingList || []) {
        binding.appCode = item.appCode;
        list.push(binding);
      }
    }
    return list;
  }

  parseAttendanceResponse(httpResp, url) {
    const statusCode = typeof httpResp.status === 'number' ? httpResp.status : 200;
    const is2xx = statusCode >= 200 && statusCode < 300;
    const host = new URL(url).hostname || 'remote service';
    let resp;
    try {
      resp = httpResp.json();
    } catch {
      if (!is2xx) throw new Error(`${host} 请求失败（HTTP ${statusCode}）`);
      throw new Error(`${host} 返回了非 JSON 响应`);
    }
    if (!resp || typeof resp !== 'object' || Array.isArray(resp)) {
      if (!is2xx) throw new Error(`${host} 请求失败（HTTP ${statusCode}）`);
      throw new Error(`${host} 返回了非对象 JSON`);
    }
    if (is2xx && resp.code === 0) return { state: 'ok', resp };
    if ((is2xx || statusCode === 403) && resp.code !== 0 && alreadySigned(resp)) {
      return { state: 'already_signed', resp };
    }
    const message = resp.message;
    if (typeof message === 'string' && message.trim()) {
      const cleanMessage = redact(this.env, message.trim());
      if (!is2xx && statusCode !== 403) return { state: 'error', resp: `HTTP ${statusCode}: ${cleanMessage}` };
      return { state: 'error', resp: cleanMessage };
    }
    if (!is2xx) throw new Error(`${host} 请求失败（HTTP ${statusCode}）`);
    return { state: 'error', resp: redact(this.env, String(resp.message ?? '未知错误')) };
  }

  async signForArknights(data) {
    const body = { gameId: data.gameId, uid: data.uid };
    const url = SIGN_URL.arknights;
    const headers = this.signHeaders(url, 'post', body, this.header);
    const httpResp = await httpRequest(this.env, 'POST', url, {
      headers,
      json: body,
      raiseForStatus: false,
    });
    const { state, resp } = this.parseAttendanceResponse(httpResp, url);
    const gameName = data.gameName;
    const channel = data.channelName;
    const nickname = data.nickName || '';
    if (state === 'already_signed') return [true, [`[${gameName}]角色${nickname}(${channel})今日已签到`]];
    if (state !== 'ok') {
      return [false, [`[${gameName}]角色${nickname}(${channel})签到失败了！原因：${resp}`]];
    }
    let result = '';
    for (const award of resp.data.awards || []) {
      const resource = award.resource;
      result += `${resource.name}×${award.count || 1}`;
    }
    return [true, [`[${gameName}]角色${nickname}(${channel})签到成功，获得了${result}`]];
  }

  async doSignForEndfield(role) {
    const url = SIGN_URL.endfield;
    const headers = this.signHeaders(url, 'post', null, this.header);
    Object.assign(headers, {
      'Content-Type': 'application/json',
      'sk-game-role': `3_${role.roleId}_${role.serverId}`,
      referer: 'https://game.skland.com/',
      origin: 'https://game.skland.com/',
    });
    return httpRequest(this.env, 'POST', url, { headers, raiseForStatus: false });
  }

  async signForEndfield(data) {
    const roles = data.roles || [];
    const gameName = data.gameName;
    const channel = data.channelName;
    const result = [];
    let success = true;
    if (!roles.length) return [true, [`[${gameName}]未找到可签到角色，已跳过`]];
    for (const role of roles) {
      const nickname = role.nickname || '';
      try {
        const raw = await this.doSignForEndfield(role);
        const { state, resp: j } = this.parseAttendanceResponse(raw, SIGN_URL.endfield);
        if (state === 'already_signed') {
          result.push(`[${gameName}]角色${nickname}(${channel})今日已签到`);
        } else if (state !== 'ok') {
          success = false;
          result.push(`[${gameName}]角色${nickname}(${channel})签到失败了！原因:${j}`);
        } else {
          const awardsResult = [];
          const resultData = j.data;
          const resourceInfoMap = resultData.resourceInfoMap;
          for (const award of resultData.awardIds || []) {
            const resource = resourceInfoMap[String(award.id)];
            awardsResult.push(`${resource.name}×${resource.count}`);
          }
          result.push(`[${gameName}]角色${nickname}(${channel})签到成功，获得了:${awardsResult.join(',')}`);
        }
      } catch (exc) {
        success = false;
        result.push(`[${gameName}]角色${nickname}(${channel})签到失败：${redact(this.env, errorText(exc))}`);
      }
    }
    return [success, result];
  }

  async doSign(credResp) {
    this.token = credResp.token;
    this.header = { ...BASE_HEADER, cred: credResp.cred };
    const characters = await this.getBindingList();
    if (!characters.length) {
      return [false, ['未找到已绑定的可签到角色，请检查账号与游戏绑定']];
    }
    let success = true;
    let signedAny = false;
    const logsOut = [];
    for (const character of characters) {
      const appCode = character.appCode;
      let roleSuccess;
      let msg;
      try {
        if (appCode === 'arknights') {
          signedAny = true;
          [roleSuccess, msg] = await this.signForArknights(character);
        } else if (appCode === 'endfield') {
          if (character.roles && character.roles.length) signedAny = true;
          [roleSuccess, msg] = await this.signForEndfield(character);
        } else {
          continue;
        }
      } catch (exc) {
        roleSuccess = false;
        msg = [`[${character.gameName || appCode}]角色签到失败：${redact(this.env, errorText(exc))}`];
      }
      success = success && roleSuccess;
      msg = msg.map((line) => redact(this.env, line));
      for (const line of msg) logInfo(this.env, line);
      logsOut.push(...msg);
    }
    if (!signedAny) {
      return [false, logsOut.length ? logsOut : ['未找到已绑定的可签到角色，请检查账号与游戏绑定']];
    }
    return [success, logsOut];
  }
}

function initTokens(env) {
  const raw = Object.prototype.hasOwnProperty.call(env, 'TOKEN') ? env.TOKEN : env.TOKENS;
  if (raw !== undefined && raw !== null) {
    logInfo(env, '使用环境变量里面的token');
    const tokens = parseTokens(raw);
    logInfo(env, `从环境变量中读取到${tokens.length}个token...`);
    return tokens;
  }
  return [];
}

export async function start(env, tokens = null) {
  let tokenList;
  try {
    tokenList = tokens === null ? initTokens(env) : parseTokens(tokens);
  } catch (exc) {
    return [false, [`读取账号失败：${redact(env, errorText(exc))}`]];
  }
  if (!tokenList.length) {
    return [false, ['没有可用账号，请配置 TOKEN 环境变量（多个账号用英文逗号或换行分隔）']];
  }
  let success = true;
  const allLogs = [];
  const multi = tokenList.length > 1;
  for (let index = 0; index < tokenList.length; index += 1) {
    const token = tokenList[index];
    const label = multi ? `账号 ${index + 1}/${tokenList.length}` : '';
    if (multi) allLogs.push(`—— ${label} ——`);
    try {
      const session = new SkylandSession(env);
      const cred = await session.getCredByToken(token);
      const [signSuccess, logsOut] = await session.doSign(cred);
      allLogs.push(...logsOut);
      if (!signSuccess) success = false;
    } catch (exc) {
      const err = `${multi ? `[${label}] ` : ''}签到失败，原因：${redact(env, errorText(exc))}`;
      logError(env, err);
      allLogs.push(err);
      success = false;
    }
  }
  logInfo(env, '签到完成！');
  return [success, allLogs];
}