import React, { useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { FiShoppingCart, FiMinus, FiPlus, FiHeart, FiX } from 'react-icons/fi';
import { motion } from 'framer-motion';
import { useCart } from '../data/CartContext';
import { useWishlist } from '../data/WishlistContext';
import { useUser } from '../data/UserContext';
import OptimizedImage from '../../../shared/components/OptimizedImage';
import Button from '../../../shared/components/Button';
// Requirement A — per-card B2B quote & sample entry points
import RequestQuoteButton from './RFQ/RequestQuoteButton';
import ProductBadge from './ProductBadge';
import OfferTag from './OfferTag';
import StarRating from './StarRating';
import { useProductDisplay } from '../../../shared/hooks/useDisplayConfig';
import RequestSampleButton from './Samples/RequestSampleButton';
import ProductImage from '../../../shared/components/ProductImage';

/* ─── Reusable Sub-Components (Enhancement Overlays) ─── */

/** Wishlist heart toggle — uses global context with localStorage persistence */
const WishlistButton = ({ product }) => {
  const { toggleWishlist, isInWishlist } = useWishlist();
  const productId = product._id || product.id;
  const wishlisted = isInWishlist(productId);

  const toggle = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    toggleWishlist(product);
  }, [product, toggleWishlist]);

  return (
    <button
      onClick={toggle}
      aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
      className="absolute top-2 right-2 sm:top-3 sm:right-3 md:top-4 md:right-4 z-10 w-7 h-7 sm:w-8 sm:h-8 md:w-9 md:h-9 rounded-full bg-white/80 backdrop-blur-md shadow-md flex items-center justify-center transition-all duration-300 hover:scale-110 active:scale-90"
    >
      <FiHeart
        className={`w-3.5 h-3.5 sm:w-4 sm:h-4 md:w-[18px] md:h-[18px] transition-colors duration-300 ${wishlisted ? 'text-red-500 fill-red-500' : 'text-gray-500'}`}
        fill={wishlisted ? 'currentColor' : 'none'}
      />
    </button>
  );
};

/** Trending badge — shows 🔥 for high-demand products */
const TrendingBadge = () => (
  <span className="bg-orange-500 text-white text-[8px] md:text-[9px] font-bold px-1.5 py-0.5 md:px-2 rounded-md uppercase tracking-wide shadow-sm flex items-center gap-0.5 whitespace-nowrap">
    🔥 Trending
  </span>
);

/** Stock status indicator — small inline green dot */
const StockIndicator = ({ stock }) => {
  // In this project, countInStock = 0 means "Unlimited" (always in stock)
  const isInStock = stock === 0 || stock > 0;
  if (!isInStock) return null;

  return (
    <span className="inline-flex items-center gap-1 text-[7px] md:text-[10px] font-bold text-[#2E7D32]">
      <span className="w-1.5 h-1.5 md:w-2 md:h-2 rounded-full bg-[#4CAF50] inline-block animate-pulse" />
      In Stock • Fast Delivery
    </span>
  );
};

/* ─── Main ProductCard Component ─── */

const ProductCard = ({ product, index = 0, variant = 'grid' }) => {
  const { addToCart, getItemQuantity, updateQuantity } = useCart();
  const { user } = useUser();
  const [variantModalOpen, setVariantModalOpen] = useState(false);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const productVariants = Array.isArray(product.variants) ? product.variants : [];
  const hasVariants = productVariants.length > 0;

  const productId = product.id || product._id;
  const quantity = getItemQuantity(productId);
  const isList = variant === 'list';
  const isMinimal = variant === 'minimal';
  const isCompact = variant === 'compact'; // shorter card for carousels
  const display = useProductDisplay(product);

  const originalPrice = Number(product.price || 0);

  // discountPrice is valid only if > 0, less than full price, and at least 50% of it
  const parsedDiscount = Number(product.discountPrice || 0);
  const validDiscount = parsedDiscount > 0 && parsedDiscount < originalPrice && (parsedDiscount >= originalPrice * 0.5 || Boolean(product.appliedOffer));
  
  let displayPrice = validDiscount ? parsedDiscount : originalPrice;
  
  // Apply B2B pricing logic (matches pricingService: requires qty >= b2bMinQty)
  const normalizedUserType = String(user?.userType || '').toLowerCase().trim();
  const isEnterpriseUser = normalizedUserType === 'enterpriser' || normalizedUserType === 'enterprise';
  const b2bMinQty = Number(product.b2bMinQty) || 1;
  const activeQty = quantity > 0 ? quantity : 1;
  const b2bPriceNum = Number(product.b2bPrice || 0);
  const isB2bEligible = isEnterpriseUser &&
                        b2bPriceNum > 0 &&
                        activeQty >= b2bMinQty;

  if (isB2bEligible) {
    displayPrice = b2bPriceNum;
  }

  const displayPriceString = displayPrice != null ? Number(displayPrice).toLocaleString() : '0';
  const originalPriceString = originalPrice != null ? Number(originalPrice).toLocaleString() : '0';
  const rawImage = product.image || (product.images && product.images.length > 0 ? product.images[0] : '');
  const productImage = rawImage;

  const discountPercent = originalPrice > displayPrice
    ? Math.round((1 - displayPrice / originalPrice) * 100)
    : 0;

  // Derive "trending" from high discount or explicit flag
  const isTrending = product.isTrending === true || discountPercent >= 15;

  const getDeliveryEstimate = () => {
    const idString = String(productId || '');
    let charCodeSum = 0;
    for (let i = 0; i < idString.length; i++) {
      charCodeSum += idString.charCodeAt(i);
    }
    const daysToAdd = (charCodeSum % 3) + 1; // 1, 2, or 3 days
    
    const deliveryDate = new Date();
    deliveryDate.setDate(deliveryDate.getDate() + daysToAdd);
    
    if (daysToAdd === 1) {
      return 'Tomorrow';
    }
    
    return deliveryDate.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric'
    });
  };

  return (
    <div
      className={`group bg-white ${isMinimal ? 'rounded-xl' : 'rounded-2xl md:rounded-3xl border border-soft-oatmeal/10'} shadow-sm hover:shadow-2xl transition-all duration-500 overflow-hidden h-full ${isList ? 'flex flex-col' : 'flex flex-col'
        }`}
    >
      <Link
        to={`/products/${productId}`}
        className={`relative block overflow-hidden shrink-0 bg-white ${isList ? 'w-full aspect-[4/3] md:aspect-auto md:h-64' : (isCompact ? 'h-36 md:h-40 w-full' : 'aspect-square md:aspect-auto md:h-72 w-full')
          }`}
      >
        <ProductImage
          src={productImage}
          alt={product.name}
          loading="lazy"
          className="h-full w-full object-cover"
        />


        {/* Top Choice / Trending badges (left cluster) */}
        <div className="absolute top-2 left-2 md:top-4 md:left-4 flex flex-row flex-wrap items-center gap-1 z-10 max-w-[calc(100%-2.75rem)] sm:max-w-[calc(100%-3.5rem)] md:max-w-[calc(100%-4rem)]">
          <ProductBadge badge={display.badge} />
          {!isList && !isCompact && (
            <div className="flex items-center gap-1 flex-wrap">
              <span className="bg-[#E6F6F4] text-[#189D91] text-[8px] md:text-[9px] font-bold px-1.5 py-0.5 md:px-2 rounded-md uppercase tracking-wide shadow-sm whitespace-nowrap">
                Top Choice
              </span>
              {isTrending && <TrendingBadge />}
            </div>
          )}
        </div>

        {/* Wishlist Button (top-right) */}
        <WishlistButton product={product} />

      </Link>

      <div className={`flex-1 min-w-0 p-2 sm:p-3 flex flex-col justify-between ${isList ? 'space-y-2 md:space-y-2.5' : 'space-y-1'}`}>
        <Link to={`/products/${productId}`} className="space-y-0 md:space-y-1 block hover:opacity-80 transition-opacity">
          <h3 className={`text-[12px] sm:text-[13px] md:text-base font-display font-semibold text-black leading-tight line-clamp-1`}>
            {product.name}
          </h3>
          <h4 className="text-[9px] md:text-xs font-medium text-gray-400">
            {product.category}
          </h4>
          {display.showRating && <StarRating rating={display.rating} count={display.reviewCount} size={11} className="mt-0.5" />}
          {isList && product.description && (
            <p className="text-[10px] md:text-[13px] text-gray-500 line-clamp-2 leading-snug mt-1">
              {product.description}
            </p>
          )}
        </Link>

        <div className="flex items-center justify-between gap-2 md:gap-4 min-w-0 mt-auto">
          <Link to={`/products/${productId}`} className="min-w-0 flex-1 flex flex-col hover:opacity-80 transition-opacity">
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className={`text-[14px] sm:text-[16px] md:text-lg font-black tracking-tight whitespace-nowrap ${isList ? 'text-[#B71C1C]' : 'text-black'}`}>
                ₹{displayPriceString}
                {isList && <span className="ml-1 text-[9px] md:text-[11px] text-gray-400 font-medium">incl. GST</span>}
              </span>
              {originalPrice > displayPrice && (
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[10px] md:text-sm text-gray-300 line-through font-medium">
                    {isList && "MRP: "}₹{originalPriceString}
                  </span>
                  {discountPercent > 0 && (
                    <span className="text-[10px] md:text-[11px] font-bold text-[#B71C1C] italic whitespace-nowrap">({discountPercent}% off)</span>
                  )}
                </div>
              )}
              {isEnterpriseUser && b2bPriceNum > 0 && !isB2bEligible && (
                <span className="text-[10px] font-semibold text-[#189D91] whitespace-nowrap">
                  B2B: ₹{b2bPriceNum.toLocaleString('en-IN')} on {b2bMinQty}+ pcs
                </span>
              )}
            </div>
            <OfferTag offer={product.appliedOffer} price={originalPrice} discountPrice={product.discountPrice} className="mt-1" />
            {!isList && !isCompact && (
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="text-[8px] md:text-[11px] text-gray-400 font-medium">
                  Incl. GST {product.unitValue && product.unit && product.unit !== 'piece' && (
                    <span className="ml-1 text-[#189D91] font-bold">• {product.unitValue} {product.unit.toUpperCase()}</span>
                  )}
                </span>
                <StockIndicator stock={product.countInStock} />
              </div>
            )}
          </Link>

        </div>

        {/* Compact Delivery Estimate UI */}
        <div className="pt-1.5 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap text-[9px] md:text-[11px] text-slate-500">
          <span className="flex items-center gap-1">
            <span className="text-[#189D91] text-xs">🚚</span>
            <span>Delivery by: <span className="font-semibold text-slate-700">{getDeliveryEstimate()}</span></span>
          </span>
          {isList && (
            <span className="inline-flex items-center gap-1 font-bold text-[#189D91] whitespace-nowrap">
              <span>⚡</span>
              Fast Delivery
            </span>
          )}
        </div>

        {/* ── Actions pinned to the bottom of the card ── */}
        <div className="mt-auto pt-0.5 flex flex-col gap-1.5">
          {/* Sample request (only renders for sampleable products) */}
          <div className="empty:hidden">
            <RequestSampleButton
              product={product}
              variant="outline"
              size="sm"
              label="Sample"
              className="w-full !rounded-lg !border-[#189D91] !text-[#189D91] hover:!bg-[#189D91]/10 text-[10px] md:text-[12px] !py-2"
            />
          </div>

          {/* Bulk quote + Add to Cart side by side */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <RequestQuoteButton
              products={[{
                productId,
                productDescription: product.name,
                quantity: '',
                unit: 'pcs'
              }]}
              source="product-card"
              categoryId={product.categoryId || product.category?._id || null}
              categoryName={typeof product.category === 'string' ? product.category : product.category?.name || ''}
              variant="outline"
              size="sm"
              label="Bulk quote"
              fullWidth
              className={`!rounded-xl !border-[#189D91] !text-[#189D91] hover:!bg-[#189D91]/10 text-[10px] sm:text-[11px] md:text-[13px] !py-1.5 sm:!py-2 whitespace-nowrap`}
            />

            {quantity === 0 ? (
              <button
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (hasVariants) {
                    setSelectedVariantIdx(0);
                    setVariantModalOpen(true);
                  } else {
                    addToCart(product);
                  }
                }}
                className={`w-full flex items-center justify-center gap-1.5 bg-[#189D91] hover:bg-[#14847a] text-white px-2 sm:px-3 py-1.5 sm:py-2 rounded-xl text-[10px] sm:text-[11px] md:text-[13px] font-bold shadow-sm transition-all active:scale-[0.98] whitespace-nowrap`}
              >
                <FiShoppingCart className="w-3.5 h-3.5 md:w-4 md:h-4 shrink-0" />
                {hasVariants ? 'Select Option' : 'Add to Cart'}
              </button>
            ) : (
              <div className="w-full flex items-center justify-between bg-gray-50 rounded-xl border border-gray-200 px-1">
                <button
                  onClick={(e) => { e.preventDefault(); updateQuantity(productId, quantity - 1); }}
                  className="w-8 h-9 flex items-center justify-center text-gray-600 hover:text-[#189D91] transition-colors active:scale-90 outline-none"
                >
                  <FiMinus className="w-4 h-4" />
                </button>
                <span className="text-sm font-bold text-gray-800">{quantity}</span>
                <button
                  onClick={(e) => { e.preventDefault(); addToCart(product); }}
                  className="w-8 h-9 flex items-center justify-center text-gray-600 hover:text-[#189D91] transition-colors active:scale-90 outline-none"
                >
                  <FiPlus className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {variantModalOpen && hasVariants && (
        <div
          className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); setVariantModalOpen(false); }}
        >
          <div
            className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden max-h-[85vh] flex flex-col"
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}
          >
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#189D91]">Select Variant</p>
                <h4 className="text-sm font-bold text-gray-900 truncate">{product.name}</h4>
              </div>
              <button
                type="button"
                onClick={() => setVariantModalOpen(false)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100"
                aria-label="Close variant selector"
              >
                <FiX size={18} />
              </button>
            </div>
            <div className="p-4 space-y-2.5 overflow-y-auto">
              {productVariants.map((v, idx) => {
                const attrText = v.attributes
                  ? Object.entries(v.attributes).map(([k, val]) => `${k}: ${val}`).join(' • ')
                  : (v.sku || `Option ${idx + 1}`);
                const vPrice = Number(v.discountPrice || 0) > 0 && Number(v.discountPrice) < Number(v.price || 0)
                  ? Number(v.discountPrice)
                  : Number(v.price || displayPrice);
                const isSelected = idx === selectedVariantIdx;
                return (
                  <button
                    key={v._id || idx}
                    type="button"
                    onClick={() => setSelectedVariantIdx(idx)}
                    className={`w-full text-left p-3 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                      isSelected ? 'border-[#189D91] bg-[#189D91]/5' : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-gray-900 truncate">{attrText || `Option ${idx + 1}`}</p>
                      {v.sku && <p className="text-[10px] text-gray-400 mt-0.5">SKU: {v.sku}</p>}
                    </div>
                    <span className="text-xs font-black text-gray-900 shrink-0">₹{vPrice.toLocaleString('en-IN')}</span>
                  </button>
                );
              })}
            </div>
            <div className="p-4 border-t border-gray-100 flex items-center gap-2.5">
              <Link
                to={`/products/${productId}`}
                onClick={() => setVariantModalOpen(false)}
                className="px-4 py-2.5 rounded-xl border border-gray-200 text-xs font-bold text-gray-700 hover:bg-gray-50"
              >
                View Details
              </Link>
              <button
                type="button"
                onClick={() => {
                  const chosen = productVariants[selectedVariantIdx] || null;
                  addToCart(product, 1, chosen);
                  setVariantModalOpen(false);
                }}
                className="flex-1 py-2.5 rounded-xl bg-[#189D91] hover:bg-[#14847a] text-white text-xs font-bold"
              >
                Add to Cart
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProductCard;

