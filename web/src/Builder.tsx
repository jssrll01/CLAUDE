import { useState } from "react";
import { load, useData, type Index, type SkillFile } from "./data";
import { kb, Status } from "./ui";

const rank = (f: SkillFile) => (f.name.startsWith("BRAIN") ? 0 : f.name.startsWith("CORE") ? 1 : 2);
const path = (id: string) => `data/files/${id}.txt`;

export default function Builder() {
  const { state, retry } = useData<Index>("data/index.json");
  const [picked, setPicked] = useState<string[]>([]);
  const [note, setNote] = useState("");

  if (state.status !== "ready") return <Status state={state.status} retry={retry} />;
  const files = [...(state.data.folders.find((f) => f.id === "ultra-skills")?.files ?? [])]
    .sort((a, b) => rank(a) - rank(b));
  const chosen = files.filter((f) => picked.includes(f.id));
  const size = chosen.reduce((sum, f) => sum + f.size, 0);

  const toggle = (id: string) => {
    setNote("");
    load(path(id), "text").catch(() => {});
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  };
  const bundle = async () => {
    const parts = await Promise.all(
      chosen.map(async (f) => `===== ${f.path} =====\n\n${await load(path(f.id), "text")}`),
    );
    return parts.join("\n\n");
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(await bundle());
      setNote("Copied");
    } catch {
      setNote("Copy didn’t work. Try Download.");
    }
  };
  const download = async () => {
    try {
      const href = URL.createObjectURL(new Blob([await bundle()], { type: "text/plain" }));
      const a = document.createElement("a");
      a.href = href;
      a.download = "skill-bundle.txt";
      a.click();
      setTimeout(() => URL.revokeObjectURL(href), 1000);
      setNote("Download started");
    } catch {
      setNote("A file didn’t load. Try again.");
    }
  };

  return (
    <>
      <h1>Skill builder</h1>
      <p className="muted">Tick the skills you want in one file. BRAIN and CORE go first.</p>
      {files.length === 0 && <p>No skill files yet.</p>}
      <ul className="picks">
        {files.map((f) => (
          <li key={f.id}>
            <label>
              <input type="checkbox" checked={picked.includes(f.id)} onChange={() => toggle(f.id)} />
              <code>{f.path}</code>
              <span className="muted">{kb(f.size)}</span>
            </label>
          </li>
        ))}
      </ul>
      <div className="bar">
        <span role="status">{note || (chosen.length ? `${chosen.length} selected, ${kb(size)}` : "Tick a skill to start")}</span>
        <div className="actions">
          <button onClick={() => setPicked([])} disabled={!chosen.length}>Clear</button>
          <button onClick={download} disabled={!chosen.length}>Download</button>
          <button className="primary" onClick={copy} disabled={!chosen.length}>Copy</button>
        </div>
      </div>
    </>
  );
}
