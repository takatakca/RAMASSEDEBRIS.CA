import busboy from 'busboy';
import { MAX_PHOTO_BYTES, MAX_PHOTOS } from './images.js';

export const MAX_URLENCODED = 16 * 1024;
const MAX_MULTIPART = MAX_PHOTOS * MAX_PHOTO_BYTES + 64 * 1024;

export class FormError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

/**
 * Lit un formulaire urlencoded ou multipart. Retourne { params, files } où
 * files = [{ field, buffer, truncated }]. Les champs vides de type fichier sont ignorés.
 * `allowFiles` à false refuse tout multipart.
 */
export async function readForm(req, { allowFiles = false } = {}) {
  const type = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
  const declared = Number(req.headers['content-length'] || 0);
  if (type === 'application/x-www-form-urlencoded') {
    if (declared > MAX_URLENCODED) throw new FormError(413, 'trop_gros');
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > MAX_URLENCODED) throw new FormError(413, 'trop_gros');
      chunks.push(chunk);
    }
    return { params: new URLSearchParams(Buffer.concat(chunks).toString('utf8')), files: [] };
  }
  if (type === 'multipart/form-data' && allowFiles) {
    if (declared > MAX_MULTIPART) throw new FormError(413, 'trop_gros');
    return new Promise((resolve, reject) => {
      const params = new URLSearchParams();
      const files = [];
      let textBytes = 0;
      let failed = null;
      let bb;
      try {
        bb = busboy({
          headers: req.headers,
          limits: { fileSize: MAX_PHOTO_BYTES, files: MAX_PHOTOS + 1, fields: 40, fieldSize: 8 * 1024, parts: 50 },
        });
      } catch {
        reject(new FormError(400, 'multipart_invalide'));
        return;
      }
      bb.on('field', (name, value) => {
        textBytes += value.length;
        if (textBytes > MAX_URLENCODED) failed = failed || new FormError(413, 'trop_gros');
        params.append(name, value);
      });
      bb.on('file', (name, stream, info) => {
        const chunks = [];
        let truncated = false;
        stream.on('data', (d) => chunks.push(d));
        stream.on('limit', () => { truncated = true; });
        stream.on('close', () => {
          const buffer = Buffer.concat(chunks);
          if (buffer.length === 0 && !info.filename) return; // champ fichier laissé vide
          files.push({ field: name, buffer, truncated });
        });
      });
      bb.on('filesLimit', () => { failed = failed || new FormError(400, 'photo'); });
      bb.on('partsLimit', () => { failed = failed || new FormError(413, 'trop_gros'); });
      bb.on('fieldsLimit', () => { failed = failed || new FormError(413, 'trop_gros'); });
      bb.on('error', () => reject(new FormError(400, 'multipart_invalide')));
      bb.on('close', () => (failed ? reject(failed) : resolve({ params, files })));
      let received = 0;
      req.on('data', (d) => {
        received += d.length;
        if (received > MAX_MULTIPART) {
          failed = failed || new FormError(413, 'trop_gros');
          req.unpipe(bb);
          req.resume();
          reject(failed);
        }
      });
      req.pipe(bb);
    });
  }
  throw new FormError(415, 'type_contenu');
}
