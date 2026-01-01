const bytes = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
const b64 = buffer => btoa(String.fromCharCode(...new Uint8Array(buffer)));

export async function keyFor(code, locked) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(code.normalize('NFC')), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: bytes(locked.salt), iterations: locked.iterations },
    base,
    256,
  );
  return b64(bits);
}

export async function open(locked, rawKey) {
  if (locked.v !== 1) throw new Error('This copy was made by a newer control centre. Reload the page.');
  const key = await crypto.subtle.importKey('raw', bytes(rawKey), 'AES-GCM', false, ['decrypt']);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(locked.iv) }, key, bytes(locked.data));
  return JSON.parse(new TextDecoder().decode(plain));
}
