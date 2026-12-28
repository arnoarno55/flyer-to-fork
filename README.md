# Flyer to Fork

## French serving links

Install the exact contents of `routing/french-recipes.conf` as `/fr/flyer-to-fork/recettes/.htaccess` before releasing the script. This folder uses the nine French recipe documents already on the host. The main workflow publishes the six app assets only. Keep the legacy routing in place for bookmarks.

Run `node routing/check-links.cjs` and `node test.cjs`. In both grocery guides choose 1, 4, 10 and 12 servings, open and reload the recipe, then switch languages. Verify the title, amount and city. A 13th serving and an unknown recipe should return 404.

The tool routes share the English entry document. Check that opening and reloading `/flyer-to-fork/outils/shopping-list/paris/portions-10/` shows the French list for Paris and 10 servings. Repeat in English at `/flyer-to-fork/tools/shopping-list/paris/serves-10/`. To undo just the language fix, restore the preceding index.html from e44ee1a and rerun the checks.

To recover, restore app.js and the navigation template from 2f197a7 through the main workflow. Keep the compatible French rules for existing links. If the rule itself failed, move only this new file outside the public folder after verifying its contents, and recheck the two default recipes, the old serving links and genuine 404s. Removing these rules restores the prior failure for non-default French guide links.

[Open the app](https://arnaudjoakim.com/flyer-to-fork/)

A browser-based recipe planner for weekly grocery deals. Compare estimated ingredient costs with the cash needed for full packages. Add recipes to one shopping list, combine quantities, exclude pantry stock and check local stores. No sign-in or uploads required. Device location is optional. Manual prices, servings and lists use browser storage. The food photography is AI-generated.

## Coverage and calculations

The initial edition includes selected offers for Montréal, New York, London, Paris and Sydney. The data is a dated sample of advertised prices, not a live inventory or worldwide price feed. Store addresses are examples. Each offer links back to its public record. Deals expire at midnight after the printed end date in that market. The app works with personal flyer prices elsewhere. Package estimates are illustrative and editable in CAD, USD, GBP, EUR and AUD. Other currencies require manual prices for all ingredients.

Use linear quantities for food consumed. Round package counts up, except for loose products. Aggregate quantities before rounding the shopping list. Use an identical pack or unit basis for savings. A missing regular price leaves savings unknown. Nutrition is approximate. Cooking references and methodology are in the app.

## Updating offers

Change only offers.json for price refreshes. Check the local flyer or retailer page, pack basis, store, applicable dates, membership requirements and any limits. Use actual sale prices and a documented comparable regular price, or null. Mark third-party benchmarks with benchmark true. Never roll a date forward without new evidence. Use decimal prices, date-only ISO strings and a store source URL, with optional per-offer overrides. Ingredients must match recipes.js. Supported units are g, kg, lb, oz, ml and L. Review the file for personal details and private links before committing.

## Development and release

Serve this directory over HTTP with the original shared Pilot Light assets at /brand/. Run node test.cjs. A main-branch update of approved files triggers GitHub Actions. It tests calculations, renders Chrome previews, publishes only the named static assets using a GitHub OIDC identity and verifies the public bytes. Review on a branch before merging. Revert changed files on main to roll back.

## Refresh flyers

The button reloads current published prices and requests a read-only check for the selected market. The separately installed refresh.php endpoint accepts five market codes and checks only fixed public pages for a subset of items in Montréal, Paris and New York. London and Sydney use published lists only. No user-entered prices or addresses are sent. Results are cached for up to an hour. The matching rules are intentionally strict and may yield no confirmed prices. The app falls back to unexpired published offers and manual entry. This is an on-demand check, not a scheduled data refresh. Changes to PHP require a separate reviewed InMotion installation. No client release may replace server-side code.

## Stores and weekly flyers

The store finder and the pricing engine have different coverage. Each market in offers.json has independent flyer links, a branch directory and dated items. Montréal covers a regional set of chains. Other cities have selected locations only. A directory entry has no effect on prices. Links lead to the latest page from the provider, which can roll over, require a postal code or lag behind the retailer. The comparison view normalizes prices to 100 g or 100 ml. Prices without enough information for a reliable package comparison should stay out of the feed.

- Montréal branch locations are adapted from [Ville de Montréal, Établissements alimentaires](https://donnees.montreal.ca/dataset/etablissements-alimentaires), December 7, 2026, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Retain open retail establishments with coordinates, normalize chain names, remove concessions and duplicates, and verify addresses. Exclude missing or suspect coordinates.
- Selected Montréal postal prefixes and centre points are adapted from the Canadian [GeoNames postal file](https://www.geonames.org/export/zip/) under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). A prefix locates an approximate area, never a household. Device location requires an explicit tap. The point and the prefix are held only in memory and can be cleared. Directions send the store destination to Maps when the link is opened.
- [Circulaires Québec](https://www.circulairesquebec.com/magasins?lang=en) supplies linked Québec flyer pages. Other markets link to retailers or local flyer directories. Prices cite their own sources. Offers in Québec apply at the chain level with participating branches subject to confirmation. The closest listed branch is an address suggestion. The directory does not verify stock or hours.
- For missing prices, paste simple English or French flyer lines into the review screen. Enter the expiry date, verify units and select correct matches. Personal deals apply to that browser only. Do not import conditional prices as unconditional deals.
- Serving costs use the lowest eligible cost for the amount used. Lowest checkout and the combined list compare pack costs after summing quantities. A result labelled known savings totals comparable items only. One-store comparisons use common estimates for products without a listed price, so the totals are indicative. Home delivery, transport and time are excluded.
- Preview changes on a branch named with the preview- prefix. The preview job has read-only access, runs tests and renders the screens without deploying. Promote reviewed changes to main. Never publish the raw establishment directory or location searches.

## 2026-12-27 · Bilingual URLs

English pages use the original root paths. French equivalents use /fr/ with self-canonical URLs and reciprocal language links. Keep both versions in sync. The registered release file list is unchanged. Routing and separately hosted translations are maintained at domain level.

For recovery, compare against e4bd649631a947110d7f8a00430b57201bf809da before reverting the migration commit. Coordinate the domain routing and sitemap rollback with the page restoration. Keep the new destinations available for cached redirects. Verify both direct loads, language switches, local links, metadata and the main interaction over HTTPS.

## Public feature pages · 2026-12-28

Linked the task pages from both app entry pages.

- [/flyer-to-fork/nearby-grocery-stores/](https://arnaudjoakim.com/flyer-to-fork/nearby-grocery-stores/)
- [/fr/flyer-to-fork/epiceries-a-proximite/](https://arnaudjoakim.com/fr/flyer-to-fork/epiceries-a-proximite/)
- [/flyer-to-fork/weekly-grocery-flyers/](https://arnaudjoakim.com/flyer-to-fork/weekly-grocery-flyers/)
- [/fr/flyer-to-fork/circulaires-epicerie/](https://arnaudjoakim.com/fr/flyer-to-fork/circulaires-epicerie/)
- [/flyer-to-fork/compare-grocery-prices/](https://arnaudjoakim.com/flyer-to-fork/compare-grocery-prices/)
- [/fr/flyer-to-fork/comparateur-prix-epicerie/](https://arnaudjoakim.com/fr/flyer-to-fork/comparateur-prix-epicerie/)
- [/flyer-to-fork/import-grocery-flyer-deals/](https://arnaudjoakim.com/flyer-to-fork/import-grocery-flyer-deals/)
- [/fr/flyer-to-fork/importer-rabais-circulaires/](https://arnaudjoakim.com/fr/flyer-to-fork/importer-rabais-circulaires/)

The feature-pages folder mirrors the site root. Release only these static files through the separate site procedure before publishing the entry links. The existing app workflow keeps its fixed payload. Verify the French entry separately. Test the direct feature, language switch, reload, Back and Forward, analytics opt-out and both sitemap links. Keep feature-tools.js aligned with the app’s store and flyer logic. Check a postal prefix, price inputs, import preview and all serving links.

Recovery from c843fdf. Revert the feature commit on a clean branch and run the same release checks. Restore the previous navigation and sitemap before retiring any new pages. Restore only affected files from the verified backup. Check the original English and French entry points, then repeat the primary action and compare live files to the previous revision.
