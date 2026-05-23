# opencode-foreground-loop

An [opencode](https://opencode.ai) plugin that loops a prompt **inside your current TUI session** — iterations land in the same conversation, visible to you, scrolling on screen. No background tasks, no separate sessions.

Inspired by Claude Code's `/loop`.

## What it does

You type `/loop do the next batch`. The plugin watches your session, and every time the model finishes responding (`session.idle`), it programmatically types `do the next batch` back into your input box and submits it. The cycle continues until you run `/loop-stop`.

You can also loop on a timer: `/loop 5m check the deploy status`.

This is different from a background scheduler — the loop only runs while your TUI is open and visible, and every iteration appears in your conversation history.

## Install

### Option A — drop the file in (no npm)

```bash
mkdir -p ~/.config/opencode/plugins ~/.config/opencode/command
curl -L https://raw.githubusercontent.com/KarthikeyaKollu/opencode-foreground-loop/main/src/index.ts \
  -o ~/.config/opencode/plugins/foreground-loop.ts
curl -L https://raw.githubusercontent.com/KarthikeyaKollu/opencode-foreground-loop/main/command/loop.md \
  -o ~/.config/opencode/command/loop.md
curl -L https://raw.githubusercontent.com/KarthikeyaKollu/opencode-foreground-loop/main/command/loop-stop.md \
  -o ~/.config/opencode/command/loop-stop.md
```

Restart opencode and the plugin auto-loads.

### Option B — from git (recommended if you want updates)

```bash
git clone https://github.com/KarthikeyaKollu/opencode-foreground-loop.git ~/opencode-foreground-loop
ln -s ~/opencode-foreground-loop/src/index.ts        ~/.config/opencode/plugins/foreground-loop.ts
ln -s ~/opencode-foreground-loop/command/loop.md     ~/.config/opencode/command/loop.md
ln -s ~/opencode-foreground-loop/command/loop-stop.md ~/.config/opencode/command/loop-stop.md
```

A `git pull` then updates everything in place.

### Project-local install

Same idea, but use `.opencode/plugins/` and `.opencode/command/` inside your project root instead of `~/.config/opencode/`.

## Usage

```
/loop <prompt>              # dynamic — fires after each session idle
/loop 30s <prompt>          # every 30 seconds (interval starts when session idles)
/loop 5m <prompt>           # every 5 minutes
/loop 1h <prompt>           # every hour
/loop-stop                  # cancel the active loop for this session
```

Examples:

```
/loop check git status and tell me what changed
/loop 10m fetch latest CI status for the PR
/loop run pytest -x and fix any failure
```

## How it works

The plugin registers two tools:

- `loop_start({ prompt, intervalSeconds? })` — stores `{ sessionID → { prompt, intervalMs } }` in an in-memory map.
- `loop_stop()` — clears the entry.

It listens to opencode's `event` hook:

- On `session.updated`, it tracks whether the session is busy.
- On `session.idle`, if the session has a loop armed:
  - dynamic mode → fire immediately
  - interval mode → `setTimeout` to fire later

"Fire" means:

```ts
await client.tui.appendPrompt({ body: { text: prompt } })
await client.tui.submitPrompt()
```

— it types the prompt into your TUI input and presses enter, exactly as if you'd done it by hand. That's why the iterations are visible and live in your normal conversation.

The slash commands (`/loop`, `/loop-stop`) are thin markdown templates that just instruct the model to call the tools with parsed arguments.

## Limitations

- **In-memory state.** Loops do not survive an opencode restart. Re-arm after a restart.
- **Foreground-only.** This deliberately does not run when opencode is closed or in another session. Use [opencode-scheduler](https://www.npmjs.com/package/opencode-scheduler) or similar if you need background.
- **One loop per session.** Calling `loop_start` again replaces the previous loop in that session.
- **Interval timing starts on idle.** A `5m` loop fires 5 minutes after the *previous* iteration finishes, not on wall-clock cadence. Iterations therefore never collide with in-flight model work.

## Hacking

```bash
git clone https://github.com/KarthikeyaKollu/opencode-foreground-loop.git
cd opencode-foreground-loop
bun install
# edit src/index.ts, then symlink it into ~/.config/opencode/plugins/ and restart opencode
```

The plugin uses [`@opencode-ai/plugin`](https://www.npmjs.com/package/@opencode-ai/plugin) types. SDK reference: the `Tui` and `Session` classes in `@opencode-ai/sdk` are the relevant surface.

## License

MIT
