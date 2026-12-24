import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Route, Routes, useLocation, useNavigationType } from "react-router-dom";
import Builder from "./Builder";
import ErrorBoundary from "./ErrorBoundary";
import FileView from "./FileView";
import FolderPage from "./Folder";
import Home from "./Home";
import { NotFound } from "./ui";

export default function App() {
  const [theme, setTheme] = useState(document.documentElement.dataset.theme ?? "light");
  const { pathname } = useLocation();
  const action = useNavigationType();
  const main = useRef<HTMLElement>(null);
  const previous = useRef(pathname);

  useEffect(() => {
    if (previous.current === pathname) return;
    previous.current = pathname;
    if (action === "PUSH") scrollTo(0, 0);
    main.current?.focus({ preventScroll: true });
  }, [pathname, action]);

  const next = theme === "dark" ? "light" : "dark";
  const toggle = () => {
    document.documentElement.dataset.theme = next;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (meta) meta.content = next === "dark" ? "#0f172a" : "#f8fafc";
    setTheme(next);
    try {
      localStorage.setItem("theme", next);
    } catch {
      /* storage blocked: the theme lasts for this visit only */
    }
  };

  return (
    <div className="shell">
      <button className="skip" onClick={() => main.current?.focus()}>Skip to content</button>
      <header>
        <Link to="/">Skill Library</Link>
        <div className="actions">
          <NavLink to="/build">Builder</NavLink>
          <button onClick={toggle}>Use {next} theme</button>
        </div>
      </header>
      <main ref={main} tabIndex={-1}>
        <ErrorBoundary key={pathname}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/folder/:id" element={<FolderPage />} />
            <Route path="/file/:id" element={<FileView />} />
            <Route path="/build" element={<Builder />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </ErrorBoundary>
      </main>
      <footer className="muted">Unofficial personal project. Not affiliated with or endorsed by Anthropic.</footer>
    </div>
  );
}
