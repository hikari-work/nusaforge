# NusaForge

<p align="center">
  <strong>AI coding agent CLI berbahasa Indonesia.</strong><br>
  Terminal UI yang rapi, tool calling, skill, dan dukungan endpoint LLM apa pun yang kompatibel dengan OpenAI.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/nusaforge"><img alt="npm version" src="https://img.shields.io/npm/v/nusaforge?style=flat-square&logo=npm&logoColor=white"></a>
  <a href="https://www.npmjs.com/package/nusaforge"><img alt="npm downloads" src="https://img.shields.io/npm/dm/nusaforge?style=flat-square&logo=npm&logoColor=white"></a>
  <a href="https://github.com/lordwanz/nusaforge/blob/main/LICENSE"><img alt="license" src="https://img.shields.io/npm/l/nusaforge?style=flat-square"></a>
  <a href="https://bun.sh"><img alt="runtime Bun" src="https://img.shields.io/badge/runtime-Bun%20%3E%3D%201.1-F472B6?style=flat-square&logo=bun&logoColor=white"></a>
  <a href="https://github.com/lordwanz/nusaforge"><img alt="GitHub stars" src="https://img.shields.io/github/stars/lordwanz/nusaforge?style=flat-square&logo=github"></a>
</p>

<p align="center">
  <img src="https://raw.githubusercontent.com/lordwanz/nusaforge/main/assets/6098129850200691359.jpg" alt="Demo antarmuka NusaForge" width="900">
</p>

## Daftar isi

- [Tentang](#tentang)
- [Fitur](#fitur)
- [Instalasi](#instalasi)
- [Mulai cepat](#mulai-cepat)
- [Pemakaian](#pemakaian)
- [Konfigurasi](#konfigurasi)
- [Level model](#level-model)
- [Skill](#skill)
- [Slash command](#slash-command)
- [Tool](#tool)
- [Pengembangan](#pengembangan)
- [Lisensi](#lisensi)

## Tentang

NusaForge adalah coding agent untuk terminal. Kotak input menempel di bawah, output menggulir di region atas, dan status bar menampilkan model, level, pemakaian context, serta status shell secara langsung. Agent bisa membaca file, mengedit kode, mencari teks, menjalankan perintah, dan memuat instruksi tambahan lewat skill.

Cocok untuk provider apa pun yang menyediakan endpoint `/chat/completions` yang kompatibel dengan OpenAI, termasuk OpenAI, DeepSeek, OpenRouter, Groq, dan Ollama lokal.

## Fitur

- TUI sticky: kotak input dan status bar tetap di bawah, scrollback terminal tetap bisa dibuka.
- Tool calling: `read_file`, `edit_file`, `write_file`, `list_dir`, `find_files`, `grep`, dan `shell` opsional.
- Level model `low` dan `high`: `low` menjawab langsung tanpa tool, `high` menjalankan agent loop penuh.
- Skill dari `skills/<nama>/SKILL.md` dan `.nusa-forge/skills/<nama>/SKILL.md`.
- Pemantauan context, token budget, rate limit, dan statistik usage.
- Mode chat interaktif, sekali jalan, atau binary standalone.
- Copy UI berbahasa Indonesia dan palet warna konsisten.

## Instalasi

Prasyarat: [Bun](https://bun.sh) versi 1.1 atau lebih baru.

Global lewat npm:

```bash
npm install -g nusaforge
```

Atau lewat Bun:

```bash
bun add -g nusaforge
```

Dari source:

```bash
git clone https://github.com/lordwanz/nusaforge.git
cd nusaforge
bun install
bun run src/index.ts
```

Build binary standalone:

```bash
bun run build
# Windows: dist/nusa-forge.exe
# Linux/macOS: dist/nusa-forge
```

## Mulai cepat

```bash
nusaforge
```

Saat pertama kali dijalankan, wizard akan meminta provider, API key, model, dan izin shell. Setelah itu sesi chat langsung terbuka.

Sekali jalan tanpa masuk mode chat:

```bash
nusaforge run "jelaskan isi src/ui.ts"
```

Perintah `nusa-forge` tersedia sebagai alias dari `nusaforge`.

## Pemakaian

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

Contoh:

```bash
nusaforge --level low --model deepseek-chat
nusaforge --skill review --allow-shell
nusaforge info
```

## Konfigurasi

Lokasi file config:

| OS | Path |
| --- | --- |
| Windows | `%APPDATA%\nusa-forge\config.json` |
| Linux/macOS | `~/.config/nusa-forge/config.json` atau `$XDG_CONFIG_HOME/nusa-forge/config.json` |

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

Ganti saat sesi berjalan:

```text
/level low
/level high
/model low deepseek-chat
```

Atau lewat CLI: `nusaforge --level low`.

## Skill

Skill adalah instruksi tambahan yang dimuat ke system prompt. Buat skill baru:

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

Kontribusi: fork repo, buat branch, jalankan `bun run typecheck`, lalu buka pull request.

## Lisensi

MIT. Lihat [LICENSE](https://github.com/lordwanz/nusaforge/blob/main/LICENSE).

## Tautan

- npm: https://www.npmjs.com/package/nusaforge
- GitHub: https://github.com/lordwanz/nusaforge
- Issues: https://github.com/lordwanz/nusaforge/issues
