const shelfForm = document.getElementById('shelfForm');
const shelfProduct = document.getElementById('shelfProduct');
const shelfPhoto = document.getElementById('shelfPhoto');
const shelfPreview = document.getElementById('shelfPreview');
const shelfStatus = document.getElementById('shelfStatus');
const analyzePhoto = document.getElementById('analyzePhoto');
const manualCount = document.getElementById('manualCount');
const countReview = document.getElementById('countReview');
const confirmedCount = document.getElementById('confirmedCount');
const confirmCount = document.getElementById('confirmCount');
let photoUrl;
let reviewBasis;
let reviewVersion;
let busy = false;
let visionReady;

function currentProduct() {
  return products.find(product => product.id === shelfProduct.value);
}

function setShelfMessage(message, isError = false) {
  shelfStatus.textContent = message;
  shelfStatus.classList.toggle('shelf-error', isError);
}

function updateShelfStock() {
  const product = currentProduct();
  if (!product) return;
  document.getElementById('shelfRecorded').textContent = currentListings(product).find(offer => offer.shopId === 'sunny').count;
  document.querySelectorAll('[data-stock-id]').forEach(cell => {
    const listed = products.find(item => item.id === cell.dataset.stockId);
    cell.textContent = formatRolls(currentListings(listed).find(offer => offer.shopId === 'sunny').count);
  });
}

function receiveStock(data) {
  applyConfirmedStock(data.entries);
  updateShelfStock();
  visionReady = data.visionReady;
  if (!reviewBasis && !busy) {
    setShelfMessage(visionReady ? '' : 'Nebius is not connected. You can still confirm a manual count.');
    analyzePhoto.disabled = !visionReady;
  }
}

async function refreshStock() {
  try {
    const response = await fetch('/api/stock', { cache: 'no-store' });
    if (response.ok) receiveStock(await response.json());
    else if (!busy) setShelfMessage('Confirmed stock is temporarily unavailable.', true);
  } catch {
    if (!busy) setShelfMessage('Could not refresh confirmed stock.', true);
  }
}

function setBusy(active) {
  busy = active;
  shelfProduct.disabled = active;
  shelfPhoto.disabled = active;
  analyzePhoto.disabled = active || visionReady === false;
  manualCount.disabled = active;
  confirmCount.disabled = active;
  shelfForm.setAttribute('aria-busy', String(active));
}

function resetReview() {
  reviewBasis = undefined;
  countReview.hidden = true;
  document.getElementById('shelfSuggested').textContent = '—';
  document.getElementById('shelfNotes').textContent = '';
  setShelfMessage(visionReady === false ? 'Nebius is not connected. You can still confirm a manual count.' : '');
}

function beginReview(value, basis, version) {
  reviewBasis = basis;
  reviewVersion = version;
  confirmedCount.value = value ?? '';
  countReview.hidden = false;
  confirmedCount.focus();
}

shelfProduct.addEventListener('change', () => {
  updateShelfStock();
  resetReview();
});
shelfPhoto.addEventListener('change', () => {
  resetReview();
  if (photoUrl) URL.revokeObjectURL(photoUrl);
  const photo = shelfPhoto.files[0];
  shelfPreview.hidden = !photo;
  if (photo) {
    photoUrl = URL.createObjectURL(photo);
    shelfPreview.src = photoUrl;
  } else {
    shelfPreview.removeAttribute('src');
  }
});

analyzePhoto.addEventListener('click', async () => {
  const photo = shelfPhoto.files[0];
  if (!photo || !['image/jpeg', 'image/png', 'image/webp'].includes(photo.type) || photo.size > 4 * 1024 * 1024) {
    setShelfMessage('Choose a JPG, PNG, or WebP shelf photo up to 4 MB.', true);
    return;
  }
  resetReview();
  setBusy(true);
  const version = confirmedVersion(shelfProduct.value);
  setShelfMessage('Nebius is checking the photo…');
  try {
    const response = await fetch(`/api/shelf-check?product=${encodeURIComponent(shelfProduct.value)}`, {
      method: 'POST', headers: { 'Content-Type': photo.type }, body: photo,
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Could not read the shelf photo.');
    document.getElementById('shelfSuggested').textContent = data.count ?? 'Unreadable';
    document.getElementById('shelfNotes').textContent = data.notes;
    setShelfMessage(data.needsReview ? 'Check the shelf before confirming. Some rolls may be hidden.' : 'Review the suggestion and confirm the count you see on the shelf.');
    beginReview(data.count, data.count === null ? 'manual' : 'photo', version);
  } catch (error) {
    setShelfMessage(error.message || 'Photo check failed. You can count manually.', true);
  } finally {
    setBusy(false);
  }
});

manualCount.addEventListener('click', () => {
  resetReview();
  beginReview(null, 'manual', confirmedVersion(shelfProduct.value));
  setShelfMessage('Count the rolls on the shelf and enter the total.');
});

shelfForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!reviewBasis || busy || !confirmedCount.reportValidity()) return;
  setBusy(true);
  try {
    const response = await fetch('/api/stock/confirm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId: shelfProduct.value, count: confirmedCount.valueAsNumber, version: reviewVersion, basis: reviewBasis }),
    });
    const data = await response.json();
    if (response.status === 409) {
      resetReview();
      await refreshStock();
    }
    if (!response.ok) throw new Error(data.error || 'Could not save the count.');
    receiveStock(data);
    resetReview();
    setShelfMessage('Count confirmed. Shoppers can see the updated stock.');
  } catch (error) {
    setShelfMessage(error.message || 'Could not save the count.', true);
  } finally {
    setBusy(false);
  }
});

updateShelfStock();
refreshStock();
window.addEventListener('focus', () => { if (!busy) refreshStock(); });
