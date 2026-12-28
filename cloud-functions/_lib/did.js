import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { httpRequest } from './http.js';

// 数美设备指纹（dId）计算：SecuritySm.py 的 Node.js 移植
// 森空岛登录/凭证接口自 2024-09 起要求请求头携带 dId，否则无法获取 cred。

const DEVICES_INFO_URL = 'https://fp-it.portal101.cn/deviceprofile/v4';

const SM_CONFIG = {
  organization: 'UWXspnCCJN4sfYlNfqps',
  appId: 'default',
  publicKey:
    'MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQCmxMNr7n8ZeT0tE1R9j/mPixoinPkeM+k4VGIn/s0k7N5rJAfnZ0eMER+QhwFvshzo0LNmeUkpR8uIlU/GEVr8mN28sKmwd2gpygqj0ePnBmOW4v0ZVwbSYK+izkhVFk2V/doLoMbWy6b+UnA8mkjvg0iYWRByfRsK2gdl7llqCwIDAQAB',
  protocol: 'https',
  apiHost: 'fp-it.portal101.cn',
};

// 字段 -> [混淆后的 key, DES 密钥或 null 表示不加密]
const DES_RULE = {
  appId: ['xx', 'uy7mzc4h'],
  box: ['jf', null],
  canvas: ['yk', 'snrn887t'],
  clientSize: ['zx', 'cpmjjgsu'],
  organization: ['dp', '78moqjfc'],
  os: ['pj', 'je6vk6t4'],
  platform: ['gm', 'pakxhcd2'],
  plugins: ['kq', 'v51m3pzl'],
  pmf: ['vw', '2mdeslu3'],
  protocol: ['protocol', null],
  referer: ['ab', 'y7bmrjlc'],
  res: ['hf', 'whxqm2a7'],
  rtype: ['lo', 'x8o2h2bl'],
  sdkver: ['sc', '9q3dcxp2'],
  status: ['an', '2jbrxxw4'],
  subVersion: ['ns', 'eo3i2puh'],
  svm: ['qr', 'fzj3kaeh'],
  time: ['nb', 'q2t3odsk'],
  timezone: ['as', '1uv05lj5'],
  tn: ['py', 'x9nzj1bp'],
  trees: ['pi', 'acfs0xo4'],
  ua: ['bj', 'k92crp1t'],
  url: ['cf', 'y95hjkoo'],
  version: ['version', null],
  vpw: ['ca', 'r9924ab5'],
};

const BROWSER_ENV = {
  plugins:
    'MicrosoftEdgePDFPluginPortableDocumentFormatinternal-pdf-viewer1,MicrosoftEdgePDFViewermhjfbmdgcfjbbpaeojofohoefgiehjai1',
  ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0.0.0 Safari/537.36 Edg/129.0.0.0',
  canvas: '259ffe69',
  timezone: -480,
  platform: 'Win32',
  url: 'https://www.skland.com/',
  referer: '',
  res: '1920_1080_24_1.25',
  clientSize: '0_0_1080_1920_1920_1080_1920_1080',
  status: '0011',
};

const md5 = (value) => crypto.createHash('md5').update(value).digest('hex');

function tripleDesEcbZeroPad(text, key) {
  // Python cryptography 的 TripleDES 传 8 字节 key 等价于 K1=K2=K3 的三重 DES（即单 DES）。
  // Python 侧先追加 8 个 0 字节，再只取完整的 8 字节块（相当于补齐到 8 的倍数，且至少补 8 字节）。
  const data = Buffer.from(text, 'utf-8');
  const padLen = 8 - (data.length % 8);
  const padded = Buffer.concat([data, Buffer.alloc(padLen, 0)]);
  const keyBuf = Buffer.from(key, 'utf-8');
  const cipher = crypto.createCipheriv(
    'des-ede3-ecb',
    Buffer.concat([keyBuf, keyBuf, keyBuf]),
    null,
  );
  cipher.setAutoPadding(false);
  return Buffer.concat([cipher.update(padded), cipher.final()]).toString('base64');
}

function aesCbcZeroPadHex(text, key) {
  // Python 侧先追加 1 个 0 字节再补零到 16 的倍数，即补到下一个 16 字节边界（可能补 16 字节）
  const data = Buffer.from(text, 'utf-8');
  const padLen = 16 - (data.length % 16);
  const padded = Buffer.concat([data, Buffer.alloc(padLen, 0)]);
  const cipher = crypto.createCipheriv('aes-128-cbc', Buffer.from(key, 'utf-8'), Buffer.from('0102030405060708', 'utf-8'));
  cipher.setAutoPadding(false);
  return Buffer.concat([cipher.update(padded), cipher.final()]).toString('hex');
}

function pyJsonDumps(obj) {
  // 对齐 Python json.dumps 默认分隔符（", " 与 ": "），值均为字符串或整数
  return (
    '{' +
    Object.keys(obj)
      .map((k) => `${JSON.stringify(k)}: ${JSON.stringify(obj[k])}`)
      .join(', ') +
    '}'
  );
}

function gzipBase64(text) {
  return zlib.gzipSync(Buffer.from(text, 'utf-8'), { level: 2 }).toString('base64');
}

function getTn(obj) {
  const sortedKeys = Object.keys(obj).sort();
  let out = '';
  for (const key of sortedKeys) {
    let value = obj[key];
    if (typeof value === 'number' && Number.isInteger(value)) {
      value = (BigInt(value) * 10000n).toString();
    } else if (typeof value === 'number') {
      value = String(value * 10000);
    } else if (value && typeof value === 'object') {
      value = getTn(value);
    }
    out += String(value);
  }
  return out;
}

function encryptFields(obj) {
  const result = {};
  for (const key of Object.keys(obj)) {
    const rule = DES_RULE[key];
    if (rule) {
      const [obfuscatedName, desKey] = rule;
      if (desKey) {
        result[obfuscatedName] = tripleDesEcbZeroPad(String(obj[key]), desKey);
      } else {
        result[obfuscatedName] = obj[key];
      }
    } else {
      result[key] = obj[key];
    }
  }
  return result;
}

function getSmid() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  const timeStr = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
  const v = timeStr + md5(crypto.randomUUID()) + '00';
  const smskWeb = md5('smsk_web_' + v).slice(0, 14);
  return v + smskWeb + '0';
}

function rsaEncryptBase64(publicKey, text) {
  const key = crypto.createPublicKey({ key: publicKey, format: 'der', type: 'spki' });
  const encrypted = crypto.publicEncrypt(
    { key, padding: crypto.constants.RSA_PKCS1_PADDING },
    Buffer.from(text, 'utf-8'),
  );
  return encrypted.toString('base64');
}

export async function getDId(env) {
  const uid = crypto.randomUUID();
  const priId = md5(uid).slice(0, 16);
  const ep = rsaEncryptBase64(Buffer.from(SM_CONFIG.publicKey, 'base64'), uid);

  const currentTime = Date.now();
  const browser = {
    ...BROWSER_ENV,
    vpw: crypto.randomUUID(),
    svm: currentTime,
    trees: crypto.randomUUID(),
    pmf: currentTime,
  };

  const desTarget = {
    ...browser,
    protocol: 102,
    organization: SM_CONFIG.organization,
    appId: SM_CONFIG.appId,
    os: 'web',
    version: '3.0.0',
    sdkver: '3.0.0',
    box: '',
    rtype: 'all',
    smid: getSmid(),
    subVersion: '1.0.0',
    time: 0,
  };
  desTarget.tn = md5(getTn(desTarget));

  const desResult = aesCbcZeroPadHex(gzipBase64(pyJsonDumps(encryptFields(desTarget))), priId);

  const response = await httpRequest(env, 'POST', DEVICES_INFO_URL, {
    json: {
      appId: 'default',
      compress: 2,
      data: desResult,
      encode: 5,
      ep,
      organization: SM_CONFIG.organization,
      os: 'web',
    },
  });
  const resp = response.json();
  if (!resp || resp.code !== 1100) {
    throw new Error('did计算失败，请联系作者');
  }
  return 'B' + resp.detail.deviceId;
}