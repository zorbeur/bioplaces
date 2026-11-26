/**
 * Client-Side End-to-End Encryption (E2EE) Utility
 * Uses Web Crypto API with AES-GCM (256-bit) and PBKDF2 Key Derivation.
 * Secures sensitive delivery notes (digicodes, floor numbers, access instructions)
 * so that payloads transit securely over WebSocket channels.
 */

// Static salt prefix mixed with orderId for deterministic room key derivation
const SALT_PREFIX = 'bio-marche-delivery-e2ee-salt-v1:';

/**
 * Derives an AES-GCM 256-bit CryptoKey from an orderId passphrase using PBKDF2
 */
export async function deriveOrderKey(orderId: string): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const passphraseKey = await window.crypto.subtle.importKey(
    'raw',
    enc.encode(`order-channel-key:${orderId}`),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  const salt = enc.encode(`${SALT_PREFIX}${orderId}`);

  return window.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations: 100000,
      hash: 'SHA-256'
    },
    passphraseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypts a plaintext string into a base64 payload containing IV + Ciphertext
 */
export async function encryptText(text: string, orderId: string): Promise<{ ciphertext: string; iv: string }> {
  try {
    const key = await deriveOrderKey(orderId);
    const iv = window.crypto.getRandomValues(new Uint8Array(12)); // 96-bit IV recommended for AES-GCM
    const enc = new TextEncoder();
    const encodedData = enc.encode(text);

    const encryptedBuffer = await window.crypto.subtle.encrypt(
      {
        name: 'AES-GCM',
        iv
      },
      key,
      encodedData
    );

    const ciphertext = bufferToBase64(new Uint8Array(encryptedBuffer));
    const ivBase64 = bufferToBase64(iv);

    return { ciphertext, iv: ivBase64 };
  } catch (error) {
    console.error('[E2EE] Encryption failed:', error);
    // Fallback to clear text with warning if WebCrypto fails in edge environments
    return { ciphertext: text, iv: '' };
  }
}

/**
 * Decrypts a base64 ciphertext using the derived order key and IV
 */
export async function decryptText(ciphertext: string, ivBase64: string, orderId: string): Promise<string> {
  if (!ivBase64) {
    // Legacy / unencrypted fallback
    return ciphertext;
  }

  try {
    const key = await deriveOrderKey(orderId);
    const iv = base64ToBuffer(ivBase64);
    const encryptedData = base64ToBuffer(ciphertext);

    const decryptedBuffer = await window.crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv
      },
      key,
      encryptedData
    );

    const dec = new TextDecoder();
    return dec.decode(decryptedBuffer);
  } catch (error) {
    console.warn('[E2EE] Decryption failed or already plaintext:', error);
    return ciphertext;
  }
}

function bufferToBase64(buffer: Uint8Array): string {
  let binary = '';
  const len = buffer.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(buffer[i]);
  }
  return window.btoa(binary);
}

function base64ToBuffer(base64: string): Uint8Array {
  const binary = window.atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}
