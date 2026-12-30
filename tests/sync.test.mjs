import assert from "node:assert/strict";
import { test } from "node:test";
import { act, addPlayer, alive, expire, newRoom, viewFor } from "../lib/game.mjs";
import { merge, pack } from "../public/sync.js";

test("mandar só o que mudou reconstrói sempre o mesmo estado, gastando bem menos", () => {
  const room = newRoom("ABCD", 0), ids = ["a", "b", "c", "d"], ctx = { isOnline: () => true, canSkip: false, now: 1 };
  const sent = ids.map(() => new Map()), got = ids.map(() => undefined);
  let small = 0, full = 0;
  const sync = () => {
    room.players.forEach((p) => {
      const i = ids.indexOf(p.id), view = JSON.parse(JSON.stringify(viewFor(room, p.id, ctx)));
      const wire = JSON.stringify(pack(sent[i], view));
      small += wire.length; full += JSON.stringify(view).length;
      got[i] = merge(got[i], JSON.parse(wire));
      assert.deepEqual(got[i], view);
    });
  };
  for (let i = 0; i < 4; i++) { ids[i] = addPlayer(room, `token-${i}-abcdefgh`, `P${i}`).id; sync(); }
  for (let game = 0; game < 2; game++) {
    act(room, ids[0], "start", {}, ctx); sync();
    while (room.phase === "pick") { expire(room, { now: 1e9 }); room.due &&= 1; sync(); }
    while (room.phase === "play") {
      const id = room.players[room.turn].id, view = viewFor(room, id, ctx);
      if (["check", "vote"].includes(room.step)) { expire(room, { now: 1e15 }); room.due &&= 1e12; }
      else if (room.step === "final") {
        const p = room.players.find(alive);
        act(room, p.id, "declare", { nums: game ? p.tiles : [1, 2, 3, 4, 5] }, ctx);
      } else if (room.step === "reveal") act(room, id, "reveal", { color: view.supply.findIndex(Boolean) }, ctx);
      else act(room, id, "ask", { n: room.table[0], kind: room.log.length % 3 ? "pos" : "cmp", slot: 0 }, ctx);
      sync();
    }
    for (const id of ids) { act(room, id, "again", {}, ctx); sync(); }
  }
  assert.ok(small < full / 3, `${small} de ${full}`);
});
