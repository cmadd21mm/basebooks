import { $, fileInput, save, note } from "./ui.js";
import {
  address,
  format,
  csv,
  lookup,
  parse,
  restore,
  monthly,
  units,
  categories,
  suspects,
  net,
} from "./core.js";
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
const wallet = () => $("address").value.trim().toLowerCase() || exampleWallet;
function statement(included, pending) {
  const el = $("statement");
  if (pending) {
    el.textContent = "Finish duplicate review first.";
    return;
  }
  try {
    const raw = $("opening").value.trim(),
      close = $("closing").value.trim();
    const periods = monthly(included, raw ? units(raw) : null);
    const lines = periods.map(
      (r) =>
        r.month +
        "   +" +
        format(r.received) +
        "   −" +
        format(r.sent) +
        (r.end === null ? "" : "   Close " + format(r.end)),
    );
    if (close)
      lines.push(
        raw
          ? "Calculated minus expected · " +
              format((periods.at(-1)?.end ?? units(raw)) - units(close))
          : "Enter an opening balance to reconcile.",
      );
    el.textContent = lines.join("\n");
  } catch (e) {
    el.textContent = e.message;
  }
}
function render() {
  const pending = flags.length - decisions.size;
  const included = rows.filter((_, i) => decisions.get(i) !== "Excluded");
  statement(included, pending);
  $("opening").oninput = $("closing").oninput = () =>
    statement(included, pending);
  $("session").disabled = !rows.length;
  $("session").onclick = () => {
    try {
      save(
        JSON.stringify({
          format: "basebooks-1",
          wallet: wallet(),
          csv: csv(rows, wallet()),
          decisions: [...decisions],
        }),
        "basebooks-review.json",
      );
    } catch (e) {
      note(e.message);
    }
  };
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
    const choice = document.createElement("select"),
      label = document.createElement("input");
    choice.setAttribute("aria-label", "Transfer category");
    choice.replaceChildren(...categories.map((v) => new Option(v, v)));
    choice.value = r.category || categories[0];
    choice.onchange = () => (r.category = choice.value);
    label.value = r.label || "";
    label.placeholder = "Label";
    label.maxLength = 80;
    label.setAttribute("aria-label", "Transfer label");
    label.oninput = () => (r.label = label.value);
    tr.insertCell().append(choice, label);
  }
  $("info").textContent =
    shown.length +
    " matching transfers · " +
    rows.length +
    " loaded. First 500 displayed. CSV includes all matches. Amounts are unsigned. Self transfers are excluded from net.";
  $("save").disabled = !shown.length || pending > 0;
  $("save").onclick = () => {
    try {
      save(csv(shown, wallet()), "base-usdc.csv");
    } catch (e) {
      note(e.message);
    }
  };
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
  $("opening").value = $("closing").value = "";
  note("");
  show([], "Waiting for data");
}
$("address").oninput = reset;
$("open").onclick = () => $("file").click();
fileInput(async (files) => {
  if (!files.length) return;
  const id = ++revision,
    w = address($("address").value.trim());
  if (files.reduce((n, f) => n + f.size, 0) > 25 * 1024 ** 2)
    throw Error("Choose up to 25 MB total.");
  const texts = await Promise.all(files.map((f) => f.text()));
  if (id !== revision) return;
  const session =
    files.length === 1 && texts[0].trim().startsWith("{")
      ? restore(JSON.parse(texts[0]), w)
      : null;
  const data = session ? session.rows : texts.flatMap((t) => parse(t, w));
  reset();
  show(
    data,
    (session ? "Restored review" : "Imported " + files.length + " file(s)") +
      " · " +
      short(w),
  );
  if (session) {
    decisions = session.decisions;
    render();
  }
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
