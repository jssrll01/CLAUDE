# VIDEO AND AUDIO SKILLS
Checked: 2026-12-26. Verify codec and player behavior on target phones.

## Purpose
Play media smoothly on mobile data with controls and captions everyone can use. A verified result works on Android and iOS, respects autoplay rules and states file limits.

## Scope & Triggers
- **Use when:** video or audio players, lessons, voice notes, recording, streaming.
- **Do NOT use when:** designing motion graphics (MOTION DESIGN files).

## 1. Non-Negotiable Guardrails
- No autoplay with sound.
- Captions for speech; transcript for audio.
- Visible pause for anything that moves longer than 5 seconds.
- Ask for microphone or camera only on a tap; stop tracks after.
- Do not host copyrighted media without rights.
- Large video does not go in the repo or app bundle.

## 2. Formats and Hosting
| Need | Use |
|---|---|
| short clip, widest support | MP4, H.264 + AAC, faststart |
| smaller for modern browsers | WebM VP9/AV1 as extra source |
| long or many viewers | HLS from a video service |
| audio | M4A (AAC) or MP3 |
Storage egress adds up quickly; a video host or CDN is usually cheaper than serving from the database project.

## 3. Player
```html
<video controls playsinline preload="metadata" poster="/media/lesson.jpg" width="1280" height="720">
  <source src="/media/lesson.webm" type="video/webm">
  <source src="/media/lesson.mp4" type="video/mp4">
  <track kind="captions" src="/media/lesson.en.vtt" srclang="en" label="English" default>
  <a href="/media/lesson.mp4">Download the video</a>
</video>
```
```css
video { width: 100%; height: auto; aspect-ratio: 16 / 9; background: #000; }
```
Background loop: `autoplay muted loop playsinline` plus a pause button; show the poster under reduced motion.

## 4. Play From Code
```js
export async function tryPlay(media) {
  try { await media.play(); return true; }
  catch (err) { if (err.name === "NotAllowedError") return false; throw err; }
}

export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const s = Math.floor(seconds % 60), m = Math.floor(seconds / 60) % 60, h = Math.floor(seconds / 3600);
  const two = (n) => String(n).padStart(2, "0");
  return h ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`;
}
```
Custom controls need: play/pause, seek (`input type="range"` with a label), time, mute, captions, fullscreen, keyboard support, Lucide icons. iPhone fullscreen for video differs; test it.

## 5. Captions (WebVTT)
```js
export function toVttTime(sec) {
  const ms = Math.round(sec * 1000);
  const p = (n, l = 2) => String(n).padStart(l, "0");
  return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)}.${p(ms % 1000, 3)}`;
}

export const toVtt = (cues) =>
  "WEBVTT\n\n" + cues.map((c) => `${toVttTime(c.start)} --> ${toVttTime(c.end)}\n${c.text}`).join("\n\n") + "\n";
```
Cross-origin tracks need CORS and `crossorigin` on the video. Review auto captions, especially for Filipino.

## 6. Streaming (HLS)
```js
import Hls from "hls.js";

export function attach(video, src) {
  if (Hls.isSupported()) {
    const hls = new Hls();
    hls.loadSource(src);
    hls.attachMedia(video);
    hls.on(Hls.Events.ERROR, (_, data) => {
      if (!data.fatal) return;
      if (data.type === Hls.ErrorTypes.NETWORK_ERROR) hls.startLoad();
      else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) hls.recoverMediaError();
      else hls.destroy();
    });
    return () => hls.destroy();
  }
  if (video.canPlayType("application/vnd.apple.mpegurl")) video.src = src;
  return () => video.removeAttribute("src");
}
```
Limit retries and show a message. Segments need CORS. Protected content uses signed URLs.

## 7. Encoding With ffmpeg
```sh
ffmpeg -i input.mov -vf "scale=-2:'min(720,ih)'" -c:v libx264 -crf 24 -preset medium -pix_fmt yuv420p -c:a aac -b:a 128k -movflags +faststart out.mp4
ffmpeg -ss 2 -i out.mp4 -frames:v 1 -q:v 3 poster.jpg
ffmpeg -i out.mp4 -c copy -f hls -hls_time 6 -hls_playlist_type vod index.m3u8
```
Phone CPUs encode slowly; prefer a service for user uploads.

## 8. Recording Audio
```js
export async function record() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const type = ["audio/webm;codecs=opus", "audio/mp4"].find((t) => MediaRecorder.isTypeSupported(t));
  const rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
  const chunks = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise((ok) => {
    rec.onstop = () => { stream.getTracks().forEach((t) => t.stop()); ok(new Blob(chunks, { type: rec.mimeType })); };
  });
  rec.start();
  return { stop: () => { if (rec.state !== "inactive") rec.stop(); return done; } };
}
```
Show a recording indicator and time limit; let the user replay before sending.

## 9. Limits
Set maximum size and duration, check on server. State them in the UI.

## 10. Lock Screen
`navigator.mediaSession.metadata` for title and artwork where supported.

## 11. Verification Checklist
- [ ] Plays and seeks on Android Chrome and iOS Safari.
- [ ] Slow network shows buffering, not a freeze.
- [ ] Captions readable.
- [ ] Mic indicator off after stopping.

## Gotchas
- **Cannot seek:** server lacks range requests.
- **Long load before play:** missing faststart.
- **iOS opens fullscreen:** missing `playsinline`.
- **YouTube embeds** are heavy; load on tap.
