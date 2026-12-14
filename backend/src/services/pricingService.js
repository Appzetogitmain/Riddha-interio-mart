const Product = require('../models/Product');
const Offer = require('../models/Offer');
const { pickBestOffer } = require('../utils/offerPricing');

/**
 * Calculates secure pricing breakdowns and validates cart items from database records.
 * Prevents price tampering by completely ignoring frontend-supplied prices.
 *
 * @param {Array} items - Cart items to calculate [{ product: 'productId', quantity: 2 }]
 * @param {String} userType - The role/type of the user (e.g. 'customer', 'enterpriser')
 * @returns {Promise<Object>} Pricing breakdown containing subtotal, taxAmount, shippingPrice, discountAmount, totalPrice, and enrichedItems
 */
exports.calculateCartPricing = async (items, userType = 'customer') => {
  let subtotal = 0; // sum of original price * quantity
  let discountAmount = 0; // sum of (original - display) * quantity
  let taxAmount = 0; // sum of inclusive GST based on product.gstRate
  let shippingPrice = 0;

  const enrichedItems = [];

  for (const item of items) {
    const productId = item.product || item._id;
    if (!productId) {
      console.error('[pricingService] Item missing productId:', item);
      throw new Error('Invalid cart item: missing product ID');
    }
    
    let product;
    try {
      product = await Product.findById(productId);
    } catch (err) {
      console.error(`[pricingService] Invalid Product ID format: ${productId}`, err.message);
      throw new Error(`Invalid Product ID format: ${productId}`);
    }

    if (!product) {
      console.error(`[pricingService] Product not found in database: ${productId}`);
      throw new Error(`Product not found with ID: ${productId}`);
    }

    const qty = Number(item.quantity) || 1;

    // Resolve the selected variant (if any). When no variantId is provided,
    // the default/base ("Classic") product pricing is used.
    let variant = null;
    if (item.variantId && product.variants && product.variants.length > 0) {
      variant = product.variants.id(item.variantId);
      if (!variant) {
        throw new Error(`Selected variant is no longer available for "${product.name}"`);
      }
    }

    const originalPrice = Number((variant && variant.price) || product.price) || 0;
    const discountPrice = Number(variant ? variant.discountPrice : product.discountPrice) || 0;
    const rawGst = product.gstRate;
    const gstRate = (rawGst !== undefined && rawGst !== null && rawGst !== '' && !Number.isNaN(Number(rawGst)))
      ? Number(rawGst)
      : 18; // Default to 18% only when not configured

    // Selling price logic
    let displayPrice = originalPrice;
    
    // Check if eligible for B2B pricing
    const normalizedUserType = String(userType || '').toLowerCase().trim();
    const isEnterpriseUser = normalizedUserType === 'enterpriser' || normalizedUserType === 'enterprise';
    const b2bMinQty = Number(product.b2bMinQty) || 1;
    const isB2bEligible = isEnterpriseUser &&
                          Number(product.b2bPrice) > 0 &&
                          qty >= b2bMinQty;

    if (isB2bEligible) {
      displayPrice = Number(product.b2bPrice);
    } else if (discountPrice > 0 && discountPrice < originalPrice) {
      displayPrice = discountPrice;
    }

    let appliedOfferInfo = null;
    // A live, approved offer (seller or admin) lowers the price only if it beats the current price —
    // the same rule the product pages use, so what shoppers see is what they are charged.
    if (!isB2bEligible) {
      const now = new Date();
      const liveOffers = await Offer.find({
        products: product._id,
        isActive: true,
        approvalStatus: 'approved',
        startDate: { $lte: now },
        endDate: { $gte: now }
      }).lean();
      const bestOffer = pickBestOffer(originalPrice, liveOffers);
      if (bestOffer && Math.round(bestOffer.price) < displayPrice) {
        displayPrice = Math.round(bestOffer.price);
        appliedOfferInfo = {
          type: bestOffer.offer.type,
          title: bestOffer.offer.title,
          discountType: bestOffer.offer.discountType,
          discountValue: bestOffer.offer.discountValue
        };
      }
    }

    const effectiveMrp = Math.max(originalPrice, displayPrice);
    const lineOriginal = effectiveMrp * qty;
    const lineDiscount = Math.max(0, (effectiveMrp - displayPrice) * qty);
    const lineSellingTotal = displayPrice * qty;

    // Mathematical reverse-calculated inclusive GST:
    // Tax Amount = Selling Price - (Selling Price / (1 + gstRate/100))
    const gstFactor = 1 + (gstRate / 100);
    const lineTax = lineSellingTotal - (lineSellingTotal / gstFactor);

    subtotal += lineOriginal;
    discountAmount += lineDiscount;
    taxAmount += lineTax;

    const variantLabel = variant && variant.attributes
      ? Array.from(variant.attributes.values()).filter(Boolean).join(' / ')
      : '';

    enrichedItems.push({
      product: product._id,
      variantId: variant ? variant._id : null,
      variantAttributes: variant && variant.attributes ? Object.fromEntries(variant.attributes) : undefined,
      sku: variant && variant.sku ? variant.sku : product.sku,
      name: variantLabel ? `${product.name} (${variantLabel})` : product.name,
      quantity: qty,
      image: (variant && variant.image) || (product.images && product.images.length > 0 ? product.images[0] : (product.image || '')),
      price: displayPrice, // Persisted selling price validated from DB
      mrp: originalPrice, // list price, so the cart can show the cut
      offer: appliedOfferInfo || undefined,
      seller: product.seller,
      sellerType: product.sellerType || 'Seller',
      gstRate,
      lineTax: Number(lineTax.toFixed(2))
    });
  }

  // Real-world shipping fee logic:
  // Complimentary delivery for cart orders above ₹500, else ₹50 fee
  const sellingTotal = subtotal - discountAmount;
  if (sellingTotal > 0 && sellingTotal < 500) {
    shippingPrice = 50;
  }

  const grandTotal = sellingTotal + shippingPrice;

  return {
    subtotal: Number(subtotal.toFixed(2)),
    discountAmount: Number(discountAmount.toFixed(2)),
    taxAmount: Number(taxAmount.toFixed(2)),
    shippingPrice: Number(shippingPrice.toFixed(2)),
    totalPrice: Number(grandTotal.toFixed(2)),
    enrichedItems
  };
};
