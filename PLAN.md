# Stockroom: Photo-based stock tracking for small Japanese shops

Hackathon plan. Constraints: **under 8 hours, solo or pair**, mobile web app, must use **Nebius** and/or **Neo4j**.

## 1. Pitch (one sentence)

A shop owner photographs their shelves; a Nebius-hosted vision model turns the photo into a stock list in Japanese; customers open a public link to see what's in stock before they visit.

## 2. Users and what each one does

| User | Device | Does |
|---|---|---|
| Owner (店主) | Phone browser | Scans shelves to create products, rescans to update counts, adjusts counts, sets low-stock levels |
| Customer (お客様) | Phone browser, via QR code or link | Searches the shop's products and sees 在庫あり / 残りわずか / 在庫切れ |

Customers see **status, not exact counts**. Reasons: owners may not want to publish numbers, and photo counts are estimates.

## 3. Scope

**In (must ship)**
1. **Shelf scan → product list.** Photo → vision model → editable list (name in Japanese, count, confidence) → owner confirms → saved.
2. **Rescan → count update.** New photo + existing product names sent to the model → it returns matches and new counts → owner sees the diff (before → after) → confirms.
3. **Inventory screen.** List with +/− buttons and a low-stock level for each product; low items are highlighted.
4. **Public customer page** `/s/[shopId]`: search box + status badges. Includes a QR code the owner can print.

**Stretch (only if ahead of schedule)**
- Delivery-slip (納品書) photo → line items → stock added. Reuses the same vision pipeline with a different prompt.
- Multi-shop search for customers ("which nearby shop has X") — this is where Neo4j earns its place.
- LINE notification for low stock.

**Out**
- Login and accounts (demo uses one hard-coded shop + a secret owner URL).
- POS integration and tracking sales. Stock leaves only through rescans or the − button.
- Barcode scanning.

## 4. Architecture

```
Phone browser (Next.js app, deployed on Vercel)
   │  photo (resized to ~1024px client-side to cut latency and upload size)
   ▼
Next.js API route  ──►  Nebius Token Factory (OpenAI-compatible, vision model)
   │                        returns JSON: products + counts + confidence
   ▼
Neo4j AuraDB Free (hosted)  ◄── owner & customer pages read/write here
```

- **Vision: Nebius Token Factory.** OpenAI-compatible API, so use the `openai` npm SDK with `baseURL` set to Nebius. Images can be sent as base64 data URLs.
  - Docs show base URLs `https://api.studio.nebius.com/v1/` (older) and `https://api.tokenfactory.nebius.com/v1/` (newer). **Check which one your key works with.**
  - Candidate models seen in Nebius material: Qwen2.5-VL-72B-Instruct, NVIDIA Nemotron Nano 2 VL. **The exact model IDs and current list are unverified: check the Token Factory model catalog.**
  - I do not know whether Nebius supports enforced JSON-schema output for these models. Plan: ask for JSON in the prompt, validate with `zod`, retry once on parse failure.
- **Database: Neo4j AuraDB Free.** It's a free hosted database, so it's also the easiest way to get a database working on Vercel, and it covers the sponsor requirement. Current Neo4j docs list the Free tier at 200k nodes and 400k relationships, far more than this needs.
  - If the rules turn out to require only one of the two and Cypher slows you down, swap in Supabase/Postgres. The data model below maps directly.

### Graph model

```
(:Shop {id, name})
  -[:STOCKS {qty, lowAt, updatedAt}]->
(:Product {id, nameJa, nameEn?, category})

(:Scan {id, at, imageUrl?})-[:OF]->(:Shop)
(:Scan)-[:SAW {count, confidence}]->(:Product)      // count history + audit trail
```

Stretch: `(:Product)-[:SAME_AS]->(:Product)` across shops enables "which shop has oat milk" for customers — a real graph query, and the strongest story for a Neo4j judge.

## 5. Vision prompts (core of the product)

**Setup scan**: system prompt (outline):
> You are a stock-counting assistant for a small Japanese shop. List every distinct product visible. For each return `name_ja` (as printed on the package, otherwise a short descriptive Japanese name), `category`, `count` (visible units only), `confidence` (0–1). If items are stacked or hidden, count only what is visible and lower confidence. Return only JSON: `{"products":[...]}`.

**Rescan**: same, plus the shop's current product list `[{id, name_ja}]`; the model returns `product_id` for matches or `"new"`. No embeddings needed at this size.

**Day-one test (do this before building UI):** run both prompts on 5–10 real shelf photos with 2 candidate models. Pick the model with the best names and counts. If counts are bad for dense shelves, lean the demo on sparse shelves and the confirm step.

## 6. Screens (Japanese UI)

1. `/owner/[secret]` — Home: 「棚をスキャン」 button, inventory list, low-stock badges.
2. Scan → result list with editable name and count, confidence shown as a colour, 「確定」 button.
3. Rescan diff: `ポテトチップス 12 → 5`, accept or edit each row.
4. `/s/[shopId]` — Customer page: shop name, search, status badges, last updated time.
5. QR code for the customer page (e.g. `qrcode` npm package).

The phone camera needs HTTPS: test on the deployed Vercel URL, not localhost.

## 7. Schedule (8 hours)

| Time | Task | Done when |
|---|---|---|
| 0:00–0:45 | Nebius key, Aura instance, Next.js skeleton, deploy to Vercel; **run the vision prompt on real photos** | JSON comes back for a real shelf photo |
| 0:45–2:30 | Scan → editable list → save to Neo4j | Products appear in the database |
| 2:30–3:30 | Inventory screen, +/−, low-stock level | Can adjust and see low items |
| 3:30–4:30 | Rescan with matching + diff view | Counts update from a second photo |
| 4:30–5:30 | Customer page + QR | Second phone can view status |
| 5:30–6:30 | Japanese copy, phone testing, error states (bad photo, timeout) | Full flow works on a phone |
| 6:30–7:30 | Demo prep: staged shelf, backup photos, screen recording as fallback | Demo runs 3× in a row |
| 7:30–8:00 | Buffer / slides | — |

**Pair split:** person A owns the vision pipeline and prompts and the API routes; person B owns the UI and the Neo4j queries. They agree on the JSON shape in the first 30 minutes.

## 8. Demo script (~3 min)

1. Problem: small shops track stock on paper or in their head; customers call to ask "is X in stock?"
2. Owner photographs a shelf → products appear in Japanese → tap 確定.
3. Take a few items away → rescan → diff shows the drop → an item turns 残りわずか.
4. Judge scans the QR code on their own phone → sees the same item now marked 残りわずか.
5. (Stretch) Photograph a 納品書 → stock goes back up.

## 9. Risks

| Risk | Mitigation |
|---|---|
| Vision model miscounts dense or stacked items | Human confirm step; confidence colours; demo on sparse shelves; say this honestly if asked |
| Same product named differently across scans | Send the existing catalog in the rescan prompt; owner can merge rows |
| Nebius latency or rate limits at the venue | Resize images; show a progress state; keep cached responses for the demo photos |
| Venue Wi-Fi fails | Screen-recorded backup of the full flow |
| Judges ask "how does stock go down when you sell?" | Honest answer: rescans today, POS integration next |

## 10. Open questions

1. Does the rule mean **either** Nebius or Neo4j qualifies, or both are needed? Are there separate sponsor prizes for each?
2. What kind of shop is the demo for (cafe, convenience-style store, drugstore, ramen shop ingredients)? This changes the prompt and the demo shelf.
3. What are the judging criteria? (The event page could not be read from the build environment.)
4. Is there a Japanese speaker on the team to check the UI wording and present?
