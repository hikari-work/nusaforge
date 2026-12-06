import { existsSync, readFileSync } from "node:fs";
import { join, dirname, resolve } from "node:path";

export interface ContextFile {
  path: string;
  body: string;
}

/** Kandidat per depth, urut prioritas: .claude/CLAUDE.md > AGENTS.md > CLAUDE.md */
const CANDIDATES_CWD = [".claude/CLAUDE.md", "AGENTS.md", "CLAUDE.md"];
const CANDIDATES_ANCESTOR = ["AGENTS.md", "CLAUDE.md"];

/**
 * Kumpulkan file instruksi project (cara Oh My Pi): jalan dari cwd ke root repo,
 * satu file per depth (prioritas tertinggi menang), urut root dulu lalu cwd.
 * shortcut: tanpa collapse file yang isinya termuat di file lain, dan berhenti
 * di filesystem root kalau tak ada .git.
 */
export function discoverContextFiles(cwd: string): ContextFile[] {
  const start = resolve(cwd);
  const levels: ContextFile[] = [];
  let dir = start;
  while (true) {
    for (const rel of dir === start ? CANDIDATES_CWD : CANDIDATES_ANCESTOR) {
      const file = join(dir, rel);
      if (!existsSync(file)) continue;
      let body = "";
      try {
        body = readFileSync(file, "utf8").trim();
      } catch {
        continue;
      }
      // OMP: file kosong tidak mengambil slot depth, kandidat berikutnya dimuat
      if (!body) continue;
      levels.push({ path: file, body });
      break;
    }
    if (existsSync(join(dir, ".git"))) break;
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return levels.reverse();
}

export function renderContextFiles(files: ContextFile[]): string {
  if (files.length === 0) return "";
  const blocks = files
    .map((f) => `<file path="${f.path}">\n${f.body}\n</file>`)
    .join("\n");
  return `\n\n<repo-rules>\n${blocks}\n</repo-rules>`;
}
