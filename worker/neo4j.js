export function normalizeFilmQuery(value) {
  return value.normalize('NFKC').toLowerCase().replace(/\b135(?:-36)?\b/g, '35mm').trim().split(/\s+/).filter(Boolean);
}

export function neo4jConfigured(env) {
  return Boolean(env.NEO4J_URI?.trim() && env.NEO4J_PASSWORD?.trim());
}

export async function neo4jQuery(env, statement, parameters = {}) {
  const raw = env.NEO4J_URI.trim().replace(/^neo4j\+s:\/\//, 'https://');
  const useLoopback = /^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?\/?$/i.test(raw);
  const origin = new URL(raw);
  if (origin.username || origin.password || origin.pathname !== '/' || origin.search || origin.hash ||
      (!useLoopback && (origin.protocol !== 'https:' || !/^[a-z\d-]+\.databases\.neo4j\.io$/i.test(origin.hostname)))) {
    throw new Error('Use the Neo4j Aura connection URI.');
  }
  const database = env.NEO4J_DATABASE?.trim() || 'neo4j';
  const username = env.NEO4J_USERNAME?.trim() || 'neo4j';
  const auth = new TextEncoder().encode(`${username}:${env.NEO4J_PASSWORD.trim()}`);
  const response = await fetch(new URL(`/db/${encodeURIComponent(database)}/query/v2`, origin).href, {
    method: 'POST',
    headers: {
      authorization: `Basic ${btoa(String.fromCharCode(...auth))}`,
      'content-type': 'application/json',
      accept: 'application/json',
    },
    // Keep credentials on the configured host, including on older Worker runtimes.
    redirect: 'manual',
    body: JSON.stringify({ statement, parameters }),
    signal: AbortSignal.timeout(5500),
  });
  if (!response.ok) throw new Error(`Neo4j request failed (${response.status}).`);
  const body = await response.json();
  if (body.errors?.length || !Array.isArray(body.data?.values)) throw new Error('Neo4j did not return query rows.');
  return body.data.values;
}

export async function matchCatalog(env, query) {
  const tokens = normalizeFilmQuery(query);
  const rows = await neo4jQuery(env, `
    MATCH (candidate:StockroomListing)-[:LISTED_AS]->(p:StockroomProduct)
    WHERE all(token IN $tokens WHERE p.searchText CONTAINS token OR candidate.searchText CONTAINS token)
    WITH DISTINCT p
    MATCH (shop:StockroomShop)-[:OFFERS]->(listing:StockroomListing)-[:LISTED_AS]->(p)
    RETURN p.id, collect(DISTINCT shop.id)
    ORDER BY p.id
  `, { tokens });
  return rows.map(([id, shops]) => ({ id, shops }));
}
