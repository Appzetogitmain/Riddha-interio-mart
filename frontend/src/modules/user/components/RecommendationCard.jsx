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

const RecommendationCard = ({ item, onExplain, onTrack }) => {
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
      className="group relative bg-white border border-gray-100 rounded-2xl p-3 shadow-xs hover:shadow-xl transition-all duration-300 flex flex-col justify-between h-full w-full hover:-translate-y-1 cursor-pointer"
    >
      {/* AI Recommendation Badge — luxury dark slate with teal hairline border */}
      <div className="absolute top-4 left-4 z-10 flex items-center gap-1.5 px-3 py-1 bg-[#0F172A] text-white text-[11px] font-bold rounded-full shadow-md border border-[#189D91]/40">
        <Sparkles className="w-3.5 h-3.5 text-amber-300 animate-pulse" />
        <span className="truncate max-w-[140px]">{reason}</span>
      </div>

      {/* Wishlist Button */}
      <button
        onClick={handleWishlist}
        className="absolute top-4 right-4 z-10 p-2 bg-white/90 hover:bg-white backdrop-blur-md rounded-full shadow-md transition-transform active:scale-95 border border-gray-200"
      >
        <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-red-500 text-red-500' : 'text-gray-700'}`} />
      </button>

      {/* Product Image */}
      <div className="relative w-full h-48 rounded-xl overflow-hidden bg-gray-50 mb-3">
        <ProductImage
          src={image}
          alt={name}
          loading="lazy"
          className="w-full h-full object-cover"
        />
        <div className="absolute top-12 left-1 z-10 flex flex-col items-start max-w-[70%]">
          <ProductBadge badge={display.badge} />
        </div>
        {onExplain && (
          <button
            onClick={(e) => { e.stopPropagation(); onExplain(item); }}
            className="absolute bottom-2 right-2 px-2.5 py-1 bg-gray-950/90 hover:bg-black text-white text-[10px] font-bold rounded-lg flex items-center gap-1.5 shadow-md border border-gray-700 z-10"
          >
            <Info className="w-3.5 h-3.5 text-[#189D91]" />
            <span>Why Recommended?</span>
          </button>
        )}
      </div>

      {/* Card Info */}
      <div className="flex-1 flex flex-col justify-between">
        <div>
          <span className="text-[11px] uppercase tracking-wider text-[#189D91] font-extrabold">{category}</span>
          <Link to={`/products/${productId}`} title={name} onClick={(e) => e.stopPropagation()} className="block font-bold text-gray-900 text-sm leading-5 hover:text-[#189D91] line-clamp-2 min-h-[2.5rem] mt-0.5 break-words">
            {name}
          </Link>
          
          {display.showRating && <StarRating rating={display.rating} count={display.reviewCount} size={12} className="mt-1.5" />}
        </div>

        {/* Price & Cart */}
        <div className="flex items-center justify-between mt-3 pt-3 border-t border-gray-100">
          <div>
            <span className="text-base font-extrabold text-gray-900">₹{price.toLocaleString()}</span>
            {discountPrice && (
              <span className="text-xs font-medium text-gray-400 line-through ml-1.5">₹{discountPrice.toLocaleString()}</span>
            )}
          </div>
          <button
            onClick={handleAddToCart}
            className="px-3 py-2 bg-[#189D91] hover:bg-[#127F75] text-white rounded-xl shadow-xs hover:shadow-[#189D91]/25 transition-all flex items-center justify-center gap-1.5 text-[13px] font-bold whitespace-nowrap active:scale-95"
            title="Add to Cart"
          >
            <ShoppingCart className="w-4 h-4" />
            Add to Cart
          </button>
        </div>
      </div>
    </div>
  );
};

export default RecommendationCard;
