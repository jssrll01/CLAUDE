import { Link } from "react-router-dom";
import type { SkillFile } from "./data";

export const kb = (bytes: number) => `${Math.max(1, Math.round(bytes / 1024))} KB`;

export function Status({ state, retry }: { state: "loading" | "error"; retry: () => void }) {
  if (state === "loading") return <p role="status">Loading…</p>;
  return (
    <p role="alert">
      This didn’t load. Check your connection. <button onClick={retry}>Try again</button>
    </p>
  );
}

export function FileRows({ files }: { files: SkillFile[] }) {
  return (
    <ul className="rows">
      {files.map((f) => (
        <li key={f.id}>
          <Link to={`/file/${f.id}`}>
            <code>{f.path}</code>
            <span className="muted">{kb(f.size)}</span>
            <span className="muted preview">{f.preview}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function NotFound() {
  return (
    <>
      <h1>Page not found</h1>
      <p>That address doesn’t match any page. <Link to="/">Go to the library</Link></p>
    </>
  );
}
