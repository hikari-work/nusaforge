import { afterAll, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Agent } from "../src/agent";
import type { Config } from "../src/config";
import { Orchestrator } from "../src/orchestrator";

/** Satu langkah skrip per request /chat/completions; menerima body, mengembalikan message */
type Step = (body: any) => Record<string, unknown>;
let script: Step[] = [];

const server = Bun.serve({
  port: 0,
  async fetch(req) {
    if (!new URL(req.url).pathname.endsWith("/chat/completions")) {
      return new Response("not found", { status: 404 });
    }
    const body = await req.json();
    const step = script.shift();
    const message = step
      ? step(body)
      : { role: "assistant", content: "unscripted" };
    return Response.json({ choices: [{ message }] });
  },
});

afterAll(() => server.stop(true));

const config: Config = {
  apiKey: "test",
  baseUrl: `http://localhost:${server.port}/v1`,
  model: "test-model",
  modelLevel: "high",
  maxIterations: 4,
  allowShell: false,
};

const toolCall = (name: string, args: Record<string, unknown>) => ({
  role: "assistant",
  content: null,
  tool_calls: [{ id: `call_${name}`, type: "function", function: { name, arguments: JSON.stringify(args) } }],
});

describe("subagent", () => {
  test("task menjalankan anak lalu hasilnya dipakai parent, usage digabung", async () => {
    script = [
      () => toolCall("task", { description: "child", prompt: "kerjakan" }),
      () => ({ role: "assistant", content: "child-done" }),
      () => ({ role: "assistant", content: "parent-done" }),
    ];
    const agent = new Agent(config);
    const orch = new Orchestrator(config, process.cwd());
    agent.attachOrchestrator(orch);

    expect(await agent.run("mulai")).toBe("parent-done");
    expect(agent.subagents().map((s) => s.status)).toEqual(["done"]);
    expect(agent.getSessionUsage().requests).toBe(3);
  });

  test("definisi agent membatasi tool dan memasang system prompt", async () => {
    const cwd = mkdtempSync(join(tmpdir(), "nf-agents-"));
    mkdirSync(join(cwd, ".nusa-forge", "agents"), { recursive: true });
    writeFileSync(
      join(cwd, ".nusa-forge", "agents", "reviewer.md"),
      `---\nname: reviewer\ndescription: baca saja\ntools: read_file, grep\nmax_iterations: 2\n---\nYou are a reviewer.\n`
    );

    let childTools: string[] = [];
    let childSystem = "";
    script = [
      () => toolCall("task", { description: "review", prompt: "review", agent: "reviewer" }),
      (b) => {
        childTools = (b.tools ?? []).map((t: any) => t.function.name);
        childSystem = b.messages[0]?.content ?? "";
        return { role: "assistant", content: "reviewed" };
      },
      () => ({ role: "assistant", content: "selesai" }),
    ];
    const agent = new Agent(config);
    const orch = new Orchestrator(config, cwd);
    agent.attachOrchestrator(orch);

    expect(await agent.run("review")).toBe("selesai");
    expect(childTools).toContain("read_file");
    expect(childTools).toContain("grep");
    expect(childTools).not.toContain("edit_file");
    expect(childTools).not.toContain("task");
    expect(childSystem).toBe("You are a reviewer.");
  });

  test("background kembali segera, send_message ke nama asing gagal", async () => {
    script = [
      () => toolCall("task", { description: "latar", prompt: "jalan", background: true }),
      () => ({ role: "assistant", content: "child-done" }),
      () => ({ role: "assistant", content: "parent-done" }),
    ];
    const agent = new Agent(config);
    const orch = new Orchestrator(config, process.cwd());
    agent.attachOrchestrator(orch);

    expect(await agent.run("mulai")).toBe("parent-done");
    const sent = orch.bridgeFor(agent).send("tidak-ada", "hai");
    expect(sent).toContain("tidak ditemukan");
  });
});
