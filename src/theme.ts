import chalk from "chalk";

/**
 * Palet warna dan token styling terpusat untuk Nusa Forge CLI.
 * Seluruh file UI, setup, agent, dan REPL mengambil warna & gaya dari sini
 * agar tampilan konsisten di seluruh aplikasi.
 */
export const PALETTE = {
  flame: ["#FF2E2E", "#FF5722", "#FF801A", "#FFA726", "#FFCA45", "#FFE58F"] as const,
  red: "#FF2E2E",
  ember: "#FF5722",
  orange: "#FF801A",
  amber: "#FFA726",
  gold: "#FFCA45",
  warmYellow: "#FFB830",
  border: "#555566",
  codeBg: "#23262E",
  pillRed: "#C62828",
  pillAmber: "#E65100",
} as const;

export const theme = {
  // Brand & headings
  brand: chalk.bold.hex(PALETTE.red),
  title: chalk.bold.hex(PALETTE.orange),
  subtitle: chalk.bold.hex(PALETTE.gold),
  accent: chalk.hex(PALETTE.amber),
  gold: chalk.hex(PALETTE.gold),
  tagline: chalk.hex(PALETTE.warmYellow),

  // Structural & text
  border: chalk.hex(PALETTE.border),
  muted: chalk.dim,
  text: chalk.white,
  strong: chalk.bold.white,
  italicMuted: chalk.italic.dim,

  // Interactive & code
  cmd: chalk.cyan.bold,
  value: chalk.cyan,
  code: chalk.bgHex(PALETTE.codeBg).hex(PALETTE.gold),

  // Semantic status
  ok: chalk.green,
  okBold: chalk.green.bold,
  err: chalk.red,
  roleSys: chalk.magenta,

  // Prompt & markers
  bullet: chalk.hex(PALETTE.ember)("▸"),
  diamondEmber: chalk.hex(PALETTE.ember)("◆"),
} as const;

export const msg = {
  kv: (label: string, value: string, width = 14): string =>
    `${theme.muted(label.padEnd(width))} ${value}`,
  statusDot: (on: boolean, onLabel = "enabled", offLabel = "disabled"): string =>
    on ? theme.okBold(`● ${onLabel}`) : theme.muted(`○ ${offLabel}`),
};
