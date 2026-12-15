import { test } from "node:test";
import assert from "node:assert/strict";
import { mockApi, VAULT } from "./mock.ts";
import { caesar, makeRooms, seeded, toBinary } from "../src/puzzles.ts";
import { game, MAX_WRONG } from "../src/master.ts";
import { tryDoor } from "../src/play.ts";

const setup = (seed = "x") => {
  const rooms = makeRooms(seeded(seed)), opened: number[] = [];
  let slammed = 0;
  return { rooms, opened, slams: () => slammed, unlock: game(rooms, { open: async (n) => void opened.push(n), slam: async () => void slammed++ }) };
};

test("every puzzle is solvable from its clue, for many seeds", () => {
  for (let s = 0; s < 200; s++) {
    const [a, b, d] = makeRooms(seeded(`seed${s}`));
    const [, text, k] = a.clue.match(/"(\w+)".*moved (\d+)/)!;
    assert.equal(caesar(text, -Number(k)), a.answer);
    assert.equal(b.clue, toBinary(b.answer));
    const guilty = d.clue.split("\n").filter((l) => { const [r, t] = l.match(/09:\d\d/g)!; return t > r; });
    assert.equal(guilty.length, 1);
    assert.ok(guilty[0].startsWith(d.answer));
    assert.notEqual(a.answer, b.answer);
  }
});

test("right answers open doors in order, with any case and spacing", async () => {
  const g = setup();
  assert.equal((await g.unlock(2, g.rooms[1].answer)).status, 409); // no skipping
  for (let n = 1; n <= 3; n++) assert.equal((await g.unlock(n, ` ${g.rooms[n - 1].answer.toUpperCase()} `)).opened, n + 1);
  assert.deepEqual(g.opened, [2, 3, 4]);
  assert.equal((await g.unlock(4, "x")).status, 409);
});

test("too many wrong guesses revoke everything, and the right answer is then too late", async () => {
  const g = setup();
  for (let i = 1; i < MAX_WRONG; i++) assert.equal((await g.unlock(1, "nope")).status, 403);
  assert.equal((await g.unlock(1, "nope")).status, 410);
  assert.equal(g.slams(), 1);
  assert.equal((await g.unlock(1, g.rooms[0].answer)).status, 410);
  assert.deepEqual(g.opened, []);
});

test("junk input is a 400 and does not burn a guess", async () => {
  const g = setup();
  for (const [r, a] of [["1", "a"], [1, 5], [undefined, undefined], [1, "x".repeat(101)]]) assert.equal((await g.unlock(r, a)).status, 400);
});

test("a door that fails to open does not advance the game", async () => {
  const rooms = makeRooms(seeded("x"));
  let fail = true;
  const unlock = game(rooms, { open: async () => { if (fail) throw new Error("1Claw down"); }, slam: async () => {} });
  await assert.rejects(unlock(1, rooms[0].answer), /1Claw down/);
  fail = false;
  assert.equal((await unlock(1, rooms[0].answer)).opened, 2);
});

test("tryDoor: 403 is a locked door, 402 stops the game", async () => {
  const key = `GET /v1/vaults/${VAULT}/secrets/rooms/2`;
  mockApi({ [key]: () => [403, { detail: "no policy" }] });
  assert.equal(await tryDoor(2), null);
  mockApi({ [key]: () => [402, { detail: "quota" }] });
  await assert.rejects(tryDoor(2), /402 quota/);
  mockApi({ [key]: () => [200, { value: '{"title":"T","story":"S","clue":""}' }] });
  assert.equal((await tryDoor(2))?.title, "T");
});
