const stockChart = document.getElementById('dashboardStock');
const salesChart = document.getElementById('dashboardSales');
const salesStatus = document.getElementById('dashboardSalesStatus');
const graphSource = document.getElementById('dashboardGraphSource');
const dashboardFilms = sellerStockCells.map(cell => products.find(product => product.id === cell.dataset.stockId));
let dashboardSales = [];
let dashboardGraphNames = new Map();
let salesRevision = 0;

function renderInventoryBars(chart, rows) {
  const scale = Math.max(1, ...rows.map(row => row.count));
  const bars = rows.map(({ id, count, name, format }) => {
    const graphName = dashboardGraphNames.get(id);
    const row = document.createElement('li');
    row.className = 'chart-row';
    const label = document.createElement('span');
    label.textContent = `${graphName?.name ?? name} · ${graphName?.format ?? format}`;
    const value = document.createElement('strong');
    value.textContent = new Intl.NumberFormat('en').format(count);
    const track = document.createElement('div');
    track.className = 'chart-track';
    track.setAttribute('aria-hidden', 'true');
    const fill = document.createElement('div');
    fill.className = 'chart-fill';
    fill.style.width = `${count / scale * 100}%`;
    track.append(fill);
    row.append(label, value, track);
    return row;
  });
  chart.replaceChildren(...bars);
}

function renderSellerDashboard() {
  renderInventoryBars(stockChart, dashboardFilms.map(film => ({
    ...film,
    count: currentListings(film).find(listing => listing.shopId === 'sunny').count,
  })));
  renderInventoryBars(salesChart, dashboardFilms.flatMap(film => {
    const sales = dashboardSales.find(row => row.product_id === film.id);
    return sales ? [{ ...film, count: sales.sold }] : [];
  }));
}

function updateDashboardSales(sales) {
  dashboardSales = sales;
  salesRevision++;
  salesStatus.textContent = sales.length ? '' : 'Upload a movement sheet with a Sold column to see sales.';
  renderSellerDashboard();
}

async function loadSellerDashboard() {
  const revision = salesRevision;
  renderSellerDashboard();
  try {
    const response = await fetch('/api/stock/dashboard');
    if (!response.ok) throw new Error('Could not load sales.');
    const { sales, graphProducts } = await response.json();
    dashboardGraphNames = new Map(graphProducts.map(product => [product.id, product]));
    graphSource.hidden = !dashboardGraphNames.size;
    if (revision === salesRevision) updateDashboardSales(sales);
    else renderSellerDashboard();
  } catch {
    if (revision === salesRevision) salesStatus.textContent = 'Sales are temporarily unavailable.';
  }
}

document.addEventListener('stockroom:stock-updated', renderSellerDashboard);
