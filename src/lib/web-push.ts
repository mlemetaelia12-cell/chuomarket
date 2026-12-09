import 'server-only';
import { createCipheriv, createECDH, createPrivateKey, createPublicKey, hkdfSync, randomBytes, sign } from 'node:crypto';
import { eq, inArray } from 'drizzle-orm';
import { db } from '@/db';
import { pushSubscriptions } from '@/db/schema';

type PushPayload = { title: string; body: string; url?: string; tag?: string };
type SubscriptionRow = typeof pushSubscriptions.$inferSelect;
const toBase64Url = (value: Buffer) => value.toString('base64url');
const hkdf = (ikm: Buffer, salt: Buffer, info: Buffer, length: number) =>
  Buffer.from(hkdfSync('sha256', ikm, salt, info, length));

export function isWebPushConfigured(): boolean {
  const publicValue = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateValue = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  if (!publicValue || !privateValue || !subject) return false;

  try {
    if (!(subject.startsWith('mailto:') || /^https?:\/\//i.test(subject))) return false;
    const point = Buffer.from(publicValue, 'base64url');
    const privateBytes = Buffer.from(privateValue, 'base64url');
    if (point.length !== 65 || point[0] !== 4 || privateBytes.length !== 32) return false;

    const x = toBase64Url(point.subarray(1, 33));
    const y = toBase64Url(point.subarray(33, 65));
    const key = createPrivateKey({
      key: { kty: 'EC', crv: 'P-256', x, y, d: toBase64Url(privateBytes) },
      format: 'jwk',
    });
    const derived = createPublicKey(key).export({ format: 'jwk' }) as { x?: string; y?: string };
    return derived.x === x && derived.y === y;
  } catch {
    return false;
  }
}

function vapidToken(endpoint: string): string {
  const publicValue = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateValue = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  if (!publicValue || !privateValue || !subject) throw new Error('VAPID is not configured.');
  const point = Buffer.from(publicValue, 'base64url');
  const privateBytes = Buffer.from(privateValue, 'base64url');
  if (point.length !== 65 || privateBytes.length !== 32) throw new Error('Invalid VAPID key material.');
  const key = createPrivateKey({
    key: { kty: 'EC', crv: 'P-256', x: toBase64Url(point.subarray(1, 33)), y: toBase64Url(point.subarray(33, 65)), d: toBase64Url(privateBytes) },
    format: 'jwk',
  });
  const audience = new URL(endpoint).origin;
  const header = toBase64Url(Buffer.from(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claims = toBase64Url(Buffer.from(JSON.stringify({ aud: audience, exp: Math.floor(Date.now() / 1000) + 12 * 60 * 60, sub: subject })));
  const input = header + '.' + claims;
  return input + '.' + toBase64Url(sign('sha256', Buffer.from(input), { key, dsaEncoding: 'ieee-p1363' }));
}

function encryptPayload(subscription: SubscriptionRow, payload: PushPayload): Buffer {
  const receiverPublicKey = Buffer.from(subscription.p256dh, 'base64url');
  const authSecret = Buffer.from(subscription.auth, 'base64url');
  if (receiverPublicKey.length !== 65 || authSecret.length !== 16) throw new Error('Invalid push subscription keys.');
  const ecdh = createECDH('prime256v1');
  ecdh.generateKeys();
  const serverPublicKey = ecdh.getPublicKey(undefined, 'uncompressed');
  const sharedSecret = ecdh.computeSecret(receiverPublicKey);
  const keyInfo = Buffer.concat([Buffer.from('WebPush: info\0', 'utf8'), receiverPublicKey, serverPublicKey]);
  const inputKeyMaterial = hkdf(sharedSecret, authSecret, keyInfo, 32);
  const salt = randomBytes(16);
  const cek = hkdf(inputKeyMaterial, salt, Buffer.from('Content-Encoding: aes128gcm\0', 'utf8'), 16);
  const nonce = hkdf(inputKeyMaterial, salt, Buffer.from('Content-Encoding: nonce\0', 'utf8'), 12);
  const plaintext = Buffer.concat([Buffer.from(JSON.stringify(payload), 'utf8'), Buffer.from([0x02])]);
  if (plaintext.length + 86 > 4096) throw new Error('Push payload is too large.');
  const cipher = createCipheriv('aes-128-gcm', cek, nonce);
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final(), cipher.getAuthTag()]);
  const recordSize = Buffer.alloc(4);
  recordSize.writeUInt32BE(4096, 0);
  return Buffer.concat([salt, recordSize, Buffer.from([serverPublicKey.length]), serverPublicKey, ciphertext]);
}

async function sendOne(subscription: SubscriptionRow, payload: PushPayload) {
  const body = encryptPayload(subscription, payload);
  const token = vapidToken(subscription.endpoint);
  const response = await fetch(subscription.endpoint, {
    method: 'POST',
    headers: {
      Authorization: 'vapid t=' + token + ', k=' + process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
      'Content-Type': 'application/octet-stream',
      'Content-Encoding': 'aes128gcm',
      TTL: '2419200',
      Urgency: 'high',
    },
    body: body as unknown as BodyInit,
    signal: AbortSignal.timeout(3500),
  });
  if (response.status === 404 || response.status === 410) {
    await db.delete(pushSubscriptions).where(eq(pushSubscriptions.id, subscription.id));
  }
}

export async function sendPushToUsers(userIds: string[], payload: PushPayload): Promise<void> {
  if (!userIds.length || !isWebPushConfigured()) return;
  try {
    const uniqueUserIds = [...new Set(userIds)];
    const subscriptions = await db.select().from(pushSubscriptions).where(inArray(pushSubscriptions.userId, uniqueUserIds));
    await Promise.allSettled(subscriptions.map((subscription) => sendOne(subscription, payload)));
  } catch {
    // Push failures must never block durable in-app notifications or message delivery.
  }
}

export async function sendPushToUser(userId: string, payload: PushPayload): Promise<void> {
  return sendPushToUsers([userId], payload);
}
