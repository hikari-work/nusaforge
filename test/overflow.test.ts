import { afterAll, describe, expect, test } from "bun:test";
import { Agent } from "../src/agent";
import type { Config } from "../src/config";

let overflowLeft = 0;
let chatCalls = 0;

const server = Bun.serve({
  port: 0,
  fetch(req) {
    if (new URL(req.url).pathname.endsWith("/chat/completions")) {
      chatCalls += 1;
      if (overflowLeft > 0) {
        overflowLeft -= 1;
        return Response.json(
          { error: { message: "This model's maximum context length is 4096 tokens" } },
          { status: 400 }
        );
      }
      return Response.json({
        choices: [{ message: { role: "assistant", content: `ok ${chatCalls}` } }],
      });
    }
    return new Response("not found", { status: 404 });
  },
});

afterAll(() => server.stop(true));

const config: Config = {
  apiKey: "test",
  baseUrl: `http://localhost:${server.port}/v1`,
  model: "test-model",
  modelLevel: "high",
  maxIterations: 1,
  allowShell: false,
};

describe("retry saat context overflow", () => {
  test("memangkas history lalu mengulang request", async () => {
    const agent = new Agent(config);
    expect(await agent.run("halo pertama")).toBe("ok 1");

    overflowLeft = 1;
    expect(await agent.run("halo kedua")).toBe("ok 3");
    expect(chatCalls).toBe(3);
    // system + user kedua + assistant, turn lama sudah dipangkas
    expect(agent.messageCount()).toBe(3);
  });
});
