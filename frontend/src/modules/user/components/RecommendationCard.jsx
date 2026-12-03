import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Sparkles, Heart, ShoppingCart, Star, Info } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../../shared/utils/api';
import { useCart } from '../data/CartContext';
import ProductBadge from './ProductBadge';
import StarRating from './StarRating';
import { useProductDisplay } from '../../../shared/hooks/useDisplayConfig';
import ProductImage from '../../../shared/components/ProductImage';

const RecommendationCard = ({ item, onExplain, onTrack, compactMobile = false }) => {
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const [isWishlisted, setIsWishlisted] = useState(false);

  const productId = item._id || item.id;
  const name = item.name || 'Featured Product';
  const price = item.price || 0;
  const discountPrice = item.discountPrice;
  const image = item.image || item.images?.[0] || '';
  const display = useProductDisplay(item);
  const reason = item.reason || item.aiExplanation || 'Recommended for your style';
  const category = item.category || 'Interior';

  const handleCardClick = () => {
    if (onTrack) onTrack(productId, 'click');
    api.post('/recommendations/track', { productId, action: 'click', context: 'homepage' }).catch(() => {});
    if (productId) {
      navigate(`/products/${productId}`);
    }
  };

  const handleWishlist = (e) => {
    e.stopPropagation();
    e.preventDefault();
    setIsWishlisted(!isWishlisted);
    toast.success(!isWishlisted ? 'Saved to Wishlist' : 'Removed from Wishlist');
    api.post('/recommendations/track', { productId, action: 'wishlist', context: 'card' }).catch(() => {});
  };

  const handleAddToCart = async (e) => {
    e.stopPropagation();
    e.preventDefault();
    const result = await addToCart({ ...item, _id: productId, image, images: item.images || (image ? [image] : []) });
    if (!result?.needsVariant && !result?.capped) {
      toast.success(`Added ${name} to Cart!`);
    }
    api.post('/recommendations/track', { productId, action: 'cart', context: 'card' }).catch(() => {});
  };

  return (
    <div 
      onClick={handleCardClick}
      className={`group relative bg-white border border-gray-100 shadow-xs hover:shadow-xl transition-all duration-300 flex flex-col justify-between h-full w-full hover:-translate-y-1 cursor-pointer ${
        compactMobile ? 'rounded-xl sm:rounded-2xl p-2 sm:p-3' : 'rounded-2xl p-3'
      }`}
    >
      {/* AI Recommendation Badge — luxury dark slate with teal hairline border */}
      <div className={`absolute z-10 flex items-center bg-[#0F172A] text-white font-bold rounded-full shadow-md border border-[#189D91]/40 ${
        compactMobile
          ? 'top-2.5 left-2.5 sm:top-4 sm:left-4 gap-1 sm:gap-1.5 px-1.5 py-0.5 sm:px-3 sm:py-1 text-[9px] sm:text-[11px] max-w-[calc(100%-3.25rem)] sm:max-w-[calc(100%-4.5rem)]'
          : 'top-4 left-4 gap-1.5 px-3 py-1 text-[11px]'
      }`}>
        <Sparkles className={`text-amber-300 animate-pulse shrink-0 ${compactMobile ? 'w-2.5 h-2.5 sm:w-3.5 sm:h-3.5' : 'w-3.5 h-3.5'}`} />
        <span className={`truncate ${compactMobile ? 'sm:max-w-[140px]' : 'max-w-[140px]'}`}>{reason}</span>
      </div>

      {/* Wishlist Button */}
      <button
        onClick={handleWishlist}
        className={`absolute z-10 bg-white/90 hover:bg-white backdrop-blur-md rounded-full shadow-md transition-transform active:scale-95 border border-gray-200 ${
          compactMobile ? 'top-2.5 right-2.5 sm:top-4 sm:right-4 p-1.5 sm:p-2' : 'top-4 right-4 p-2'
        }`}
      >
        <Heart className={`${compactMobile ? 'w-3.5 h-3.5 sm:w-4 sm:h-4' : 'w-4 h-4'} ${isWishlisted ? 'fill-red-500 text-red-500' : 'text-gray-700'}`} />
      </button>

      {/* Product Image */}
      <div className={`relative w-full overflow-hidden bg-gray-50 ${
        compactMobile ? 'h-32 sm:h-48 rounded-lg sm:rounded-xl mb-2 sm:mb-3' : 'h-48 rounded-xl mb-3'
      }`}>
        <ProductImage
          src={image}
          alt={name}
          loading="lazy"
          className="w-full h-full object-cover"
        />
        <div className={`absolute left-1 z-10 flex flex-col items-start max-w-[70%] ${compactMobile ? 'top-8 sm:top-12' : 'top-12'}`}>
          <ProductBadge badge={display.badge} />
        </div>
        {onExplain && (
          <button
            onClick={(e) => { e.stopPropagation(); onExplain(item); }}
            className={`absolute bg-gray-950/90 hover:bg-black text-white font-bold flex items-center shadow-md border border-gray-700 z-10 ${
              compactMobile
                ? 'bottom-1.5 right-1.5 sm:bottom-2 sm:right-2 px-1.5 py-0.5 sm:px-2.5 sm:py-1 text-[9px] sm:text-[10px] rounded-md sm:rounded-lg gap-1 sm:gap-1.5 max-w-[calc(100%-0.75rem)]'
                : 'bottom-2 right-2 px-2.5 py-1 text-[10px] rounded-lg gap-1.5'
            }`}
          >
            <Info className={`text-[#189D91] shrink-0 ${compactMobile ? 'w-3 h-3 sm:w-3.5 sm:h-3.5' : 'w-3.5 h-3.5'}`} />
            <span className="truncate">Why Recommended?</span>
          </button>
        )}
      </div>

      {/* Card Info */}
      <div className="flex-1 flex flex-col justify-between min-w-0">
        <div>
          <span className={`uppercase tracking-wider text-[#189D91] font-extrabold block truncate ${
            compactMobile ? 'text-[9px] sm:text-[11px]' : 'text-[11px]'
          }`}>{category}</span>
          <Link to={`/products/${productId}`} title={name} onClick={(e) => e.stopPropagation()} className={`block font-bold text-gray-900 hover:text-[#189D91] line-clamp-2 mt-0.5 break-words ${
            compactMobile ? 'text-xs sm:text-sm leading-4 sm:leading-5 min-h-[2rem] sm:min-h-[2.5rem]' : 'text-sm leading-5 min-h-[2.5rem]'
          }`}>
            {name}
          </Link>
          
          {display.showRating && <StarRating rating={display.rating} count={display.reviewCount} size={compactMobile ? 11 : 12} className="mt-1 sm:mt-1.5" />}
        </div>

        {/* Price & Cart */}
        <div className={`border-t border-gray-100 ${
          compactMobile
            ? 'flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mt-2 sm:mt-3 pt-2 sm:pt-3'
            : 'flex items-center justify-between mt-3 pt-3'
        }`}>
          <div className="min-w-0">
            <span className={`font-extrabold text-gray-900 ${compactMobile ? 'text-sm sm:text-base' : 'text-base'}`}>₹{price.toLocaleString()}</span>
            {discountPrice && (
              <span className={`font-medium text-gray-400 line-through ml-1.5 ${compactMobile ? 'text-[10px] sm:text-xs' : 'text-xs'}`}>₹{discountPrice.toLocaleString()}</span>
            )}
          </div>
          <button
            onClick={handleAddToCart}
            className={`bg-[#189D91] hover:bg-[#127F75] text-white shadow-xs hover:shadow-[#189D91]/25 transition-all flex items-center justify-center gap-1.5 font-bold whitespace-nowrap active:scale-95 ${
              compactMobile
                ? 'w-full sm:w-auto px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg sm:rounded-xl text-[11px] sm:text-[13px]'
                : 'px-3 py-2 rounded-xl text-[13px]'
            }`}
            title="Add to Cart"
          >
            <ShoppingCart className={`${compactMobile ? 'w-3.5 h-3.5 sm:w-4 sm:h-4' : 'w-4 h-4'} shrink-0`} />
            Add to Cart
          </button>
        </div>
      </div>
    </div>
  );
};

export default RecommendationCard;
