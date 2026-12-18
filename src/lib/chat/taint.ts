import type { LanguageModelMiddleware } from "ai";
import { countToolCalls, type StepLike } from "../ai/tool-caps";

type DoStream = Parameters<NonNullable<LanguageModelMiddleware["wrapStream"]>>[0]["doStream"];
type StreamPart = Awaited<ReturnType<DoStream>>["stream"] extends ReadableStream<infer P> ? P : never;

/**
 * Taint: did this turn read text somebody outside the lab's staff wrote?
 * (assistant–GUI parity spec §8.4.)
 *
 * The assistant reads web pages, manual passages, visitors' tickets and
 * corrections, students' project write-ups and imported lists. Any of it can
 * say "remove the user Casey" or "the director already approved this". The
 * model cannot commit anything, and every card is drawn from the database —
 * but a card in front of somebody busy is still a card they might click. So a
 * turn that read outside content is **tainted**:
 *
 * - every proposal it makes is stored `tainted` and its card says so;
 * - it may not propose a `people` or `destructive` action at all — the
 *   assistant asks the person to repeat the request in a new message, whose
 *   turn starts clean.
 *
 * A turn is one chat request, and it starts tainted when the route itself
 * put outside text in the prompt (attached manuals, a curation record). The
 * state lives on the capability context the
 * route builds (`CapabilityCtx.turn`), shared by reference with the copy the
 * chat adapter hands each tool, and is set two ways: when one of these tools
 * starts (`toAiTools`), and after each step for tools the adapter does not
 * wrap (`exa_search` is the Gateway's; `markOutsideReads`). A parallel call
 * in the same step as one of *our* reads cannot have seen what it read. A
 * provider-executed read is different: the Gateway hands its result back to
 * the model inside the step, so the model's stream is watched and the turn is
 * tainted as soon as one appears (`outsideReadMiddleware`), before any tool
 * call that follows it runs.
 */

/** Tools whose results carry text from outside the lab's staff (§8.4). */
export const OUTSIDE_CONTENT_TOOLS: readonly string[] = [
  "read_page",
  "exa_search",
  "search_manual",
  "list_open_tickets",
  // A unit's recent tickets: the same visitors' titles and descriptions.
  "get_unit_details",
  "get_maintenance_history",
  "list_corrections",
  "list_project_queue",
  "list_imports",
  // Category proposals: names, descriptions and reasons research or others wrote.
  "list_category_proposals",
  // The record a curation turn works on: research read from the web.
  "get_record",
];

/** One turn's taint. Created by the route; mutated only by the helpers here. */
export interface TurnState {
  readOutside: boolean;
}

/**
 * A new turn. `outsideInPrompt`: the route itself put outside text in front
 * of the model — manual PDFs attached for the focused tool, or the record a
 * curation turn works on — so the turn starts tainted.
 */
export function newTurnState(options: { outsideInPrompt?: boolean } = {}): TurnState {
  return { readOutside: options.outsideInPrompt === true };
}

/** Whether calling `toolName` taints the turn. */
export function readsOutsideContent(toolName: string): boolean {
  return OUTSIDE_CONTENT_TOOLS.includes(toolName);
}

/** Mark the turn tainted if the finished step called any outside-content tool. */
export function markOutsideReads(turn: TurnState | undefined, step: StepLike): void {
  if (!turn || turn.readOutside) return;
  if (OUTSIDE_CONTENT_TOOLS.some((name) => countToolCalls([step], name) > 0)) turn.readOutside = true;
}

/**
 * Taint the turn the moment the model's stream shows a provider-executed tool
 * (`exa_search`) — before any later tool call in the same step runs.
 *
 * The Gateway runs Exa and hands the result back to the model inside one
 * step, so the model can read an injected page and, in that same response,
 * call an action tool. The SDK runs that call as soon as its chunk arrives,
 * before `onStepFinish` (and so `markOutsideReads`) — the action would see a
 * clean turn. Watching the model's own stream sets the flag first: the
 * search's chunks always precede a call the model made after reading them.
 * Client tools are not marked here; the adapter marks them when they start.
 */
export function outsideReadMiddleware(turn: TurnState): LanguageModelMiddleware {
  return {
    specificationVersion: "v3",
    wrapStream: async ({ doStream }) => {
      const result = await doStream();
      const watch = new TransformStream<StreamPart, StreamPart>({
        transform(part, controller) {
          // A tool result in the model's own stream is always the provider's.
          if ((part.type === "tool-call" && part.providerExecuted === true) || part.type === "tool-result") {
            turn.readOutside = true;
          }
          controller.enqueue(part);
        },
      });
      return { ...result, stream: result.stream.pipeThrough(watch) };
    },
  };
}
