---
name: runtime-debug-fix
description: Repro-first debug flow with static debug server asset, platform-aware probes, log-driven fix, cleanup, and user confirmation. Use when user asks to debug via real runtime logs or runs /runtime-debug-fix.
---

# Runtime Debug Fix

## Steps

1. Read relevant code paths.
2. Before edits, state hypothesis and concrete repro steps.
3. Determine target platform and debug host:
   - Android emulator: `10.0.2.2`
   - iOS simulator/web/desktop: `localhost`
   - physical device: ask user for host LAN IP
4. Start debug server from static asset:
   - `tmp_dir="$(mktemp -d /tmp/codex-debug-XXXXXX)"`
   - `debug_port=3333`
   - `log_file="$tmp_dir/debug.jsonl"`
   - `node assets/debug-log-server.mjs --port "$debug_port" --log-file "$log_file" > "$tmp_dir/server.out" 2>&1 &`
   - capture PID
5. Add minimal, non-blocking debug fetch probes only where needed.
6. Every debug request block must include start/end markers for fast removal.

```ts
/* CODEX_DEBUG_REQ_START:<id> */
void fetch(`http://${debugHost}:${debugPort}/debug-value`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(payload),
}).catch(() => {});
/* CODEX_DEBUG_REQ_END:<id> */
```

For native code, use same marker ids with line comments.

7. Ask user to repro, then wait.
8. After repro, read logs, validate/adjust hypothesis, implement real fix.
9. Remove all debug blocks by marker:
   - `CODEX_DEBUG_REQ_START`
   - `CODEX_DEBUG_REQ_END`
10. Cleanup:
   - stop debug server PID
   - remove temp dir (`rm -rf "$tmp_dir"`)
11. Ask user to confirm fix worked.

## Rules

- No fix before real logs.
- Keep probes minimal.
- Cleanup mandatory, no debug probes left.
- If logs missing, verify host/port reachability first.
