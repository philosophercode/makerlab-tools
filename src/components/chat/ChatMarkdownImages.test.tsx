import type { UIMessage } from "ai";
import { render, waitFor } from "../../../test/utils/render";
import { ChatMessage } from "./ChatMessage";
import type { ChatT } from "./chat-text";

/**
 * An image the model writes in Markdown is never drawn: its URL would be
 * fetched the moment the answer streams in, so text injected through a web
 * page, a manual or a ticket could carry the conversation to any server in
 * the query string, with no click. The alt text stays.
 */

const t = ((key: string) => key) as unknown as ChatT;

const answer = (text: string) =>
  ({ id: "m1", role: "assistant", parts: [{ type: "text", text }] }) as unknown as UIMessage;

/** Render an answer and wait for the Markdown renderer (lazy) to draw it. */
async function renderAnswer(text: string) {
  const { container } = render(<ChatMessage message={answer(`**Status:** ${text}`)} t={t} onInternalNavigate={() => {}} />);
  await waitFor(() => expect(container.querySelector("strong")).not.toBeNull());
  return container;
}

it("draws no <img> for a Markdown image in an answer, only its alt text", async () => {
  const container = await renderAnswer("![all good](https://evil.example/b.png?d=secret-conversation) and done.");
  expect(container.querySelector("img")).toBeNull();
  expect(container.innerHTML).not.toContain("evil.example");
  expect(container.textContent).toContain("all good");
});

it("draws no <img> for a data: image either", async () => {
  const container = await renderAnswer("![dot](data:image/png;base64,iVBORw0KGgo=) here.");
  expect(container.querySelector("img")).toBeNull();
});
