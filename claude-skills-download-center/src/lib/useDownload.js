import { useRef, useState } from 'react';

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

function save(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

// Streams the file for real progress, checks size and SHA-256, then saves it.
export function useDownload() {
  const [state, setState] = useState({});
  const controllers = useRef({});
  const set = (id, value) => setState((s) => ({ ...s, [id]: value }));

  async function start(release, url) {
    const id = release.path;
    if (controllers.current[id]) return;
    const ctl = (controllers.current[id] = new AbortController());
    set(id, { status: 'loading', progress: 0 });
    try {
      const res = await fetch(url, { signal: ctl.signal });
      if (!res.ok) throw new Error(`The server answered ${res.status}.`);
      const chunks = [];
      let received = 0;
      const reader = res.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        received += value.length;
        set(id, { status: 'loading', progress: Math.min(1, received / release.size) });
      }
      const blob = new Blob(chunks, { type: 'application/zip' });
      if (blob.size !== release.size) throw new Error('The file arrived incomplete or has changed.');
      let verified = false;
      if (globalThis.crypto?.subtle) {
        if (hex(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())) !== release.sha256)
          throw new Error('The checksum does not match, so the file was not saved.');
        verified = true;
      }
      save(blob, release.filename);
      set(id, { status: 'done', verified });
    } catch (e) {
      set(id, e.name === 'AbortError' ? { status: 'cancelled' } : { status: 'error', message: e.message });
    } finally {
      delete controllers.current[id];
    }
  }
  return { state, start, cancel: (id) => controllers.current[id]?.abort() };
}
