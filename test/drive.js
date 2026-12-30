// Stands in for the host's Google account: runs the real script against a pretend Drive. Used by the tests here and in e2e.
import { createHash } from 'node:crypto';
import { DRIVE_SCRIPT } from '../docs/sync.js';

export function pretendDrive() {
  const files = [];
  const properties = new Map();
  const drive = { files, asked: [], broken: false, before: null };
  const file = (id, name, text) => ({ id, name, text, trashed: false, getId: () => id, isTrashed() { return this.trashed; }, setContent(t) { this.text = t; }, getBlob() { return { getDataAsString: () => this.text }; } });
  const works = () => { if (drive.broken) throw new Error('Drive is resting'); };
  const doPost = new Function('LockService', 'PropertiesService', 'DriveApp', 'Utilities', 'ContentService', `${DRIVE_SCRIPT}; return doPost;`)(
    { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    { getScriptProperties: () => ({ getProperty: (k) => properties.get(k) ?? null, setProperty: (k, v) => properties.set(k, v) }) },
    {
      getRootFolder: works,
      getFileById(id) { works(); const found = files.find((f) => f.id === id); if (!found) throw new Error('No item'); return found; },
      createFile(name, text) { works(); files.push(file(`f${files.length + 1}`, name, text)); return files.at(-1); },
    },
    { DigestAlgorithm: { SHA_256: 'sha256' }, computeDigest: (a, t) => createHash(a).update(t).digest(), base64Encode: (b) => Buffer.from(b).toString('base64') },
    { MimeType: { JSON: 'json' }, createTextOutput: (text) => ({ setMimeType: () => text }) },
  );
  drive.post = (contents) => {
    const message = JSON.parse(contents);
    drive.asked.push(message);
    drive.before?.(message);
    return doPost({ postData: { contents } });
  };
  return drive;
}
