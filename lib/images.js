'use strict';
const { generatedImageUrl } = require('./game');

const MAX_BYTES = 3 * 1024 * 1024;
async function generateImage(prompt, seedKey, signal) {
  const url = new URL(generatedImageUrl(prompt, seedKey));
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Invalid image provider URL');
  const response = await fetch(url, { signal, redirect: 'error', headers: { Accept: 'image/png,image/jpeg,image/webp' } });
  const type = (response.headers.get('content-type') || '').split(';')[0];
  if (!response.ok || !['image/png', 'image/jpeg', 'image/webp'].includes(type)) {
    await response.body?.cancel();
    throw new Error('Provider did not return a supported image');
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > MAX_BYTES) throw new Error('Image too large');
    chunks.push(chunk);
  }
  if (!size) throw new Error('Empty image');
  const bytes = Buffer.concat(chunks);
  const valid = type === 'image/png' ? bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))
    : type === 'image/jpeg' ? bytes[0] === 255 && bytes[1] === 216
    : bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
  if (!valid) throw new Error('Invalid image bytes');
  return { bytes, type };
}
module.exports = { generateImage };
