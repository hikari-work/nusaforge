import { expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { discoverContextFiles, renderContextFiles } from "./context";

function fixture(files: Record<string, string>): { root: string; cwd: string; cleanup: () => void } {
  const tmp = mkdtempSync(join(tmpdir(), "nusaforge-ctx-"));
  mkdirSync(join(tmp, ".git"));
  const root = join(tmp, "repo");
  mkdirSync(root, { recursive: true });
  for (const [rel, body] of Object.entries(files)) {
    const path = join(root, rel);
    mkdirSync(join(path, ".."), { recursive: true });
    writeFileSync(path, body);
  }
  return { root, cwd: join(root, "pkg"), cleanup: () => rmSync(tmp, { recursive: true, force: true }) };
}

test("root-first order, .claude/CLAUDE.md menang di depth 0", () => {
  const f = fixture({
    "AGENTS.md": "root rules",
    "pkg/AGENTS.md": "pkg agents",
    "pkg/.claude/CLAUDE.md": "pkg claude",
  });
  mkdirSync(f.cwd, { recursive: true });
  const files = discoverContextFiles(f.cwd);
  expect(files.map((x) => x.body)).toEqual(["root rules", "pkg claude"]);
  f.cleanup();
});

test("tie depth: AGENTS.md menang atas CLAUDE.md", () => {
  const f = fixture({ "pkg/AGENTS.md": "agents", "pkg/CLAUDE.md": "claude" });
  mkdirSync(f.cwd, { recursive: true });
  expect(discoverContextFiles(f.cwd).map((x) => x.body)).toEqual(["agents"]);
  f.cleanup();
});

test("render membungkus tiap file dan yang kosong tidak menghasilkan apa-apa", () => {
  expect(renderContextFiles([])).toBe("");
  const out = renderContextFiles([{ path: "/repo/AGENTS.md", body: "pakai bun" }]);
  expect(out).toBe('\n\n<repo-rules>\n<file path="/repo/AGENTS.md">\npakai bun\n</file>\n</repo-rules>');
});

test("file kosong tidak mengambil slot", () => {
  const f = fixture({ "pkg/AGENTS.md": "   ", "pkg/CLAUDE.md": "claude" });
  mkdirSync(f.cwd, { recursive: true });
  expect(discoverContextFiles(f.cwd).map((x) => x.body)).toEqual(["claude"]);
  f.cleanup();
});
