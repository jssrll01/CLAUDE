import { useEffect, useState } from "react";

export type SkillFile = { id: string; path: string; name: string; size: number; preview: string };
export type Folder = { id: string; name: string; files: SkillFile[] };
export type Zip = { name: string; version: string; size: number; count: number };
export type Index = { folders: Folder[]; zip: Zip | null };
type Loaded<T> = { status: "loading" } | { status: "error" } | { status: "ready"; data: T };

export const url = (path: string) => `${import.meta.env.BASE_URL}${path}`;
const cache = new Map<string, Promise<unknown>>();

export function load(path: string, as: "json" | "text" = "json"): Promise<unknown> {
  let hit = cache.get(path);
  if (!hit) {
    hit = fetch(url(path)).then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return as === "json" ? r.json() : r.text();
    });
    hit.catch(() => cache.delete(path));
    cache.set(path, hit);
  }
  return hit;
}

export function useData<T>(path: string | null, as: "json" | "text" = "json") {
  const [result, setResult] = useState<{ path: string; state: Loaded<T> } | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!path) return;
    let live = true;
    load(path, as).then(
      (data) => live && setResult({ path, state: { status: "ready", data: data as T } }),
      () => live && setResult({ path, state: { status: "error" } }),
    );
    return () => {
      live = false;
    };
  }, [path, as, attempt]);
  const state: Loaded<T> = result && result.path === path ? result.state : { status: "loading" };
  const retry = () => {
    setResult(null);
    setAttempt((n) => n + 1);
  };
  return { state, retry };
}
