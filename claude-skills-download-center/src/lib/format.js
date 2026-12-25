export function formatBytes(n) {
  if (!Number.isFinite(n) || n < 0) return 'Unknown';
  if (n < 1024) return `${n} bytes`;
  const units = ['KB', 'MB', 'GB'];
  let i = -1;
  do { n /= 1024; i++; } while (n >= 1024 && i < units.length - 1);
  return `${n.toFixed(n < 10 ? 2 : 1)} ${units[i]}`;
}

// Only same-site relative .zip paths are ever turned into links.
export function safeZipUrl(path, base) {
  const parts = String(path).split('/');
  if (!/\.zip$/i.test(path) || parts.some((p) => !p || p === '.' || p === '..') || /[\\:]/.test(path))
    throw new Error(`Unsafe download path: ${path}`);
  return new URL('./' + parts.map(encodeURIComponent).join('/'), base).href;
}
