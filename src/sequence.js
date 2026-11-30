/*
  Scroll-controlled frame sequence.

  A .seq file is one request holding every frame, packed coarse-to-fine, so a
  rough version of the whole film is usable long before the download finishes:
    [uint32 header length][JSON [[frame, bytes], ...]][frame][frame]...

  Compressed frames stay in memory; only a small window around the playhead is
  ever decoded, which keeps phones comfortable.
*/

export async function loadSequence(url, onFrame, signal) {
  const response = await fetch(url, { signal, priority: "low" });
  if (!response.ok || !response.body) throw new Error("Sequence unavailable");

  const reader = response.body.getReader();
  let buffer = new Uint8Array(0);
  let done = false;

  const need = async (bytes) => {
    const parts = [buffer];
    let size = buffer.length;
    while (size < bytes && !done) {
      const chunk = await reader.read();
      done = chunk.done;
      if (chunk.value) {
        parts.push(chunk.value);
        size += chunk.value.length;
      }
    }
    if (size < bytes) throw new Error("Sequence truncated");
    if (parts.length === 1) return;
    const joined = new Uint8Array(size);
    let at = 0;
    for (const part of parts) {
      joined.set(part, at);
      at += part.length;
    }
    buffer = joined;
  };
  const take = async (bytes) => {
    await need(bytes);
    const out = buffer.slice(0, bytes);
    buffer = buffer.slice(bytes);
    return out;
  };

  const length = new DataView((await take(4)).buffer).getUint32(0, true);
  const index = JSON.parse(new TextDecoder().decode(await take(length)));
  for (const [frame, bytes] of index) {
    onFrame(frame, new Blob([await take(bytes)], { type: "image/webp" }));
  }
}

const AHEAD = 5; // decoded frames kept either side of the playhead

export function createPlayer(canvas, total) {
  const ctx = canvas.getContext("2d", { alpha: false });
  const blobs = new Array(total);
  const decoded = new Map();
  const pending = new Set();
  let position = 0;
  let drawn = "";
  let closed = false;

  const nearest = (from, has) => {
    for (let d = 0; d < total; d++) {
      if (has(from - d)) return from - d;
      if (has(from + d)) return from + d;
    }
    return -1;
  };

  function draw() {
    if (closed) return;
    const base = Math.floor(position);
    const a = nearest(base, (i) => decoded.has(i));
    if (a < 0) return;
    const mix = a === base && decoded.has(base + 1) ? Math.round((position - base) * 20) / 20 : 0;
    const key = a + ":" + mix;
    if (key === drawn) return;
    drawn = key;
    ctx.globalAlpha = 1;
    ctx.drawImage(decoded.get(a), 0, 0, canvas.width, canvas.height);
    if (mix > 0) {
      ctx.globalAlpha = mix;
      ctx.drawImage(decoded.get(base + 1), 0, 0, canvas.width, canvas.height);
    }
    canvas.dataset.ready = "true";
  }

  function decode() {
    const base = Math.round(position);
    for (const [i, bitmap] of decoded) {
      if (Math.abs(i - base) > AHEAD * 2 && decoded.size > 2) {
        bitmap.close();
        decoded.delete(i);
      }
    }
    const want = new Set();
    for (let d = 0; d <= AHEAD; d++) {
      for (const i of [base + d, base - d]) if (blobs[i]) want.add(i);
    }
    if (!want.size) {
      const i = nearest(base, (n) => blobs[n]);
      if (i >= 0) want.add(i);
    }
    for (const i of want) {
      if (decoded.has(i) || pending.has(i) || pending.size > 5) continue;
      pending.add(i);
      createImageBitmap(blobs[i])
        .then((bitmap) => {
          if (closed) return bitmap.close();
          decoded.set(i, bitmap);
          decode();
          draw();
        })
        .catch(() => {})
        .finally(() => pending.delete(i));
    }
  }

  return {
    add(frame, blob) {
      blobs[frame] = blob;
      if (Math.abs(frame - position) <= AHEAD + 3 || !decoded.size) decode();
    },
    seek(next) {
      position = next;
      decode();
      draw();
    },
    close() {
      closed = true;
      for (const bitmap of decoded.values()) bitmap.close();
      decoded.clear();
    },
  };
}
