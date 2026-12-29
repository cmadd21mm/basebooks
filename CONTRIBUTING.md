# Working on basebooks

Keep all transfer arithmetic in integer micro-units.

## Reproducing a bug

Include a fictional wallet, minimal CSV and hand-calculated expected net. Include your browser and operating system, steps to reproduce, expected result and actual result. Use synthetic data. Remove identifiers, credentials and private paths from reports.

## Before opening a pull request

Use Node.js 24 or newer. Run npm ci, npm test and npm run build, then open the built HTML locally and check keyboard navigation and a narrow viewport. Add a small regression test alongside the fix and document any format changes.
