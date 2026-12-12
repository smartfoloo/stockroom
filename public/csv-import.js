const csvFile = document.getElementById('csvFile');
const csvMatchTip = document.getElementById('csvMatchTip');
const csvRows = document.getElementById('csvRows');
const csvStatus = document.getElementById('csvStatus');
const csvApply = document.getElementById('csvApply');
const csvProducts = [...document.getElementById('shelfProduct').options];
let csvDraft = [];

function parseStockCsv(text) {
  const records = [];
  let row = [];
  let field = '';
  let quoted = false;
  let endedQuote = false;
  const finishField = () => { row.push(field.trim()); field = ''; endedQuote = false; };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted && ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
    else if (quoted && ch === '"') { quoted = false; endedQuote = true; }
    else if (quoted) field += ch;
    else if (ch === '"' && !field && !endedQuote) quoted = true;
    else if (ch === ',' || ch === '\r' || ch === '\n') {
      finishField();
      if (ch !== ',') { records.push(row); row = []; if (ch === '\r' && text[i + 1] === '\n') i++; }
    } else if (endedQuote || ch === '"') throw new Error('Check the quotation marks in your CSV.');
    else field += ch;
  }
  if (quoted) throw new Error('A quoted field has no closing quote.');
  finishField();
  records.push(row);
  const [headers, ...data] = records.filter(cells => cells.some(Boolean));
  const columns = ['sku', 'title', 'quantity'].map(name => headers?.findIndex(header => header.toLowerCase() === name) ?? -1);
  if (columns.includes(-1) || !data.length || data.length > 50) throw new Error('Use sku, title, and quantity columns with 1–50 rows.');
  return data.map((cells, index) => {
    const [sku, title, quantity] = columns.map(column => cells[column]);
    if (!sku || sku.length > 80 || !title || title.length > 150 || !/^\d{1,3}$/.test(quantity ?? '') || Number(quantity) > 500) {
      throw new Error(`Check the SKU, film name, and quantity in row ${index + 2}.`);
    }
    return { sku: sku.toUpperCase(), title, count: Number(quantity) };
  });
}

async function stockCsvRequest(path, rows) {
  const response = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(rows) });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data;
}

function renderCsvRows() {
  csvRows.replaceChildren();
  for (const row of csvDraft) {
    const group = document.createElement('div');
    group.className = 'csv-row';
    const label = document.createElement('strong');
    label.textContent = `${row.title} · ${row.sku} · ${formatRolls(row.count)}`;
    group.append(label);
    const hint = document.createElement('span');
    if (row.saved) {
      hint.textContent = `Saved match: ${csvProducts.find(option => option.value === row.productId)?.textContent ?? row.productId}`;
    } else {
      hint.textContent = 'Confirm which film this SKU refers to.';
      const select = document.createElement('select');
      select.setAttribute('aria-label', `Match ${row.title} (${row.sku})`);
      select.add(new Option('Choose a film', ''));
      for (const option of csvProducts) select.add(new Option(option.textContent, option.value));
      select.addEventListener('change', () => { row.productId = select.value; csvApply.disabled = csvDraft.some(item => !item.productId); });
      group.append(hint, select);
    }
    if (row.saved) group.append(hint);
    csvRows.append(group);
  }
  csvMatchTip.hidden = !csvDraft.some(row => !row.saved);
  csvApply.hidden = !csvDraft.length;
  csvApply.disabled = csvDraft.some(row => !row.productId);
}

csvFile.addEventListener('change', async () => {
  csvDraft = [];
  renderCsvRows();
  const file = csvFile.files[0];
  if (!file) return;
  csvFile.disabled = true;
  csvStatus.textContent = 'Looking for saved matches…';
  try {
    if (file.size > 32000) throw new Error('Choose a CSV under 32 KB.');
    const rows = parseStockCsv(await file.text());
    const { matches, entries } = await stockCsvRequest('/api/stock/csv-preview', rows.map(({sku, count}) => ({sku, count})));
    receiveStock({ entries, visionReady });
    csvDraft = rows.map(row => {
      const productId = matches.find(match => match.sku === row.sku)?.productId;
      return { ...row, productId, saved: Boolean(productId) };
    });
    // Keep preview versions even if a later refresh sees another update.
    for (const row of csvDraft) row.versions = new Map(csvProducts.map(option => [option.value, confirmedVersion(option.value)]));
    csvStatus.textContent = csvDraft.some(row => !row.saved) ? 'Review the unmatched SKUs before applying.' : 'All SKUs matched from this shop’s saved list.';
    renderCsvRows();
  } catch (error) { csvStatus.textContent = error.message || 'Could not read this CSV.'; }
  finally { csvFile.disabled = false; csvFile.value = ''; }
});

csvApply.addEventListener('click', async () => {
  csvApply.disabled = true;
  csvFile.disabled = true;
  try {
    const stock = await stockCsvRequest('/api/stock/csv', csvDraft.map(({sku, productId, count, versions}) => ({sku, productId, count, version:versions.get(productId)})));
    receiveStock(stock);
    csvDraft = [];
    renderCsvRows();
    csvStatus.textContent = 'Stock updated. Next time, Stockroom will reuse these SKU matches.';
  } catch (error) { csvStatus.textContent = error.message || 'Could not update stock.'; csvApply.disabled = false; }
  finally { csvFile.disabled = false; }
});
