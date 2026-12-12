import './build.mjs';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { DatabaseSync } from 'node:sqlite';

const { default: worker } = await import('../dist/server/index.js');

const database = new DatabaseSync('.stockroom-local.sqlite');
const migrated = database.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'stock_confirmations'").get();
if (!migrated) database.exec(await readFile(new URL('../drizzle/0000_stock_confirmations.sql', import.meta.url), 'utf8'));
const csvMigrated = database.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'csv_product_matches'").get();
if (!csvMigrated) database.exec(await readFile(new URL('../drizzle/0001_csv_stock.sql', import.meta.url), 'utf8'));
const salesMigrated = database.prepare("SELECT name FROM pragma_table_info('csv_stock_rows') WHERE name = 'sold'").get();
if (!salesMigrated) database.exec(await readFile(new URL('../drizzle/0002_import_sales.sql', import.meta.url), 'utf8'));
const DB = {
  prepare(sql) {
    const statement = database.prepare(sql);
    const bind = (...args) => ({
      all: () => ({ results: statement.all(...args) }),
      run: () => ({ meta: { changes: statement.run(...args).changes } }),
    });
    return { ...bind(), bind };
  },
};

const port = Number(process.env.PORT || 4173);
createServer(async (incoming, outgoing) => {
  try {
    const headers = new Headers(incoming.headers);
    headers.set('oai-authenticated-user-id', 'local-owner');
    const method = incoming.method;
    const body = ['GET', 'HEAD'].includes(method) ? undefined : Readable.toWeb(incoming);
    const request = new Request(`http://${incoming.headers.host}${incoming.url}`, { method, headers, body, duplex: body ? 'half' : undefined });
    const response = await worker.fetch(request, { ...process.env, DB });
    outgoing.writeHead(response.status, Object.fromEntries(response.headers));
    if (response.body) Readable.fromWeb(response.body).pipe(outgoing);
    else outgoing.end();
  } catch {
    outgoing.writeHead(500).end('Local preview request failed.');
  }
}).listen(port, 'localhost', () => console.log(`Stockroom preview: http://localhost:${port}`));
