import { useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { url, useData, type Index } from "./data";
import { kb, NotFound, Status } from "./ui";

export default function FileView() {
  const { id } = useParams();
  const index = useData<Index>("data/index.json");
  const folder = index.state.status === "ready"
    ? index.state.data.folders.find((f) => f.files.some((x) => x.id === id))
    : undefined;
  const file = folder?.files.find((x) => x.id === id);
  const text = useData<string>(file ? `data/files/${file.id}.txt` : null, "text");
  const [note, setNote] = useState("");
  const navigate = useNavigate();
  const { key } = useLocation();

  if (index.state.status !== "ready") return <Status state={index.state.status} retry={index.retry} />;
  if (!folder || !file) return <NotFound />;

  const back = () => (key === "default" ? navigate(`/folder/${folder.id}`) : navigate(-1));
  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setNote("Copied");
    } catch {
      setNote("Copy didn’t work. Use Download instead.");
    }
  };
  const content = text.state;
  return (
    <article>
      <button onClick={back}>Back</button>
      <h1 className="filename"><code>{file.name}</code></h1>
      <p className="muted">{folder.name}, {kb(file.size)}</p>
      <div className="actions">
        <button className="primary" disabled={content.status !== "ready"}
          onClick={() => content.status === "ready" && copy(content.data)}>Copy</button>
        <a className="button" href={url(`data/files/${file.id}.txt`)} download={file.name}>Download</a>
        <span role="status">{note}</span>
      </div>
      {content.status !== "ready" ? (
        <Status state={content.status} retry={text.retry} />
      ) : content.data.trim() ? (
        <pre className="reader">{content.data}</pre>
      ) : (
        <p>This file is empty.</p>
      )}
    </article>
  );
}
