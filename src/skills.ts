import { readdirSync, readFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

export interface SkillInfo {
  name: string;
  description: string;
  file: string;
}

/** Folder skill yang dibaca: .nusa-forge/skills di workspace, lalu skills/ */
export function skillDirs(cwd: string): string[] {
  return [join(cwd, ".nusa-forge", "skills"), join(cwd, "skills")];
}

function frontmatter(text: string): { description?: string; body: string } {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!m) return { body: text };
  const desc = m[1].match(/^description:\s*(.+)$/m)?.[1]?.trim().replace(/^["']|["']$/g, "");
  return { description: desc, body: text.slice(m[0].length) };
}

export function listSkills(cwd: string): SkillInfo[] {
  const out: SkillInfo[] = [];
  for (const dir of skillDirs(cwd)) {
    if (!existsSync(dir)) continue;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const file = join(dir, entry.name, "SKILL.md");
      if (!existsSync(file)) continue;
      const { description, body } = frontmatter(readFileSync(file, "utf8"));
      const firstLine = body.split(/\r?\n/).find((l) => l.trim() && !l.trim().startsWith("#"));
      out.push({
        name: entry.name,
        description: description ?? (firstLine?.trim().slice(0, 120) || "(tanpa deskripsi)"),
        file: resolve(file),
      });
    }
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

export function readSkill(cwd: string, name: string): SkillInfo | undefined {
  return listSkills(cwd).find((s) => s.name.toLowerCase() === name.toLowerCase());
}

export function createSkill(cwd: string, name: string): SkillInfo {
  if (!/^[a-z0-9][a-z0-9-]*$/i.test(name)) {
    throw new Error("nama skill hanya huruf, angka, dan tanda minus");
  }
  const dir = join(skillDirs(cwd)[1], name);
  const file = join(dir, "SKILL.md");
  if (existsSync(file)) throw new Error(`skill '${name}' sudah ada: ${file}`);
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    file,
    `---\nname: ${name}\ndescription: jelaskan kapan skill ini dipakai\n---\n\n# ${name}\n\nTulis instruksi skill di sini.\n`,
    "utf8"
  );
  return { name, description: "jelaskan kapan skill ini dipakai", file: resolve(file) };
}