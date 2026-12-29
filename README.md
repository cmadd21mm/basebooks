# BaseBooks

Reconcile native USDC sent and received by one wallet on Base. [Open the ledger](https://cmadd21mm.github.io/basebooks/) or [download the offline version](https://github.com/cmadd21mm/basebooks/releases/latest/download/BaseBooks.html). You only need a public address and a BaseScan ERC-20 CSV.

## Check the arithmetic

The starting ledger reads [example.csv](example.csv) for `0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa`. You can download the same file with **Example CSV**.

| Direction | Amount | Effect on net |
| --- | ---: | ---: |
| Received | 12.500000 | +12.500000 |
| Sent | 2.250000 | −2.250000 |
| **Net USDC** | | **10.250000** |

Filter by transaction hash, counterparty, UTC date or direction. Totals and the export follow the filter. Self transfers contribute zero to net. Exported amounts are unsigned, so use the direction column when summing. The table shows up to 500 rows. The CSV contains all matches.

![BaseBooks wallet controls and native USDC statement](preview.png)

## Import boundaries

Enter a public Base wallet address. Use **Import CSV** with a BaseScan ERC-20 transfer export, or **Look up address** to query [Base Blockscout](https://base.blockscout.com/). CSV files stay on the device. Live requests disclose the address to the explorer and can be blocked by browser policy, rate limits or an explorer challenge. A failed or incomplete lookup clears the ledger.

Only [native Base USDC](https://developers.circle.com/stablecoins/usdc-contract-addresses) at `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913` counts. Six decimal places are preserved with integer arithmetic. Confirm that your source is for Base. CSV imports keep every row pending review. A repeated transaction hash and log index (decimal or hex) flags the later event. Where an index is missing, identical time, hash, direction, counterparty and amount trigger a possible duplicate. These checks cannot identify every overlap. Different known log indices remain separate.

Try [overlap.csv](overlap.csv) with the example wallet. Raw net is 20.500000. Exclude the second credit at log 2 to confirm 8.000000. Both 2.25 debits count because they have distinct log indices. The review covers the entire import before filters. Resolve each flag to unlock export. You can revisit decisions until the next import. Expand a hash to copy it.

Live lookup deduplicates transaction hash plus log index and stops with an error after 20 pages if more remain.

This is a transfer ledger. It excludes gas, bridged USDbC, swaps' other assets, cost basis and tax classification. Check indexed transfers against receipts for important records. No wallet connection, signature or private key is needed.

## Local build

With Node.js 24+ in the cloned repository, run `npm ci`, `npm test` and `npm run build`. Open `dist/BaseBooks.html`. The root `index.html` is a template.
