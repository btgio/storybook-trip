// Family voices: a few seconds of each person's real voice, recorded on this
// iPad by a grown-up and played at the right moments (Anya and Peepaw's
// goodbye, Mama and Papa cheering, Cousin at his cart, a giggle on the
// flight). Like the photos, recordings are kept only in this iPad's private
// storage and never sent anywhere.

import { mediaStore } from './faces.js';

export const VOICE_SECONDS = 6;

export function createVoices({ isMuted }) {
  const urls = new Map(); // id -> object URL, or null when there is no recording
  const lastPlayed = new Map();
  const player = new Audio();
  let recorder = null;
  let busy = false; // from the tap on Record until the recording is saved
  let queue = [];

  async function urlFor(id) {
    if (urls.has(id)) return urls.get(id);
    const blob = await mediaStore.get(`voice:${id}`);
    const url = blob ? URL.createObjectURL(blob) : null;
    urls.set(id, url);
    return url;
  }
  function forget(id) {
    const url = urls.get(id);
    if (url) URL.revokeObjectURL(url);
    urls.delete(id);
  }
  player.addEventListener('ended', () => {
    const next = queue.shift();
    if (next) play(next);
  });

  // Plays one voice. `cooldown` (seconds) stops it repeating too often.
  // Resolves true if it started.
  async function play(id, { cooldown = 0 } = {}) {
    if (isMuted() || busy) return false;
    const now = performance.now() / 1000;
    if (cooldown && now - (lastPlayed.get(id) || -1e9) < cooldown) return false;
    const url = await urlFor(id);
    if (!url) return false;
    lastPlayed.set(id, now);
    try {
      player.src = url;
      await player.play();
      return true;
    } catch {
      return false; // the iPad would not start it; the game carries on without
    }
  }

  return {
    supported: Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder),
    has: async (id) => Boolean(await urlFor(id)),
    play,
    // One after another: Anya, then Peepaw.
    async say(ids) {
      const have = [];
      for (const id of ids) if (await urlFor(id)) have.push(id);
      if (!have.length) return false;
      queue = have.slice(1);
      return play(have[0]);
    },
    async remove(id) {
      await mediaStore.remove(`voice:${id}`);
      forget(id);
    },
    isRecording: () => busy,
    // Starts recording `id`. `onTick(secondsLeft)` is called as time runs
    // down; recording stops by itself, or when stop() is called. Resolves
    // true once the recording is saved.
    record(id, onTick) {
      return new Promise((resolve, reject) => {
        if (busy) {
          reject(new Error('already recording'));
          return;
        }
        busy = true;
        player.pause();
        navigator.mediaDevices
          .getUserMedia({ audio: true })
          .then((stream) => {
            const chunks = [];
            const made = new MediaRecorder(stream);
            recorder = made;
            let left = VOICE_SECONDS;
            onTick(left);
            const timer = setInterval(() => {
              left -= 1;
              onTick(Math.max(0, left));
              if (left <= 0 && made.state !== 'inactive') made.stop();
            }, 1000);
            made.addEventListener('dataavailable', (event) => {
              if (event.data && event.data.size) chunks.push(event.data);
            });
            made.addEventListener('stop', async () => {
              clearInterval(timer);
              stream.getTracks().forEach((track) => track.stop()); // hands the iPad's sound back to the game
              recorder = null;
              try {
                const blob = new Blob(chunks, { type: made.mimeType || 'audio/mp4' });
                if (!blob.size) throw new Error('nothing was recorded');
                await mediaStore.set(`voice:${id}`, blob);
                forget(id);
                busy = false;
                resolve(true);
              } catch (error) {
                busy = false;
                reject(error);
              }
            });
            made.start();
          })
          .catch((error) => {
            busy = false;
            reject(error);
          });
      });
    },
    stop() {
      if (recorder && recorder.state !== 'inactive') recorder.stop();
    },
  };
}
