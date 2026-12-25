import { useEffect } from 'react';

// Reveal-on-scroll and parallax. Only transform and opacity change, so nothing shifts layout.
export function useMotion(key) {
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const root = document.documentElement;
    root.classList.add('motion');
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }), { rootMargin: '0px 0px -8% 0px' });
    document.querySelectorAll('[data-reveal]').forEach((el) => io.observe(el));

    const layers = [...document.querySelectorAll('[data-depth]')];
    let frame = 0;
    const paint = () => {
      frame = 0;
      const y = scrollY, max = root.scrollHeight - innerHeight;
      root.style.setProperty('--progress', max > 0 ? y / max : 0);
      if (y < innerHeight * 1.5 && matchMedia('(min-width: 52rem)').matches) layers.forEach((el) => {
        el.style.translate = `0 ${(y * Number(el.dataset.depth)).toFixed(1)}px`;
      });
    };
    const onScroll = () => { frame ||= requestAnimationFrame(paint); };
    addEventListener('scroll', onScroll, { passive: true });
    paint();
    return () => { removeEventListener('scroll', onScroll); cancelAnimationFrame(frame); io.disconnect(); root.classList.remove('motion'); };
  }, [key]);
}

export function tilt(e) {
  if (e.pointerType !== 'mouse' || !document.documentElement.classList.contains('motion')) return;
  const r = e.currentTarget.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
  e.currentTarget.style.setProperty('--rx', `${(-y * 10).toFixed(2)}deg`);
  e.currentTarget.style.setProperty('--ry', `${(x * 14).toFixed(2)}deg`);
}
export function untilt(e) {
  e.currentTarget.style.removeProperty('--rx');
  e.currentTarget.style.removeProperty('--ry');
}
