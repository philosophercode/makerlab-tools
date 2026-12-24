// @vitest-environment node
import { createNeonDb } from "./neon";

describe("createNeonDb", () => {
  it("survives an idle client's error instead of rethrowing it", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const db = createNeonDb("postgres://user:pass@example.neon.tech/db");
    const pool = (db as unknown as { $client: import("node:events").EventEmitter }).$client;

    expect(pool.listenerCount("error")).toBeGreaterThan(0);
    expect(() => pool.emit("error", new Error("WebSocket closed"))).not.toThrow();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("idle Neon client error"));
    warn.mockRestore();
  });
});
