import { Agent } from "./agent";
import type { Config } from "./config";
import { readAgent, listAgents, type AgentDefinition } from "./agents";
import type { AgentBridge, SpawnRequest } from "./tools";

type Status = "running" | "done" | "error";

interface Handle {
  name: string;
  description: string;
  agent: Agent;
  status: Status;
  busy: boolean;
  report?: string;
  parent?: Agent;
}

function slug(s: string): string {
  return (
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 32) || "subagent"
  );
}

/** Spawn dan lacak subagent; anak tidak diberi bridge, jadi tidak bisa spawn lagi */
export class Orchestrator {
  private handles = new Map<string, Handle>();

  constructor(private cfg: Config, private cwd: string) {}

  bridgeFor(owner: Agent): AgentBridge {
    return {
      task: (req) => this.task(req, owner),
      send: (to, msg) => this.send(to, msg, owner),
      list: () => this.list(),
    };
  }

  /** Definisi agent dari .nusa-forge/agents atau agents/ */
  definitions(): AgentDefinition[] {
    return listAgents(this.cwd);
  }

  list(): Array<{ name: string; description: string; status: string; report?: string }> {
    return [...this.handles.values()].map((h) => ({
      name: h.name,
      description: h.description,
      status: h.status,
      report: h.report,
    }));
  }

  async task(req: SpawnRequest, parent: Agent): Promise<string> {
    const def = req.agent ? readAgent(this.cwd, req.agent) : undefined;
    if (req.agent && !def) return `error: agent '${req.agent}' tidak ditemukan`;
    const name = this.uniqueName(def?.name ?? slug(req.description));
    const child = this.makeAgent(def);
    const handle: Handle = {
      name,
      description: req.description,
      agent: child,
      status: "running",
      busy: true,
      parent,
    };
    this.handles.set(name, handle);

    if (req.background) {
      this.startRun(handle, req.prompt);
      return `subagent '${name}' berjalan di background (cek list_agents / kirim lewat send_message)`;
    }

    try {
      const out = await child.run(req.prompt, (line) => console.error(`[${name}]${line}`));
      handle.status = "done";
      handle.report = out;
      handle.busy = false;
      return out;
    } catch (e: any) {
      handle.status = "error";
      handle.report = `error: ${e.message}`;
      handle.busy = false;
      throw e;
    } finally {
      parent.absorb(child);
    }
  }

  send(to: string, message: string, owner: Agent): string {
    const handle = this.handles.get(to);
    if (!handle) return `error: subagent '${to}' tidak ditemukan (lihat list_agents)`;
    handle.parent = handle.parent ?? owner;
    if (handle.busy) {
      handle.agent.queueMessage(message);
      return `pesan diantrikan ke subagent '${to}'`;
    }
    this.startRun(handle, message);
    return `pesan dikirim ke subagent '${to}'`;
  }

  private startRun(handle: Handle, input: string): void {
    handle.busy = true;
    handle.status = "running";
    handle.agent
      .run(input, (line) => console.error(`[${handle.name}]${line}`))
      .then((out) => {
        handle.status = "done";
        handle.report = out;
        handle.busy = false;
        handle.parent?.absorb(handle.agent);
        handle.parent?.queueMessage(`[subagent ${handle.name} selesai]\n${out}`);
      })
      .catch((e: any) => {
        handle.status = "error";
        handle.report = `error: ${e.message}`;
        handle.busy = false;
        handle.parent?.absorb(handle.agent);
      });
  }

  private makeAgent(def?: AgentDefinition): Agent {
    const agent = new Agent({ ...this.cfg });
    if (def?.system) agent.setSystemPrompt(def.system);
    if (def?.model) agent.setModel(def.model);
    if (def?.maxIterations) agent.setMaxIterations(def.maxIterations);
    if (def?.tools) agent.setAllowedTools(def.tools);
    return agent;
  }

  private uniqueName(base: string): string {
    let name = base;
    let i = 2;
    while (this.handles.has(name)) name = `${base}-${i++}`;
    return name;
  }
}
