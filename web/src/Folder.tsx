import { useParams } from "react-router-dom";
import { useData, type Index } from "./data";
import { FileRows, NotFound, Status } from "./ui";

export default function FolderPage() {
  const { id } = useParams();
  const { state, retry } = useData<Index>("data/index.json");
  if (state.status !== "ready") return <Status state={state.status} retry={retry} />;
  const folder = state.data.folders.find((f) => f.id === id);
  if (!folder) return <NotFound />;
  return (
    <>
      <h1><code>{folder.name}</code></h1>
      {folder.files.length === 0 ? (
        <p>No .txt or .md files yet. Add one to this folder and redeploy.</p>
      ) : (
        <FileRows files={folder.files} />
      )}
    </>
  );
}
