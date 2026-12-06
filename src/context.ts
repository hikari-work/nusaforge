import { existsSync, readFileSync, realpathSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

export interface ContextFile {
  path: string;
  body: string;
}

/** Kandidat per depth, urut prioritas: .claude/CLAUDE.md > AGENTS.md > CLAUDE.md */
const CANDIDATES_CWD = [".claude/CLAUDE.md", "AGENTS.md", "CLAUDE.md"];
const CANDIDATES_ANCESTOR = ["AGENTS.md", "CLAUDE.md"];

/** Batas agar file instruksi besar tidak menghabiskan context window */
const MAX_FILE_BYTES = 32 * 1024;
const MAX_TOTAL_BYTES = 64 * 1024;

/**
 * Kumpulkan file instruksi project (cara Oh My Pi): jalan dari cwd ke root repo,
 * satu file per depth (prioritas tertinggi menang), urut root dulu lalu cwd.
 * Tanpa .git, hanya file di cwd yang dipakai agar aturan folder lain tidak ikut.
 * File lebih dari 32KB dilewati; total dibatasi 64KB dan aturan terdekat menang.
 */
export function discoverContextFiles(cwd: string): ContextFile[] {
  const start = resolve(cwd);
  const levels: ContextFile[] = [];
  const seen = new Set<string>();
  let inRepo = false;
  let total = 0;
  let dir = start;
  while (true) {
    for (const rel of dir === start ? CANDIDATES_CWD : CANDIDATES_ANCESTOR) {
      const file = join(dir, rel);
      if (!existsSync(file)) continue;
      let body = "";
      let real = "";
      try {
        if (statSync(file).size > MAX_FILE_BYTES) continue;
        body = readFileSync(file, "utf8").trim();
        real = realpathSync(file);
      } catch {
        continue;
      }
      // OMP: file kosong tidak mengambil slot depth, kandidat berikutnya dimuat
      if (!body) continue;
      if (seen.has(real) || total + body.length > MAX_TOTAL_BYTES) break;
      seen.add(real);
      total += body.length;
      levels.push({ path: file, body });
      break;
    }
    if (existsSync(join(dir, ".git"))) {
      inRepo = true;
      break;
    }
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return (inRepo ? levels : levels.slice(0, 1)).reverse();
}

export function renderContextFiles(files: ContextFile[]): string {
  if (files.length === 0) return "";
  const blocks = files
    .map((f) => `<file path="${f.path}">\n${f.body}\n</file>`)
    .join("\n");
  return `\n\n<repo-rules>\n${blocks}\n</repo-rules>`;
}
