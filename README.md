# BaseBooks

**Reconcile USDC transfers on Base.** Import a BaseScan export, filter by direction or date and save a clean CSV with exact six-decimal amounts.

[**Try BaseBooks in your browser →**](https://cmadd21mm.github.io/basebooks/) · [All tools](https://cmadd21mm.github.io/)

[Download the standalone HTML](https://github.com/cmadd21mm/basebooks/releases/latest/download/BaseBooks.html) for offline use.

![BaseBooks walkthrough with sample data](demo.gif)

**Try this** — Filter the fictional ledger to Sent. Import your own ERC-20 CSV for an offline review. Only the optional live lookup sends your address to Blockscout.

[View a still screenshot](preview.png)

## Reconcile a wallet

Enter a public Base wallet address. Use **Import CSV** with a BaseScan ERC-20 transfer export, or **Look up address** to query [Base Blockscout](https://base.blockscout.com/). CSV files stay on the device. Live requests disclose the address to the explorer and can be blocked by browser policy, rate limits or an explorer challenge. A failed or incomplete lookup clears the ledger.

Try [example.csv](example.csv) with `0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa`. The sample shows an incoming 12.500000 USDC transfer and an outgoing 2.250000 USDC transfer for a net 10.250000 USDC.

Filter by UTC dates, direction or counterparty before exporting. Each row has a UTC timestamp, direction, counterparty, unsigned amount and transaction hash. Sent amounts reduce net, and self transfers have no net effect. Only the first 500 matches display. The export includes every match.

### Coverage

Only [native Base USDC](https://developers.circle.com/stablecoins/usdc-contract-addresses) at `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913` counts. Six decimal places are preserved with integer arithmetic. Confirm that your source is for Base. CSV imports expect one row per transfer and retain duplicates. Live lookup deduplicates transaction hash plus log index and stops with an error after 20 pages if more remain.

This is a transfer ledger. It excludes gas, bridged USDbC, swaps' other assets, cost basis and tax classification. Check indexed transfers against receipts for important records. No wallet connection, signature or private key is needed.

## Build from source

Use Node.js 24 or later and npm.

```sh
git clone https://github.com/cmadd21mm/basebooks.git
cd basebooks
npm ci
npm test
npm run build
```

Open `dist/BaseBooks.html`. The root `index.html` is the build template. All runtime code and styles are included in the generated file.

## Related tools

[AntScope](https://github.com/cmadd21mm/antscope) · [Redact](https://github.com/cmadd21mm/redact)

If BaseBooks helped you, consider starring this repository so others can find it.

## Contributing

Bug reports are welcome. Include the browser and version, steps to reproduce and a small synthetic example. Keep credentials and personal data out of issues. Include a regression test with behavior changes.

[MIT license](LICENSE)
