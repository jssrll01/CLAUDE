import { useRef, useState } from 'react';
import { ArrowDownToLine, Check, FileText, Search, X } from 'lucide-react';
import manifest from './generated/manifest.json';
import { formatBytes, safeZipUrl } from './lib/format.js';
import { useDownload } from './lib/useDownload.js';
import { useMotion, tilt, untilt } from './lib/motion.js';
import Pager from './Pager.jsx';
import { HowItWorks, TaskPicker, More } from './Guide.jsx';

const { releases, repository, guide } = manifest;
const VERSIONS_PER_PAGE = 4;
const FILES_PER_PAGE = 20;
// Matches skillKey() in scripts/manifest.mjs.
const skillKey = (name) => name.replace(/^.*\//, '').replace(/\.txt$/i, '').toUpperCase().replace(/SKILLS|[^A-Z0-9]/g, '');
const latest = releases[0];
const total = releases.reduce((s, r) => s + r.size, 0);
const largest = Math.max(...releases.map((r) => r.size));
const urlOf = (r) => safeZipUrl(r.path, document.baseURI);
const title = (name) => name.replace(/^.*\//, '').replace(/\.[a-z0-9]+$/i, '');
const exact = (n) => `${n.toLocaleString('en-US')} bytes`;

function DownloadButton({ release, dl, label }) {
  const s = dl.state[release.path] ?? {};
  const busy = s.status === 'loading';
  const click = (e) => {
    // Modified clicks and browsers without streaming use the plain link.
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button || !window.ReadableStream) return;
    e.preventDefault();
    dl.start(release, urlOf(release));
  };
  return (
    <a className={`button ${busy ? 'busy' : ''}`} href={urlOf(release)} download={release.filename}
      onClick={click} aria-disabled={busy} style={{ '--p': s.progress ?? 0 }}>
      {s.status === 'done' ? <Check size={19} /> : <ArrowDownToLine size={19} />}
      <span>{busy ? `Downloading ${Math.round(s.progress * 100)}%` : s.status === 'done' ? 'Download again' : label}</span>
    </a>
  );
}

function Feedback({ release, dl }) {
  const s = dl.state[release.path] ?? {};
  return (
    <div className={`feedback ${s.status ?? ''}`} role="status">
      {s.status === 'loading' && <button className="text" onClick={() => dl.cancel(release.path)}><X size={15} />Cancel download</button>}
      {s.status === 'done' && <p>{release.filename} was sent to your downloads{s.verified ? ', checksum verified' : ''}.</p>}
      {s.status === 'cancelled' && <p>Download cancelled.</p>}
      {s.status === 'error' && <p>Download failed. {s.message} <a href={urlOf(release)} download={release.filename}>Try the direct link</a></p>}
    </div>
  );
}


export default function App() {
  const dl = useDownload();
  const [picked, setPicked] = useState(latest.path);
  const [query, setQuery] = useState('');
  const current = releases.find((r) => r.path === picked);
  useMotion();
  const [versionPage, setVersionPage] = useState(0);
  const [filePage, setFilePage] = useState(0);
  const filesTop = useRef(null);
  const shown = releases.filter((r) => `${r.version} ${r.filename}`.toLowerCase().includes(query.trim().toLowerCase()));
  const versionPages = Math.ceil(shown.length / VERSIONS_PER_PAGE);
  const versionRows = shown.slice(versionPage * VERSIONS_PER_PAGE, (versionPage + 1) * VERSIONS_PER_PAGE);
  const filePages = Math.ceil(current.entries.length / FILES_PER_PAGE);
  const fileRows = current.entries.slice(filePage * FILES_PER_PAGE, (filePage + 1) * FILES_PER_PAGE);
  const goToFiles = (page) => { setFilePage(page); filesTop.current.scrollIntoView(); };
  const repoUrl = /^[\w.-]+\/[\w.-]+$/.test(repository ?? '') ? `https://github.com/${repository}` : null;

  return (
    <>
      <div className="progressline" aria-hidden="true" />
      <header className="bar">
        <a href="#top" className="brand">Claude Skills Download Center</a>
        <nav><a href="#how">How it works</a><a href="#releases">Releases</a><a href="#contents">Skills</a>{repoUrl && <a href={repoUrl}>GitHub</a>}</nav>
      </header>

      <main id="top">
        <section className="hero">
          <div className="intro" data-depth="0.06">
            <h1>Every skill file, in one download.</h1>
            <p>Pick a release, check its size and contents, and save the ZIP straight from the repository.</p>
            <DownloadButton release={latest} dl={dl} label={`Download version ${latest.version}`} />
            <Feedback release={latest} dl={dl} />
          </div>
          <div className="stage" onPointerMove={tilt} onPointerLeave={untilt} aria-hidden="true">
            <div className="halo" data-depth="0.22" />
            <div className="stack" data-depth="-0.07">
              <div className="slab back two" /><div className="slab back one" />
              <div className="slab front">
                <span className="num">{latest.version}</span>
                <span className="file">{latest.filename}</span>
              </div>
            </div>
          </div>
        </section>

        <HowItWorks />

        <section id="releases" className="releases">
          <div className="head" data-reveal>
            <h2>Releases</h2>
            <p>{releases.length} {releases.length === 1 ? 'version' : 'versions'} available, {formatBytes(total)} in total</p>
          </div>
          <div className="chooser">
            <div data-reveal>
              {releases.length > 3 && (
                <label className="search"><Search size={17} /><span className="sr">Search versions</span>
                  <input type="search" value={query} onChange={(e) => { setQuery(e.target.value); setVersionPage(0); }} placeholder="Search versions" /></label>
              )}
              <ul key={versionPage} className="versions swap">
                {versionRows.map((r) => (
                  <li key={r.path}>
                    <label className={r.path === picked ? 'on' : ''}>
                      <input type="radio" name="version" checked={r.path === picked} onChange={() => { setPicked(r.path); setFilePage(0); }} />
                      <span className="v">{r.version}</span>
                      <span className="meta">{formatBytes(r.size)}{r === latest && <em>Latest, recommended</em>}</span>
                      {releases.length > 1 && <span className="scale" style={{ '--w': r.size / largest }} />}
                    </label>
                    <a className="quick" href={urlOf(r)} download={r.filename} aria-label={`Download version ${r.version}`}><ArrowDownToLine size={18} /></a>
                  </li>
                ))}
              </ul>
              <Pager label="Release pages" page={versionPage} pages={versionPages} onChange={setVersionPage} />
              {!shown.length && <p>No version matches “{query}”. Clear the search to see all releases.</p>}
            </div>

            <article className="detail" data-reveal>
              <div key={current.path} className="swap">
                <h3>{current.filename}</h3>
                <dl>
                  <div><dt>Version</dt><dd>{current.version}</dd></div>
                  <div><dt>Download size</dt><dd>{formatBytes(current.size)}<small>{exact(current.size)}</small></dd></div>
                  <div><dt>Space once unzipped</dt><dd>{formatBytes(current.unpackedSize)}<small>{exact(current.unpackedSize)}</small></dd></div>
                  {current.date && <div><dt>Released</dt><dd><time dateTime={current.date}>{current.date}</time></dd></div>}
                </dl>
                {current.notes.length > 0 && <ul className="notes">{current.notes.map((n) => <li key={n}>{n}</li>)}</ul>}
                <DownloadButton release={current} dl={dl} label="Download ZIP" />
                <Feedback release={current} dl={dl} />
              </div>
            </article>
          </div>
        </section>

        <section id="contents" className="contents" ref={filesTop}>
          <div className="head" data-reveal>
            <h2>Inside version {current.version}</h2>
            <p>{current.entries.length} files, listed directly from the archive</p>
          </div>
          <ul key={`${current.path}:${filePage}`} className="swap">
            {fileRows.map((e) => (
              <li key={e.name}>
                <FileText size={17} strokeWidth={1.5} />
                <div><span>{title(e.name)}</span>{guide.skills[skillKey(e.name)] && <p>{guide.skills[skillKey(e.name)]}</p>}</div>
                <small>{formatBytes(e.size)}</small>
              </li>
            ))}
          </ul>
          <Pager label="File pages" page={filePage} pages={filePages} onChange={goToFiles} />
        </section>

        <TaskPicker recipes={guide.recipes} />
        <More commands={guide.commands} releases={releases} />
      </main>

      <footer>
        <p>A Download Page For The Claude Skill</p>
      </footer>
    </>
  );
}
