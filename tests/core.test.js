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

import { readFileSync } from "node:fs";
const example = readFileSync(
  new URL("../example.csv", import.meta.url),
  "utf8",
);
test("the example reconciles to 10.250000 USDC", () => {
  const [credit, debit] = parse(example, a);
  assert.equal(credit.kind, "Received");
  assert.equal(debit.kind, "Sent");
  assert.equal(format(credit.value - debit.value), "10.250000");
});
test("does not silently roll a bad date into March", () => {
  const csv = example
    .replace("UnixTimestamp", "DateTime (UTC)")
    .replaceAll(/17800000\d\d/g, "2026-02-30 10:45:00");
  assert.throws(() => parse(csv, a), /Invalid UTC/);
  assert.equal(
    parse(csv.replaceAll("02-30", "02-28"), a)[0].date,
    "2026-02-28T10:45:00.000Z",
  );
});

import { suspects, net, csv } from "../core.js";
test("overlap with separate legitimate log and mixed index formats", () => {
  const rows = parse(
    readFileSync(new URL("../overlap.csv", import.meta.url), "utf8"),
    a,
  );
  assert.deepEqual([...suspects(rows).keys()], [2]);
  assert.equal(format(net(rows)), "20.500000");
  assert.equal(format(net(rows.filter((_, i) => i !== 2))), "8.000000");
  assert.ok(csv(rows).includes("log_index"));
});
test("ambiguous repeated credit is kept until reviewed", () => {
  const rows = parse(example.trim() + "\n" + example.split("\n")[1], a);
  assert.equal(format(net(rows)), "22.750000");
  assert.equal(suspects(rows).get(2).peer, 0);
  rows[2].logIndex = "0";
  assert.equal(suspects(rows).get(0).peer, 2);
  assert.throws(() =>
    parse(
      example
        .replace("ContractAddress", "LogIndex,ContractAddress")
        .replaceAll(/,0x833/g, ",bad,0x833"),
      a,
    ),
  );
});

import { monthly, restore } from "../core.js";
test("legacy ledger, annotated round trip and month reconciliation", () => {
  const rows = parse(example, a);
  rows[0].label = "Work, January";
  rows[0].category = "Income";
  const restored = parse(csv(rows, a), a);
  assert.equal(restored[0].label, rows[0].label);
  assert.equal(monthly(restored, units("100"))[0].end, units("110.25"));
  assert.throws(() => parse(csv(rows, a), b));
  assert.equal(
    net(
      parse(
        csv(rows, a)
          .split("\r\n")
          .map((s) => s.split(",").slice(0, 6).join(","))
          .join("\n"),
        a,
      ),
    ),
    net(rows),
  );
  rows[0].label = "=bad";
  assert.throws(() => csv(rows, a));
});
test("session validates decisions and wallet", () => {
  const rows = parse(example, a).reverse();
  rows.push(rows[1]);
  const session = {
    wallet: a,
    decisions: [[2, "Excluded"]],
    csv: csv(rows, a),
    format: "basebooks-1",
  };
  assert.equal(restore(session, a).decisions.get(2), "Excluded");
  assert.throws(() => restore(session, b));
  session.decisions = [[0, "Excluded"]];
  assert.throws(() => restore(session, a));
});
