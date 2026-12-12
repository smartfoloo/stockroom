importScripts('/exceljs.min.js');

function spreadsheetField(cell) {
  const value = cell.value;
  if (value == null) return '';
  if (cell.formula && value.result == null) return '"#Formula has no saved value"';
  const text = (cell.formula ? String(value.result) : cell.text).trim();
  return /["\t\n\r]/.test(text) ? '"' + text.replaceAll('"', '""') + '"' : text;
}

self.onmessage = async ({ data }) => {
  try {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(data);
    const tabs = [];
    for (const sheet of workbook.worksheets) {
      if (sheet.state !== 'visible') continue;
      let header;
      let columns = [];
      let skuColumn;
      let titleColumn;
      const rows = [];
      sheet.eachRow(row => {
        if (!header) {
          const values = new Map();
          row.eachCell((cell, index) => values.set(index, cell.text.trim().toLowerCase().replace(/[_-]+/g, ' ')));
          skuColumn = [...values].find(([, value]) => value === 'sku')?.[0];
          titleColumn = [...values].find(([, value]) => ['title', 'product', 'product name'].includes(value))?.[0];
          if (!skuColumn || !titleColumn) return;
          header = true;
          columns = [...values].filter(([, value]) => [
            'sku', 'title', 'product', 'product name', 'quantity',
            'opening', 'opening stock', 'opening balance', 'received', 'stock in', 'incoming',
            'sold', 'stock out', 'outgoing',
          ].includes(value)).map(([index]) => index);
        }

        const skuCell = row.getCell(skuColumn);
        const titleCell = row.getCell(titleColumn);
        if (skuCell.isMerged && titleCell.master === skuCell.master) return;
        if (rows.length > 501) return;
        const values = columns.map(index => spreadsheetField(row.getCell(index)));
        if (values.some(Boolean)) rows.push(values.join('\t'));
      });
      if (header) tabs.push({ name: sheet.name, text: rows.join('\n') });
    }
    if (!tabs.length) throw new Error('No inventory tabs found. Include SKU and Title column headers.');
    self.postMessage({tabs});
  } catch (error) {
    const message = error.message.startsWith('No inventory tabs') ? error.message :
      'Could not read this Excel file. Download or save it as an Excel (.xlsx) workbook and try again.';
    self.postMessage({error: message});
  }
};
