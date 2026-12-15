// Photos facultatives : type vérifié par les octets (pas par le nom ni le
// Content-Type déclaré), métadonnées retirées (EXIF/GPS, XMP, IPTC, textes).
// Retourne null pour tout fichier non reconnu ou mal formé.

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const MAX_PHOTOS = 3;

export function detectImage(buf) {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.length >= 12 && buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

function stripJpeg(buf) {
  const out = [buf.subarray(0, 2)];
  let i = 2;
  while (i < buf.length) {
    if (buf[i] !== 0xff) return null;
    while (buf[i] === 0xff && i < buf.length) i += 1; // octets de remplissage
    const marker = buf[i];
    const start = i - 1;
    i += 1;
    if (marker === 0xd9) { out.push(Buffer.from([0xff, 0xd9])); return Buffer.concat(out); }
    if ((marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) { out.push(buf.subarray(start, i)); continue; }
    if (i + 2 > buf.length) return null;
    const len = buf.readUInt16BE(i);
    if (len < 2 || i + len > buf.length) return null;
    const end = i + len;
    if (marker === 0xda) { out.push(buf.subarray(start)); return Buffer.concat(out); } // données compressées jusqu'à la fin
    const drop = marker === 0xe1 || marker === 0xed || marker === 0xfe || (marker >= 0xe3 && marker <= 0xef && marker !== 0xee);
    if (!drop) out.push(buf.subarray(start, end));
    i = end;
  }
  return null;
}

const PNG_DROP = new Set(['eXIf', 'tEXt', 'zTXt', 'iTXt', 'tIME']);

function stripPng(buf) {
  const out = [buf.subarray(0, 8)];
  let i = 8;
  while (i + 12 <= buf.length) {
    const len = buf.readUInt32BE(i);
    const type = buf.toString('latin1', i + 4, i + 8);
    const end = i + 12 + len;
    if (end > buf.length) return null;
    if (!PNG_DROP.has(type)) out.push(buf.subarray(i, end));
    i = end;
    if (type === 'IEND') return Buffer.concat(out);
  }
  return null;
}

function stripWebp(buf) {
  const chunks = [];
  let i = 12;
  while (i + 8 <= buf.length) {
    const type = buf.toString('latin1', i, i + 4);
    const len = buf.readUInt32LE(i + 4);
    const end = i + 8 + len + (len % 2);
    if (i + 8 + len > buf.length) return null;
    if (type === 'VP8X') {
      const c = Buffer.from(buf.subarray(i, Math.min(end, buf.length)));
      c[8] &= ~0x0c; // drapeaux EXIF (0x08) et XMP (0x04)
      chunks.push(c);
    } else if (type !== 'EXIF' && type !== 'XMP ') {
      chunks.push(buf.subarray(i, Math.min(end, buf.length)));
    }
    i = end;
  }
  if (!chunks.length) return null;
  const body = Buffer.concat(chunks);
  const header = Buffer.alloc(12);
  header.write('RIFF', 0, 'latin1');
  header.writeUInt32LE(body.length + 4, 4);
  header.write('WEBP', 8, 'latin1');
  return Buffer.concat([header, body]);
}

/** { mime, bytes } nettoyé, ou null si refusé. */
export function sanitizeImage(buf) {
  if (!buf || !buf.length || buf.length > MAX_PHOTO_BYTES) return null;
  const mime = detectImage(buf);
  let bytes = null;
  try {
    if (mime === 'image/jpeg') bytes = stripJpeg(buf);
    else if (mime === 'image/png') bytes = stripPng(buf);
    else if (mime === 'image/webp') bytes = stripWebp(buf);
  } catch {
    return null;
  }
  return bytes && bytes.length ? { mime, bytes } : null;
}
