// The player. Holds only an agent key. It reads a room when 1Claw says yes, and bounces off the door when it says no.
import { createInterface } from "node:readline";
import { client, env, main, must, uuid } from "./lib.ts";
import { PORT, roomPath, type Verdict } from "./master.ts";

const c = (n: number) => (s: string) => `\x1b[${n}m${s}\x1b[0m`;
const red = c(31), green = c(32), yellow = c(33), blue = c(34), bold = c(1), dim = c(2);
const LAST = 4;

export type Note = { title: string; story: string; clue: string };

/** Try the handle. A new client (so a new token) each time, because a token only carries the policies of its login. */
export async function tryDoor(n: number): Promise<Note | null> {
  const res = await client("ONECLAW_AGENT_API_KEY").secrets.get(uuid(env("ONECLAW_VAULT_ID"), "ONECLAW_VAULT_ID"), roomPath(n));
  if (res.error && res.meta?.status === 403) return null;
  return JSON.parse(must(res, `read ${roomPath(n)}`).value);
}

export async function unlock(room: number, answer: string): Promise<Verdict> {
  const r = await fetch(`http://127.0.0.1:${PORT}/unlock`, { method: "POST", body: JSON.stringify({ room, answer }) }).catch(() => {
    throw new Error("no game master. Run `npm run master` in another terminal first");
  });
  return (await r.json()) as Verdict;
}

export function sign(n: number, note: Note): string {
  return [
    "",
    blue(`  ┌──────────┐`),
    `${blue("  │ ")}${bold(`ROOM ${n}`)}  ${blue(" │")}  ${bold(note.title)}`,
    `${blue("  │       ")}o${blue("  │")}  ${note.story}`,
    blue(`  └──────────┘`),
    ...(note.clue ? ["", ...note.clue.split("\n").map((l) => "    " + yellow(l)), ""] : []),
  ].join("\n");
}

async function run(): Promise<number> {
  const rl = createInterface({ input: process.stdin, output: process.stdout, prompt: bold("  answer> ") });
  const lines = rl[Symbol.asyncIterator](); // the iterator keeps lines typed while a door is still opening
  try {
    for (let n = 1; ; n++) {
      const note = await tryDoor(n);
      if (!note) throw new Error(`room ${n} is locked. Start a new game: \`npm run master\``);
      console.log(`${green("  200")} ${dim(`GET ${roomPath(n)}`)}\n${sign(n, note)}`);
      if (n === LAST) return 0;
      if (!(await tryDoor(n + 1))) console.log(`${red("  403")} ${dim(`GET ${roomPath(n + 1)}: no policy grants that. The door is real.`)}\n`);
      for (;;) {
        rl.prompt();
        const line = await lines.next();
        if (line.done) return 1; // Ctrl+D
        const v = await unlock(n, line.value);
        if (v.status === 200) { console.log(green(`  ${v.message} 1Claw policy granted: room ${v.opened}\n`)); break; }
        console.log(red(`  ${v.message}`));
        if (v.status !== 403 && v.status !== 400) return 1;
      }
    }
  } finally {
    rl.close();
  }
}

main(import.meta.url, run);
