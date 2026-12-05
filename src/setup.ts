import chalk from "chalk";
import * as readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { Config, saveConfig } from "./config";
import { box, clearScreen, spinner } from "./ui";

interface ProviderPreset {
  id: string;
  label: string;
  baseUrl: string;
  defaultModel: string;
  needsKey: boolean;
  hint?: string;
}

const PROVIDERS: ProviderPreset[] = [
  {
    id: "openai",
    label: "OpenAI",
    baseUrl: "https://api.openai.com/v1",
    defaultModel: "gpt-4o-mini",
    needsKey: true,
    hint: "https://platform.openai.com/api-keys",
  },
  {
    id: "openrouter",
    label: "OpenRouter",
    baseUrl: "https://openrouter.ai/api/v1",
    defaultModel: "anthropic/claude-3.5-sonnet",
    needsKey: true,
    hint: "https://openrouter.ai/keys",
  },
  {
    id: "groq",
    label: "Groq",
    baseUrl: "https://api.groq.com/openai/v1",
    defaultModel: "llama-3.3-70b-versatile",
    needsKey: true,
    hint: "https://console.groq.com/keys",
  },
  {
    id: "deepseek",
    label: "DeepSeek",
    baseUrl: "https://api.deepseek.com/v1",
    defaultModel: "deepseek-chat",
    needsKey: true,
    hint: "https://platform.deepseek.com/api_keys",
  },
  {
    id: "ollama",
    label: "Ollama (lokal, gratis)",
    baseUrl: "http://localhost:11434/v1",
    defaultModel: "llama3.2",
    needsKey: false,
  },
  {
    id: "custom",
    label: "Custom (base URL sendiri)",
    baseUrl: "",
    defaultModel: "",
    needsKey: true,
  },
];

/** Hidden password input (cross-platform) */
async function askHidden(prompt: string): Promise<string> {
  process.stdout.write(prompt);

  if (!input.isTTY) {
    // fallback: baca 1 baris biasa
    return new Promise<string>((resolve) => {
      let buf = "";
      const onData = (chunk: Buffer) => {
        const s = chunk.toString();
        for (const c of s) {
          if (c === "\n") {
            input.removeListener("data", onData);
            input.pause();
            resolve(buf.trim());
            return;
          }
          if (c !== "\r") buf += c;
        }
      };
      input.resume();
      input.on("data", onData);
    });
  }

  input.setRawMode(true);
  input.resume();
  input.setEncoding("utf8");

  let password = "";
  return new Promise<string>((resolve) => {
    const finish = (val: string) => {
      input.setRawMode(false);
      input.pause();
      input.removeListener("data", onData);
      process.stdout.write("\n");
      resolve(val);
    };

    const onData = (chunk: string) => {
      // Abaikan escape sequence (tombol panah, dll.)
      if (/^\x1b(\[[0-9;]*[A-Za-z~]|O[A-Za-z])/.test(chunk)) return;

      for (const c of chunk) {
        if (c === "\r" || c === "\n") return finish(password.trim());
        if (c === "\u0003") {
          input.setRawMode(false);
          input.pause();
          input.removeListener("data", onData);
          process.stdout.write("\n");
          process.exit(130);
        }
        if (c === "\u007f" || c === "\b") {
          if (password.length > 0) {
            password = password.slice(0, -1);
            process.stdout.write("\b \b");
          }
        } else if (c.charCodeAt(0) >= 32) {
          password += c;
          process.stdout.write("*");
        }
      }
    };
    input.on("data", onData);
  });
}

function maskKey(k: string): string {
  if (k.length <= 8) return "***";
  return `${k.slice(0, 6)}…${k.slice(-4)}`;
}

function headerStep(n: number, total: number, title: string): void {
  console.log();
  console.log(
    chalk.bold.cyan(`┃ Step ${n}/${total} ┃ `) + chalk.bold.white(title)
  );
  console.log();
}

export async function runSetup(existing?: Partial<Config>): Promise<Config> {
  clearScreen();

  // header
  console.log();
  const banner = box(
    [
      chalk.bold.white("⚒  Nusa Forge · Setup Wizard"),
      "",
      chalk.dim("Konfigurasi provider LLM untuk pertama kali."),
      chalk.dim("Tekan Enter untuk pakai nilai default [dalam kurung]."),
    ],
    { title: chalk.bold.red("welcome"), color: chalk.dim }
  );
  console.log(banner);
  console.log();

  let rl = readline.createInterface({ input, output });

  try {
    // Step 1: Provider
    let step = 1;
    let totalSteps = 4;
    headerStep(step++, totalSteps, "Pilih Provider (atau 5 steps untuk Custom)");
    PROVIDERS.forEach((p, i) => {
      const num = chalk.cyan(String(i + 1).padStart(2));
      const label = p.label;
      const tag = p.needsKey ? "" : chalk.green(" (gratis)");
      console.log(`  ${num}) ${label}${tag}`);
    });
    console.log();

    let idx = 0;
    while (true) {
      const pick = (
        await rl.question(
          `  ${chalk.dim("Pilih")} [1-${PROVIDERS.length}] ${chalk.dim("(default 1)")}: `
        )
      ).trim();
      if (pick === "") {
        idx = 0;
        break;
      }
      const n = Number(pick);
      if (Number.isInteger(n) && n >= 1 && n <= PROVIDERS.length) {
        idx = n - 1;
        break;
      }
      console.log(`  ${chalk.yellow("!")} Masukkan angka 1-${PROVIDERS.length}`);
    }
    const prov = PROVIDERS[idx];
    if (prov.id === "custom") totalSteps = 5;
    console.log(`  ${chalk.green("✓")} ${chalk.cyan(prov.label)}`);

    // Step 2: Base URL (custom only)
    let baseUrl = prov.baseUrl;
    if (prov.id === "custom") {
      headerStep(step++, totalSteps, "Base URL");
      const defaultUrl =
        existing?.baseUrl && !PROVIDERS.some((p) => p.baseUrl === existing.baseUrl)
          ? existing.baseUrl
          : "";
      while (true) {
        const q = defaultUrl
          ? `  ${chalk.dim("URL")} [${chalk.cyan(defaultUrl)}]: `
          : `  ${chalk.dim("URL")}: `;
        const rawUrl = ((await rl.question(q)).trim() || defaultUrl).replace(/\/+$/, "");
        try {
          const parsed = new URL(rawUrl);
          if (parsed.protocol === "http:" || parsed.protocol === "https:") {
            baseUrl = rawUrl;
            break;
          }
        } catch {
          /* invalid URL */
        }
        console.log(`  ${chalk.yellow("!")} Masukkan URL valid (http:// atau https://)`);
      }
      console.log(`  ${chalk.green("✓")} ${chalk.cyan(baseUrl)}`);
    }

    // Step 3: API Key
    const rawExistingKey = existing?.apiKey?.trim() ?? "";
    let apiKey =
      rawExistingKey === "ollama" || rawExistingKey === "sk-..." || rawExistingKey === "local"
        ? ""
        : rawExistingKey;
    headerStep(step++, totalSteps, "API Key");

    if (prov.needsKey) {
      if (prov.hint) {
        console.log(`  ${chalk.dim("Dapatkan di:")} ${chalk.underline.blue(prov.hint)}`);
        console.log();
      }
      const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(baseUrl);
      const q = apiKey
        ? `  ${chalk.dim("API key")} [${chalk.dim(maskKey(apiKey))}]: `
        : isLocal
          ? `  ${chalk.dim("API key")} ${chalk.dim("(kosongkan jika tidak perlu)")}: `
          : `  ${chalk.dim("API key")}: `;

      // Tutup readline sementara agar tidak bentrok dengan raw stdin di askHidden
      rl.close();
      const entered = (await askHidden(q)).trim();
      rl = readline.createInterface({ input, output });

      apiKey = entered || apiKey || (isLocal ? "local" : "");
      if (!apiKey) throw new Error("API key wajib diisi");
      console.log(`  ${chalk.green("✓")} ${chalk.dim(apiKey === "local" ? "skip (lokal)" : maskKey(apiKey))}`);
    } else {
      apiKey = "local";
      console.log(`  ${chalk.dim("→ tidak memerlukan API key")}`);
      console.log(`  ${chalk.green("✓")} ${chalk.dim("skip")}`);
    }

    // Step 4: Model
    headerStep(step++, totalSteps, "Model");
    const defaultModel = prov.defaultModel || existing?.model || "gpt-4o-mini";
    const modelIn = (
      await rl.question(
        `  ${chalk.dim("Model")} [${chalk.cyan(defaultModel)}]: `
      )
    ).trim();
    const model = modelIn || defaultModel;
    console.log(`  ${chalk.green("✓")} ${chalk.cyan(model)}`);

    // Step 5: Options
    headerStep(step++, totalSteps, "Opsi Tambahan");
    const shellAns = (
      await rl.question(
        `  ${chalk.dim("Aktifkan shell tool?")} ${chalk.dim("(y/N)")}: `
      )
    )
      .trim()
      .toLowerCase();
    const allowShell = shellAns === "y" || shellAns === "yes";
    console.log(
      `  ${chalk.green("✓")} shell: ${
        allowShell ? chalk.green("enabled") : chalk.dim("disabled")
      }`
    );

    const sysAns = (
      await rl.question(
        `  ${chalk.dim("System prompt custom")} ${chalk.dim("(kosongkan = default)")}: `
      )
    ).trim();

    // Save
    const cfg: Config = {
      apiKey,
      baseUrl,
      model,
      modelLevel: existing?.modelLevel ?? "high",
      maxIterations: existing?.maxIterations ?? 25,
      allowShell,
      ...(sysAns ? { systemPrompt: sysAns } : {}),
    };

    const sp = spinner("menyimpan konfigurasi…");
    const path = saveConfig(cfg);
    await new Promise((r) => setTimeout(r, 300));
    sp.stop();

    // Summary
    console.log();
    console.log(
      box(
        [
          chalk.green.bold("✓ Setup selesai!"),
          "",
          `${chalk.dim("provider".padEnd(10))} ${chalk.cyan(prov.label)}`,
          `${chalk.dim("model".padEnd(10))} ${chalk.cyan(model)}`,
          `${chalk.dim("level".padEnd(10))} ${chalk.cyan(cfg.modelLevel)}`,
          `${chalk.dim("shell".padEnd(10))} ${
            allowShell ? chalk.green("enabled") : chalk.dim("disabled")
          }`,
          `${chalk.dim("config".padEnd(10))} ${chalk.dim(path)}`,
        ],
        { title: chalk.bold.green("done"), color: chalk.dim }
      )
    );
    console.log();
    console.log(
      `  ${chalk.dim("Ubah kapan saja dengan:")} ${chalk.cyan("nusa-forge setup")}`
    );
    console.log();

    return cfg;
  } finally {
    rl.close();
  }
}