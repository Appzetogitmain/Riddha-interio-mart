import React, { useState, useEffect } from 'react';
import OfferTag from '../components/OfferTag';
import { useParams, Link, useNavigate, useLocation } from 'react-router-dom';
import { setTrailLabel } from '../utils/navTrail';
import { motion, AnimatePresence } from 'framer-motion';
import { useCart } from '../data/CartContext';
import {
  FiShoppingCart, FiArrowLeft, FiTruck, FiShield, FiRotateCcw,
  FiPlus, FiMinus, FiCheck, FiChevronDown, FiChevronUp,
  FiPlay, FiStar, FiPackage, FiBox, FiExternalLink, FiMaximize,
  FiChevronRight, FiChevronLeft, FiHeart, FiZap, FiShare2, FiCopy, FiX, FiCreditCard
} from 'react-icons/fi';
import { FaStar, FaWhatsapp, FaFacebook, FaTwitter } from 'react-icons/fa';
import StarRating from '../components/StarRating';
import { useDisplayConfig } from '../../../shared/hooks/useDisplayConfig';
import { resolveProductDisplay } from '../../../shared/utils/productDisplay';
import toast from 'react-hot-toast';
import ReviewSection from '../components/ReviewSection';
import RecommendationCarousel from '../components/RecommendationCarousel';
import ProductRecommendations from '../components/ProductRecommendations';
import CompleteTheRoomWidget from '../components/CompleteTheRoomWidget';
import BundleCard from '../components/BundleCard';
import { useWishlist } from '../data/WishlistContext';
import { useUser } from '../data/UserContext';
import api from '../../../shared/utils/api';
import { getDeliveryEstimate } from '../../../shared/utils/delivery';
import BulkOrderModal from '../components/BulkOrderModal';
// Requirement A — B2B quote & sample entry points
import RequestQuoteButton from '../components/RFQ/RequestQuoteButton';
import RequestSampleButton from '../components/Samples/RequestSampleButton';
import ZoomableImage from '../components/ZoomableImage';
import { formatSpecLabel, formatSpecValue } from '../../../shared/utils/textFormat';
import ProductImage from '../../../shared/components/ProductImage';

// Horizontally scrollable thumbnail row: arrow buttons, touch swipe (native),
// and mouse click-and-drag. Keeps the active thumbnail in view.
const ThumbnailStrip = ({ media, activeIndex, onSelect, className = '' }) => {
  const ref = React.useRef(null);
  const drag = React.useRef({ down: false, startX: 0, startLeft: 0, moved: false });
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  const update = () => {
    const el = ref.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 2);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
  };

  useEffect(() => {
    update();
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [media.length]);

  useEffect(() => {
    const btn = ref.current?.children[activeIndex];
    btn?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
  }, [activeIndex]);

  const scrollByDir = (dir) => {
    const el = ref.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.7, behavior: 'smooth' });
  };

  const onMouseDown = (e) => {
    const el = ref.current;
    drag.current = { down: true, startX: e.pageX, startLeft: el.scrollLeft, moved: false };
  };
  const onMouseMove = (e) => {
    const d = drag.current;
    if (!d.down) return;
    const dx = e.pageX - d.startX;
    if (Math.abs(dx) > 4) d.moved = true;
    ref.current.scrollLeft = d.startLeft - dx;
  };
  const endDrag = () => { drag.current.down = false; };

  const arrow = 'absolute top-1/2 -translate-y-1/2 z-10 h-7 w-7 rounded-full bg-white shadow border border-gray-200 flex items-center justify-center text-gray-700 hover:bg-gray-100';

  return (
    <div className={`relative ${className}`}>
      {canLeft && (
        <button type="button" aria-label="Previous images" onClick={() => scrollByDir(-1)} className={`${arrow} left-1`}>
          <FiChevronRight size={16} className="rotate-180" />
        </button>
      )}
      <div
        ref={ref}
        onScroll={update}
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={endDrag}
        onMouseLeave={endDrag}
        className="flex gap-2 overflow-x-auto no-scrollbar cursor-grab active:cursor-grabbing select-none px-0.5 py-0.5"
        style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-x' }}
      >
        {media.map((m, i) => (
          <button
            key={i}
            type="button"
            onClick={() => { if (!drag.current.moved) onSelect(i); }}
            className={`h-14 w-14 shrink-0 rounded-md border-2 overflow-hidden transition-all ${
              activeIndex === i ? 'border-[#189D91]' : 'border-gray-200 hover:border-gray-400'
            }`}
          >
            {m?.type === 'video'
              ? <div className="h-full w-full bg-gray-50 flex items-center justify-center"><FiPlay size={16} className="text-gray-500" /></div>
              : <img src={m} draggable={false} className="h-full w-full object-cover" alt="" />}
          </button>
        ))}
      </div>
      {canRight && (
        <button type="button" aria-label="Next images" onClick={() => scrollByDir(1)} className={`${arrow} right-1`}>
          <FiChevronRight size={16} />
        </button>
      )}
    </div>
  );
};

// Smart bundles that include this product — a thin fetch-and-render row, kept local
// since it's only used here on the product detail page.
const BundleSuggestionsRow = ({ productId }) => {
  const [bundles, setBundles] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!productId) return;
    let cancelled = false;
    api.get('/bundles/suggestions', { params: { productIds: productId, limit: 3 } })
      .then((res) => { if (!cancelled) setBundles(res.data?.data || []); })
      .catch(() => { if (!cancelled) setBundles([]); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [productId]);

  if (loading || bundles.length === 0) return null;

  return (
    <section className="mt-8 px-5 md:px-0">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-base font-bold text-gray-900">Save More With a Smart Bundle</h2>
        <Link to="/bundles" className="text-[11px] font-bold text-[#189D91] hover:underline">See All →</Link>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        {bundles.map((bundle) => (
          <BundleCard key={bundle._id} bundle={bundle} />
        ))}
      </div>
    </section>
  );
};

const ProductDetailsPage = () => {
  const { id } = useParams();
  const displayConfig = useDisplayConfig();
  const navigate = useNavigate();
  const location = useLocation();
  const { addToCart, updateQuantity, getItemQuantity } = useCart();
  const { toggleWishlist, isInWishlist } = useWishlist();
  const { user } = useUser();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeMediaIndex, setActiveMediaIndex] = useState(0);
  const [pincode] = useState(localStorage.getItem('userPincode') || '452018');
  const [openSection, setOpenSection] = useState('specs');
  const [showShareModal, setShowShareModal] = useState(false);
  const [copied, setCopied] = useState(false);
  const [selectedVariantOptions, setSelectedVariantOptions] = useState({});
  const [currentVariant, setCurrentVariant] = useState(null);
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [bulkPrefill, setBulkPrefill] = useState(null);

  const variantImages = currentVariant?.images?.length ? currentVariant.images : (currentVariant?.image ? [currentVariant.image] : []);
  // Default product images until a variant is chosen; then that variant's images.
  const allMedia = product ? [
    ...(variantImages.length > 0 ? variantImages : (product.images || [])),
    ...(product.videoUrl ? [{ type: 'video', url: product.videoUrl }] : [])
  ] : [];

  const hasVariants = product?.variants?.length > 0;
  const currentVariantId = currentVariant?._id || null;
  const currentQuantity = getItemQuantity(product?._id || product?.id, currentVariantId);
  // Stock for the selected variant when the product has variants, else product-level stock
  const availableStock = hasVariants ? currentVariant?.countInStock : product?.countInStock;
  const isOutOfStock = availableStock !== undefined && availableStock <= 0;
  const deliveryEstimate = getDeliveryEstimate(pincode);

  // Admin-defined SEO title / description (falls back to the product name)
  useEffect(() => {
    if (!product) return undefined;
    const prevTitle = document.title;
    document.title = product.metaTitle || product.name || prevTitle;
    setTrailLabel(location.pathname + location.search, product.name);
    let tag = document.querySelector('meta[name="description"]');
    const created = !tag;
    if (!tag) { tag = document.createElement('meta'); tag.setAttribute('name', 'description'); document.head.appendChild(tag); }
    const prevDesc = tag.getAttribute('content');
    const desc = product.metaDescription || product.shortDescription;
    if (desc) tag.setAttribute('content', desc);
    return () => {
      document.title = prevTitle;
      if (created) tag.remove(); else if (prevDesc !== null) tag.setAttribute('content', prevDesc);
    };
  }, [product]);
  const wishlisted = product ? isInWishlist(product._id || product.id) : false;

  const specItems = React.useMemo(() => {
    if (!product) return [];
    const allSpecs = {};

    const addSpec = (key, val) => {
      if (!val || val === 'N/A' || val === 'undefined') return;
      const strVal = typeof val === 'object' ? (val.name || JSON.stringify(val)) : String(val);
      if (!strVal.trim()) return;

      const existingKey = Object.keys(allSpecs).find(
        (ek) => ek.toLowerCase() === key.trim().toLowerCase()
      );

      if (existingKey) {
        const currentLower = allSpecs[existingKey].toLowerCase();
        const newLower = strVal.toLowerCase();
        if (currentLower === 'premium' || currentLower === 'other' || currentLower === 'n/a' || currentLower === '') {
          allSpecs[existingKey] = strVal;
        } else if (newLower !== 'premium' && newLower !== 'other' && newLower !== 'n/a') {
          if (strVal.length > allSpecs[existingKey].length) {
            allSpecs[existingKey] = strVal;
          }
        }
      } else {
        allSpecs[key.trim()] = strVal;
      }
    };

    if (product.specifications) {
      Object.entries(product.specifications).forEach(([k, v]) => {
        addSpec(k, v);
      });
    }

    if (product.dynamicAttributes) {
      Object.entries(product.dynamicAttributes).forEach(([k, v]) => {
        addSpec(k, v);
      });
    }

    if (product.material) {
      addSpec("Material", product.material);
    }
    
    if (product.dimensions) {
      addSpec("Dimensions", product.dimensions);
    }

    return Object.entries(allSpecs);
  }, [product]);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const res = await api.get(`/products/${id}`);
        const found = res.data.data;
        if (!found.features) found.features = ['Premium Quality', 'Authentic Sourcing', 'Designer Approved'];
        const dp = Number(found.discountPrice || 0);
        const basePrice = Number(found.price);
        // discountPrice is valid only if it's > 0, less than full price, and at least 50% of it (guards stale/wrong values)
        const validDiscount = dp > 0 && dp < basePrice && (dp >= basePrice * 0.5 || Boolean(found.appliedOffer));
        found._displayPrice = validDiscount ? dp : basePrice;
        found._hasDiscount = found._displayPrice < basePrice;
        if (!found.specifications) {
          found.specifications = {
            Brand: found.brand || 'Riddha Mart',
            Category: found.category,
            Material: found.material || 'Premium',
            Dimensions: found.dimensions || 'N/A',
            Thickness: found.thickness || 'N/A',
          };
        }
        setProduct(found);
        
        // No variant is pre-selected: the default product images show first, and a
        // variant's own images appear only after the customer picks that variant.
        setSelectedVariantOptions({});
        setCurrentVariant(null);
        setActiveMediaIndex(0);

        // Add to recently viewed products
        try {
          const recentKey = 'recently_viewed_products';
          const recent = JSON.parse(localStorage.getItem(recentKey) || '[]');
          const updatedRecent = [found, ...recent.filter(p => p._id !== found._id && p.id !== found.id)].slice(0, 10);
          localStorage.setItem(recentKey, JSON.stringify(updatedRecent));
        } catch (e) {
          console.error("Could not save recently viewed", e);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    load();
    window.scrollTo(0, 0);
  }, [id]);

  if (loading) return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-3">
      <div className="w-8 h-8 border-[3px] border-[#189D91] border-t-transparent rounded-full animate-spin" />
      <p className="text-sm text-gray-400 font-medium">Loading product…</p>
    </div>
  );
  if (!product) return (
    <div className="py-32 text-center text-gray-500 text-sm">Product not found.</div>
  );

  const openBulkOrderForCap = (quantity, maxQty) => {
    setBulkPrefill({
      id: product._id || product.id,
      name: product.name,
      qty: quantity,
      price: product.price,
      image: product.images?.[0],
      category: typeof product.category === 'string' ? product.category : (product.category?.name || 'General'),
      maxQty,
    });
    setBulkModalOpen(true);
  };

  const handleAddToCart = async () => {
    const result = await addToCart(product, 1, currentVariant);
    if (result?.capped) openBulkOrderForCap(1, result.maxQty);
  };
  const handleIncrementQuantity = async () => {
    const nextQty = currentQuantity + 1;
    const result = await updateQuantity(product._id || product.id, nextQty, currentVariantId);
    if (result?.capped) openBulkOrderForCap(nextQty, result.maxQty);
  };
  const handleBuyNow = async () => {
    if (currentQuantity === 0) {
      const result = await addToCart(product, 1, currentVariant);
      if (result?.needsVariant) return;
      if (result?.capped) return openBulkOrderForCap(1, result.maxQty);
    }
    navigate('/cart');
  };

  const productUrl = `${window.location.origin}/products/${id}`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(productUrl);
      setCopied(true);
      toast.success('Product link copied to clipboard!');
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      toast.error('Failed to copy link.');
    }
  };

  const handleSystemShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: product?.name || 'Product Details',
          text: `Check out ${product?.name || 'this product'} on Riddha Interior Mart`,
          url: productUrl,
        });
      } catch (err) {
        if (err.name !== 'AbortError') {
          toast.error('Sharing failed.');
        }
      }
    } else {
      handleCopyLink();
    }
  };

  const whatsappUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(`Check out ${product?.name || 'this product'} on Riddha Interior Mart: ${productUrl}`)}`;
  const facebookUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(productUrl)}`;
  const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(`Check out ${product?.name || 'this product'} on Riddha Interior Mart:`)}&url=${encodeURIComponent(productUrl)}`;

  const toggleSection = (key) => setOpenSection(prev => prev === key ? null : key);

  const handleVariantSelect = (attrName, value) => {
    // Clicking the already-selected option clears it and returns to the default images
    if (selectedVariantOptions[attrName] === value) {
      setSelectedVariantOptions({});
      setCurrentVariant(null);
      setActiveMediaIndex(0);
      return;
    }
    const newOptions = { ...selectedVariantOptions, [attrName]: value };
    setSelectedVariantOptions(newOptions);
    
    // Find matching variant
    if (product?.variants) {
      const exact = product.variants.find(v =>
        Object.keys(newOptions).every(key => v.attributes?.[key] === newOptions[key])
      );
      // If the combination doesn't exist, fall back to the first variant that has the clicked option
      const match = exact || product.variants.find(v => v.attributes?.[attrName] === value);
      if (match) {
        setCurrentVariant(match);
        setSelectedVariantOptions({ ...(match.attributes || {}) });
        setActiveMediaIndex(0);
      }
    }
  };

  const variantAttributesMap = {};
  if (product?.variants?.length > 0) {
    product.variants.forEach(v => {
      if (v.attributes) {
        Object.entries(v.attributes).forEach(([key, val]) => {
          if (!variantAttributesMap[key]) variantAttributesMap[key] = new Set();
          if (val) variantAttributesMap[key].add(val);
        });
      }
    });
  }

  const normalizedUserType = String(user?.userType || '').toLowerCase().trim();
  const isEnterpriseUser = normalizedUserType === 'enterpriser' || normalizedUserType === 'enterprise';
  const b2bMinQty = Number(product?.b2bMinQty) || 1;
  const activeQty = currentQuantity > 0 ? currentQuantity : 1;
  const isB2bEligible = isEnterpriseUser && product?.b2bPrice && Number(product.b2bPrice) > 0 && activeQty >= b2bMinQty;
  
  const displayPrice = currentVariant && !isB2bEligible
    ? (currentVariant.discountPrice || currentVariant.price)
    : (isB2bEligible ? product.b2bPrice : (product?._displayPrice ?? product?.price));
  const displayBasePrice = currentVariant ? currentVariant.price : product?.price;
  const hasDiscount = currentVariant ? !!currentVariant.discountPrice : (isB2bEligible ? true : product?._hasDiscount);
  const displaySku = currentVariant ? currentVariant.sku : product?.sku;

  // Breadcrumb: Home > Category > Sub category > Sub-sub category > Product
  const slugOf = (n) => String(n || '').toLowerCase().trim().replace(/\s+/g, '-');
  const catName = typeof product.category === 'string' ? product.category : product.category?.name;
  const breadcrumbs = [{ path: '/', label: 'Home' }];
  if (catName) {
    const base = `/category/${slugOf(catName)}`;
    breadcrumbs.push({ path: base, label: catName });
    if (product.subcategoryName) {
      const subPath = `${base}?sub=${encodeURIComponent(product.subcategoryName)}`;
      breadcrumbs.push({ path: subPath, label: product.subcategoryName });
      if (product.subsubcategoryName) {
        breadcrumbs.push({ path: `${subPath}&subsub=${encodeURIComponent(product.subsubcategoryName)}`, label: product.subsubcategoryName });
      }
    }
  }

  return (
    <div className="max-w-[1700px] mx-auto px-4 sm:px-6 lg:px-8 2xl:px-12 pb-28 md:pb-10">

      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[11px] md:text-xs text-gray-400 font-medium py-3 md:py-4 overflow-x-auto whitespace-nowrap no-scrollbar">
        {breadcrumbs.map((pg) => (
          <React.Fragment key={pg.path}>
            <Link to={pg.path} className="hover:text-[#189D91] transition-colors truncate max-w-[160px]">{pg.label}</Link>
            <FiChevronRight size={12} className="shrink-0" />
          </React.Fragment>
        ))}
        <span className="text-gray-700 font-semibold truncate max-w-[220px]">{product.name}</span>
      </nav>

      <div>
      <div className="bg-white py-4 md:py-8 md:px-8 md:rounded-2xl md:border md:border-gray-100">

        {/* ── Top section: Gallery + Info ── */}
        <div className="flex flex-col lg:flex-row gap-0 lg:gap-10">

          {/* Gallery */}
          <div className="w-full lg:w-[44%]">
            {/* Main image */}
            <div className="relative bg-gray-50 w-full h-[380px] md:h-auto md:aspect-square overflow-hidden rounded-2xl border border-gray-200">
              {/* Mobile back */}
              <button
                onClick={() => navigate(-1)}
                className="md:hidden absolute top-4 left-4 z-10 p-2 bg-white/90 backdrop-blur-sm rounded-full shadow"
              >
                <FiArrowLeft size={18} className="text-gray-800" />
              </button>

              {/* Discount badge — dynamic from live price vs. base price */}
              {hasDiscount && (
                <div className="absolute top-16 md:top-4 left-4 z-10 bg-pink-600 text-white text-[11px] font-black px-2.5 py-1 rounded-md shadow-md">
                  {Math.round((1 - displayPrice / displayBasePrice) * 100)}% OFF
                </div>
              )}

              {/* Share */}
              <button
                onClick={() => setShowShareModal(true)}
                className="absolute top-4 right-16 z-10 p-2.5 bg-white/90 backdrop-blur-sm rounded-full shadow border border-gray-100 hover:bg-gray-100 transition-colors"
              >
                <FiShare2 size={18} className="text-gray-500 hover:text-[#189D91] transition-colors" />
              </button>

              {/* Wishlist */}
              <button
                onClick={() => toggleWishlist(product)}
                className="absolute top-4 right-4 z-10 p-2.5 bg-white/90 backdrop-blur-sm rounded-full shadow border border-gray-100 hover:bg-gray-100 transition-colors"
              >
                <FiHeart size={18} className={wishlisted ? 'text-red-500 fill-red-500' : 'text-gray-400'} />
              </button>

              <AnimatePresence mode="wait">
                <motion.div
                  key={activeMediaIndex}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.15 }}
                  className="h-full w-full"
                >
                  {allMedia[activeMediaIndex]?.type === 'video' ? (() => {
                    const rawUrl = String(allMedia[activeMediaIndex].url || '').trim();
                    const normalizedUrl = rawUrl && !/^https?:\/\//i.test(rawUrl) ? `https://${rawUrl}` : rawUrl;
                    const isDirectVideo =
                      /\.(mp4|webm|ogg|mov|m4v)(\?.*)?$/i.test(normalizedUrl) ||
                      /\/video\/upload\//i.test(normalizedUrl);
                    const ytMatch = normalizedUrl.match(
                      /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/i
                    );
                    const vimeoMatch = normalizedUrl.match(/vimeo\.com\/(?:video\/)?(\d+)/i);

                    if (isDirectVideo) {
                      return (
                        <video
                          src={normalizedUrl}
                          controls
                          playsInline
                          preload="metadata"
                          className="w-full h-full object-contain bg-black"
                        />
                      );
                    }
                    if (ytMatch?.[1]) {
                      return (
                        <iframe
                          src={`https://www.youtube.com/embed/${ytMatch[1]}`}
                          title="Product video"
                          className="w-full h-full border-0"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                        />
                      );
                    }
                    if (vimeoMatch?.[1]) {
                      return (
                        <iframe
                          src={`https://player.vimeo.com/video/${vimeoMatch[1]}`}
                          title="Product video"
                          className="w-full h-full border-0"
                          allow="autoplay; fullscreen; picture-in-picture"
                          allowFullScreen
                        />
                      );
                    }
                    return (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-slate-900 text-white p-6 text-center gap-3">
                        <p className="text-xs font-bold uppercase tracking-wider text-slate-300">Product Video</p>
                        <a
                          href={normalizedUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-5 py-2.5 rounded-full bg-[#189D91] hover:bg-[#14847a] text-white text-xs font-bold uppercase tracking-wider transition-colors"
                        >
                          Open Video
                        </a>
                      </div>
                    );
                  })() : !(allMedia[activeMediaIndex] || product.images?.[0]) ? (
                    <ProductImage src="" alt={product.name} className="h-full w-full" />
                  ) : (
                    <ZoomableImage
                      src={allMedia[activeMediaIndex] || product.images?.[0]}
                      alt={product.name}
                      zoomScale={1.8}
                      gallery={allMedia.filter(m => typeof m === 'string')}
                      onNavigate={(url) => { const i = allMedia.indexOf(url); if (i >= 0) setActiveMediaIndex(i); }}
                      className="h-full w-full"
                    />
                  )}
                </motion.div>
              </AnimatePresence>

              {/* Previous / next image controls */}
              {allMedia.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous image"
                    onClick={() => setActiveMediaIndex((i) => (i - 1 + allMedia.length) % allMedia.length)}
                    className="absolute left-2 md:left-3 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-gray-700 hover:text-[#189D91] shadow-md border border-gray-100 flex items-center justify-center transition-all active:scale-95"
                  >
                    <FiChevronLeft size={18} />
                  </button>
                  <button
                    type="button"
                    aria-label="Next image"
                    onClick={() => setActiveMediaIndex((i) => (i + 1) % allMedia.length)}
                    className="absolute right-2 md:right-3 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-gray-700 hover:text-[#189D91] shadow-md border border-gray-100 flex items-center justify-center transition-all active:scale-95"
                  >
                    <FiChevronRight size={18} />
                  </button>
                </>
              )}

              {/* Dot indicator mobile */}
              {allMedia.length > 1 && (
                <div className="md:hidden absolute bottom-3 left-0 right-0 flex justify-center gap-1.5">
                  {allMedia.map((_, i) => (
                    <div key={i} className={`h-1.5 rounded-full transition-all ${activeMediaIndex === i ? 'w-4 bg-[#189D91]' : 'w-1.5 bg-white/60'}`} />
                  ))}
                </div>
              )}
            </div>

            {/* Thumbnails */}
            {allMedia.length > 1 && (
              <ThumbnailStrip
                media={allMedia}
                activeIndex={activeMediaIndex}
                onSelect={setActiveMediaIndex}
                className="mt-3"
              />
            )}
          </div>

          {/* Info */}
          <div className="lg:w-[56%] flex flex-col px-5 md:px-0 pt-4 lg:pt-0">

            {/* Title */}
            <h1 className="text-[20px] md:text-[24px] font-bold text-gray-900 leading-snug tracking-tight">
              {product.name}
            </h1>

            {/* Rating row: real rating (or admin override), badge only when this is a bestseller */}
            {(() => {
              const d = resolveProductDisplay(product, displayConfig);
              if (!d.showRating && !d.badge) return null;
              return (
                <div className="flex flex-wrap items-center gap-3 mt-2">
                  {d.showRating && <StarRating rating={d.rating} count={d.reviewCount} size={13} />}
                  {d.badge && (
                    <span
                      style={{ backgroundColor: d.badge.bgColor, color: d.badge.textColor }}
                      className="text-[10px] font-black px-2 py-0.5 uppercase tracking-wide rounded"
                    >
                      {d.badge.text}
                    </span>
                  )}
                </div>
              );
            })()}

            {/* Price */}
            <div className="flex items-baseline gap-2.5 mt-3">
              <span className="text-2xl font-black text-gray-900">
                ₹{(displayPrice || 0).toLocaleString('en-IN')}
              </span>
              <span className="text-xs text-gray-400">/{product.unit || 'sq.ft.'}</span>
              {hasDiscount && (
                <>
                  <span className="text-sm text-gray-300 line-through">
                    ₹{displayBasePrice?.toLocaleString('en-IN')}
                  </span>
                  <span className="text-[11px] font-black bg-pink-50 border border-pink-100 text-pink-600 px-2 py-0.5">
                    {Math.round((1 - displayPrice / displayBasePrice) * 100)}% OFF
                  </span>
                </>
              )}
            </div>
            {isEnterpriseUser && Number(product?.b2bPrice) > 0 && !isB2bEligible && (
              <div className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-teal-50 border border-teal-100 text-[11px] font-semibold text-[#189D91]">
                B2B price ₹{Number(product.b2bPrice).toLocaleString('en-IN')} applies on {b2bMinQty}+ {product.unit || 'pcs'}
              </div>
            )}
            {product.appliedOffer && <OfferTag offer={product.appliedOffer} price={product.price} discountPrice={product.discountPrice} variant="banner" className="mt-3" />}
            {displaySku && (
              <div className="text-[10px] text-gray-400 font-medium uppercase tracking-widest mt-1">
                SKU: {displaySku}
              </div>
            )}

            {/* Variants */}
            {product.variants?.length > 0 && Object.keys(variantAttributesMap).length > 0 && (
              <div className="mt-6 space-y-4 border-t border-gray-100 pt-5">
                {Object.keys(variantAttributesMap).map((attrName, attrIdx) => (
                  <div key={attrName}>
                    <h4 className="text-[12px] font-bold text-gray-700 mb-2">{formatSpecLabel(attrName)}</h4>
                    <div className="flex flex-wrap gap-2">
                      {attrIdx === 0 && (() => {
                        const mainImg = product.images?.[0] || product.image;
                        const isMain = !currentVariant;
                        return (
                          <button
                            type="button"
                            onClick={() => { setSelectedVariantOptions({}); setCurrentVariant(null); }}
                            className={`flex items-center gap-2 text-xs font-semibold rounded-lg border transition-all ${mainImg ? 'p-1.5 pr-3' : 'px-4 py-2'} ${
                              isMain
                                ? 'border-[#189D91] bg-[#189D91]/10 text-[#189D91]'
                                : 'border-gray-200 text-gray-600 hover:border-gray-300'
                            }`}
                          >
                            {mainImg && <img src={mainImg} alt="" className="w-9 h-9 rounded-md object-cover" />}
                            <span>{(() => {
                              // Prefer the product's own colour name (from specs), else a friendly fallback
                              const entry = Object.entries(product.specifications || {}).find(([k]) => /colou?r/i.test(k));
                              const v = entry && typeof entry[1] === 'string' ? entry[1].trim() : '';
                              return v && v.length <= 20 ? formatSpecValue(v) : 'Classic';
                            })()}</span>
                          </button>
                        );
                      })()}
                      {Array.from(variantAttributesMap[attrName]).map(val => {
                        const isSelected = selectedVariantOptions[attrName] === val;
                        // Colour options show the variant's photo as a swatch when one exists
                        const swatch = /colou?r/i.test(attrName)
                          ? product.variants.find(v => v.attributes?.[attrName] === val && v.image)?.image
                          : null;
                        const soldOut = !product.variants.some(v => v.attributes?.[attrName] === val && v.countInStock > 0);
                        return (
                          <button
                            key={val}
                            type="button"
                            onClick={() => handleVariantSelect(attrName, val)}
                            className={`flex items-center gap-2 text-xs font-semibold rounded-lg border transition-all ${swatch ? 'p-1.5 pr-3' : 'px-4 py-2'} ${
                              isSelected
                                ? 'border-[#189D91] bg-[#189D91]/10 text-[#189D91]'
                                : 'border-gray-200 text-gray-600 hover:border-gray-300'
                            } ${soldOut ? 'opacity-50' : ''}`}
                          >
                            {swatch && <img src={swatch} alt="" className="w-9 h-9 rounded-md object-cover" />}
                            <span>{val}{soldOut ? ' (sold out)' : ''}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Description */}
            <p className="text-[13px] text-gray-500 leading-relaxed mt-3 md:mt-2">
              {product.description || 'Premium quality product with high-quality finish. Perfect for luxury interiors.'}
            </p>

            {/* Full Specifications Table */}
            <div className="mt-6 border-t border-gray-100 pt-5 px-5 md:px-0">
              <h3 className="text-[12px] font-black text-gray-900 uppercase tracking-[0.2em] mb-4">Specifications</h3>
              <div className="divide-y divide-gray-100 border border-gray-200 rounded-xl overflow-hidden shadow-xs">
                {specItems.map(([k, v], i) => (
                  <div key={`spec-${k}`} className={`flex py-2.5 px-4 text-[13px] ${i % 2 === 0 ? 'bg-white' : 'bg-gray-50/40'}`}>
                    <span className="w-36 text-gray-500 font-semibold text-[12px] shrink-0">{formatSpecLabel(k)}</span>
                    <span className="text-gray-800 font-bold">{formatSpecValue(v)}</span>
                  </div>
                ))}
                {product.sku && (
                  <div className="flex py-2.5 px-4 text-[13px] bg-white">
                    <span className="w-36 text-gray-500 font-semibold text-[12px] shrink-0">SKU</span>
                    <span className="text-gray-800 font-bold">{product.sku}</span>
                  </div>
                )}
                <div className="flex py-2.5 px-4 text-[13px] bg-gray-50/40">
                  <span className="w-36 text-gray-500 font-semibold text-[12px] shrink-0">Stock status</span>
                  <span className={`text-[11px] font-bold px-2 py-0.5 border rounded ${
                    isOutOfStock 
                      ? 'bg-red-50 border-red-100 text-red-600' 
                      : 'bg-emerald-50 border-emerald-100 text-emerald-600'
                  }`}>
                    {isOutOfStock ? 'Out of Stock' : `In Stock (${availableStock || 0})`}
                  </span>
                </div>
              </div>
            </div>

            {/* Delivery estimate & Options */}
            <div className="space-y-2 mt-3 pt-2 border-t border-gray-100">
              <div className="flex flex-wrap items-center gap-2 text-[12px]">
                <FiTruck size={14} className="text-[#189D91]" />
                <span className="text-gray-500">Deliver in</span>
                <span className="font-bold text-[#189D91]">
                  {product?.deliveryOptions?.availableDeliveryDays?.length > 0 
                    ? product.deliveryOptions.availableDeliveryDays.join(' / ') 
                    : deliveryEstimate.time}
                </span>
                <span className="text-gray-400">to {pincode}</span>
              </div>

              {/* Delivery types & Free delivery eligibility badges */}
              {((product?.deliveryOptions?.deliveryTypes?.length > 0) || (product?.deliveryOptions?.freeDeliveryEligibility?.length > 0)) && (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {product.deliveryOptions.deliveryTypes?.map((type, i) => (
                    <span key={`dtype-${i}`} className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200">
                      ⚡ {type}
                    </span>
                  ))}
                  {product.deliveryOptions.freeDeliveryEligibility?.map((opt, i) => (
                    <span key={`fdel-${i}`} className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
                      ✓ {opt}
                    </span>
                  ))}
                </div>
              )}

              {/* Accepted Payment Options */}
              {product?.paymentOptions?.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <div className="flex items-center gap-1 text-[11px] font-bold text-gray-500 mr-1">
                    <FiCreditCard size={13} className="text-[#189D91]" />
                    <span>Payment:</span>
                  </div>
                  {product.paymentOptions.map((opt, i) => (
                    <span key={`popt-${i}`} className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 border border-purple-200">
                      {opt}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* ── B2B: quote & sample (Requirement A) ── */}
            <div className="flex flex-wrap gap-2 mt-3 max-w-md">
              <RequestQuoteButton
                products={[{
                  productId: product._id || product.id,
                  productDescription: product.name,
                  quantity: '',
                  unit: 'pcs'
                }]}
                source="product-detail"
                categoryId={product.categoryId || product.category?._id || null}
                categoryName={typeof product.category === 'string' ? product.category : product.category?.name || ''}
                variant="outline"
                size="sm"
                label="Request a Bulk Quote"
              />
              <RequestSampleButton product={product} variant="ghost" size="sm" />
            </div>

            {/* Features (inline) */}
            {product.features?.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-4">
                {product.features.map((f, i) => (
                  <span key={i} className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-gray-600 bg-gray-50 border border-gray-100 px-2.5 py-1">
                    <FiCheck size={10} className="text-[#189D91]" /> {f}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ── Trust strip ── */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mt-6 pt-5 border-t border-gray-100">
          {[
            { icon: FiShield,   title: 'Secure Payment',  desc: '100% Protected' },
            { icon: FiRotateCcw,title: 'Easy return on manufacturing defect',    desc: '7-Day Returns' },
            { icon: FiStar,     title: 'Expert Support',  desc: '24/7 Available' },
          ].map((item, i) => (
            <div key={i} className="flex items-center gap-3 bg-gray-50 border border-gray-100 p-3">
              <div className="w-8 h-8 bg-white border border-gray-100 flex items-center justify-center text-[#189D91] shrink-0">
                <item.icon size={15} />
              </div>
              <div>
                <p className="text-[11px] font-bold text-gray-800">{item.title}</p>
                <p className="text-[10px] text-gray-400">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Accordion sections ── */}
      <div className="mt-4 space-y-1 px-5 md:px-0">



        {/* Material */}
        {(product.material || product.thickness) && (
          <AccordionSection
            label="Material & Build"
            open={openSection === 'material'}
            onToggle={() => toggleSection('material')}
          >
            <div className="px-5 py-4 grid grid-cols-3 gap-4">
              {product.material && (
                <div>
                  <p className="text-[10px] font-black text-gray-400 tracking-wide mb-1">Primary material</p>
                  <p className="text-sm font-bold text-gray-800">{product.material}</p>
                </div>
              )}
              {product.thickness && (
                <div>
                  <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider mb-1">Thickness</p>
                  <p className="text-sm font-bold text-gray-800">{product.thickness}</p>
                </div>
              )}
              <div>
                <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider mb-1">Durability</p>
                <p className="text-sm font-bold text-gray-800">High Performance</p>
              </div>
            </div>
          </AccordionSection>
        )}

        {/* Vendor */}
        <AccordionSection
          label="Vendor Information"
          open={openSection === 'vendor'}
          onToggle={() => toggleSection('vendor')}
        >
          {(() => {
            const vendorName = product.seller?.shopName || product.brand?.name || product.vendorName || 'Verified Vendor';
            const rawRating = Number(product.seller?.rating ?? product.rating ?? 0);
            const hasRating = Number.isFinite(rawRating) && rawRating > 0;
            const handleViewShop = () => {
              const sellerId = product.seller?._id || (typeof product.seller === 'string' ? product.seller : '');
              if (sellerId) {
                navigate(`/products?seller=${encodeURIComponent(sellerId)}`);
              } else {
                navigate('/products');
              }
            };

            return (
              <div className="px-5 py-4 flex items-center gap-4">
                <div className="w-10 h-10 bg-gray-100 flex items-center justify-center text-gray-400 shrink-0">
                  <FiPackage size={20} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-gray-900 truncate">{vendorName}</p>
                  <div className="flex items-center gap-3 mt-1 flex-wrap">
                    <span className="text-[10px] font-bold text-emerald-600 flex items-center gap-1"><FiCheck size={9} /> Verified Seller</span>
                    {hasRating ? (
                      <span className="text-[10px] font-bold text-amber-500 flex items-center gap-1">
                        <FiStar size={9} /> {rawRating.toFixed(1)} Rating
                      </span>
                    ) : (
                      <span className="text-[10px] font-semibold text-gray-400">No ratings yet</span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleViewShop}
                  className="text-[10px] font-bold text-[#189D91] flex items-center gap-1 hover:underline cursor-pointer shrink-0"
                >
                  View Shop <FiExternalLink size={10} />
                </button>
              </div>
            );
          })()}
        </AccordionSection>

        {/* Shipping & Payment Policy */}
        {((product?.deliveryOptions && (product.deliveryOptions.availableDeliveryDays?.length > 0 || product.deliveryOptions.deliveryTypes?.length > 0 || product.deliveryOptions.freeDeliveryEligibility?.length > 0)) || (product?.paymentOptions?.length > 0)) && (
          <AccordionSection
            label="Delivery & Payment Options"
            open={openSection === 'deliveryPayment'}
            onToggle={() => toggleSection('deliveryPayment')}
          >
            <div className="px-5 py-4 space-y-4 text-xs">
              {product.deliveryOptions?.availableDeliveryDays?.length > 0 && (
                <div>
                  <p className="font-bold text-gray-700 uppercase tracking-wider text-[10px] mb-1.5">Estimated Dispatch & Delivery Days</p>
                  <div className="flex flex-wrap gap-1.5">
                    {product.deliveryOptions.availableDeliveryDays.map((d, i) => (
                      <span key={i} className="px-2.5 py-1 rounded bg-slate-100 text-slate-800 font-semibold border border-slate-200">
                        {d}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {product.deliveryOptions?.deliveryTypes?.length > 0 && (
                <div>
                  <p className="font-bold text-gray-700 uppercase tracking-wider text-[10px] mb-1.5">Supported Delivery Types</p>
                  <div className="flex flex-wrap gap-1.5">
                    {product.deliveryOptions.deliveryTypes.map((t, i) => (
                      <span key={i} className="px-2.5 py-1 rounded bg-blue-50 text-blue-800 font-semibold border border-blue-200">
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {product.deliveryOptions?.freeDeliveryEligibility?.length > 0 && (
                <div>
                  <p className="font-bold text-gray-700 uppercase tracking-wider text-[10px] mb-1.5">Free / Reduced Delivery Terms</p>
                  <div className="flex flex-wrap gap-1.5">
                    {product.deliveryOptions.freeDeliveryEligibility.map((f, i) => (
                      <span key={i} className="px-2.5 py-1 rounded bg-emerald-50 text-emerald-800 font-semibold border border-emerald-200">
                        {f}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {product.paymentOptions?.length > 0 && (
                <div>
                  <p className="font-bold text-gray-700 uppercase tracking-wider text-[10px] mb-1.5">Accepted Payment Methods</p>
                  <div className="flex flex-wrap gap-1.5">
                    {product.paymentOptions.map((p, i) => (
                      <span key={i} className="px-2.5 py-1 rounded bg-purple-50 text-purple-800 font-semibold border border-purple-200">
                        {p}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </AccordionSection>
        )}

        {/* Reviews */}
        <AccordionSection
          label="Reviews & Ratings"
          open={openSection === 'reviews'}
          onToggle={() => toggleSection('reviews')}
        >
          <div className="p-5">
            <ReviewSection
              productId={product._id || product.id}
              averageRating={product.averageRating || 0}
              totalReviews={product.totalReviews || 0}
            />
          </div>
        </AccordionSection>
      </div>

      {/* Desktop sticky action bar: pinned to viewport bottom, rests at end of the details */}
      <div className="hidden md:block sticky bottom-0 z-30 bg-white border-t border-gray-100 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] py-3">
        <div className="lg:w-[56%] lg:ml-auto flex gap-3 px-5 md:pl-0 md:pr-8">
              {isOutOfStock ? (
                <button
                  disabled
                  className="w-full h-12 bg-gray-200 text-gray-400 font-bold text-[11px] uppercase tracking-wider cursor-not-allowed flex items-center justify-center gap-2"
                >
                  Out of Stock
                </button>
              ) : (
                <>
                  {currentQuantity === 0 ? (
                    <button
                      onClick={handleAddToCart}
                      className="flex-1 h-12 bg-[#189D91] hover:bg-[#14847a] text-white font-bold text-[11px] uppercase tracking-wider transition-colors flex items-center justify-center gap-2"
                    >
                      <FiShoppingCart size={14} /> Add to Cart
                    </button>
                  ) : (
                    <div className="flex-1 h-12 flex items-center border-2 border-[#189D91] bg-white">
                      <button
                        onClick={() => updateQuantity(product._id || product.id, Math.max(0, currentQuantity - 1), currentVariantId)}
                        className="w-11 h-full flex items-center justify-center text-[#189D91] hover:bg-[#189D91]/5 transition-colors"
                      >
                        <FiMinus size={14} />
                      </button>
                      <div className="flex-1 h-full flex items-center justify-center font-black text-[#189D91] text-sm border-x border-[#189D91]/20">
                        {currentQuantity} in cart
                      </div>
                      <button
                        onClick={handleIncrementQuantity}
                        className="w-11 h-full flex items-center justify-center text-[#189D91] hover:bg-[#189D91]/5 transition-colors"
                      >
                        <FiPlus size={14} />
                      </button>
                    </div>
                  )}
                  <button
                    onClick={handleBuyNow}
                    className="flex-1 h-12 bg-gray-900 hover:bg-black text-white font-bold text-[11px] uppercase tracking-wider transition-colors flex items-center justify-center gap-2"
                  >
                    <FiZap size={13} /> Buy Now
                  </button>
                </>
              )}
        </div>
      </div>
      </div>

      {/* ── AI-based recommendations ── */}
      <ProductRecommendations productId={product._id || product.id} />
      <RecommendationCarousel productId={product._id || product.id} type="similar" title="Similar Products" limit={6} />
      <RecommendationCarousel productId={product._id || product.id} type="cross-sell" title="Frequently Bought Together" limit={4} />

      {/* ── Complete the Room ── */}
      <CompleteTheRoomWidget productId={product._id || product.id} />

      {/* ── Smart Bundles ── */}
      <BundleSuggestionsRow productId={product._id || product.id} />

      {/* ── Fixed action bar (all screens) ── */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white border-t border-gray-100 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] pb-[env(safe-area-inset-bottom,0px)]">
      <div className="max-w-[1700px] mx-auto px-4 sm:px-6 lg:px-8 2xl:px-12 py-3 pb-5 md:pb-3 flex gap-3 md:justify-start">
        {isOutOfStock ? (
          <button
            disabled
            className="w-full md:w-64 h-12 bg-gray-200 text-gray-400 font-bold text-[13px] uppercase tracking-wider cursor-not-allowed flex items-center justify-center gap-2"
          >
            Out of Stock
          </button>
        ) : (
          <>
            <button
              onClick={handleAddToCart}
              className="flex-1 md:flex-none md:w-64 h-12 bg-[#189D91] hover:bg-[#14847a] text-white font-bold text-[13px] uppercase tracking-wider transition-colors flex items-center justify-center gap-2"
            >
              <FiShoppingCart size={15} />
              {currentQuantity > 0 ? `In Cart (${currentQuantity})` : 'Add to Cart'}
            </button>
            <button
              onClick={handleBuyNow}
              className="flex-1 md:flex-none md:w-64 h-12 bg-gray-900 hover:bg-black text-white font-bold text-[13px] uppercase tracking-wider transition-colors flex items-center justify-center gap-2"
            >
              <FiZap size={14} /> Buy Now
            </button>
          </>
        )}
      </div>
      </div>

      {/* Share Modal */}
      <AnimatePresence>
        {showShareModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowShareModal(false)}
              className="absolute inset-0 bg-black/40 backdrop-blur-xs"
            />
            
            {/* Modal Content */}
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              transition={{ type: 'spring', duration: 0.35 }}
              className="relative bg-white rounded-2xl w-full max-w-sm p-6 shadow-2xl border border-gray-100 z-10"
            >
              <div className="flex justify-between items-center mb-5">
                <h3 className="text-sm font-black text-gray-900 uppercase tracking-wider">Share Product</h3>
                <button
                  onClick={() => setShowShareModal(false)}
                  className="p-1.5 hover:bg-gray-100 rounded-full text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
                >
                  <FiX size={18} />
                </button>
              </div>

              {/* Share channels grid */}
              <div className="grid grid-cols-4 gap-3 mb-6">
                <button
                  onClick={handleCopyLink}
                  className="flex flex-col items-center gap-1.5 hover:scale-105 active:scale-95 transition-transform cursor-pointer"
                >
                  <div className="w-12 h-12 rounded-full bg-gray-50 border border-gray-100 flex items-center justify-center text-[#189D91]">
                    {copied ? <FiCheck size={20} className="text-emerald-500" /> : <FiCopy size={18} />}
                  </div>
                  <span className="text-[10px] font-bold text-gray-500">{copied ? 'Copied' : 'Copy Link'}</span>
                </button>

                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex flex-col items-center gap-1.5 hover:scale-105 active:scale-95 transition-transform"
                >
                  <div className="w-12 h-12 rounded-full bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-500">
                    <FaWhatsapp size={22} />
                  </div>
                  <span className="text-[10px] font-bold text-gray-500">WhatsApp</span>
                </a>

                <a
                  href={facebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex flex-col items-center gap-1.5 hover:scale-105 active:scale-95 transition-transform"
                >
                  <div className="w-12 h-12 rounded-full bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600">
                    <FaFacebook size={22} />
                  </div>
                  <span className="text-[10px] font-bold text-gray-500">Facebook</span>
                </a>

                {navigator.share ? (
                  <button
                    onClick={handleSystemShare}
                    className="flex flex-col items-center gap-1.5 hover:scale-105 active:scale-95 transition-transform cursor-pointer"
                  >
                    <div className="w-12 h-12 rounded-full bg-[#189D91]/10 border border-[#189D91]/20 flex items-center justify-center text-[#189D91]">
                      <FiShare2 size={18} />
                    </div>
                    <span className="text-[10px] font-bold text-gray-500">More</span>
                  </button>
                ) : (
                  <a
                    href={twitterUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex flex-col items-center gap-1.5 hover:scale-105 active:scale-95 transition-transform"
                  >
                    <div className="w-12 h-12 rounded-full bg-sky-50 border border-sky-100 flex items-center justify-center text-sky-500">
                      <FaTwitter size={20} />
                    </div>
                    <span className="text-[10px] font-bold text-gray-500">Twitter</span>
                  </a>
                )}
              </div>

              {/* Copy input field */}
              <div className="flex gap-2 bg-gray-50 border border-gray-100 rounded-xl p-2">
                <input
                  type="text"
                  readOnly
                  value={productUrl}
                  onClick={(e) => e.target.select()}
                  className="flex-1 bg-transparent text-[11px] text-gray-500 outline-none select-all truncate px-2 font-medium"
                />
                <button
                  onClick={handleCopyLink}
                  className="bg-[#189D91] hover:bg-[#14847a] text-white text-[11px] font-bold px-3 py-1.5 rounded-lg transition-colors shadow-xs shrink-0 cursor-pointer"
                >
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <BulkOrderModal
        isOpen={bulkModalOpen}
        onClose={() => setBulkModalOpen(false)}
        prefillItem={bulkPrefill}
      />
    </div>
  );
};

/* ── Shared accordion ── */
const AccordionSection = ({ label, open, onToggle, children }) => (
  <div className="border border-gray-100 bg-white overflow-hidden">
    <button
      onClick={onToggle}
      className="w-full flex items-center justify-between px-5 py-3.5 hover:bg-gray-50 transition-colors"
    >
      <span className="text-[13px] font-bold text-gray-900 uppercase tracking-wide">{label}</span>
      {open ? <FiChevronUp size={16} className="text-gray-400" /> : <FiChevronDown size={16} className="text-gray-400" />}
    </button>
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.25 }}
          className="overflow-hidden border-t border-gray-100"
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  </div>
);

export default ProductDetailsPage;
