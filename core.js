import Papa from "papaparse";
export const token = "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913";
export function address(value) {
  if (!/^0x[\da-f]{40}$/i.test(value))
    throw Error("Enter a public 0x address with 40 hex digits.");
  return value.toLowerCase();
}
export function units(raw) {
  const text = String(raw).trim();
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,6}0*)?$/.test(text))
    throw Error("Invalid USDC quantity. Check decimal precision.");
  const [a, b = ""] = text.replaceAll(",", "").split(".");
  return BigInt(a) * 1000000n + BigInt(b.padEnd(6, "0").slice(0, 6));
}
export function format(n) {
  const digits = (n < 0n ? -n : n).toString().padStart(7, "0");
  return (n < 0n ? "-" : "") + digits.slice(0, -6) + "." + digits.slice(-6);
}
export function entry(wallet, from, to, hash, date, value, log = "") {
  log = String(log).trim();
  if (log && !/^(?:[0-9]+|0x[0-9a-f]+)$/i.test(log))
    throw Error("Invalid log index");
  const logIndex = log ? BigInt(log).toString() : "";
  from = address(from);
  to = address(to);
  if (!/^0x[\da-f]{64}$/i.test(hash) || !Number.isFinite(+date) || value < 0n)
    throw Error(
      "Invalid transfer data. Check the transaction, timestamp and amount.",
    );
  if (from !== wallet && to !== wallet)
    throw Error("The export includes a different wallet.");
  const kind = from === to ? "Self" : from === wallet ? "Sent" : "Received";
  return {
    date: date.toISOString(),
    kind,
    other: from === wallet ? to : from,
    value,
    hash,
    logIndex,
  };
}
function timestamp(row) {
  const seconds = row.unixtimestamp?.trim();
  if (seconds) {
    if (!/^\d+$/.test(seconds))
      throw Error("Expected a Unix timestamp in seconds.");
    return new Date(Number(seconds) * 1000);
  }
  const value = row.datetimeutc?.trim().replace(" ", "T").replace(/Z$/, "");
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?$/.test(value ?? ""))
    throw Error("Missing or invalid UTC time.");
  const date = new Date(value + "Z");
  if (
    !Number.isFinite(+date) ||
    date.toISOString().slice(0, 19) !== value.slice(0, 19)
  )
    throw Error("Invalid UTC date.");
  return date;
}
export function parse(csv, wallet) {
  const { data, errors, meta } = Papa.parse(csv, {
    header: true,
    skipEmptyLines: "greedy",
    delimiter: ",",
    transformHeader: (h) =>
      h
        .trim()
        .toLowerCase()
        .replace(/[^a-z]/g, ""),
  });
  if (
    errors.length ||
    !meta.fields?.some((h) =>
      ["contractaddress", "tokencontractaddress"].includes(h),
    )
  )
    throw Error(
      "Choose a BaseScan token transfer CSV with a contract address column.",
    );
  return data
    .filter(
      (r) =>
        (r.contractaddress || r.tokencontractaddress)?.toLowerCase() === token,
    )
    .map((r) =>
      entry(
        wallet,
        r.from,
        r.to,
        r.transactionhash || r.txhash || r.hash,
        timestamp(r),
        units(r.tokenvalue ?? r.quantity ?? r.value),
        r.logindex || r.eventindex,
      ),
    );
}
export function csv(rows) {
  return [
    "utc,direction,counterparty,amount_usdc,transaction_hash,log_index",
    ...rows.map((r) =>
      [r.date, r.kind, r.other, format(r.value), r.hash, r.logIndex].join(","),
    ),
  ].join("\r\n");
}
export async function lookup(wallet, request = fetch) {
  let cursor = {},
    result = [],
    seen = new Set();
  for (let i = 0; i < 20; i++) {
    const url = new URL(
      "https://base.blockscout.com/api/v2/addresses/" +
        address(wallet) +
        "/token-transfers",
    );
    url.search = new URLSearchParams({ ...cursor, token, type: "ERC-20" });
    const res = await request(url, {
      credentials: "omit",
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw Error("Lookup failed");
    const page = await res.json();
    for (const t of page.items) {
      if ((t.token?.address_hash ?? t.token?.address)?.toLowerCase() !== token)
        throw Error("Unexpected token");
      if (!Number.isInteger(t.log_index) || !/^\d+$/.test(t.total?.value))
        throw Error("Incomplete transfer");
      const id = t.transaction_hash + "-" + t.log_index;
      if (!seen.has(id))
        result.push(
          entry(
            wallet,
            t.from.hash,
            t.to.hash,
            t.transaction_hash,
            new Date(t.timestamp),
            BigInt(t.total.value),
            t.log_index,
          ),
        );
      seen.add(id);
    }
    cursor = page.next_page_params;
    if (!cursor) return result;
  }
  throw Error("Page limit reached");
}

export function suspects(rows) {
  const logs = new Map(),
    fingerprints = new Map(),
    flags = new Map();
  for (const [i, r] of rows.entries()) {
    const hash = r.hash.toLowerCase();
    if (r.logIndex !== "") {
      const key = hash + "/" + r.logIndex;
      if (logs.has(key))
        flags.set(i, { peer: logs.get(key), reason: "Repeated log index" });
      else logs.set(key, i);
    }
    const key = [hash, r.date, r.kind, r.other, r.value].join("/");
    if (!fingerprints.has(key)) fingerprints.set(key, []);
    fingerprints.get(key).push(i);
  }
  for (const group of fingerprints.values()) {
    const anchor = group.find((i) => rows[i].logIndex !== "") ?? group[0];
    for (const i of group)
      if (i !== anchor && rows[i].logIndex === "")
        flags.set(i, {
          peer: anchor,
          reason: "Same transfer details without log index",
        });
  }
  return flags;
}
export function net(rows) {
  return rows.reduce(
    (n, r) =>
      r.kind === "Self" ? n : n + (r.kind === "Sent" ? -r.value : r.value),
    0n,
  );
}
