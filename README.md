# vault-escape

> **Threat:** a player skips the puzzle and reads the answer from the next room. **Result:** 403. The door is a real access policy.

**An escape room where the doors are [1Claw](https://1claw.co) policies.** Each room is a secret in a vault. You hold an agent key that can open nothing. Solve a puzzle and the game master grants your agent one more path. Guess wrong five times and every policy you earned is revoked.

![vault-escape demo: solving three puzzles, each one earns a policy](docs/demo.gif)

## How 1Claw is used

| What | File | 1Claw endpoint |
|---|---|---|
| A room is a `note` secret at `rooms/<n>` | `src/master.ts` | `PUT /v1/vaults/:id/secrets/rooms/<n>` |
| A right answer opens one door, for one hour | `src/master.ts` `doors.open` | `POST /v1/vaults/:id/policies` with `expires_at` |
| The alarm | `src/master.ts` `doors.slam` | `GET` and `DELETE /v1/vaults/:id/policies` |
| Trying the handle: 200 or 403 | `src/play.ts` `tryDoor` | `GET /v1/vaults/:id/secrets/rooms/<n>` as the agent |
| The player: pinned to one vault, zero policies at birth | `src/setup.ts` | `POST /v1/agents` with `skip_default_policy` |

It is also a fair tour of deny-by-default: the agent starts with nothing, and you watch least privilege happen one door at a time.

## Play

```bash
npm install
cp .env.example .env        # your human 1ck_ key
npm run master              # terminal 1: first run creates the vault and the agent, then locks the rooms
npm run play                # terminal 2
```

Puzzles are random every game, so reading this repo does not help you. `ESCAPE_SEED=anything` pins them.

The answers never go to the vault or to the player: they stay in the master's memory. The master listens on `127.0.0.1` only. Both processes read the same `.env` on your machine, so this is a game, not a sandbox: to play against someone you do not trust, give them only the agent key.

## Tests

```bash
npm test          # mocked API: 200 seeds are solvable, no skipping rooms, the alarm, a door that jams
npm run smoke     # one live run (shuts every door, so not during a game)
```

Needs Node 22.18+. MIT.
