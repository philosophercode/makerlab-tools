import { z } from "zod";
import { toAiTools } from "../capabilities/chat-adapter";
import type { Capability } from "../capabilities/types";
import { markOutsideReads, newTurnState, OUTSIDE_CONTENT_TOOLS, outsideReadMiddleware, readsOutsideContent } from "./taint";

/**
 * Taint (assistant–GUI parity spec §8.4): a turn that called a tool returning
 * text from outside the lab's staff is marked, by the adapter as the tool
 * starts and by the route's step hook for the Gateway's own `exa_search`.
 */

const capability = (name: string): Capability => ({
  id: "t",
  promptFragment: () => "",
  tools: [{ name, description: "d", inputSchema: z.object({}), kind: "read", run: async () => "ok" }],
});

it("names the spec's outside-content tools", () => {
  for (const name of [
    "read_page",
    "exa_search",
    "search_manual",
    "list_open_tickets",
    "get_unit_details",
    "get_maintenance_history",
    "list_corrections",
    "list_project_queue",
    "list_imports",
    "get_record",
  ]) {
    expect(OUTSIDE_CONTENT_TOOLS).toContain(name);
  }
  expect(readsOutsideContent("find_people")).toBe(false);
});

it("marks the turn when an outside-content tool starts, and not for any other", async () => {
  const turn = newTurnState();
  const clean = toAiTools([capability("find_people")], { turn });
  await clean.find_people.execute!({}, { toolCallId: "1", messages: [] });
  expect(turn.readOutside).toBe(false);
  const reading = toAiTools([capability("list_corrections")], { turn });
  await reading.list_corrections.execute!({}, { toolCallId: "2", messages: [] });
  expect(turn.readOutside).toBe(true);
});

it("marks the turn from a finished step that called exa_search", () => {
  const turn = newTurnState();
  markOutsideReads(turn, { toolCalls: [{ toolName: "search_tools" }] });
  expect(turn.readOutside).toBe(false);
  markOutsideReads(turn, { toolCalls: [{ toolName: "exa_search" }] });
  expect(turn.readOutside).toBe(true);
  expect(() => markOutsideReads(undefined, { toolCalls: [{ toolName: "exa_search" }] })).not.toThrow();
});

it("starts tainted when the route put outside text in the prompt (attached manuals, a curation record)", () => {
  expect(newTurnState().readOutside).toBe(false);
  expect(newTurnState({ outsideInPrompt: true }).readOutside).toBe(true);
});

describe("outsideReadMiddleware", () => {
  /** Run `parts` through the middleware and report the turn's flag as each part comes out. */
  async function flagsAsPartsPass(parts: object[]) {
    const turn = newTurnState();
    const wrapStream = outsideReadMiddleware(turn).wrapStream;
    const doStream = async () => ({
      stream: new ReadableStream({
        start(controller) {
          for (const part of parts) controller.enqueue(part);
          controller.close();
        },
      }),
    });
    // Only `doStream` is read.
    const result = await wrapStream?.({ doStream, params: {}, model: {} } as unknown as Parameters<NonNullable<typeof wrapStream>>[0]);
    const flags: boolean[] = [];
    const reader = (result?.stream as ReadableStream<unknown>).getReader();
    while (!(await reader.read()).done) flags.push(turn.readOutside);
    return flags;
  }

  it("taints the turn as a provider-executed search streams past, before the next part", async () => {
    const flags = await flagsAsPartsPass([
      { type: "stream-start", warnings: [] },
      { type: "tool-call", toolCallId: "exa_1", toolName: "exa_search", input: "{}", providerExecuted: true },
      { type: "tool-call", toolCallId: "c1", toolName: "set_person_role", input: "{}" },
    ]);
    expect(flags).toEqual([false, true, true]);
  });

  it("leaves the turn clean for the model's own client tool calls", async () => {
    const flags = await flagsAsPartsPass([{ type: "tool-call", toolCallId: "c1", toolName: "set_person_role", input: "{}" }]);
    expect(flags).toEqual([false]);
  });
});
