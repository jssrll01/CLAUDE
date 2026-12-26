# SEARCH AND FILTER SKILLS
Checked: 2026-12-26. Confirm extensions are available on the target database.

## Purpose
Help users find things despite typos and partial words, and never leave them at a dead end. A verified result ranks sensibly, respects permissions and handles empty results.

## Scope & Triggers
- **Use when:** site or app search, catalog filtering, autocomplete.
- **Do NOT use when:** answering questions from documents with a model (RAG SEARCH).

## 1. Non-Negotiable Guardrails
- Search only what the user may see; keep RLS in force.
- Parameterize every query; never concatenate user text into SQL.
- Cap query length and page size; rate limit public search.
- Escape results when highlighting; no raw HTML from data.
- Do not log personal data typed into search.

## 2. Choose
| Size and need | Approach |
|---|---|
| up to a few thousand items in the browser | normalize + filter, or Fuse.js / MiniSearch |
| database, words in text | PostgreSQL full-text |
| typos and partial names | pg_trgm |
| large, facets, instant typo tolerance | Meilisearch, Typesense or a hosted service |

## 3. Client Search
```js
export const norm = (s) => String(s).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

export function search(items, query, fields) {
  const words = norm(query).split(/\s+/).filter(Boolean);
  if (!words.length) return items;
  return items
    .map((item) => {
      const hay = fields.map((f) => norm(item[f] ?? ""));
      let score = 0;
      for (const w of words) {
        const i = hay.findIndex((h) => h.includes(w));
        if (i === -1) return null;
        score += (fields.length - i) * (hay[i].startsWith(w) ? 2 : 1);
      }
      return { item, score };
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score)
    .map((r) => r.item);
}

export function editDistance(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

export function didYouMean(query, vocabulary) {
  const q = norm(query);
  const limit = q.length <= 4 ? 1 : 2;
  let best = null, bestD = limit + 1;
  for (const word of vocabulary) {
    const d = editDistance(q, norm(word));
    if (d > 0 && d < bestD) { best = word; bestD = d; }
  }
  return best;
}
```
Order of `fields` sets their weight (name before description).

## 4. PostgreSQL Full-Text
```sql
alter table products add column if not exists search tsvector
  generated always as (
    setweight(to_tsvector('simple', coalesce(name, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(description, '')), 'B')
  ) stored;
create index if not exists products_search_idx on products using gin (search);

select id, name, ts_rank(search, q) as rank
from products, websearch_to_tsquery('simple', $1) q
where search @@ q
order by rank desc, id
limit 20;
```
`simple` does no stemming and suits mixed English and Filipino. Use `english` only for English text.

## 5. Typos and Partial Words
```sql
create extension if not exists pg_trgm;
create index if not exists products_name_trgm on products using gin (name gin_trgm_ops);

select id, name, word_similarity($1, name) as sim
from products
where $1 <% name
order by sim desc, id
limit 10;
```
The default threshold (0.6) misses some real typos: "cermic" scores 0.5 against "Ceramic Plate". Lower it for the search and test with real queries:
```sql
create or replace function search_products(term text)
returns setof products
language sql stable
set pg_trgm.word_similarity_threshold = 0.45
as $$
  select * from products
  where term <% name
  order by word_similarity(term, name) desc, id
  limit 10;
$$;
```
Very short queries (1-2 characters): use prefix match instead. In `ilike`, escape `%`, `_` and `\` from the user.
```js
export const escapeLike = (s) => s.replace(/[\\%_]/g, "\\$&");
```

## 6. Search Box Behavior
```js
export function createSearcher(fetcher, onResult, delay = 300) {
  let timer, controller;
  return (query) => {
    clearTimeout(timer);
    controller?.abort();
    timer = setTimeout(async () => {
      controller = new AbortController();
      try { onResult(query, await fetcher(query, controller.signal)); }
      catch (err) { if (err.name !== "AbortError") onResult(query, null); }
    }, delay);
  };
}
```
`null` means error, an empty array means no match; show them differently. Label the input, `type="search"`, clear button with Lucide icon. Keep query in the URL.

## 7. Filters and Facets
- OR inside one group (red or blue), AND across groups (color and size).
- Show counts; disable or hide zero options, but never hide a selected one.
- Active filters as removable chips; "Clear all".
- Count for each facet is computed with the other groups applied.

## 8. Autocomplete
Follow the ARIA combobox pattern: arrow keys move, Enter picks, Escape closes; announce result count; handle IME composing (`event.isComposing`).

## 9. Empty and Zero States
| Case | Offer |
|---|---|
| nothing typed | recent and popular items |
| no results | the query shown back, spelling suggestion, clear filters, browse categories |
| filters too narrow | which filter to remove |
| error | retry, keep the query |

## 10. Quality
Keep a test list of real queries with the expected top result. Review zero-result queries to add synonyms.

## 11. Verification Checklist
- [ ] Typo, accent (Ñ), partial word, two words, empty, very long.
- [ ] `%`, `'` and `<script>` behave as plain text.
- [ ] Private rows never appear for another user.
- [ ] Fast on realistic row counts (`explain analyze`).

## Gotchas
- **Swapped letters** ("mgu") count as two edits in `didYouMean`, so short words are missed; add common ones as synonyms.
- **Stop words** vanish under `english`.
- **to_tsquery** errors on raw input; use `websearch_to_tsquery`.
- **Full-text does not match substrings** of words.
- **Slow ilike '%x%'** without a trigram index.
