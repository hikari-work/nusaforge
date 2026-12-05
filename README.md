# NusaForge

AI coding agent CLI berbahasa Indonesia. Terminal UI dengan kotak input yang menempel di bawah, output yang menggulir di atas, tool calling, skill, dan dukungan endpoint LLM apa pun yang kompatibel dengan OpenAI.

```
❯ you
╭──────────────────────────────────────────╮
│ jelaskan isi src/ui.ts                   │
╰──────────────────────────────────────────╯
```

## Fitur

- TUI sticky: kotak input dan status bar tetap di bawah, output menggulir di region atas, scrollback terminal tetap bisa dibuka.
- Tool calling: baca, edit, tulis file, lihat folder, cari file, grep, dan shell opsional.
- Level model `low` dan `high`: `low` menjawab langsung tanpa tool, `high` menjalankan agent loop penuh.
- Skill: instruksi tambahan dari `skills/<nama>/SKILL.md` atau `.nusa-forge/skills/<nama>/SKILL.md`.
- Slash command untuk status, limit, usage, history, dan konfigurasi.
- Pemantauan context, token budget, dan rate limit.
- Bisa dipakai lewat chat interaktif, sekali jalan (`run`), atau binary standalone.

## Prasyarat

- [Bun](https://bun.sh) versi 1.1 atau lebih baru.
- API key untuk provider LLM yang kompatibel dengan OpenAI (OpenAI, DeepSeek, Ollama, OpenRouter, dan sejenisnya).

## Instalasi

Global lewat npm:

```bash
npm install -g nusaforge
```

Dari source:

```bash
git clone <repo>
cd nusa-forge
bun install
bun run src/index.ts
```

Build binary standalone:

```bash
bun run build
# hasil: dist/nusa-forge (Windows: dist/nusa-forge.exe)
```

## Menjalankan

```bash
nusaforge                 # chat interaktif, wizard jalan otomatis saat pertama kali
nusaforge run "halo"      # sekali jalan
nusaforge setup           # wizard konfigurasi
nusaforge info            # lihat konfigurasi efektif
```

Perintah `nusa-forge` juga tersedia sebagai alias.

## Konfigurasi

Lokasi file config:

- Windows: `%APPDATA%\nusa-forge\config.json`
- Linux/macOS: `~/.config/nusa-forge/config.json` atau `$XDG_CONFIG_HOME/nusa-forge/config.json`

Contoh isi:

```json
{
  "apiKey": "sk-...",
  "baseUrl": "https://api.openai.com/v1",
  "model": "gpt-4o-mini",
  "modelLevel": "high",
  "maxIterations": 25,
  "allowShell": false
}
```

Field opsional:

- `systemPrompt`: system prompt custom.
- `contextLimit`: batas context dalam token.
- `tokenBudget`: batas token per sesi.

### Environment variable

| Variabel | Fungsi |
| --- | --- |
| `NUSA_FORGE_API_KEY` | API key, menimpa config |
| `OPENAI_API_KEY` | fallback kalau `NUSA_FORGE_API_KEY` kosong |
| `NUSA_FORGE_BASE_URL` | endpoint LLM |
| `NUSA_FORGE_MODEL` | nama model |
| `NUSA_FORGE_LEVEL` | `low` atau `high` |
| `NUSA_FORGE_ALLOW_SHELL` | `1`/`true` untuk mengaktifkan shell |

Env hanya dipakai kalau nilainya tidak kosong, jadi config file tidak tertimpa placeholder.

## Level model

| Level | Perilaku |
| --- | --- |
| `low` | Satu panggilan model, tanpa tool. Cepat dan murah. |
| `high` | Agent loop penuh, bisa memanggil tool sampai `maxIterations`. |

Ganti saat runtime:

```text
/level low
/level high
/model low deepseek-chat
```

Atau lewat CLI: `nusaforge --level low`.

## Skill

Buat skill baru:

```text
/skill add review
```

Struktur yang dibuat:

```text
skills/review/SKILL.md
```

Isi file:

```markdown
---
name: review
description: dipakai saat user minta review kode
---

# review

Tulis instruksi skill di sini.
```

Muat skill saat sesi berjalan:

```text
/skills
/skill review
```

Atau saat start: `nusaforge --skill review`.

Folder `.nusa-forge/skills` di workspace juga dibaca dan diprioritaskan untuk skill lokal proyek.

## Slash command

| Command | Fungsi |
| --- | --- |
| `/help` | daftar command |
| `/status` | status sesi dan konteks |
| `/limits` | sisa limit provider |
| `/limit context <tok>` | set batas context |
| `/limit tokens <n\|off>` | set token budget sesi |
| `/limit iter <n>` | set max iterasi tool |
| `/usage` | statistik token dan durasi |
| `/compact [n]` | pangkas history |
| `/model [nama]` | lihat atau ganti model |
| `/level [low\|high]` | lihat atau ganti level |
| `/skill <nama>` | muat skill |
| `/skills` | daftar skill |
| `/system [teks]` | lihat atau set system prompt |
| `/shell [on\|off]` | lihat atau ubah izin shell |
| `/tools` | daftar tool aktif |
| `/history` | preview history |
| `/clear` | hapus history |
| `/save [file]` | simpan transcript (`transcript.json` atau `.md`) |
| `/setup` | jalankan ulang wizard |
| `/exit`, `/quit` | keluar |

## Opsi CLI

```text
nusaforge [command] [options] [prompt...]

Commands:
  chat               chat interaktif (default)
  run <prompt>       sekali jalan
  setup              wizard konfigurasi
  info               tampilkan konfigurasi efektif

Options:
  --model <name>         override model
  --level <low|high>     low tanpa tool, high agent penuh
  --skill <name>         muat skill, bisa diulang
  --base-url <url>       override endpoint
  --system <text>        set system prompt
  --allow-shell          aktifkan tool shell
  --max-iterations <n>   max langkah tool per turn (default 25)
  --no-setup             jangan auto-jalankan wizard
  -v, --version          versi
  -h, --help             bantuan
```

## Tool

| Tool | Fungsi |
| --- | --- |
| `read_file` | baca isi file |
| `edit_file` | ubah bagian file |
| `write_file` | tulis file baru |
| `list_dir` | lihat isi folder |
| `find_files` | cari file berdasarkan pola |
| `grep` | cari teks di dalam file |
| `shell` | jalankan perintah shell, hanya jika diizinkan |

## Pengembangan

```bash
bun install
bun run dev        # jalankan dari source
bun run typecheck  # cek tipe
bun run build      # binary standalone
```

Struktur:

```text
src/
  index.ts    entry point, CLI, REPL, slash command
  agent.ts    agent loop, level, skill, usage
  client.ts   HTTP client provider OpenAI-compatible
  tools.ts    implementasi tool
  ui.ts       sticky screen, panel, status bar, formatting
  theme.ts    palet warna dan token styling
  config.ts   load/save config
  setup.ts    wizard
  skills.ts   discovery dan pembuatan skill
```

## Lisensi

MIT
