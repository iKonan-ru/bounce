// Отправка push-уведомления службе браузера (Google, Apple, Mozilla, Microsoft).
//
// Текст шифруется ключом устройства (RFC 8291, aes128gcm): служба его не читает. Запрос подписан
// ключом сервера (VAPID, RFC 8292).

/** Алфавит base64url */
const ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

/** Сколько служба хранит уведомление для выключенного телефона, секунды: сутки */
const TTL_SECONDS = 24 * 60 * 60;

/** Сколько действует подпись, секунды: 12 часов (служба принимает не больше суток) */
const SIGNATURE_SECONDS = 12 * 60 * 60;

/** Сколько ждать ответа службы, секунды */
const TIMEOUT_SECONDS = 10;

/** Начало зашифрованного сообщения после соли: размер записи 4096 и длина ключа 65 */
const RECORD_HEADER = [0, 0, 16, 0, 65];

/** Отметка последней записи в конце текста */
const LAST_RECORD = [2];

/** Адрес службы без пути */
const ORIGIN_RE = /^https?:\/\/[^/]+/;

/** Текст в байты UTF-8: TextEncoder в движке PocketBase нет */
function convertToBytes(text) {
  const binary = unescape(encodeURIComponent(text));

  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

/** Байты в base64url */
function encode(bytes) {
  let result = '';
  let buffer = 0;
  let bits = 0;
  for (const byte of bytes) {
    buffer = (buffer << 8) | byte;
    bits += 8;
    while (bits >= 6) {
      bits -= 6;
      result += ALPHABET[(buffer >> bits) & 63];
    }

    buffer &= (1 << bits) - 1;
  }

  if (bits > 0) {
    result += ALPHABET[(buffer << (6 - bits)) & 63];
  }

  return result;
}

/** Base64url в байты */
function decode(text) {
  const bytes = [];
  let buffer = 0;
  let bits = 0;
  for (const char of text.replace(/=+$/, '')) {
    buffer = (buffer << 6) | ALPHABET.indexOf(char);
    bits += 6;

    if (bits >= 8) {
      bits -= 8;
      bytes.push((buffer >> bits) & 255);
      buffer &= (1 << bits) - 1;
    }
  }

  return new Uint8Array(bytes);
}

/** Склеить байты */
function join(...parts) {
  const bytes = [];
  for (const part of parts) {
    for (const byte of part) {
      bytes.push(byte);
    }
  }

  return new Uint8Array(bytes);
}

/** 32 случайных байта: $security берёт случайность из crypto/rand */
function getRandomBytes() {
  const { sha256 } = require(`${__hooks}/lib/vendor/noble.js`);

  return sha256(convertToBytes($security.randomString(64)));
}

/** Новая пара ключей сервера */
function createKeys() {
  const { p256 } = require(`${__hooks}/lib/vendor/noble.js`);
  const privateKey = getRandomBytes();

  return {
    publicKey: encode(p256.getPublicKey(privateKey, false)),
    privateKey: encode(privateKey),
  };
}

/** Зашифровать текст ключами устройства */
function encrypt(device, text) {
  const { p256, hkdf, sha256, gcm } = require(`${__hooks}/lib/vendor/noble.js`);
  const deviceKey = decode(device.getString('p256dh'));
  const deviceSecret = decode(device.getString('auth'));
  const privateKey = getRandomBytes();
  const publicKey = p256.getPublicKey(privateKey, false);
  const salt = getRandomBytes().slice(0, 16);
  // первый байт - знак точки, в общий секрет не входит
  const shared = p256.getSharedSecret(privateKey, deviceKey, true).slice(1);
  const material = hkdf(
    sha256,
    shared,
    deviceSecret,
    join(convertToBytes('WebPush: info\0'), deviceKey, publicKey),
    32
  );
  const key = hkdf(
    sha256,
    material,
    salt,
    convertToBytes('Content-Encoding: aes128gcm\0'),
    16
  );
  const nonce = hkdf(
    sha256,
    material,
    salt,
    convertToBytes('Content-Encoding: nonce\0'),
    12
  );
  const encrypted = gcm(key, nonce).encrypt(
    join(convertToBytes(text), LAST_RECORD)
  );

  return join(salt, RECORD_HEADER, publicKey, encrypted);
}

/** Подпись запроса ключом сервера */
function sign(keys, origin, subject) {
  const { p256 } = require(`${__hooks}/lib/vendor/noble.js`);
  const expires = Math.floor(Date.now() / 1000) + SIGNATURE_SECONDS;
  const content = [
    { typ: 'JWT', alg: 'ES256' },
    { aud: origin, exp: expires, sub: subject },
  ]
    .map((part) => encode(convertToBytes(JSON.stringify(part))))
    .join('.');
  const signature = p256.sign(
    convertToBytes(content),
    decode(keys.getString('private_key'))
  );

  return `${content}.${encode(signature)}`;
}

/** Отправить на устройство; возвращает статус ответа службы. ttl - сколько хранить, секунды */
function send(device, keys, subject, message, ttl = TTL_SECONDS) {
  const endpoint = device.getString('endpoint');
  const [origin] = ORIGIN_RE.exec(endpoint);
  const token = sign(keys, origin, subject);

  return $http.send({
    url: endpoint,
    method: 'POST',
    body: encrypt(device, JSON.stringify(message)),
    headers: {
      Authorization: `vapid t=${token}, k=${keys.getString('public_key')}`,
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: String(ttl),
      Urgency: 'high',
    },
    timeout: TIMEOUT_SECONDS,
  }).statusCode;
}

module.exports = { createKeys, encode, send };
