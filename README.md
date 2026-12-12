# Stockroom

Stockroom is a prototype for searching Tokyo camera shop stock. **Business owners → Sunny Camera** opens the seller workspace. The seller can upload an Excel workbook or CSV to update the dashboard’s stock and sales charts. Sales come from the Sold column in the latest movement import for each film.

## Run locally

Use Node 22.13 or newer. Run `npm ci` to install dependencies, then run `npm run dev` and open `http://localhost:4173`. The preview stores confirmed counts in an ignored local SQLite database.

For AI-assisted Excel imports, create an API key in [Nebius Token Factory](https://tokenfactory.nebius.com/) and set `NEBIUS_API_KEY` in the ignored `.env` file. Restart the preview after setting the key. `NEBIUS_VISION_MODEL` optionally overrides `nvidia/Nemotron-3.5-Super-VL`. Stockroom sends tab names and film titles to Nebius for suggestions and calculates quantities from the spreadsheet. **Apply stock update** writes reviewed counts to the catalog and history.

## Hosted preview

Run `npm run build` to produce the Sites Worker. The private hosted Site uses D1 for shared confirmed counts. Apply the migrations under `drizzle/` and bind the database as `DB`. Set `NEBIUS_API_KEY` as a server-side Site secret. Keep the hosted preview owner-only. The demo role picker previews the experience, while the hosting access controls protect the authenticated endpoints.

## Neo4j product matching

Create a [Neo4j AuraDB instance](https://console.neo4j.io/) and put its `NEO4J_URI`, `NEO4J_USERNAME`, and `NEO4J_PASSWORD` in the ignored `.env` file. Add `NEO4J_DATABASE` if the database name differs from `neo4j`. Run `npm run neo4j:seed` to import the demo graph and verify both Portra formats. Set the same connection settings as Site secrets and redeploy for the hosted preview.

Search uses `Shop → Listing → Product` links from the graph to group shops under canonical film records. The 135 and 35mm aliases resolve to one variant, while 120 has a separate product ID. Confirmed quantities and their history still live in D1. When Neo4j is unavailable, Stockroom can search the built-in demo catalog.
