import { $, fileInput, save, note } from "./ui.js";
import { address, format, csv, lookup, parse, suspects, net } from "./core.js";
import sample from "./example.csv";
let rows = [],
  revision = 0;
const short = (v) => v.slice(0, 8) + "…" + v.slice(-6);
let flags = [],
  decisions = new Map(),
  cursor = 0;
function decide(value) {
  decisions.set(flags[cursor][0], value);
  const next = flags.findIndex(([i]) => !decisions.has(i));
  if (next >= 0) cursor = next;
  render();
}
$("keep").onclick = () => decide("Kept");
$("exclude").onclick = () => decide("Excluded");
$("back").onclick = () => {
  cursor = (cursor + flags.length - 1) % flags.length;
  render();
};
$("forward").onclick = () => {
  cursor = (cursor + 1) % flags.length;
  render();
};
function render() {
  const pending = flags.length - decisions.size;
  const included = rows.filter((_, i) => decisions.get(i) !== "Excluded");
  $("review").hidden = !flags.length;
  if (flags.length) {
    const [i, { peer, reason }] = flags[cursor];
    const detail = (k) => {
      const r = rows[k];
      return (
        "Entry " +
        (k + 1) +
        " · " +
        r.date +
        " · " +
        r.kind +
        " " +
        format(r.value) +
        " · log " +
        (r.logIndex || "unknown") +
        " · " +
        r.other
      );
    };
    $("balance").textContent =
      "All transfers · Raw net " +
      format(net(rows)) +
      " · " +
      flags.length +
      " flagged · " +
      pending +
      " pending · " +
      (pending ? "Provisional" : "Reviewed") +
      " net " +
      format(net(included)) +
      " USDC";
    $("pair").textContent = [
      cursor +
        1 +
        " / " +
        flags.length +
        " · " +
        reason +
        " · " +
        (decisions.get(i) || "Review before exporting"),
      rows[i].hash,
      "Compare — " + detail(peer),
      "Flagged — " + detail(i),
    ].join("\n");
  }

  const from = $("start").value,
    to = $("end").value,
    type = $("kind").value,
    query = $("search").value.toLowerCase();
  $("end").min = from;
  if (from && to && from > to) {
    $("rows").replaceChildren();
    $("totals").replaceChildren();
    $("save").disabled = true;
    $("info").textContent = "The end date must be on or after the start date.";
    return;
  }
  let shown = included.filter(
    (r) =>
      (!from || r.date.slice(0, 10) >= from) &&
      (!to || r.date.slice(0, 10) <= to) &&
      (type === "All" || r.kind === type) &&
      (r.other.includes(query) || r.hash.toLowerCase().includes(query)),
  );
  $("rows").replaceChildren();
  $("totals").replaceChildren();
  const sum = (k) =>
    shown.reduce((n, r) => (r.kind === k ? n + r.value : n), 0n);
  const received = sum("Received"),
    sent = sum("Sent");
  for (let [label, value] of [
    ["Received", received],
    ["Sent", sent],
    ["Net USDC", received - sent],
  ]) {
    const card = document.createElement("div");
    card.innerHTML =
      "<small>" +
      label +
      "</small><div class='big'>" +
      format(value) +
      "</div>";
    $("totals").append(card);
  }
  for (const r of shown.slice(0, 500)) {
    const tr = $("rows").insertRow();
    tr.dataset.flow = r.kind;
    for (const v of [
      r.date.slice(0, 19).replace("T", " "),
      r.kind,
      r.other,
      format(r.value),
      r.hash,
    ]) {
      const td = tr.insertCell();
      td.textContent = v.startsWith("0x") ? short(v) : v;
      td.title = v;
      if (/^0x/i.test(v)) {
        const details = document.createElement("details"),
          summary = document.createElement("summary"),
          full = document.createElement("div");
        summary.textContent = short(v);
        full.textContent =
          v + (v === r.hash && r.logIndex !== "" ? " · log " + r.logIndex : "");
        details.append(summary, full);
        td.replaceChildren(details);
      }
    }
  }
  $("info").textContent =
    shown.length +
    " matching transfers · " +
    rows.length +
    " loaded. First 500 displayed. CSV includes all matches. Amounts are unsigned. Self transfers are excluded from net.";
  $("save").disabled = !shown.length || pending > 0;
  $("save").onclick = () => save(csv(shown), "base-usdc.csv");
}
function show(data, label) {
  decisions.clear();
  cursor = 0;
  rows = data.sort((a, b) => b.date.localeCompare(a.date));
  flags = [...suspects(rows)];
  $("source").textContent = label;
  render();
}
function reset() {
  revision++;
  note("");
  show([], "Waiting for data");
}
$("address").oninput = reset;
$("open").onclick = () => $("file").click();
fileInput(async (file) => {
  reset();
  if (file.size > 25 * 1024 ** 2) throw Error("Choose a file under 25 MB.");
  const id = revision,
    w = address($("address").value.trim());
  const text = await file.text();
  if (id === revision) show(parse(text, w), "Imported · " + short(w));
});
$("fetch").onclick = async () => {
  reset();
  const id = revision;
  try {
    const w = address($("address").value.trim());
    note("Fetching transfers…");
    const data = await lookup(w);
    if (id === revision) {
      note("");
      show(data, "Blockscout · " + short(w));
    }
  } catch (e) {
    if (id === revision)
      note(
        e.message.startsWith("Enter")
          ? e.message
          : "Lookup unavailable or incomplete. Import a BaseScan ERC-20 CSV instead.",
      );
  }
};
for (const id of ["start", "end", "kind", "search"]) $(id).oninput = render;
const exampleWallet = "0x" + "a".repeat(40);
$("sample").onclick = () => save(sample, "example.csv");
show(parse(sample, exampleWallet), "Example ledger · Fictional data");
