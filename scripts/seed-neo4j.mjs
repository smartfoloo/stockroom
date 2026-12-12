import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { matchCatalog, neo4jConfigured, neo4jQuery, normalizeFilmQuery } from '../worker/neo4j.js';

if (!neo4jConfigured(process.env)) throw new Error('Set NEO4J_URI and NEO4J_PASSWORD in .env first.');
const source = await readFile(new URL('../public/catalog-data.js', import.meta.url), 'utf8');
// The same bundled, trusted seed data drives the offline catalog and its graph import.
const { shops, products } = runInNewContext(`${source}\n({ shops, products })`);
const titleOverrides = {
  'portra-400-35mm:sunny': 'Portra 400 135',
  'portra-400-35mm:kitamura': 'Portra 400 35mm',
  'portra-400-120:sunny': 'Portra 400 120',
};
const catalog = products.map(product => ({
  id: product.id,
  name: product.name,
  format: product.format,
  searchText: normalizeFilmQuery(`${product.name} ${product.format} ${product.type} film`).join(' '),
  listings: product.listings.map(({ shopId }) => {
    const id = `${product.id}:${shopId}`;
    const title = titleOverrides[id] ?? `${product.name} ${product.format}`;
    return { id, title, searchText: normalizeFilmQuery(title).join(' '), shopId, ...shops[shopId] };
  }),
}));

for (const label of ['StockroomProduct', 'StockroomShop', 'StockroomListing']) {
  await neo4jQuery(process.env, `CREATE CONSTRAINT stockroom_${label.toLowerCase()}_id IF NOT EXISTS FOR (n:${label}) REQUIRE n.id IS UNIQUE`);
}
await neo4jQuery(process.env, `
  UNWIND $catalog AS product
  MERGE (p:StockroomProduct { id: product.id })
  SET p.name = product.name, p.format = product.format, p.searchText = product.searchText
  WITH p, product
  UNWIND product.listings AS row
  MERGE (s:StockroomShop { id: row.shopId })
  SET s.name = row.name, s.area = row.area
  MERGE (l:StockroomListing { id: row.id })
  SET l.title = row.title, l.searchText = row.searchText
  MERGE (s)-[:OFFERS]->(l)
  MERGE (l)-[:LISTED_AS]->(p)
  RETURN count(l)
`, { catalog });

for (const [query, expected] of [['Portra 400 135', 'portra-400-35mm'], ['Portra 400 35mm', 'portra-400-35mm'], ['Portra 400 120', 'portra-400-120']]) {
  const matches = await matchCatalog(process.env, query);
  if (matches.length !== 1 || matches[0].id !== expected) throw new Error(`Unexpected graph match for ${query}.`);
}
console.log(`Seeded ${products.length} film products and verified the 35mm and 120 Portra searches.`);
