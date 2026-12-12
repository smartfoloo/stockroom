const stockDrop = document.getElementById('stockDrop');
const stockSheet = document.getElementById('stockSheet');
const stockSheetChoice = document.getElementById('stockSheetChoice');
let workbookTabs = [];
let importBusy = false;
const chooseStockFile = document.getElementById('chooseStockFile');
const csvFile = document.getElementById('csvFile');
const csvMatchTip = document.getElementById('csvMatchTip');
const csvRows = document.getElementById('csvRows');
const csvStatus = document.getElementById('csvStatus');
const csvApply = document.getElementById('csvApply');
const csvProducts = sellerStockCells.map(cell => {
  const product = products.find(item => item.id === cell.dataset.stockId);
  return {value: product.id, label: `${product.name} · ${product.format}`};
});
let csvDraft = [];

function parseStockCsv(text) {
  const delimiter = text.split(/\r?\n/, 1)[0].includes('\t') ? '\t' : ',';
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
    else if (ch === delimiter || ch === '\r' || ch === '\n') {
      finishField();
      if (ch !== delimiter) { records.push(row); row = []; if (ch === '\r' && text[i + 1] === '\n') i++; }
    } else if (endedQuote || ch === '"') throw new Error('Check the quotation marks in your spreadsheet.');
    else field += ch;
  }
  if (quoted) throw new Error('A quoted field has no closing quote.');
  finishField();
  records.push(row);
  const [headers, ...data] = records.filter(cells => cells.some(Boolean));
  const column = (...names) => headers?.findIndex(header => names.includes(header.toLowerCase().replace(/[_-]+/g, ' '))) ?? -1;
  const skuColumn = column('sku');
  const titleColumn = column('title', 'product', 'product name');
  const quantityColumn = column('quantity');
  const openingColumn = column('opening', 'opening stock', 'opening balance');
  const receivedColumn = column('received', 'stock in', 'incoming');
  const soldColumn = column('sold', 'stock out', 'outgoing');
  const ledger = [openingColumn, receivedColumn, soldColumn].some(index => index >= 0);
  const required = [skuColumn, titleColumn, ...(ledger ? [openingColumn, receivedColumn, soldColumn] : [quantityColumn])];
  if (required.includes(-1) || !data.length || data.length > (ledger ? 500 : 50)) {
    throw new Error('Include the headers and 1–500 movement rows (sku, title, opening, received, sold), or up to 50 quantity rows (sku, title, quantity).');
  }

  const totals = new Map();
  const readUnits = (value, name, row) => {
    if (!/^\d{1,9}$/.test(value)) throw new Error(`Use a nonnegative whole number for ${name} in row ${row}.`);
    return Number(value);
  };

  for (const [index, cells] of data.entries()) {
    const row = index + 2;
    const sku = cells[skuColumn]?.toUpperCase();
    const title = cells[titleColumn] ?? '';
    if (!sku || sku.length > 80 || title.length > 150) throw new Error(`Check the SKU and film name in row ${row}.`);
    if (!ledger) {
      if (!title || totals.has(sku)) throw new Error(`Use one named row per SKU. Check row ${row}.`);
      totals.set(sku, {sku, title, count: readUnits(cells[quantityColumn] ?? '', 'quantity', row)});
      continue;
    }

    const entry = totals.get(sku) ?? {sku, title: '', opening: null, received: 0, sold: 0};
    const opening = cells[openingColumn] ?? '';
    if (opening) {
      if (entry.opening !== null) throw new Error(`Enter opening stock only once for ${sku}.`);
      entry.opening = readUnits(opening, 'opening stock', row);
    }
    entry.title = title || entry.title;
    entry.received += readUnits(cells[receivedColumn] || '0', 'received', row);
    entry.sold += readUnits(cells[soldColumn] || '0', 'sold', row);
    totals.set(sku, entry);
  }

  if (totals.size > 50) throw new Error('Import up to 50 distinct SKUs at a time.');
  for (const entry of totals.values()) {
    if (ledger) {
      if (entry.opening === null || !entry.title) throw new Error(`Provide an opening balance and film name for ${entry.sku}.`);
      entry.count = entry.opening + entry.received - entry.sold;
    }
    if (entry.count < 0 || entry.count > 500) throw new Error(`Check the final count for ${entry.sku}. Stockroom accepts 0–500 rolls per film.`);
  }
  return [...totals.values()];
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
    if (row.opening != null) {
      const calculation = document.createElement('span');
      calculation.textContent = `${row.opening} opening + ${row.received} received − ${row.sold} sold`;
      group.append(calculation);
    }
    const hint = document.createElement('span');
    if (row.saved) {
      hint.textContent = `Saved match: ${csvProducts.find(option => option.value === row.productId)?.label ?? row.productId}`;
    } else {
      hint.textContent = row.suggested ? 'Suggested by Nebius. Review the film before applying.' : 'Confirm which film this SKU refers to.';
      const select = document.createElement('select');
      select.setAttribute('aria-label', `Match ${row.title} (${row.sku})`);
      select.add(new Option('Choose a film', ''));
      for (const option of csvProducts) select.add(new Option(option.label, option.value));
      select.value = row.productId || '';
      select.addEventListener('change', () => { row.productId = select.value; updateApplyState(); });
      group.append(hint, select);
    }
    if (row.saved) group.append(hint);
    csvRows.append(group);
  }
  csvMatchTip.hidden = !csvDraft.some(row => !row.productId);
  csvApply.hidden = !csvDraft.length;
  updateApplyState();
}

function updateApplyState() {
  const ids = csvDraft.map(row => row.productId);
  csvApply.disabled = ids.some(id => !id) || new Set(ids).size !== ids.length;
}

function disableImportInputs(disabled) {
  importBusy = disabled;
  stockSheet.disabled = disabled;
  csvFile.disabled = disabled;
  chooseStockFile.disabled = disabled;
}

async function previewSpreadsheet(readText, source = {}) {
  csvDraft = [];
  renderCsvRows();
  disableImportInputs(true);
  csvStatus.textContent = 'Looking for saved matches…';
  try {
    const input = await readText();
    if (new Blob([input]).size > 128000) throw new Error('Use a spreadsheet under 128 KB.');
    const rows = parseStockCsv(input.replace(/^\uFEFF/, '').trimStart());
    const { matches, entries } = await stockCsvRequest('/api/stock/csv-preview', rows.map(({sku, count}) => ({sku, count})));
    applyConfirmedStock(entries);
    const savedIds = new Set(matches.map(match => match.productId).filter(Boolean));
    const candidateIds = source.products ?? [];
    csvDraft = rows.map((row, index) => {
      const savedId = matches.find(match => match.sku === row.sku)?.productId;
      const candidate = candidateIds[index];
      const suggested = !savedId && Boolean(candidate) && !savedIds.has(candidate) &&
        candidateIds.indexOf(candidate) === candidateIds.lastIndexOf(candidate);
      return { ...row, productId: savedId || (suggested ? candidate : null), saved: Boolean(savedId), suggested };
    });
    // Keep preview versions even if a later refresh sees another update.
    for (const row of csvDraft) row.versions = new Map(csvProducts.map(option => [option.value, confirmedVersion(option.value)]));
    const result = csvDraft.some(row => !row.productId) ? 'Review the unmatched SKUs before applying.' :
      csvDraft.some(row => row.suggested) ? 'Review the suggested film matches and counts before applying.' :
      'All SKUs matched from this shop’s saved list.';
    csvStatus.textContent = source.name ? `${source.name} · ${result}` : result;
    renderCsvRows();
  } catch (error) { csvStatus.textContent = error.message || 'Could not read this spreadsheet.'; }
  finally { disableImportInputs(false); csvFile.value = ''; }
}

function readExcelWorkbook(bytes) {
  return new Promise((resolve, reject) => {
    const reader = new Worker('/stock-workbook.js');
    const finish = (callback, value) => {
      clearTimeout(timer);
      reader.terminate();
      callback(value);
    };
    const timer = setTimeout(() => finish(reject, new Error('This workbook took too long to read. Try a smaller file.')), 12000);
    reader.onmessage = ({data}) => data.error
      ? finish(reject, new Error(data.error))
      : finish(resolve, data.tabs);
    reader.onerror = () => finish(reject, new Error('Could not open the Excel workbook.'));
    reader.postMessage(bytes, [bytes]);
  });
}

function clearWorkbook() {
  workbookTabs = [];
  stockSheet.replaceChildren();
  stockSheetChoice.hidden = true;
}

async function assistWorkbook(tabs) {
  const readable = tabs.map((tab, index) => {
    try {
      return {index, name: tab.name, titles: parseStockCsv(tab.text).map(row => row.title)};
    } catch {
      return null;
    }
  }).filter(Boolean);
  if (!readable.length) return null;
  csvStatus.textContent = 'Checking inventory tabs and film names with Nebius…';
  try {
    const plan = await stockCsvRequest('/api/stock/import-assist', readable.map(({name, titles}) => ({name, titles})));
    if (Number.isInteger(plan.tab) && readable[plan.tab]) {
      return {index: readable[plan.tab].index, products: plan.products};
    }
  } catch {
    // Keep the manual tab and film controls available when AI is unavailable.
  }
  return null;
}

async function previewWorkbookTab(tab) {
  csvDraft = [];
  renderCsvRows();
  disableImportInputs(true);
  const plan = await assistWorkbook([tab]);
  await previewSpreadsheet(() => tab.text, {name: tab.name, products: plan?.products});
}

async function importStockFile(file) {
  if (importBusy) return;
  clearWorkbook();
  if (/\.csv$/i.test(file.name)) {
    return previewSpreadsheet(async () => {
      if (file.size > 128000) throw new Error('Choose a CSV under 128 KB.');
      return file.text();
    });
  }

  csvDraft = [];
  renderCsvRows();
  disableImportInputs(true);
  csvStatus.textContent = 'Reading Excel workbook…';
  try {
    if (!/\.xlsx$/i.test(file.name)) throw new Error('Choose an Excel (.xlsx) workbook or a CSV file.');
    if (file.size > 5 * 1024 * 1024) throw new Error('Choose an Excel workbook under 5 MB.');
    workbookTabs = await readExcelWorkbook(await file.arrayBuffer());
    if (workbookTabs.length === 1) return await previewWorkbookTab(workbookTabs[0]);

    const plan = await assistWorkbook(workbookTabs);
    stockSheet.add(new Option('Choose a tab', ''));
    for (const [index, tab] of workbookTabs.entries()) stockSheet.add(new Option(tab.name, index));
    stockSheetChoice.hidden = false;
    if (plan) {
      stockSheet.value = String(plan.index);
      const tab = workbookTabs[plan.index];
      return await previewSpreadsheet(() => tab.text, {name: tab.name, products: plan.products});
    }
    csvStatus.textContent = 'Choose the inventory tab to preview.';
  } catch (error) {
    csvStatus.textContent = error.message || 'Could not read this workbook.';
  } finally {
    disableImportInputs(false);
    csvFile.value = '';
  }
}

chooseStockFile.addEventListener('click', () => csvFile.click());
csvFile.addEventListener('change', () => {
  const file = csvFile.files[0];
  if (file) importStockFile(file);
});
stockDrop.addEventListener('dragover', event => {
  if (!event.dataTransfer.types.includes('Files')) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = importBusy ? 'none' : 'copy';
  stockDrop.classList.toggle('is-dragging', !importBusy);
});
stockDrop.addEventListener('dragleave', event => {
  if (!stockDrop.contains(event.relatedTarget)) stockDrop.classList.remove('is-dragging');
});
stockDrop.addEventListener('drop', event => {
  event.preventDefault();
  stockDrop.classList.remove('is-dragging');
  const [file] = event.dataTransfer.files;
  if (file) importStockFile(file);
});
stockSheet.addEventListener('change', () => {
  if (stockSheet.value !== '') return previewWorkbookTab(workbookTabs[Number(stockSheet.value)]);
  csvDraft = [];
  renderCsvRows();
  csvStatus.textContent = 'Choose the inventory tab to preview.';
});
csvApply.addEventListener('click', async () => {
  csvApply.disabled = true;
  disableImportInputs(true);
  try {
    const stock = await stockCsvRequest('/api/stock/csv', csvDraft.map(({sku, productId, count, versions, opening, received, sold}) => ({
      sku, productId, count, version: versions.get(productId),
      movement: opening == null ? undefined : {opening, received, sold},
    })));
    applyConfirmedStock(stock.entries);
    updateDashboardSales(stock.sales);
    csvDraft = [];
    renderCsvRows();
    csvStatus.textContent = 'Stock updated. Next time, Stockroom will reuse these SKU matches.';
  } catch (error) { csvStatus.textContent = error.message || 'Could not update stock.'; csvApply.disabled = false; }
  finally { disableImportInputs(false); }
});
