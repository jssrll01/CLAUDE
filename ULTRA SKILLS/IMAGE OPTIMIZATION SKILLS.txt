# IMAGE OPTIMIZATION SKILLS
Checked: 2026-12-26. Verify format support for the audience's devices.

## Purpose
Send the smallest image that still looks right at the size shown. A verified result has no layout shift, a fast main image and correct formats.

## Scope & Triggers
- **Use when:** slow pages, heavy photos, product galleries, heroes, thumbnails.
- **Do NOT use when:** handling user file upload rules (FILE HANDLING).

## 1. Non-Negotiable Guardrails
- Keep originals; write optimized copies elsewhere.
- Always set width and height (or aspect-ratio).
- Never lazy load the main above-the-fold image.
- Do not upscale.
- Compare visually; numbers alone are not enough.

## 2. Formats
| Content | Use |
|---|---|
| photo | AVIF, with WebP or JPEG fallback |
| transparent art | WebP or AVIF, PNG fallback |
| icons, logos, flat shapes | SVG |
| screenshots with text | PNG or lossless WebP |
| animation | MP4/WebM video instead of GIF |
JPEG XL support is only now arriving (Chrome added decoding in version 155); do not ship it without a fallback.

## 3. Sizes
Make widths like 320, 640, 960, 1280, 1920, only up to the source width. Displayed CSS width times about 2 is enough for sharp screens.
```js
export function widthsFor(sourceWidth, steps = [320, 640, 960, 1280, 1920]) {
  const list = steps.filter((w) => w < sourceWidth);
  const top = Math.min(sourceWidth, steps.at(-1));
  return [...new Set([...list, top])];
}

export const srcset = (base, ext, widths) => widths.map((w) => `${base}-${w}.${ext} ${w}w`).join(", ");
```

## 4. Markup
```html
<picture>
  <source type="image/avif" srcset="/img/mug-640.avif 640w, /img/mug-1280.avif 1280w" sizes="(max-width: 40rem) 100vw, 40rem">
  <source type="image/webp" srcset="/img/mug-640.webp 640w, /img/mug-1280.webp 1280w" sizes="(max-width: 40rem) 100vw, 40rem">
  <img src="/img/mug-1280.jpg" width="1280" height="960" alt="Blue ceramic mug" loading="lazy" decoding="async">
</picture>
```
```css
img { max-width: 100%; height: auto; }
.thumb { aspect-ratio: 1; object-fit: cover; width: 100%; }
```
Main image: remove `loading="lazy"`, add `fetchpriority="high"`. `sizes` must describe the real layout or the browser downloads too much. Decorative images use `alt=""`.

## 5. Build Script With sharp
```js
import sharp from "sharp";
import { mkdir, readdir } from "node:fs/promises";
import path from "node:path";
import { widthsFor } from "./widths.js"; // the function from section 3

await mkdir("public/img", { recursive: true });
for (const file of await readdir("images-src")) {
  if (!/\.(jpe?g|png)$/i.test(file)) continue;
  const input = path.join("images-src", file);
  const name = path.parse(file).name;
  const { width, height, orientation } = await sharp(input).metadata();
  const sourceWidth = orientation >= 5 ? height : width;
  for (const w of widthsFor(sourceWidth)) {
    const base = sharp(input).rotate().resize({ width: w, withoutEnlargement: true });
    await base.clone().avif({ quality: 50 }).toFile(`public/img/${name}-${w}.avif`);
    await base.clone().webp({ quality: 75 }).toFile(`public/img/${name}-${w}.webp`);
    await base.clone().flatten({ background: "#fff" }).jpeg({ quality: 78, mozjpeg: true }).toFile(`public/img/${name}-${w}.jpg`);
  }
}
```
On Alpine (musl) sharp needs its musl binary; if it fails, run the build in CI or use `cwebp` / `avifenc` from apk.

## 6. Command Line
```sh
cwebp -q 75 -resize 1280 0 photo.jpg -o photo-1280.webp
ffmpeg -i photo.jpg -vf "scale='min(1280,iw)':-2" -q:v 4 photo-1280.jpg
```

## 7. Services and Frameworks
Next.js `next/image`, Astro `<Image>`, or a CDN image transform can do this. Set `sizes`; restrict allowed remote sources and transform parameters to avoid cost abuse.

## 8. SVG
Optimize with SVGO, keep `viewBox`. Sanitize or refuse user SVG.

## 9. Placeholders
A background color or tiny blur, same aspect ratio. Fallback image on error.

## 10. Caching
Hashed file names with `Cache-Control: public, max-age=31536000, immutable`.

## 11. Verification Checklist
- [ ] DevTools shows chosen width close to need.
- [ ] No layout shift.
- [ ] Main image not lazy; LCP measured before and after.
- [ ] Total bytes recorded before and after.

## Gotchas
- **Rotated photos:** apply EXIF rotation.
- **Transparent PNG to JPEG** turns black without flatten.
- **CSS background images** do not get `srcset`; use `image-set()` or an img.
- **Re-compressing JPEGs** repeatedly destroys quality.
