// Fresh puzzles every game, so reading this repo does not spoil the answers. ESCAPE_SEED pins them for a demo.
import { randomInt } from "node:crypto";

export type Room = { title: string; story: string; clue: string; answer: string };
export type Rand = (n: number) => number; // integer in [0, n)

const WORDS = ["falcon", "marble", "goblin", "walnut", "pirate", "cactus", "magnet", "pickle", "rocket", "turnip", "wizard", "muffin"];
const AGENTS = ["billing-bot", "deploy-bot", "intern-bot", "report-bot"];

export const caesar = (s: string, k: number) =>
  s.replace(/[a-z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 97 + k + 26) % 26) + 97));
export const toBinary = (s: string) => [...s].map((c) => c.charCodeAt(0).toString(2).padStart(8, "0")).join(" ");

export function seeded(seed?: string): Rand {
  if (!seed) return (n) => randomInt(n);
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (n) => {
    h = Math.imul(h ^ (h >>> 15), 2246822519) + 0x9e3779b9;
    return (h >>> 0) % n;
  };
}

export function makeRooms(rand: Rand): Room[] {
  const pool = [...WORDS];
  const word = () => pool.splice(rand(pool.length), 1)[0];
  const [w1, w2] = [word(), word()];
  const shift = 3 + rand(20);
  const guilty = AGENTS[rand(AGENTS.length)];
  const log = AGENTS.map((a, i) => ({ a, t: 10 + i * 7, revoked: a === guilty ? 5 + i * 7 : 30 + i * 7 }));
  return [
    {
      title: "The Lobby",
      story: "A bored guard left a sticky note, cipher key included. Guards.",
      clue: `"${caesar(w1, shift)}"   (every letter moved ${shift} steps forward)`,
      answer: w1,
    },
    {
      title: "The Server Closet",
      story: "Eight blinking lights per letter. Somebody loves ASCII tables.",
      clue: toBinary(w2),
      answer: w2,
    },
    {
      title: "The Audit Room",
      story: "Four bots read a secret, one after its access was revoked. Name it.",
      clue: log.map((l) => `${l.a.padEnd(12)} revoked 09:${String(l.revoked).padStart(2, "0")}   read 09:${String(l.t).padStart(2, "0")}`).join("\n"),
      answer: guilty,
    },
  ];
}

export const normalize = (s: string) => s.trim().toLowerCase();
