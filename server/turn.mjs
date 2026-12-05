/** Ephemeral coturn REST credentials. Only host bindings contain the shared secret. */
export async function iceConfiguration(env, seatId) {
  const iceServers = [{ urls: 'stun:stun.cloudflare.com:3478' }];
  const raw = env.TURN_URLS;
  const secret = env.TURN_SECRET || env.TURN_SHARED_SECRET;
  if (typeof raw === 'string' && typeof secret === 'string' && secret.length) {
    const urls = raw
      .split(/[\s,]+/)
      .filter((url) =>
        /^turns?:[a-z0-9.[\]:-]+(?:\?transport=(udp|tcp))?$/i.test(url),
      );
    if (urls.length) {
      const username = Math.floor(Date.now() / 1000 + 3600) + ':' + seatId;
      const encoder = new TextEncoder();
      const key = await crypto.subtle.importKey(
        'raw',
        encoder.encode(secret),
        { name: 'HMAC', hash: 'SHA-1' },
        false,
        ['sign'],
      );
      const bytes = new Uint8Array(
        await crypto.subtle.sign('HMAC', key, encoder.encode(username)),
      );
      iceServers.push({
        urls,
        username,
        credential: btoa(String.fromCharCode(...bytes)),
      });
    }
  }
  return { iceServers };
}
