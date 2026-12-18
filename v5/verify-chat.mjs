process.env.NEXT_RUNTIME = "nodejs";

const FORM4_TOOL_ID = "35d90a97-f14a-81aa-a4eb-e8e3eda4b337";

const body = {
  toolId: FORM4_TOOL_ID,
  messages: [
    {
      id: "m1",
      role: "user",
      parts: [{ type: "text", text: "How do I set up the build platform?" }],
    },
  ],
};

const origFetch = globalThis.fetch;
let capturedAnthropicBody = null;
globalThis.fetch = async (url, init) => {
  if (typeof url === "string" && url.startsWith("https://api.anthropic.com")) {
    capturedAnthropicBody = init?.body ? JSON.parse(init.body) : null;
    // Short-circuit with a fake streaming SSE response
    const body = `event: message_start\ndata: {"type":"message_start","message":{"id":"x","type":"message","role":"assistant","model":"x","content":[],"stop_reason":"end_turn","stop_sequence":null,"usage":{"input_tokens":1,"output_tokens":1}}}\n\nevent: message_stop\ndata: {"type":"message_stop"}\n\n`;
    return new Response(body, {
      status: 200,
      headers: { "content-type": "text/event-stream" },
    });
  }
  return origFetch(url, init);
};

const { POST } = await import("./src/app/api/chat/route.ts");
const req = new Request("http://localhost/api/chat", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});
const res = await POST(req);
// Drain the stream so the request actually fires
const reader = res.body.getReader();
while (true) {
  const { done } = await reader.read();
  if (done) break;
}

if (!capturedAnthropicBody) {
  console.error("No Anthropic request captured");
  process.exit(1);
}

console.log("=== System prompt (last 800 chars) ===");
const sys = Array.isArray(capturedAnthropicBody.system)
  ? capturedAnthropicBody.system.map((s) => s.text).join("\n---\n")
  : capturedAnthropicBody.system;
console.log(sys.slice(-1200));

console.log("\n=== Messages summary ===");
for (const m of capturedAnthropicBody.messages) {
  console.log(`- role=${m.role}`);
  if (Array.isArray(m.content)) {
    for (const part of m.content) {
      if (part.type === "document") {
        const src = part.source;
        const preview = src.type === "url" ? src.url : `${src.media_type}(${src.type})`;
        console.log(`    [document] ${preview}  cache=${JSON.stringify(part.cache_control || null)}`);
      } else if (part.type === "text") {
        console.log(`    [text] ${part.text.slice(0, 80)}  cache=${JSON.stringify(part.cache_control || null)}`);
      } else {
        console.log(`    [${part.type}]`);
      }
    }
  } else {
    console.log(`    content: ${String(m.content).slice(0, 80)}`);
  }
}
