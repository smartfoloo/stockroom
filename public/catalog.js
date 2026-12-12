const browsePage = document.getElementById('customer');
const productPage = document.getElementById('productDetail');
const searchForm = document.querySelector('.search');
const searchInput = document.getElementById('query');
const searchOptions = document.getElementById('searchOptions');
const searchControl = document.querySelector('.catalog-search');
let suggestions = [];
let activeSuggestion = -1;
const sortInput = document.getElementById('sortProducts');
const onlyInStock = document.getElementById('inStock');
const filterPanel = document.getElementById('filterPanel');
const filterToggle = document.getElementById('filterToggle');
const mobileFilterToggle = document.getElementById('mobileFilterToggle');
const narrowCatalog = matchMedia('(max-width: 760px)');
const yen = new Intl.NumberFormat('ja-JP');
let term = '';
let graphMatches;
let searchRequest;
let confirmations = [];
const sellerStockCells = [...document.querySelectorAll('[data-stock-id]')];

function applyConfirmedStock(entries) {
  if (JSON.stringify(entries) === JSON.stringify(confirmations)) return;
  confirmations = entries;
  for (const cell of sellerStockCells) {
    const product = products.find(item => item.id === cell.dataset.stockId);
    const listing = currentListings(product).find(offer => offer.shopId === 'sunny');
    cell.textContent = formatRolls(listing.count);
  }
  renderCatalog();
  if (!productPage.hidden) renderCatalogRoute();
  document.dispatchEvent(new Event('stockroom:stock-updated'));
}

function confirmedVersion(productId) {
  return confirmations.find(entry => entry.product_id === productId)?.id ?? 0;
}

function minutesSince(timestamp) {
  return Math.max(0, Math.floor((Date.now() - Date.parse(timestamp)) / 60000));
}

function currentListings(product) {
  const confirmed = confirmations.find(entry => entry.product_id === product.id);
  if (!confirmed) return product.listings;
  return product.listings.map(offer => offer.shopId === 'sunny'
    ? { ...offer, count: confirmed.count, minutes: minutesSince(confirmed.confirmed_at) }
    : offer);
}

function filterOptions(name, values) {
  return values.map(value => `<label class="check"><input type="checkbox" name="${name}" value="${value}">${value}</label>`).join('');
}

document.getElementById('areaOptions').innerHTML = filterOptions('area', [...new Set(Object.values(shops).map(shop => shop.area))]);
document.getElementById('brandOptions').innerHTML = filterOptions('brand', [...new Set(products.map(product => product.brand))]);

function setFiltersOpen(open) {
  const drawer = narrowCatalog.matches;
  filterToggle.setAttribute('aria-expanded', String(open));
  filterToggle.setAttribute('aria-label', open ? 'Hide filters' : 'Show filters');
  mobileFilterToggle.setAttribute('aria-expanded', String(open && drawer));
  document.getElementById('filterContents').inert = !open;
  filterPanel.classList.toggle('is-collapsed', !open);
  filterPanel.classList.toggle('is-drawer-open', open && drawer);
  filterPanel.inert = drawer && !open;
  if (drawer && open) {
    filterPanel.setAttribute('role', 'dialog');
    filterPanel.setAttribute('aria-modal', 'true');
  } else {
    filterPanel.removeAttribute('role');
    filterPanel.removeAttribute('aria-modal');
  }
}

function closeFilterDrawer() {
  setFiltersOpen(false);
  mobileFilterToggle.focus();
}

function resetFilters() {
  closeSuggestions();
  searchRequest?.abort();
  graphMatches = undefined;
  showSearchSource('');
  filterPanel.querySelectorAll('input').forEach(input => { input.checked = input.defaultChecked; });
  searchInput.value = '';
  sortInput.value = 'popular';
  term = '';
  renderCatalog();
}

function checkedValues(name) {
  return [...filterPanel.querySelectorAll(`input[name="${name}"]:checked`)].map(input => input.value);
}

function formatPrice(price) {
  return `¥${yen.format(price)}`;
}

function priceAndAvailability(offers) {
  const available = offers.filter(offer => offer.count > 0);
  return {
    count: available.length,
    minPrice: available.length ? Math.min(...available.map(offer => offer.price)) : null,
  };
}

function productCard(product, offers, position) {
  const { count, minPrice } = priceAndAvailability(offers);
  const stockText = count ? `In stock at ${count} ${count === 1 ? 'shop' : 'shops'}` : 'Sold out';
  return `<article class="catalog-product">
    <a href="#product/${product.id}" aria-label="${product.name}, ${product.format}, product details">
      <div class="catalog-photo"><img src="${product.image}" alt="" loading="${position < 3 ? 'eager' : 'lazy'}"></div>
      <div class="catalog-product-info">
        <p class="catalog-spec">${product.format} <span>${product.type}</span></p>
        <h3>${product.name}</h3>
        <div class="catalog-product-summary">
          <span class="catalog-availability ${count ? '' : 'unavailable'}">${stockText}</span>
          ${minPrice === null ? '' : `<span class="catalog-price">From ${formatPrice(minPrice)}</span>`}
        </div>
      </div>
    </a>
  </article>`;
}

function renderCatalog() {
  const [format = 'all'] = checkedValues('format');
  const areas = checkedValues('area');
  const brands = checkedValues('brand');
  const tokens = term.normalize('NFKC').toLowerCase().replace(/\b135(?:-36)?\b/g, '35mm').split(/\s+/).filter(Boolean);
  const results = products.flatMap(product => {
    const searchText = `${product.name} ${product.format} ${product.type} film`.toLowerCase();
    if ((format !== 'all' && product.format !== format) || (brands.length && !brands.includes(product.brand))) return [];
    const matchingShops = graphMatches?.get(product.id);
    if (graphMatches ? !matchingShops : !tokens.every(token => searchText.includes(token))) return [];

    const offers = currentListings(product).filter(offer =>
      (!matchingShops || matchingShops.has(offer.shopId)) &&
      (!areas.length || areas.includes(offer.area)) && (!onlyInStock.checked || offer.count > 0));
    return offers.length ? [{ product, offers, stock: offers.reduce((sum, offer) => sum + offer.count, 0) }] : [];
  });

  if (sortInput.value === 'name') results.sort((a, b) => a.product.name.localeCompare(b.product.name));
  if (sortInput.value === 'stock') results.sort((a, b) => b.stock - a.stock);

  const count = document.getElementById('resultCount');
  count.textContent = `${results.length} ${results.length === 1 ? 'product' : 'products'} around Tokyo`;
  if (term) count.textContent += ` for “${term}”`;

  document.getElementById('results').innerHTML = results.length
    ? results.map(({ product, offers }, index) => productCard(product, offers, index)).join('')
    : '<div class="empty"><h3>No matching products</h3><p>Try another film name or clear your filters.</p><button type="button" class="toggle" id="clearSearch">Clear filters</button></div>';
  document.getElementById('clearSearch')?.addEventListener('click', resetFilters);
}

function formatAge(minutes) {
  if (minutes === 0) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return `${hours} hr${remainder ? ` ${remainder} min` : ''} ago`;
}

function formatRolls(count) {
  return `${count} ${count === 1 ? 'roll' : 'rolls'}`;
}

function offerRow(offer) {
  const countLabel = offer.count ? `${formatRolls(offer.count)} left` : 'Sold out';
  const stockClass = !offer.count ? 'unavailable' : offer.count < 4 ? 'low-stock' : '';
  const mapsUrl = `https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(offer.photoSpot)}`;
  return `<li class="detail-offer">
    <div>
      <strong>${offer.name}</strong>
      <div class="offer-location">
        <span>${offer.area}, Tokyo</span>
        <a class="offer-map-link" href="${mapsUrl}" target="_blank" rel="noopener noreferrer"
          aria-label="Open demo photo spot ${offer.photoSpot} in Google Maps" title="Demo photo spot: ${offer.photoSpot}">
          <img src="https://www.gstatic.com/images/branding/product/1x/maps_48dp.png" width="18" height="18" alt="">
        </a>
      </div>
    </div>
    <div><strong class="catalog-availability ${stockClass}">${countLabel}</strong><span>Updated ${formatAge(offer.minutes)}</span></div>
    <div><strong>${formatPrice(offer.price)}</strong><span>per roll</span></div>
  </li>`;
}

function recentStockUpdates(product) {
  const realUpdates = confirmations.filter(entry => entry.product_id === product.id).map(entry => ({
    name: shops.sunny.name,
    activity: entry.source === 'csv' ? 'CSV stock imported' : entry.basis === 'photo' ? 'Photo count confirmed' : 'Manual count confirmed',
    minutes: minutesSince(entry.confirmed_at),
    count: entry.count,
    previousCount: entry.previous_count,
  }));
  const demoUpdates = product.listings.flatMap(offer => {
    const previousCount = offer.count - offer.change;
    const activity = offer.change > 0 ? 'Delivery recorded' : offer.change < 0 ? 'Sale recorded' : 'Shelf count checked';
    return [
      { name: offer.name, activity, minutes: offer.minutes, count: offer.count, previousCount },
      { name: offer.name, activity: 'Shelf count checked', minutes: offer.minutes + 70 + previousCount, count: previousCount, previousCount },
    ];
  });
  return [...realUpdates, ...demoUpdates].sort((a, b) => a.minutes - b.minutes).slice(0, 4);
}

function stockUpdateRow(update) {
  const change = update.previousCount === update.count
    ? `${formatRolls(update.count)} confirmed`
    : `${formatRolls(update.count)} on hand (was ${update.previousCount})`;
  return `<li class="detail-update">
    <div><strong>${update.activity}</strong><span>${update.name}</span></div>
    <div><strong>${change}</strong><span>${formatAge(update.minutes)}</span></div>
  </li>`;
}

function renderDetail(product) {
  const listings = currentListings(product);
  const { count } = priceAndAvailability(listings);
  const offers = [...listings].sort((a, b) => Number(b.count > 0) - Number(a.count > 0) || a.minutes - b.minutes);
  const updates = recentStockUpdates(product);
  const photo = new URL(product.image);
  photo.searchParams.set('width', '960');
  const formatNote = product.format === '35mm' ? '36 exposures' : 'Medium format';
  const matchNote = product.id === 'portra-400-35mm'
    ? '<p class="detail-note">Shop listings named “Portra 400 135” and “Portra 400 35mm” refer to this film. Portra 400 in 120 has its own listing.</p>' : '';

  productPage.innerHTML = `<a class="browse-back" href="#catalog" aria-label="Back to film catalog"><span aria-hidden="true"></span></a>
    <div class="detail-overview">
      <div class="detail-image"><img src="${photo.href}" alt="${product.name} ${product.format} film packaging"></div>
      <div>
        <p class="catalog-spec">${product.brand}</p>
        <h1 tabindex="-1" id="productHeading">${product.name}</h1>
        <p class="detail-description">${product.about}</p>
        <dl class="detail-specs">
          <div><dt>Format</dt><dd>${product.format} <span>${formatNote}</span></dd></div>
          <div><dt>Speed</dt><dd>${product.speedLabel ?? `ISO ${product.speed}`}</dd></div>
          <div><dt>Film type</dt><dd>${product.type}</dd></div>
        </dl>
        ${matchNote}
      </div>
    </div>
    <div class="detail-inventory">
      <section class="detail-stock" aria-labelledby="detailStockTitle">
        <h2 id="detailStockTitle">Shop availability</h2>
        <p class="sub">${count ? `In stock at ${count} ${count === 1 ? 'shop' : 'shops'} in Tokyo` : 'Sold out at listed shops'}</p>
        <ul class="detail-offers">${offers.map(offerRow).join('')}</ul>
      </section>
      <section class="detail-history" aria-labelledby="detailHistoryTitle">
        <h2 id="detailHistoryTitle">Stock history</h2>
        <p class="sub">Latest changes across shops</p>
        <ol class="detail-offers">${updates.map(stockUpdateRow).join('')}</ol>
      </section>
    </div>`;
}

function renderCatalogRoute(navigate = false) {
  const sellerMode = !document.getElementById('seller').classList.contains('hidden');
  const product = sellerMode ? undefined : products.find(item => location.hash === `#product/${item.id}`);
  productPage.hidden = !product;
  browsePage.classList.toggle('hidden', sellerMode || Boolean(product));
  document.title = product ? `${product.name} ${product.format} — Stockroom` : 'Stockroom — Find it around the corner';
  if (product) {
    renderDetail(product);
    if (navigate) {
      window.scrollTo(0, 0);
      document.getElementById('productHeading').focus({ preventScroll: true });
    }
  } else if (navigate && !sellerMode && location.hash === '#catalog') {
    document.getElementById('catalog').scrollIntoView();
  }
}

function showSearchSource(message) {
  const status = document.getElementById('searchSource');
  status.textContent = message;
  status.hidden = !message;
}

function queryWords(value) {
  return value.normalize('NFKC').toLowerCase().replace(/\b135(?:-36)?\b/g, '35mm').trim().split(/\s+/).filter(Boolean);
}

function nearWord(typed, word) {
  if (typed.length < 3 || Math.abs(typed.length - word.length) > 1) return false;
  let i = 0;
  while (typed[i] && typed[i] === word[i]) i++;
  if (typed.length > word.length) return typed.slice(i + 1) === word.slice(i);
  if (typed.length < word.length) return typed.slice(i) === word.slice(i + 1);
  return typed.slice(i + 1) === word.slice(i + 1) ||
    (typed[i] === word[i + 1] && typed[i + 1] === word[i] && typed.slice(i + 2) === word.slice(i + 2));
}

function suggestedProducts(value) {
  const tokens = queryWords(value);
  if (!tokens.length) return [];
  const full = tokens.join(' ');
  return products.map(product => {
    const words = queryWords(`${product.name} ${product.format} film`);
    const scores = tokens.map(token => Math.max(...words.map(word => {
      if (word === token) return 6;
      if (word.startsWith(token)) return 4;
      if (token === '120' || token === '35mm') return 0;
      if (word.includes(token)) return 2;
      return nearWord(token, word) ? 1 : 0;
    })));
    const phraseBonus = words.join(' ').includes(full) ? 3 : 0;
    return { product, score: scores.every(Boolean) ? scores.reduce((sum, score) => sum + score, phraseBonus) : 0 };
  }).filter(item => item.score > 0).sort((a, b) => b.score - a.score).slice(0, 6).map(item => item.product);
}

function closeSuggestions() {
  searchOptions.hidden = true;
  searchInput.setAttribute('aria-expanded', 'false');
  searchInput.removeAttribute('aria-activedescendant');
  activeSuggestion = -1;
}

function showSuggestions() {
  suggestions = suggestedProducts(searchInput.value);
  closeSuggestions();
  searchOptions.replaceChildren();
  for (const [index, product] of suggestions.entries()) {
    const option = document.createElement('li');
    option.id = `film-suggestion-${index}`;
    option.setAttribute('role', 'option');
    option.setAttribute('aria-selected', 'false');
    option.dataset.index = index;
    const name = document.createElement('span');
    name.textContent = product.name;
    const format = document.createElement('small');
    format.textContent = product.format;
    option.append(name, format);
    searchOptions.append(option);
  }
  if (suggestions.length) {
    searchOptions.hidden = false;
    searchInput.setAttribute('aria-expanded', 'true');
  }
}

function chooseSuggestion(product) {
  if (!product) return;
  searchInput.value = `${product.name} ${product.format}`;
  submitSearch();
}

async function submitSearch() {
  closeSuggestions();
  searchRequest?.abort();
  term = searchInput.value.trim().slice(0, 120);
  graphMatches = undefined;
  showSearchSource('');
  renderCatalog();
  document.getElementById('catalog').scrollIntoView();
  if (!term) return;

  const controller = new AbortController();
  searchRequest = controller;
  try {
    const response = await fetch(`/api/catalog/match?q=${encodeURIComponent(term)}`, { signal: controller.signal });
    if (!response.ok) throw new Error('Graph search unavailable');
    const data = await response.json();
    if (controller.signal.aborted || data.source !== 'neo4j') return;
    graphMatches = new Map(data.matches.map(({ id, shops }) => [id, new Set(shops)]));
    showSearchSource('Shop listings matched by Neo4j');
    renderCatalog();
  } catch {
    if (!controller.signal.aborted) showSearchSource('Using the built-in catalog while Neo4j is unavailable.');
  }
}

searchForm.addEventListener('submit', event => {
  event.preventDefault();
  submitSearch();
});
searchInput.addEventListener('input', showSuggestions);
searchInput.addEventListener('focus', showSuggestions);
searchInput.addEventListener('keydown', event => {
  if (event.key === 'Escape') closeSuggestions();
  if (event.key === 'Enter' && !searchOptions.hidden && activeSuggestion >= 0) {
    event.preventDefault();
    chooseSuggestion(suggestions[activeSuggestion]);
  }
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
  if (searchOptions.hidden) showSuggestions();
  if (searchOptions.hidden) return;
  event.preventDefault();
  const step = event.key === 'ArrowDown' ? 1 : -1;
  activeSuggestion = activeSuggestion === -1 && step < 0
    ? suggestions.length - 1 : (activeSuggestion + step + suggestions.length) % suggestions.length;
  [...searchOptions.children].forEach((item, index) => item.setAttribute('aria-selected', String(index === activeSuggestion)));
  searchInput.setAttribute('aria-activedescendant', searchOptions.children[activeSuggestion].id);
});
searchOptions.addEventListener('pointerdown', event => event.preventDefault());
searchOptions.addEventListener('click', event => {
  const option = event.target.closest('[data-index]');
  if (option) chooseSuggestion(suggestions[Number(option.dataset.index)]);
});
searchControl.addEventListener('focusout', event => {
  if (!searchControl.contains(event.relatedTarget)) closeSuggestions();
});
document.addEventListener('pointerdown', event => {
  if (!searchControl.contains(event.target)) closeSuggestions();
});

filterPanel.addEventListener('change', renderCatalog);
sortInput.addEventListener('change', renderCatalog);
filterToggle.addEventListener('click', () => {
  if (narrowCatalog.matches) closeFilterDrawer();
  else setFiltersOpen(filterToggle.getAttribute('aria-expanded') !== 'true');
});
mobileFilterToggle.addEventListener('click', () => {
  setFiltersOpen(true);
  filterToggle.focus();
});
document.getElementById('filterScrim').addEventListener('click', closeFilterDrawer);
filterPanel.addEventListener('keydown', event => {
  if (!filterPanel.classList.contains('is-drawer-open')) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    closeFilterDrawer();
    return;
  }
  if (event.key !== 'Tab') return;

  const lastControl = document.getElementById('resetFilters');
  if (event.shiftKey && document.activeElement === filterToggle) {
    event.preventDefault();
    lastControl.focus();
  } else if (!event.shiftKey && document.activeElement === lastControl) {
    event.preventDefault();
    filterToggle.focus();
  }
});
document.getElementById('resetFilters').addEventListener('click', resetFilters);
window.addEventListener('hashchange', () => {
  if (narrowCatalog.matches) setFiltersOpen(false);
  renderCatalogRoute(true);
});
narrowCatalog.addEventListener('change', () => setFiltersOpen(false));

setFiltersOpen(false);
renderCatalog();


async function refreshConfirmedStock() {
  try {
    const response = await fetch('/api/stock', { cache: 'no-store' });
    if (response.ok) applyConfirmedStock((await response.json()).entries);
  } catch {
    // Keep showing the last loaded inventory while the stock service is unavailable.
  }
}

refreshConfirmedStock();
window.addEventListener('focus', refreshConfirmedStock);
