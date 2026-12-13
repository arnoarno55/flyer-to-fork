# Flyer to Fork

[Open the app](https://arnaudjoakim.com/flyer-to-fork/)

A browser-based recipe planner for weekly grocery deals. Compare estimated ingredient costs with the cash needed for full packages. Add recipes to one shopping list, combine quantities, exclude pantry stock and check local stores. No sign-in, GPS or uploads. Manual prices, servings and lists use browser storage. The food photography is AI-generated.

## Coverage and calculations

The initial edition includes selected offers for Montréal, New York, London, Paris and Sydney. The data is a dated sample of advertised prices, not a live inventory or worldwide price feed. Store addresses are examples. Each offer links back to its public record. Deals expire at midnight after the printed end date in that market. The app works with personal flyer prices elsewhere. Package estimates are illustrative and editable in CAD, USD, GBP, EUR and AUD. Other currencies require manual prices for all ingredients.

Use linear quantities for food consumed. Round package counts up, except for loose products. Aggregate quantities before rounding the shopping list. Use an identical pack or unit basis for savings. A missing regular price leaves savings unknown. Nutrition is approximate. Cooking references and methodology are in the app.

## Updating offers

Change only offers.json for price refreshes. Check the local flyer or retailer page, pack basis, store, applicable dates, membership requirements and any limits. Use actual sale prices and a documented comparable regular price, or null. Mark third-party benchmarks with benchmark true. Never roll a date forward without new evidence. Use decimal prices, date-only ISO strings and a store source URL, with optional per-offer overrides. Ingredients must match recipes.js. Supported units are g, kg, lb, oz, ml and L. Review the file for personal details and private links before committing.

## Development and release

Serve this directory over HTTP with the original shared Pilot Light assets at /brand/. Run node test.cjs. A main-branch update of approved files triggers GitHub Actions. It tests calculations, renders Chrome previews, publishes only the named static assets using a GitHub OIDC identity and verifies the public bytes. Review on a branch before merging. Revert changed files on main to roll back.

## Refresh flyers

The button reloads current published prices and requests a read-only check for the selected market. The separately installed refresh.php endpoint accepts five market codes and checks only fixed public pages for a subset of items in Montréal, Paris and New York. London and Sydney use published lists only. No user-entered prices or addresses are sent. Results are cached for up to an hour. The matching rules are intentionally strict and may yield no confirmed prices. The app falls back to unexpired published offers and manual entry. This is an on-demand check, not a scheduled data refresh. Changes to PHP require a separate reviewed InMotion installation. No client release may replace server-side code.
