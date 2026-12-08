const utf8 = (text: string) => new TextEncoder().encode(text);

function concatBytes(...parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, p) => sum + p.byteLength, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.byteLength;
  }
  return out;
}

export function b64UrlEncode(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function b64UrlDecode(str: string): Uint8Array {
  const norm = str.replace(/-/g, "+").replace(/_/g, "/");
  const pad = norm.length % 4 === 0 ? "" : "=".repeat(4 - (norm.length % 4));
  const binary = atob(norm + pad);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

export interface VapidKeyPair {
  publicKeyB64Url: string;
  publicJwk: JsonWebKey;
  privateJwk: JsonWebKey;
}

export async function generateVapidKeys(): Promise<VapidKeyPair> {
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const publicJwk = (await crypto.subtle.exportKey("jwk", pair.publicKey)) as JsonWebKey;
  const privateJwk = (await crypto.subtle.exportKey("jwk", pair.privateKey)) as JsonWebKey;
  const rawPub = concatBytes(new Uint8Array([0x04]), b64UrlDecode(publicJwk.x || ""), b64UrlDecode(publicJwk.y || ""));
  return { publicKeyB64Url: b64UrlEncode(rawPub), publicJwk, privateJwk };
}

export async function signVapidJwt(
  endpoint: string,
  vapid: VapidKeyPair,
  subject = "mailto:aprgit@gsoft-visualdb.pages.dev"
): Promise<string> {
  const aud = new URL(endpoint).origin;
  const exp = Math.floor(Date.now() / 1000) + 12 * 3600;
  const header = b64UrlEncode(utf8(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const claims = b64UrlEncode(utf8(JSON.stringify({ aud, exp, sub: subject })));
  const input = `${header}.${claims}`;
  const privateKey = await crypto.subtle.importKey("jwk", vapid.privateJwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const sigBuf = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, privateKey, utf8(input) as BufferSource);
  return `${input}.${b64UrlEncode(new Uint8Array(sigBuf))}`;
}

export async function encryptWebPushPayload(payloadJson: string, p256dhB64: string, authB64: string): Promise<Uint8Array> {
  const uaPublic = b64UrlDecode(p256dhB64);
  const authSecret = b64UrlDecode(authB64);
  if (uaPublic.byteLength !== 65 || authSecret.byteLength !== 16) throw new Error("Suscripción Web Push inválida (p256dh/auth)");

  const asPair = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPublic = new Uint8Array(await crypto.subtle.exportKey("raw", asPair.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", uaPublic as BufferSource, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const sharedSecret = await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, asPair.privateKey, 256);

  const ikmKey = await crypto.subtle.importKey("raw", sharedSecret, "HKDF", false, ["deriveBits"]);
  const webPushInfo = concatBytes(utf8("WebPush: info\0"), uaPublic, asPublic);
  const ikm = await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: authSecret as BufferSource, info: webPushInfo as BufferSource }, ikmKey, 256);

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const prkKey = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  const cekBits = await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: salt as BufferSource, info: utf8("Content-Encoding: aes128gcm\0") as BufferSource }, prkKey, 128);
  const nonceBits = await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: salt as BufferSource, info: utf8("Content-Encoding: nonce\0") as BufferSource }, prkKey, 96);

  const aesKey = await crypto.subtle.importKey("raw", cekBits, { name: "AES-GCM" }, false, ["encrypt"]);
  const padded = concatBytes(utf8(payloadJson), new Uint8Array([2]));
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonceBits, tagLength: 128 }, aesKey, padded as BufferSource));

  const header = new Uint8Array(86);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, 4096, false);
  header[20] = 65;
  header.set(asPublic, 21);

  return concatBytes(header, ciphertext);
}

export async function sendWebPushMessage(
  sub: { endpoint: string; p256dh: string; auth: string },
  payload: Record<string, unknown>,
  vapid: VapidKeyPair
): Promise<{ ok: boolean; status: number; gone: boolean; error?: string }> {
  try {
    const jwt = await signVapidJwt(sub.endpoint, vapid);
    const body = await encryptWebPushPayload(JSON.stringify(payload), sub.p256dh, sub.auth);
    const res = await fetch(sub.endpoint, {
      method: "POST",
      headers: {
        Authorization: `vapid t=${jwt}, k=${vapid.publicKeyB64Url}`,
        TTL: "86400",
        Urgency: "high",
        "Content-Encoding": "aes128gcm",
        "Content-Type": "application/octet-stream"
      },
      body: body as BodyInit
    });
    if (res.status === 404 || res.status === 410) {
      return { ok: false, status: res.status, gone: true, error: `Suscripción expirada (${res.status})` };
    }
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      return { ok: false, status: res.status, gone: false, error: `Push HTTP ${res.status}: ${txt.slice(0, 120)}` };
    }
    return { ok: true, status: res.status, gone: false };
  } catch (err: any) {
    return { ok: false, status: 0, gone: false, error: err?.message || "Error enviando Web Push" };
  }
}
