import React, { useEffect, useMemo, useRef, useState } from 'react';
import api from '../../../shared/utils/api';

// Storefront pages an admin can point a button at.
const STATIC_PAGES = [
  ['Home', '/'],
  ['All products', '/products'],
  ['Categories', '/categories'],
  ['All categories', '/categories'],
  ['Brands', '/brands'],
  ['Offers & deals', '/products?offerType=any'],
  ['Bundles', '/bundles'],
  ['Cart', '/cart'],
  ['Wishlist', '/wishlist'],
  ['My orders', '/orders'],
  ['Track order', '/orders/track'],
  ['Profile', '/profile'],
  ['Stores', '/stores'],
  ['About us', '/about'],
  ['Contact us', '/contact'],
  ['Request a quote (RFQ)', '/rfq'],
  ['Request samples', '/samples'],
  ['Subscription plans', '/plans'],
  ['Referral & rewards', '/referral'],
  ['Contractor registration', '/contractor-registration'],
  ['Designer registration', '/designer-registration'],
  ['Builder registration', '/builder-registration'],
  ['AI designer quiz', '/designer-quiz'],
  ['AI room visualizer', '/ai-room-visualizer'],
  ['AI mood board', '/ai-mood-board'],
  ['AI cost estimator', '/cost-estimator'],
  ['AI BOQ generator', '/boq-generator'],
  ['AI quotation generator', '/quotation-generator'],
  ['Journey', '/journey'],
  ['Cancellation policy', '/policies/cancellation'],
  ['Returns policy', '/policies/returns'],
  ['Refund policy', '/policies/refund'],
  ['Terms & conditions', '/terms'],
  ['Login', '/login'],
  ['Sign up', '/signup'],
].map(([label, url]) => ({ group: 'Pages', label, url }));

let categoryCache = null;
const loadCategoryOptions = async () => {
  if (categoryCache) return categoryCache;
  try {
    const res = await api.get('/categories');
    const list = Array.isArray(res.data?.data) ? res.data.data : [];
    categoryCache = list
      .filter((c) => c?.name)
      .map((c) => ({
        group: 'Categories',
        label: c.name,
        url: `/category/${c.slug || String(c.name).toLowerCase().replace(/\s+/g, '-')}`,
      }));
  } catch {
    categoryCache = [];
  }
  return categoryCache;
};

/**
 * Searchable destination picker for button links. Type to filter pages/categories and pick one,
 * or type any custom path / full URL (it is kept as typed).
 * `className` styles the text input so it matches the surrounding form.
 */
const PageLinkSelect = ({ value = '', onChange, className = '', placeholder = 'Select a page or type a URL' }) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [categories, setCategories] = useState(categoryCache || []);
  const wrapRef = useRef(null);

  useEffect(() => {
    let alive = true;
    loadCategoryOptions().then((c) => alive && setCategories(c));
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => { if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  const options = useMemo(() => [...STATIC_PAGES, ...categories], [categories]);
  const current = options.find((o) => o.url === value);

  const q = query.trim().toLowerCase();
  const filtered = q
    ? options.filter((o) => o.label.toLowerCase().includes(q) || o.url.toLowerCase().includes(q))
    : options;
  const groups = ['Pages', 'Categories'].map((g) => [g, filtered.filter((o) => o.group === g)]).filter(([, l]) => l.length);

  const pick = (url) => { onChange(url); setQuery(''); setOpen(false); };

  return (
    <div ref={wrapRef} className="relative" data-no-drag>
      <input
        type="text"
        value={open ? query : value}
        onFocus={() => { setQuery(''); setOpen(true); }}
        onChange={(e) => { setQuery(e.target.value); onChange(e.target.value); setOpen(true); }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setOpen(false);
          if (e.key === 'Enter' && open) { e.preventDefault(); if (filtered[0] && q) pick(filtered[0].url); else setOpen(false); }
        }}
        className={className}
        placeholder={placeholder}
        autoComplete="off"
      />
      {current && !open && (
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-medium text-gray-400 max-w-[45%] truncate">
          {current.label}
        </span>
      )}
      {open && (
        <div className="absolute left-0 right-0 top-full mt-1 z-50 max-h-64 overflow-y-auto rounded-xl border border-gray-200 bg-white shadow-xl py-1">
          {groups.length === 0 ? (
            <p className="px-3 py-3 text-xs text-gray-500">
              No matching page. The text you typed will be used as the link.
            </p>
          ) : (
            groups.map(([g, list]) => (
              <div key={g}>
                <p className="px-3 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-gray-400">{g}</p>
                {list.map((o) => (
                  <button
                    key={o.group + o.url}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pick(o.url)}
                    className={`w-full text-left px-3 py-1.5 text-sm flex items-center justify-between gap-3 hover:bg-gray-50 ${o.url === value ? 'bg-teal-50 text-teal-700' : 'text-gray-800'}`}
                  >
                    <span className="truncate">{o.label}</span>
                    <span className="text-[11px] text-gray-400 shrink-0">{o.url}</span>
                  </button>
                ))}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};

export default PageLinkSelect;
