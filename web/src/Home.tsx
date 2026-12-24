import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { url, useData, type Folder, type Index } from "./data";
import { FileRows, kb, Status } from "./ui";

let settled = false;
const BRAIN = "ultra-skills--brain-skills";

function Graph({ folders }: { folders: Folder[] }) {
  const [settle] = useState(() => !settled);
  useEffect(() => {
    settled = true;
  }, []);
  const skills = folders.find((f) => f.id === "ultra-skills")?.files.filter((f) => !f.path.includes("/")) ?? [];
  if (!skills.some((f) => f.id === BRAIN)) return null;
  return (
    <nav className={settle ? "graph settle" : "graph"} aria-label="Skills linked from BRAIN">
      <Link className="node root" to={`/file/${BRAIN}`}>BRAIN</Link>
      <ul>
        {skills.filter((f) => f.id !== BRAIN).map((f, i) => (
          <li key={f.id} style={{ animationDelay: `${Math.min(i * 20, 250)}ms` }}>
            <Link className="node" to={`/file/${f.id}`}>{f.name.replace(/( SKILLS)?\.(txt|md)$/i, "")}</Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function Results({ folders, term }: { folders: Folder[]; term: string }) {
  const { state, retry } = useData<Record<string, string>>("data/search.json");
  const files = folders.flatMap((f) => f.files);
  const named = files.filter((f) => f.path.toLowerCase().includes(term));
  const inside = state.status !== "ready" ? [] : files.flatMap((f) => {
    if (named.includes(f)) return [];
    const text = state.data[f.id] ?? "";
    const at = text.toLowerCase().indexOf(term);
    return at < 0 ? [] : [{ ...f, preview: text.slice(Math.max(0, at - 40), at + 100) }];
  });
  const found = [...named, ...inside];
  return (
    <section className="results" aria-live="polite">
      {state.status !== "ready" && <Status state={state.status} retry={retry} />}
      {state.status === "ready" && found.length === 0 && <p>No files match. Try a shorter word.</p>}
      {found.length > 0 && <FileRows files={found} />}
    </section>
  );
}

export default function Home() {
  const { state, retry } = useData<Index>("data/index.json");
  const [params, setParams] = useSearchParams();
  const query = params.get("q") ?? "";
  const term = query.trim().toLowerCase();
  const input = useRef<HTMLInputElement>(null);
  const search = (q: string) => setParams(q ? { q } : {}, { replace: true });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).closest("input, textarea, [contenteditable]");
      if (e.key !== "/" || typing || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      input.current?.focus();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <h1>Skill Library</h1>
      <p className="muted">My skill files and prompts, ready to read and copy.</p>
      <label className="prompt">
        <span aria-hidden="true">›</span>
        <input ref={input} type="search" value={query} aria-label="Search files"
          placeholder="Search files and their text"
          onChange={(e) => search(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && search("")} />
        <kbd>/</kbd>
      </label>
      {state.status !== "ready" ? (
        <Status state={state.status} retry={retry} />
      ) : term ? (
        <Results folders={state.data.folders} term={term} />
      ) : (
        <>
          <Graph folders={state.data.folders} />
          {state.data.zip && (
            <div className="download">
              <a className="button primary" href={url(`data/${state.data.zip.name}`)} download>Download all skills</a>
              <p className="muted">Version {state.data.zip.version}, {state.data.zip.count} files, {kb(state.data.zip.size)}</p>
            </div>
          )}
          <ul className="list">
            {state.data.folders.map((f) => (
              <li key={f.id}>
                <Link to={`/folder/${f.id}`}><code>{f.name}</code></Link>
                <span className="muted">{f.files.length} files</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
