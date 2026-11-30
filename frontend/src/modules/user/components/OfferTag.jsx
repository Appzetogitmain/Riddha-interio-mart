import React from 'react';

// "🏷 90% OFF · Today's Deals" — shown wherever a live seller/admin offer lowered the price.
// `offer` = product.appliedOffer; `price` = original price; `discountPrice` = price after the offer.
const OfferTag = ({ offer, price, discountPrice, variant = 'chip', className = '' }) => {
  if (!offer) return null;
  const base = Number(price) || 0;
  const now = Number(discountPrice) || 0;
  const hasCut = base > 0 && now > 0 && now < base;
  const pct = hasCut ? Math.round((1 - now / base) * 100) : 0;
  const saved = hasCut ? Math.round(base - now) : 0;

  // How the provider set the offer: flat amount, percentage, or a fixed price
  const money = (n) => `₹${Number(n).toLocaleString('en-IN')}`;
  let label = pct > 0 ? `${pct}% OFF` : '';
  if (offer.discountType === 'flat' && Number(offer.discountValue) > 0) label = `${money(offer.discountValue)} OFF`;
  else if (offer.discountType === 'percentage' && Number(offer.discountValue) > 0) label = `${Number(offer.discountValue)}% OFF`;
  else if (offer.discountType === 'fixedPrice' && hasCut) label = `Special price ${money(now)}`;

  if (variant === 'banner') {
    return (
      <div className={`flex items-start gap-3 rounded-xl border border-[#189D91]/30 bg-[#189D91]/5 px-4 py-3 ${className}`}>
        <span className="text-lg leading-none">🏷</span>
        <div className="min-w-0">
          <p className="text-sm font-bold text-[#0D5C55]">
            {label ? `${label} with ${offer.type}` : offer.type}
          </p>
          {saved > 0 && (
            <p className="text-xs text-slate-700 mt-0.5">
              You save ₹{saved.toLocaleString('en-IN')} · <span className="line-through text-slate-400">₹{base.toLocaleString('en-IN')}</span> → <b>₹{now.toLocaleString('en-IN')}</b>
            </p>
          )}
          {offer.title && <p className="text-xs text-slate-500 mt-0.5">{offer.title}</p>}
        </div>
      </div>
    );
  }

  return (
    <span className={`inline-flex w-fit max-w-full items-center gap-1 rounded-md bg-[#189D91]/10 px-1.5 py-0.5 text-[9px] md:text-[10px] font-bold text-[#0D5C55] truncate ${className}`}>
      🏷 {label ? `${label} · ` : ''}{offer.type}
    </span>
  );
};

export default OfferTag;
