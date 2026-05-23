---
description: Start a foreground loop in THIS session. Usage: /loop <intervalSeconds?> <prompt>
---

The user wants to set up a foreground loop in the current session.

Raw arguments: `$ARGUMENTS`

Parse the arguments:
- If the first token looks like a duration (e.g. `30s`, `5m`, `1h`, or a bare number = seconds), treat it as the interval. Convert to seconds (s=1, m=60, h=3600). The rest is the prompt.
- Otherwise the entire string is the prompt and the loop is "dynamic" (fires after each idle, no interval).

Then call the `loop_start` tool with `prompt` and (if applicable) `intervalSeconds`.

After the tool returns, respond with one short line confirming the loop is armed. Do not do any other work in this turn — the loop will fire on the next idle.
