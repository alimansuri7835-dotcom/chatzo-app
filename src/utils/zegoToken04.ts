import CryptoJS from 'crypto-js';

/**
 * Generates a ZegoCloud Token04 (version "04") authentication token using AES-CBC.
 * Matches Zego's official generateToken04 specification so room login & stream
 * publishing work seamlessly across web PWAs and Capacitor Android WebViews.
 */
export function generateZegoToken04(
  appID: number,
  userID: string,
  serverSecret: string,
  effectiveTimeInSeconds: number = 86400,
  payload: string = ''
): string {
  if (!Number.isInteger(appID) || appID <= 0) {
    throw new Error('Invalid Zego AppID: must be a positive integer.');
  }
  if (!userID || typeof userID !== 'string') {
    throw new Error('Invalid Zego userID: must be a non-empty string.');
  }
  const cleanSecret = (serverSecret || '').trim();
  if (!cleanSecret || cleanSecret.length < 16) {
    throw new Error('Invalid Zego ServerSecret.');
  }

  const createTime = Math.floor(Date.now() / 1000);
  const expireTime = createTime + Math.max(60, Math.floor(effectiveTimeInSeconds || 86400));
  const nonce = Math.floor((Math.random() - 0.5) * 2 * 2147483647) || 1;

  const tokenPayload = JSON.stringify({
    app_id: appID,
    user_id: userID,
    nonce,
    ctime: createTime,
    expire: expireTime,
    payload: payload || '',
  });

  // Generate 16-character random ASCII IV
  const ivChars = '0123456789abcdefghijklmnopqrstuvwxyz';
  let ivStr = '';
  for (let i = 0; i < 16; i++) {
    ivStr += ivChars.charAt(Math.floor(Math.random() * ivChars.length));
  }

  const keyWords = CryptoJS.enc.Utf8.parse(cleanSecret);
  const ivWords = CryptoJS.enc.Utf8.parse(ivStr);

  const encrypted = CryptoJS.AES.encrypt(tokenPayload, keyWords, {
    iv: ivWords,
    mode: CryptoJS.mode.CBC,
    padding: CryptoJS.pad.Pkcs7,
  });

  const cipherWords = encrypted.ciphertext;
  const cipherByteLength = cipherWords.sigBytes;
  const cipherBytes = new Uint8Array(cipherByteLength);
  for (let i = 0; i < cipherByteLength; i++) {
    cipherBytes[i] = (cipherWords.words[i >>> 2] >>> (24 - (i % 4) * 8)) & 0xff;
  }

  const encoder = new TextEncoder();
  const ivBytes = encoder.encode(ivStr);

  // Header layout (big-endian):
  // [0..7]   expireTime (int64)
  // [8..9]   ivBytes.length (uint16)
  // [10..25] ivBytes (16 bytes)
  // [26..27] cipherBytes.length (uint16)
  // [28..]   cipherBytes
  const packet = new Uint8Array(8 + 2 + ivBytes.length + 2 + cipherBytes.length);
  const view = new DataView(packet.buffer);

  const high32 = Math.floor(expireTime / 0x100000000);
  const low32 = expireTime >>> 0;
  view.setUint32(0, high32, false);
  view.setUint32(4, low32, false);

  view.setUint16(8, ivBytes.length, false);
  packet.set(ivBytes, 10);

  const cipherLenOffset = 10 + ivBytes.length;
  view.setUint16(cipherLenOffset, cipherBytes.length, false);
  packet.set(cipherBytes, cipherLenOffset + 2);

  let binary = '';
  for (let i = 0; i < packet.length; i++) {
    binary += String.fromCharCode(packet[i]);
  }
  const base64Body = btoa(binary);

  return `04${base64Body}`;
}
