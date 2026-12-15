// The game master. Holds the human key, writes the rooms into the vault, and opens a door by creating a 1Claw policy.
// The player process never gets this key or the answers: they stay in this process's memory.
import { createServer } from "node:http";
import { client, env, main, must, uuid } from "./lib.ts";
import { makeRooms, normalize, seeded, type Room } from "./puzzles.ts";
import { provision } from "./setup.ts";

export const PORT = 47141;
export const MAX_WRONG = 5;
const DOOR_OPEN_MS = 3600_000; // every grant expires by itself, even if the master crashes
export const roomPath = (n: number) => `rooms/${n}`;

export type Verdict = { status: number; message: string; opened?: number };
type Doors = { open: (room: number) => Promise<void>; slam: () => Promise<void> };

/** The rules, without I/O: one door at a time, in order, and a limited number of wrong guesses. */
export function game(rooms: Room[], doors: Doors) {
  let current = 1, wrong = 0, busy = false;
  return async (room: unknown, answer: unknown): Promise<Verdict> => {
    if (typeof room !== "number" || typeof answer !== "string" || answer.length > 100) return { status: 400, message: "send {room: number, answer: string}" };
    if (wrong >= MAX_WRONG) return { status: 410, message: "the alarm already went off. Restart the master." };
    if (busy || room !== current || room > rooms.length) return { status: 409, message: `you are in room ${current}` };
    busy = true;
    try {
      if (normalize(answer) !== rooms[room - 1].answer) {
        if (++wrong < MAX_WRONG) return { status: 403, message: `wrong. Guesses left before the alarm: ${MAX_WRONG - wrong}` };
        await doors.slam();
        return { status: 410, message: "ALARM. Every policy you had is revoked." };
      }
      await doors.open(room + 1);
      return { status: 200, message: "click.", opened: ++current };
    } finally {
      busy = false;
    }
  };
}

async function run(): Promise<number> {
  if (!process.env.ONECLAW_AGENT_API_KEY) {
    await provision({ vault: "vault-escape", agent: "escape-player", description: "Escape room player: earns each policy" });
    process.loadEnvFile(".env");
  }
  const c = client("ONECLAW_API_KEY");
  const vault = uuid(env("ONECLAW_VAULT_ID"), "ONECLAW_VAULT_ID");
  const player = uuid(env("ONECLAW_AGENT_ID"), "ONECLAW_AGENT_ID");
  const doors: Doors = {
    open: async (n) => {
      must(await c.access.grantAgent(vault, player, ["read"], { secretPathPattern: roomPath(n), expires_at: new Date(Date.now() + DOOR_OPEN_MS).toISOString() }), `open room ${n}`);
      console.log(`  policy created: escape-player may read ${roomPath(n)} for 1 hour`);
    },
    slam: async () => {
      const { policies } = must(await c.access.listGrants(vault), "list policies");
      for (const p of policies) if (p.principal_id === player) must(await c.access.revoke(vault, p.id), "revoke policy");
      console.log("  every policy of escape-player is gone");
    },
  };

  await doors.slam(); // a new game starts with every door shut
  const rooms = makeRooms(seeded(process.env.ESCAPE_SEED));
  const notes = [
    ...rooms.map(({ title, story, clue }) => ({ title, story, clue })), // never the answer
    { title: "The Vault", story: "You are out. No master key: you earned each read, policy by policy.", clue: "" },
  ];
  for (const [i, note] of notes.entries()) must(await c.secrets.set(vault, roomPath(i + 1), JSON.stringify(note), { type: "note" }), `write ${roomPath(i + 1)}`);
  await doors.open(1);

  const unlock = game(rooms, doors);
  const server = createServer(async (req, res) => {
    const send = (v: Verdict) => { res.writeHead(v.status, { "content-type": "application/json" }); res.end(JSON.stringify(v)); };
    if (req.method !== "POST" || req.url !== "/unlock") return send({ status: 404, message: "POST /unlock" });
    let body = "";
    for await (const chunk of req) if ((body += chunk).length > 1000) return send({ status: 413, message: "too long" });
    try {
      const { room, answer } = JSON.parse(body);
      send(await unlock(room, answer));
    } catch (e) {
      const bad = e instanceof SyntaxError || e instanceof TypeError;
      if (!bad) console.error(`  ${(e as Error).message}`);
      send(bad ? { status: 400, message: "not JSON" } : { status: 502, message: "the door is jammed (see the master's log)" });
    }
  });
  server.listen(PORT, "127.0.0.1", () => console.log(`game master ready on 127.0.0.1:${PORT}. ${notes.length} rooms locked in 1Claw.`));
  return new Promise(() => {}); // until Ctrl+C
}

main(import.meta.url, run);
