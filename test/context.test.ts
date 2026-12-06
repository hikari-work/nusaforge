import { describe, expect, test } from "bun:test";
import { guessContextLimit } from "../src/agent";
import { parseModelCatalog } from "../src/client";

describe("guessContextLimit", () => {
  const cases: Array<[string, number]> = [
    ["claude-opus-4-6", 1_000_000],
    ["claude-sonnet-5-5", 1_000_000],
    ["claude-fable-5", 1_000_000],
    ["claude-haiku-4-5", 200_000],
    ["claude-sonnet-4-5", 200_000],
    ["claude-3-7-sonnet", 200_000],
    ["claude-sonnet-4-20250514", 200_000],
    ["deepseek-v4-pro", 1_000_000],
    ["deepseek-v4-flash", 1_000_000],
    ["deepseek-chat", 128_000],
    ["deepseek-reasoner", 128_000],
    ["qwen-max", 32_768],
    ["qwen-plus", 131_072],
  ];
  for (const [model, want] of cases) {
    test(model, () => expect(guessContextLimit(model)).toBe(want));
  }
});

describe("parseModelCatalog", () => {
  test("context_length", () => {
    const m = parseModelCatalog({ data: [{ id: "a/one", context_length: 32_768 }] });
    expect(m.get("a/one")).toBe(32_768);
  });
  test("context_window", () => {
    const m = parseModelCatalog({ data: [{ id: "b/two", context_window: 131_072 }] });
    expect(m.get("b/two")).toBe(131_072);
  });
  test("top_provider.context_length", () => {
    const m = parseModelCatalog({
      data: [{ id: "c/three", top_provider: { context_length: 1_000_000 } }],
    });
    expect(m.get("c/three")).toBe(1_000_000);
  });
  test("model without metadata is skipped", () => {
    const m = parseModelCatalog({ data: [{ id: "d/four" }] });
    expect(m.has("d/four")).toBe(false);
  });
});
