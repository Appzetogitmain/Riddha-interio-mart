const STORAGE_KEY = 'cached_logistics_estimate';

export function buildLogisticsCacheKey(cart = [], address = null) {
  const itemsKey = (cart || [])
    .map((i) => `${i.product || i._id || i.id}:${i.quantity || 1}`)
    .sort()
    .join('|');
  const addrKey = address
    ? `${address._id || ''}:${address.latitude ?? ''},${address.longitude ?? ''}:${address.pincode || ''}`
    : 'none';
  return `${itemsKey}__${addrKey}`;
}

export function getCachedLogisticsEstimate(cart = [], address = null) {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.key === buildLogisticsCacheKey(cart, address) && parsed?.data) {
      return parsed.data;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function setCachedLogisticsEstimate(cart = [], address = null, data = null) {
  try {
    if (!data) return;
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ key: buildLogisticsCacheKey(cart, address), data })
    );
  } catch {
    // ignore storage errors
  }
}
