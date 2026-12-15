// The one live test (ONECLAW_SMOKE=1). About 10 API calls. Run it while no game is on: it shuts every door at the end.
import { test } from "node:test";
import assert from "node:assert/strict";
import { client, env, must } from "../src/lib.ts";
import { tryDoor } from "../src/play.ts";

test("live: a policy on one room opens that room and not the next", { skip: process.env.ONECLAW_SMOKE !== "1" }, async () => {
  const c = client("ONECLAW_API_KEY"), vault = env("ONECLAW_VAULT_ID");
  for (const p of must(await c.access.listGrants(vault), "list").policies) must(await c.access.revoke(vault, p.id), "revoke");
  must(await c.secrets.set(vault, "rooms/1", '{"title":"smoke","story":"","clue":""}', { type: "note" }), "write");
  const grant = must(await c.access.grantAgent(vault, env("ONECLAW_AGENT_ID"), ["read"], { secretPathPattern: "rooms/1" }), "grant");
  assert.equal((await tryDoor(1))?.title, "smoke");
  assert.equal(await tryDoor(2), null);
  must(await c.access.revoke(vault, grant.id), "revoke");
  await assert.rejects(tryDoor(1).then((n) => { if (!n) throw new Error("locked"); }));
});
