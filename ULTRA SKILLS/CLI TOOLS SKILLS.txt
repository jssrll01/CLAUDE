# CLI TOOLS SKILLS
Checked: 2026-12-26.

## Purpose
Write command-line programs that are predictable, scriptable and pleasant: clear arguments, useful help, safe defaults and honest exit status. A verified result works in a terminal and inside a pipe.

## Scope & Triggers
- **Use when:** Node or Python command tools, developer utilities, automation with options.
- **Do NOT use when:** short shell scripts (SHELL SCRIPTING), servers or bots.

## 1. Non-Negotiable Guardrails
- Results go to stdout; messages, progress and errors go to stderr.
- Exit status 0 only on success.
- Destructive actions need confirmation or `--yes`, and support `--dry-run`.
- Never require secrets as command arguments; they appear in history and process lists.
- Without a terminal, never wait for a prompt.

## 2. Interface Design
```text
tool <command> [options] [arguments]
```
- Verbs for commands: `add`, `list`, `remove`.
- Long flags for everything; short flags for frequent ones.
- Standard flags: `-h/--help`, `-V/--version`, `-v/--verbose`, `-q/--quiet`, `--json`, `--dry-run`, `-y/--yes`, `--no-color`.
- `-` means read stdin. `--` ends options.
- Precedence: flag, environment, config file, default.

## 3. Help Text
```text
Usage: notes <command> [options]

Commands:
  add <text>       Save a note
  list             Show notes
  remove <id>      Delete a note

Options:
  --json           Print machine readable output
  --dry-run        Show what would change
  -h, --help       Show help
  -V, --version    Show version

Examples:
  notes add "Buy rice"
  notes list --json
```

## 4. Node Without Dependencies
```js
#!/usr/bin/env node
import { parseArgs } from "node:util";

const HELP = "Usage: notes <add|list> [text] [--json]";

async function main(argv) {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      help: { type: "boolean", short: "h" },
      json: { type: "boolean" },
    },
  });
  if (values.help) { console.log(HELP); return 0; }
  const [command, ...rest] = positionals;
  switch (command) {
    case "add": {
      const text = rest.join(" ").trim();
      if (!text) { console.error("add: text is required"); return 2; }
      await addNote(text);
      console.error("Saved");
      return 0;
    }
    case "list": {
      const notes = await listNotes();
      console.log(values.json ? JSON.stringify(notes) : notes.map((n) => `${n.id}\t${n.text}`).join("\n"));
      return 0;
    }
    default:
      console.error(HELP);
      return 2;
  }
}

main(process.argv.slice(2))
  .then((code) => { process.exitCode = code; })
  .catch((err) => { console.error(`notes: ${err.message}`); process.exitCode = 1; });
```
```json
{ "name": "notes", "type": "module", "bin": { "notes": "./cli.js" }, "files": ["cli.js"] }
```
Try locally with `npm link`. Larger tools: `commander`.

## 5. Python With argparse
```python
#!/usr/bin/env python3
import argparse
import json
import sys

def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(prog="notes", description="Small notes tool")
    p.add_argument("--json", action="store_true")
    sub = p.add_subparsers(dest="command", required=True)
    add = sub.add_parser("add", help="save a note")
    add.add_argument("text")
    sub.add_parser("list", help="show notes")
    return p

def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    try:
        if args.command == "add":
            add_note(args.text)
            print("Saved", file=sys.stderr)
        else:
            notes = list_notes()
            print(json.dumps(notes) if args.json else "\n".join(n["text"] for n in notes))
    except OSError as err:
        print(f"notes: {err}", file=sys.stderr)
        return 1
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
```

## 6. Output Quality
- Color only when stdout is a terminal and `NO_COLOR` is unset.
- Progress on stderr, disabled when not a terminal.
- `--json` output is stable and documented.
- Errors say what failed, why and what to do next.
- Keep lines readable on a narrow phone screen.

## 7. Safety and Files
- Write atomically: temp file then rename.
- Respect `XDG_CONFIG_HOME` (fallback `~/.config/<tool>`).
- Handle Ctrl+C: clean temporary files, exit 130.
- Handle a closed pipe (`tool list | head`) without a stack trace.
- Set timeouts on network calls.

## 8. Exit Codes
0 success, 1 failure, 2 wrong usage, 130 interrupted. Document any others.

## 9. Verification Checklist
- [ ] `--help` and `--version` work.
- [ ] Missing and unknown arguments give clear errors and non-zero status.
- [ ] `tool list --json | python3 -m json.tool` parses.
- [ ] `--dry-run` changes nothing.
- [ ] Paths with spaces work.

## Gotchas
- **Logs mixed into data:** printed to stdout.
- **Hangs in CI:** prompting without a terminal.
- **"Permission denied":** missing shebang or `chmod +x`; on shared storage run with `node file.js` or `sh file`.
- **Windows line endings in shebang:** save as LF.
