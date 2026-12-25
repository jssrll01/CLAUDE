import { ChevronLeft, ChevronRight } from 'lucide-react';

export default function Pager({ label, page, pages, onChange }) {
  if (pages < 2) return null;
  return (
    <nav className="pager" aria-label={label}>
      <button onClick={() => onChange(page - 1)} disabled={page === 0} aria-label="Previous page"><ChevronLeft size={18} /></button>
      {Array.from({ length: pages }, (_, i) => (
        <button key={i} onClick={() => onChange(i)} aria-current={i === page ? 'page' : undefined} aria-label={`Page ${i + 1}`}>{i + 1}</button>
      ))}
      <button onClick={() => onChange(page + 1)} disabled={page === pages - 1} aria-label="Next page"><ChevronRight size={18} /></button>
    </nav>
  );
}
