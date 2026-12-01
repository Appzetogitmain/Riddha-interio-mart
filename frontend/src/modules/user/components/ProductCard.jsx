import React, { useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { FiShoppingCart, FiMinus, FiPlus, FiHeart } from 'react-icons/fi';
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
      className="absolute top-3 right-3 md:top-4 md:right-4 z-10 w-8 h-8 md:w-9 md:h-9 rounded-full bg-white/80 backdrop-blur-md shadow-md flex items-center justify-center transition-all duration-300 hover:scale-110 active:scale-90"
    >
      <FiHeart
        className={`w-4 h-4 md:w-[18px] md:h-[18px] transition-colors duration-300 ${wishlisted ? 'text-red-500 fill-red-500' : 'text-gray-500'}`}
        fill={wishlisted ? 'currentColor' : 'none'}
      />
    </button>
  );
};

/** Trending badge — shows 🔥 for high-demand products */
const TrendingBadge = () => (
  <span className="bg-orange-500 text-white text-[9px] md:text-[11px] font-bold px-2 py-1 md:px-3 md:py-1.5 rounded-lg uppercase tracking-wide shadow-sm flex items-center gap-1 whitespace-nowrap">
    🔥 Trending
  </span>
);

/** Discount percentage badge */
const DiscountBadge = ({ percent }) => (
  <span className="bg-[#E8F5E9]/90 backdrop-blur-md text-[#2E7D32] text-[9px] md:text-[11px] font-black px-2 py-0.5 md:px-2.5 md:py-1 rounded-lg shadow-sm ml-1.5">
    {percent}% OFF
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
  
  // Apply B2B pricing logic
  const isB2bEligible = user?.userType === 'enterpriser' && 
                        product.b2bPrice && 
                        Number(product.b2bPrice) > 0;
  
  if (isB2bEligible) {
    displayPrice = Number(product.b2bPrice);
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
        className={`relative block overflow-hidden shrink-0 bg-white ${isList ? 'w-full aspect-[4/3] md:aspect-auto md:h-64' : (isCompact ? 'h-36 md:h-40 w-full' : 'aspect-[4/3.2] md:aspect-auto md:h-52 w-full')
          }`}
      >
        <ProductImage
          src={productImage}
          alt={product.name}
          loading="lazy"
          className={`h-full w-full ${isList ? 'object-cover' : 'object-contain'}`}
        />


        {/* Top Choice Badge + Discount Badge (left cluster) */}
        <div className="absolute top-2 left-2 md:top-4 md:left-4 flex flex-col gap-2 z-10">
          {isList ? (
             discountPercent > 0 && (
               <div className="w-10 h-10 md:w-12 md:h-12 bg-[#B71C1C] rounded-full flex flex-col items-center justify-center text-white shadow-lg border-2 border-white/20">
                 <span className="text-[8px] md:text-[10px] font-black leading-none">{discountPercent}%</span>
                 <span className="text-[7px] md:text-[8px] font-bold uppercase">Off</span>
               </div>
             )
          ) : (
            <>
              {!isCompact && (
                <div className="flex items-center gap-2">
                  <span className="bg-[#E6F6F4] text-[#189D91] text-[9px] md:text-[11px] font-bold px-2 py-1 md:px-3 md:py-1.5 rounded-lg uppercase tracking-wide shadow-sm whitespace-nowrap">
                    Top Choice
                  </span>
                  {isTrending && <TrendingBadge />}
                </div>
              )}
              {discountPercent > 0 && <DiscountBadge percent={discountPercent} />}
            </>
          )}
        </div>

        {/* Wishlist Button (top-right) */}
        <WishlistButton product={product} />

        {/* Bestseller badge (text / colours / position come from admin settings) */}
        <ProductBadge badge={display.badge} />

      </Link>

      <div className={`flex-1 min-w-0 p-3 flex flex-col justify-between ${isList ? 'space-y-2 md:space-y-2.5' : 'space-y-1'}`}>
        <Link to={`/products/${productId}`} className="space-y-0 md:space-y-1 block hover:opacity-80 transition-opacity">
          <h3 className={`text-[13px] md:text-base font-display font-semibold text-black leading-tight line-clamp-1`}>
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
              <span className={`text-[16px] md:text-lg font-black tracking-tight whitespace-nowrap ${isList ? 'text-[#B71C1C]' : 'text-black'}`}>
                ₹{displayPriceString}
                {isList && <span className="ml-1 text-[9px] md:text-[11px] text-gray-400 font-medium">incl. GST</span>}
              </span>
              {originalPrice > displayPrice && (
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[10px] md:text-sm text-gray-300 line-through font-medium">
                    {isList && "MRP: "}₹{originalPriceString}
                  </span>
                  {isList && (
                    <span className="text-[10px] md:text-[11px] font-bold text-[#B71C1C] italic whitespace-nowrap">({discountPercent}% off)</span>
                  )}
                </div>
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
              className={`!rounded-xl !border-[#189D91] !text-[#189D91] hover:!bg-[#189D91]/10 text-[11px] md:text-[13px] !py-2 whitespace-nowrap`}
            />

            {quantity === 0 ? (
              <button
                onClick={(e) => { e.preventDefault(); addToCart(product); }}
                className={`w-full flex items-center justify-center gap-1.5 bg-[#189D91] hover:bg-[#14847a] text-white px-3 py-2 rounded-xl text-[11px] md:text-[13px] font-bold shadow-sm transition-all active:scale-[0.98] whitespace-nowrap`}
              >
                <FiShoppingCart className="w-3.5 h-3.5 md:w-4 md:h-4 shrink-0" />
                Add to Cart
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
    </div>
  );
};

export default ProductCard;

