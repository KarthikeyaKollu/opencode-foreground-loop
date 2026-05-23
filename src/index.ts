import { type Plugin, tool } from "@opencode-ai/plugin"

type LoopState = {
  prompt: string
  intervalMs?: number
  timer?: ReturnType<typeof setTimeout>
  busy: boolean
  pendingFire: boolean
}

const loops = new Map<string, LoopState>()

export const ForegroundLoop: Plugin = async ({ client }) => {
  async function fire(sessionID: string) {
    const state = loops.get(sessionID)
    if (!state) return
    if (state.busy) {
      state.pendingFire = true
      return
    }
    try {
      await client.tui.appendPrompt({ body: { text: state.prompt } })
      await client.tui.submitPrompt()
    } catch (err) {
      await client.app.log({
        body: {
          service: "foreground-loop",
          level: "error",
          message: "fire failed",
          extra: { sessionID, err: String(err) },
        },
      })
    }
  }

  function schedule(sessionID: string) {
    const state = loops.get(sessionID)
    if (!state) return
    if (state.timer) clearTimeout(state.timer)
    if (state.intervalMs !== undefined) {
      state.timer = setTimeout(() => fire(sessionID), state.intervalMs)
    } else {
      fire(sessionID)
    }
  }

  return {
    tool: {
      loop_start: tool({
        description:
          "Start a foreground loop that re-submits a prompt in THIS session. Use intervalSeconds for timed loops, omit for dynamic (fires after each idle).",
        args: {
          prompt: tool.schema.string().describe("The prompt text to resubmit on each loop iteration"),
          intervalSeconds: tool.schema
            .number()
            .optional()
            .describe("Optional interval in seconds between iterations. Omit for dynamic (fire after idle)."),
        },
        async execute(args, context) {
          const sessionID = context.sessionID
          const prev = loops.get(sessionID)
          if (prev?.timer) clearTimeout(prev.timer)
          loops.set(sessionID, {
            prompt: args.prompt,
            intervalMs: args.intervalSeconds ? args.intervalSeconds * 1000 : undefined,
            busy: prev?.busy ?? false,
            pendingFire: false,
          })
          const mode = args.intervalSeconds ? `every ${args.intervalSeconds}s` : "dynamic (on idle)"
          return `Foreground loop armed for this session: ${mode}\nPrompt: ${args.prompt}\nIt will fire after this turn completes. Use loop_stop to cancel.`
        },
      }),
      loop_stop: tool({
        description: "Stop the foreground loop in this session.",
        args: {},
        async execute(_args, context) {
          const state = loops.get(context.sessionID)
          if (!state) return "No active loop in this session."
          if (state.timer) clearTimeout(state.timer)
          loops.delete(context.sessionID)
          return "Foreground loop stopped."
        },
      }),
    },

    event: async ({ event }) => {
      const e: any = event
      const sessionID: string | undefined = e?.properties?.info?.id ?? e?.properties?.sessionID
      if (!sessionID || !loops.has(sessionID)) return

      const state = loops.get(sessionID)!

      if (e.type === "session.updated") {
        const busy =
          !!e?.properties?.info?.time?.busy ||
          (typeof e?.properties?.info?.idle === "boolean" ? !e.properties.info.idle : state.busy)
        state.busy = busy
        return
      }

      if (e.type === "session.idle") {
        state.busy = false
        if (state.pendingFire) state.pendingFire = false
        schedule(sessionID)
      }
    },
  }
}

export default ForegroundLoop
