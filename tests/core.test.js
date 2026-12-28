import test from "node:test";
import assert from "node:assert/strict";
import { parse, token, units, format, lookup } from "../core.js";
const a = "0x" + "a".repeat(40),
  b = "0x" + "b".repeat(40),
  hash = "0x" + "1".repeat(64);
test("exact micro units", () =>
  assert.equal(format(units("12,345,678,901.120034")), "12345678901.120034"));
test("rejects excess precision", () => assert.throws(() => units("0.0000001")));
test("imports native token only", () => {
  const csv =
    "Transaction Hash,UnixTimestamp,From,To,TokenValue,ContractAddress\n" +
    [token, b]
      .map((t) => [hash, 1780000000, a, b, '\"1,002.5\"', t].join(","))
      .join("\n");
  const result = parse(csv, a);
  assert.equal(result.length, 1);
  assert.equal(result[0].kind, "Sent");
  assert.equal(result[0].value, 1002500000n);
});
test("paginates and removes repeated log events", async () => {
  let i = 0;
  const rows = await lookup(a, async () => ({
    ok: true,
    json: async () => ({
      items: [
        {
          token: { address_hash: token },
          log_index: 1,
          from: { hash: a },
          to: { hash: a },
          transaction_hash: hash,
          timestamp: "2026-10-01",
          total: { value: "50" },
        },
      ],
      next_page_params: i++ ? null : { index: 1 },
    }),
  }));
  assert.equal(rows.length, 1);
  assert.equal(rows[0].kind, "Self");
});
