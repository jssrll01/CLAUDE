# SHELL SCRIPTING SKILLS
Checked: 2026-12-26.

## Purpose
Write POSIX `sh` scripts for Alpine (BusyBox `ash`) that are safe to paste, safe to rerun and safe to undo. A verified result passes `sh -n`, handles spaces in paths and never closes the user's terminal.

## Scope & Triggers
- **Use when:** terminal pastes, setup scripts, backups, file patching, automation in Acode.
- **Do NOT use when:** logic is complex enough for Python or Node (CLI TOOLS, PY).

## 1. Non-Negotiable Guardrails
- POSIX only: no `[[ ]]`, arrays, `source`, `<<<`, `${var,,}`, `function` keyword.
- Never `set -e` or `exit` (CORE SKILLS rule).
- Quote every expansion: `"$var"`, `"$@"`.
- Check before destroying. Never `rm -rf "$dir/"` with a possibly empty variable.
- Never pipe a downloaded script straight into `sh`.
- No secrets in scripts or echoed output.

## 2. Standard Shape Without `exit`
```sh
main() {
  project="$HOME/myapp"
  cd "$project" || { echo "ABORT: no folder $project"; return 1; }
  command -v node >/dev/null 2>&1 || { echo "ABORT: node is missing"; return 1; }

  backup="/tmp/app.jsx.$(date +%s).bak"
  cp src/App.jsx "$backup" || { echo "ABORT: backup failed"; return 1; }

  if ! patch_file; then
    cp "$backup" src/App.jsx
    echo "REVERTED: patch failed"
    return 1
  fi
  if ! npm run build; then
    cp "$backup" src/App.jsx
    echo "REVERTED: build failed"
    return 1
  fi
  echo "OK. Undo: cp '$backup' src/App.jsx"
}
main "$@"
```
- `return` leaves the function, not the terminal.

## 3. Quoting and Variables
| Form | Meaning |
|---|---|
| `"$v"` | expanded, one word |
| `'$v'` | literal |
| `${v:-default}` | use default if empty |
| `${v:?message}` | error if empty (can end a script; avoid in pastes) |
| `${f%.txt}` | strip suffix |
| `${f##*/}` | basename |
| `$(cmd)` | command output |
| `$((a + 1))` | arithmetic |

## 4. Tests
```sh
[ -f "$file" ]      # regular file
[ -d "$dir" ]       # directory
[ -s "$file" ]      # not empty
[ -z "$v" ]         # empty
[ "$a" = "$b" ]     # string equal
[ "$n" -gt 3 ]      # numeric

case "$name" in
  *.js|*.jsx) echo "script" ;;
  *.css)      echo "style" ;;
  *)          echo "other" ;;
esac
```

## 5. Loops and Files
```sh
for f in src/*.jsx; do
  [ -e "$f" ] || continue
  echo "$f"
done

find src -type f -name '*.js' | while IFS= read -r f; do
  wc -l "$f"
done

find src -type f -name '*.tmp' -print0 | xargs -0 -r rm --
```
- Never parse `ls`.
- Variables changed inside a piped `while` are lost after the loop.

## 6. Heredocs and Safe Writing
```sh
mkdir -p src
cat > src/config.js <<'EOF'
export const name = "shop";
EOF
```
- Quoted delimiter keeps `$` and backticks literal.
- Choose a delimiter that cannot appear as a line in the content.
- Atomic replace: write to `file.tmp`, then `mv file.tmp file`.

## 7. Temp Files and Cleanup
```sh
run() (
  tmp=$(mktemp -d) || return 1
  trap 'rm -rf -- "$tmp"' EXIT INT TERM
  cp data.csv "$tmp/"
)
run
```
The parentheses body runs in a subshell, so traps do not affect the terminal.

## 8. Arguments
```sh
usage() { echo "Usage: backup.sh [-n] <dir>"; }
dry=0
while getopts "nh" opt; do
  case "$opt" in
    n) dry=1 ;;
    h) usage; return 0 2>/dev/null ;;
    *) usage; return 2 2>/dev/null ;;
  esac
done
shift $((OPTIND - 1))
```
Put this inside `main` so `return` works.

## 9. BusyBox Differences
- No `grep -P`; use `grep -E`.
- `date -d` accepts fewer formats than GNU.
- `sed -i` works, but use Python for multi-line edits.
- Check a flag with `tool --help`.
- Extra tools come from `apk add <name>`.
- Shared storage may refuse `chmod +x` and symlinks; run `sh script.sh`.

## 10. Useful Recipes
```sh
tar -czf "/tmp/project-$(date +%Y%m%d-%H%M).tar.gz" --exclude=node_modules --exclude=.git .
grep -rn "TODO" src
du -sh ./* | sort -h
df -h .
```

## 11. Verification Checklist
- [ ] `sh -n script.sh` passes.
- [ ] Works with a path containing spaces.
- [ ] Running twice does no harm.
- [ ] Failure path reverts and says so.

## Gotchas
- **`[: unexpected operator`:** used `==` or unquoted empty variable.
- **`not found` on a good file:** CRLF line endings → `sed -i 's/\r$//' file`.
- **`cd` failed, commands ran elsewhere:** always guard `cd`.
- **Glob matched nothing:** the literal pattern stays → test existence.
