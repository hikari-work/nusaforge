import { expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { discoverContextFiles, renderContextFiles } from "../src/context";

function fixture(
  files: Record<string, string>,
  opts: { git?: boolean } = {}
): { root: string; cwd: string; cleanup: () => void } {
  const tmp = mkdtempSync(join(tmpdir(), "nusaforge-ctx-"));
  if (opts.git !== false) mkdirSync(join(tmp, ".git"));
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

test("file terlalu besar dilewati, kandidat berikutnya dipakai", () => {
  const f = fixture({ "pkg/AGENTS.md": "x".repeat(33 * 1024), "pkg/CLAUDE.md": "claude" });
  mkdirSync(f.cwd, { recursive: true });
  expect(discoverContextFiles(f.cwd).map((x) => x.body)).toEqual(["claude"]);
  f.cleanup();
});

test("tanpa .git hanya aturan cwd yang dipakai", () => {
  const f = fixture({ "AGENTS.md": "root rules", "pkg/AGENTS.md": "pkg rules" }, { git: false });
  mkdirSync(f.cwd, { recursive: true });
  expect(discoverContextFiles(f.cwd).map((x) => x.body)).toEqual(["pkg rules"]);
  f.cleanup();
});

test("total dibatasi 64KB, aturan terjauh dibuang", () => {
  const big = "x".repeat(32 * 1024);
  const f = fixture({ "AGENTS.md": big, "a/AGENTS.md": big, "a/b/.claude/CLAUDE.md": big });
  const cwd = join(f.root, "a/b");
  mkdirSync(cwd, { recursive: true });
  const files = discoverContextFiles(cwd);
  expect(files.map((x) => x.path)).toEqual([
    join(f.root, "a/AGENTS.md"),
    join(cwd, ".claude/CLAUDE.md"),
  ]);
  f.cleanup();
});
