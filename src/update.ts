import { spawn } from "node:child_process";

const REGISTRY = "https://registry.npmjs.org/nusaforge/latest";
const PACKAGE = "nusaforge";

export interface UpdateCheck {
  current: string;
  latest: string;
  available: boolean;
  error?: string;
}

function parseVersion(v: string): number[] {
  return v
    .replace(/^v/, "")
    .split(/[.+-]/)
    .slice(0, 3)
    .map((n) => Number.parseInt(n, 10) || 0);
}

export function isNewer(latest: string, current: string): boolean {
  const a = parseVersion(latest);
  const b = parseVersion(current);
  for (let i = 0; i < 3; i++) {
    if (a[i] > b[i]) return true;
    if (a[i] < b[i]) return false;
  }
  return false;
}

/** Cek versi `latest` di npm. `fetchImpl` bisa diganti saat tes. */
export async function checkForUpdate(
  current: string,
  fetchImpl: typeof fetch = fetch
): Promise<UpdateCheck> {
  try {
    const res = await fetchImpl(REGISTRY, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) {
      return { current, latest: current, available: false, error: `registry ${res.status}` };
    }
    const data = (await res.json()) as { version?: string };
    const latest = typeof data.version === "string" ? data.version : current;
    return { current, latest, available: isNewer(latest, current) };
  } catch (e: any) {
    return { current, latest: current, available: false, error: e?.message ?? String(e) };
  }
}

/** Pasang `nusaforge@latest` global lewat bun. */
export function installUpdate(
  opts: { stdio?: "inherit" | "ignore" } = {}
): Promise<{ ok: boolean; code: number | null }> {
  return new Promise((resolve) => {
    const proc = spawn("bun", ["add", "-g", `${PACKAGE}@latest`], {
      stdio: opts.stdio ?? "inherit",
    });
    proc.on("close", (code) => resolve({ ok: code === 0, code }));
    proc.on("error", () => resolve({ ok: false, code: null }));
  });
}
