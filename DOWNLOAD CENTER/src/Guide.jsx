import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

const STEPS = [
  ['Unzip the download', 'Extract the latest ZIP on your phone or computer.'],
  ['Upload the skills', 'Attach Brain Skills, Core Skills and the files your task needs to a Claude chat, with your request.'],
  ['Claude reads and picks', 'It reads Brain Skills, then Core Skills, then only the files the task needs, and names them in a line starting “Using:”.'],
  ['Approve the plan', 'Before building something new, Claude shows a plan and waits for you.'],
  ['Run and report back', 'Run the commands in your terminal, Acode on a phone or VS Code on desktop, and send back the output.'],
];

const PROMPTS = [
  ['New landing page', 'Using the attached skills, plan a landing page for my project. Ask me what you need to know before writing code.'],
  ['Fix a bug', '/debug The app shows this error. Ask for the files you need before changing anything: '],
  ['Release check', '/release-check Check my project before I publish it, and give me the commands to run.'],
  ['Continue later', '/handoff Summarise this project so a new chat can continue it.'],
];

const QUESTIONS = [
  ['Do I need a paid Claude plan?', 'The skills are plain text files and were written with free Claude chats in mind. Usage and upload limits depend on your plan.'],
  ['Does it work on desktop?', 'Yes. The steps are the same in VS Code as in Acode. On Windows, choose Git Bash or WSL as the VS Code terminal, since PowerShell can fail on Linux-style commands. The apk command works only on Alpine.'],
  ['How do I update to a new version?', 'Download the latest ZIP and use its files in place of your old ones in your next chat.'],
];

export function HowItWorks() {
  return (
    <section id="how" className="block">
      <div className="head" data-reveal><h2>How Ultra Skills works</h2></div>
      <ol className="steps">
        {STEPS.map(([name, about], i) => (
          <li key={name} style={{ '--i': i }} data-reveal><h3>{name}</h3><p>{about}</p></li>
        ))}
      </ol>
    </section>
  );
}

export function TaskPicker({ recipes }) {
  const [picked, setPicked] = useState(0);
  if (!recipes.length) return null;
  return (
    <section id="tasks" className="block tinted">
      <div className="head" data-reveal>
        <h2>What are you working on?</h2>
        <p>Pick a task to see which skills it loads, on top of Brain and Core.</p>
      </div>
      <div className="picker" data-reveal>
        <div className="tasks">
          {recipes.map((r, i) => <button key={r.task} aria-pressed={i === picked} onClick={() => setPicked(i)}>{r.task}</button>)}
        </div>
        <p key={picked} className="loads swap" role="status">{recipes[picked].loads}</p>
      </div>
    </section>
  );
}

function Prompt({ name, text }) {
  const [result, setResult] = useState('');
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setResult('Copied'); }
    catch { setResult('Copy blocked. Select the text instead.'); }
    setTimeout(() => setResult(''), 2500);
  };
  return (
    <div className="prompt">
      <h4>{name}</h4>
      <p>{text}</p>
      <button className="text" onClick={copy}>{result === 'Copied' ? <Check size={15} /> : <Copy size={15} />}<span aria-live="polite">{result || 'Copy prompt'}</span></button>
    </div>
  );
}

const names = (list) => list.map((n) => n.replace(/^.*\//, '').replace(/\.txt$/i, '')).join(', ');

export function More({ commands, releases }) {
  const changed = releases.filter((r) => r.changes && (r.changes.added.length || r.changes.updated.length || r.changes.removed.length));
  return (
    <section id="more" className="block">
      <div className="head" data-reveal><h2>More help</h2></div>
      <div className="more" data-reveal>
        {changed.length > 0 && (
          <details>
            <summary>What’s new</summary>
            {changed.slice(0, 4).map((r) => (
              <div key={r.version}>
                <h4>Version {r.version}</h4>
                {['added', 'updated', 'removed'].map((kind) => r.changes[kind].length > 0 && (
                  <p key={kind}><strong>{kind[0].toUpperCase() + kind.slice(1)}:</strong> {names(r.changes[kind])}</p>
                ))}
              </div>
            ))}
          </details>
        )}
        {commands.length > 0 && (
          <details>
            <summary>Slash commands</summary>
            {commands.map((g) => (
              <div key={g.title}>
                <h4>{g.title}</h4>
                <dl>{g.commands.map((c) => <div key={c.name}><dt><code>{c.name}</code></dt><dd>{c.about}</dd></div>)}</dl>
              </div>
            ))}
          </details>
        )}
        <details>
          <summary>Sample prompts</summary>
          {PROMPTS.map(([name, text]) => <Prompt key={name} name={name} text={text} />)}
        </details>
        <details>
          <summary>Questions</summary>
          {QUESTIONS.map(([q, a]) => <div key={q}><h4>{q}</h4><p>{a}</p></div>)}
        </details>
      </div>
    </section>
  );
}
