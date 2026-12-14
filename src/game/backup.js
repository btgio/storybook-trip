// A backup file a grown-up can keep: the faces, voices, trip photos and all
// of her progress in one file, saved to wherever the iPad's share sheet (or
// download) puts it. Nothing is sent anywhere by the game itself. The story
// video is left out because it can be very large; it is chosen again by hand.

import { faceStore, mediaStore, memoryStore, postcardStore } from './faces.js';

const toText = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

// Turns saved text ("data:<type>;base64,<bytes>") back into the bytes it stands for.
function toBlob(text) {
  const [head, body] = text.split(',');
  const type = (head.match(/^data:([^;]+)/) || [])[1] || 'application/octet-stream';
  const raw = atob(body);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
  return new Blob([bytes], { type });
}

// `ids` are the family members' ids.
export async function makeBackup(ids) {
  const data = { app: 'our-magical-family-trip', version: 1, made: new Date().toISOString(), settings: {}, faces: {}, voices: {}, photos: [] };
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    if (key.startsWith('omft.') && !key.startsWith('omft.face.')) data.settings[key] = localStorage.getItem(key);
  }
  // Everything is read at once rather than one after another.
  const [faces, voices, photos, postcards] = await Promise.all([
    Promise.all(ids.map((id) => faceStore.get(id))),
    Promise.all(ids.map((id) => mediaStore.get(`voice:${id}`))),
    memoryStore.get(),
    postcardStore.get(),
  ]);
  for (let i = 0; i < ids.length; i += 1) {
    if (typeof faces[i] === 'string') data.faces[ids[i]] = faces[i];
    if (voices[i]) data.voices[ids[i]] = await toText(voices[i]);
  }
  data.photos = photos;
  data.postcards = postcards; // the ones she took with the camera
  return new File([JSON.stringify(data)], `magical-family-trip-backup-${data.made.slice(0, 10)}.json`, { type: 'application/json' });
}

// Hands the file to the iPad's share sheet when there is one, otherwise downloads it.
export async function saveFile(file) {
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Our Magical Family Trip backup' });
      return 'shared';
    } catch (error) {
      if (error && error.name === 'AbortError') return 'cancelled';
      // fall through to a plain download
    }
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return 'downloaded';
}

// Puts a backup back. Returns a short summary; throws if the file is not one of ours.
export async function restoreBackup(file) {
  const data = JSON.parse(await file.text());
  if (!data || data.app !== 'our-magical-family-trip') throw new Error('not a backup from this game');
  for (const [key, value] of Object.entries(data.settings || {})) if (key.startsWith('omft.')) localStorage.setItem(key, value);
  let faces = 0;
  for (const [id, face] of Object.entries(data.faces || {})) {
    await faceStore.set(id, face);
    faces += 1;
  }
  let voices = 0;
  for (const [id, text] of Object.entries(data.voices || {})) {
    await mediaStore.set(`voice:${id}`, toBlob(text));
    voices += 1;
  }
  if (Array.isArray(data.photos)) await memoryStore.set(data.photos);
  if (Array.isArray(data.postcards)) await postcardStore.set(data.postcards);
  return { faces, voices, photos: (data.photos || []).length };
}
