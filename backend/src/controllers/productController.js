const Product = require('../models/Product');
const Seller = require('../models/Seller');
const paginate = require('../utils/paginate');
const escapeRegex = require('../utils/escapeRegex');

// Normalize numeric shipping dimensions & keep Product.weight in sync with shippingDimensions.weightKg
const syncShippingDimensions = (body) => {
  if (!body || typeof body !== 'object') return;
  const sd = body.shippingDimensions;
  if (sd && typeof sd === 'object') {
    const num = (v) => (v === '' || v === null || v === undefined ? 0 : Math.max(0, Number(v) || 0));
    const normalized = {
      lengthCm: num(sd.lengthCm),
      widthCm: num(sd.widthCm),
      heightCm: num(sd.heightCm),
      weightKg: sd.weightKg === '' || sd.weightKg === null || sd.weightKg === undefined ? null : Math.max(0, Number(sd.weightKg) || 0),
      isFragile: Boolean(sd.isFragile),
      requiresHeavyHandling: Boolean(sd.requiresHeavyHandling)
    };
    body.shippingDimensions = normalized;
    if (normalized.weightKg !== null && normalized.weightKg > 0 && (body.weight === undefined || body.weight === null || body.weight === '')) {
      body.weight = normalized.weightKg;
    }
  }
  if (body.weight !== undefined && body.weight !== null && body.weight !== '') {
    const w = Math.max(0, Number(body.weight) || 0);
    body.weight = w;
    if (body.shippingDimensions && (body.shippingDimensions.weightKg === null || body.shippingDimensions.weightKg === 0)) {
      body.shippingDimensions.weightKg = w;
    }
  }
};

// @desc    Get all products (Filter by Verified Sellers only for Public)
exports.getProducts = async (req, res, next) => {
  try {
    const searchService = require('../services/searchService');

    // 1. Generate unique cache key based on query parameters and user role
    const cacheService = require('../services/cacheService');
    const userRole = req.user?.role || 'public';
    const cacheKey = `products:list:${userRole}:${JSON.stringify(req.query)}`;
    // Offer-filtered lists depend on the clock (offers start/expire), so they are never served from cache
    const cachedData = req.query.offerType ? null : cacheService.get(cacheKey);
    if (cachedData) {
      return res.status(200).json({
        success: true,
        cached: true,
        ...cachedData
      });
    }

    const filter = {};

    // 2. Apply Category, Brand, and Admin protections
    const mongoose = require('mongoose');
    const Category = require('../models/Category');

    if (req.query.category && req.query.category !== 'all') {
      if (mongoose.Types.ObjectId.isValid(req.query.category)) {
        filter.category = req.query.category;
      } else {
        const foundCat = await Category.findOne({ name: { $regex: new RegExp(`^${escapeRegex(req.query.category.trim())}$`, 'i') } });
        if (foundCat) {
          filter.category = foundCat._id;
          
          if (req.query.subcategory && req.query.subcategory !== 'all') {
            let subcatId = null;
            if (mongoose.Types.ObjectId.isValid(req.query.subcategory)) {
               subcatId = req.query.subcategory;
            } else {
               const subRegex = new RegExp(`^${escapeRegex(req.query.subcategory.trim())}$`, 'i');
               const subObj = foundCat.subcategories.find(s => subRegex.test(s.name));
               if (subObj) subcatId = subObj._id;
            }
            if (subcatId) {
               filter.subcategory = subcatId;
               
               if (req.query.subsubcategory && req.query.subsubcategory !== 'all') {
                 let subsubId = null;
                 if (mongoose.Types.ObjectId.isValid(req.query.subsubcategory)) {
                    subsubId = req.query.subsubcategory;
                 } else {
                    const subsubRegex = new RegExp(`^${escapeRegex(req.query.subsubcategory.trim())}$`, 'i');
                    const targetSub = foundCat.subcategories.find(s => s._id.toString() === subcatId.toString());
                    if (targetSub && targetSub.subsubcategories) {
                       const subsubObj = targetSub.subsubcategories.find(ss => subsubRegex.test(ss.name));
                       if (subsubObj) subsubId = subsubObj._id;
                    }
                 }
                 if (subsubId) filter.subsubcategory = subsubId;
                 else filter.subsubcategory = new mongoose.Types.ObjectId();
               }
            } else {
               filter.subcategory = new mongoose.Types.ObjectId();
            }
          }
        } else {
          filter.category = new mongoose.Types.ObjectId();
        }
      }
    } else if (req.query.subcategory && req.query.subcategory !== 'all') {
      // Fallback if category not provided but subcategory is
      if (mongoose.Types.ObjectId.isValid(req.query.subcategory)) {
         filter.subcategory = req.query.subcategory;
      } else {
         const subRegex = new RegExp(`^${escapeRegex(req.query.subcategory.trim())}$`, 'i');
         const cats = await Category.find({ "subcategories.name": subRegex });
         const subIds = [];
         cats.forEach(c => {
           c.subcategories.forEach(s => {
             if (subRegex.test(s.name)) subIds.push(s._id);
           });
         });
         if (subIds.length > 0) filter.subcategory = { $in: subIds };
         else filter.subcategory = new mongoose.Types.ObjectId();
      }
    }
    
    if (req.query.brand && req.query.brand !== 'all') {
      const mongoose = require('mongoose');
      if (mongoose.Types.ObjectId.isValid(req.query.brand)) {
        filter.brand = req.query.brand;
      } else {
        const Brand = require('../models/Brand');
        const foundBrand = await Brand.findOne({ name: { $regex: new RegExp(`^${escapeRegex(req.query.brand.trim())}$`, 'i') } });
        if (foundBrand) {
          filter.brand = foundBrand._id;
        } else {
          filter.brand = new mongoose.Types.ObjectId();
        }
      }
    }

    // Default protections: only show approved/active unless Admin or Seller inspecting own products overrides
    const isAdmin = req.user && req.user.role === 'admin';
    const isSellerOwnQuery = req.user && req.user.role === 'seller' && req.query.seller && req.query.seller.toString() === req.user.id.toString();

    if (!isAdmin && !isSellerOwnQuery) {
      // Auto-sanitize DB inconsistency: if a product is pending/rejected, it MUST NOT be isApproved: true
      Product.updateMany(
        { approvalStatus: { $in: ['pending', 'rejected'] }, isApproved: true },
        { $set: { isApproved: false } }
      ).catch(err => console.error('Product approval sync error:', err));

      // If a non-privileged caller specifically asked for pending/rejected products, don't return approved ones
      if (req.query.approvalStatus && req.query.approvalStatus !== 'approved' && req.query.approvalStatus !== 'all') {
        filter.approvalStatus = '__forbidden__';
      } else {
        filter.isApproved = true;
        filter.approvalStatus = { $in: ['approved', 'Approved'] };
      }
      filter.isActive = true;

      // Filter out products from unverified sellers
      const unverifiedSellers = await Seller.find({ isVerified: { $ne: true } }).select('_id');
      const unverifiedSellerIds = unverifiedSellers.map(s => s._id.toString());

      if (req.query.seller) {
        if (unverifiedSellerIds.includes(req.query.seller.toString())) {
          // If the requested seller is unverified, don't show any products
          const mongoose = require('mongoose');
          filter.seller = new mongoose.Types.ObjectId();
        } else {
          filter.seller = req.query.seller;
        }
      } else {
        filter.seller = { $nin: unverifiedSellers.map(s => s._id) };
      }
    } else {
      if (req.query.seller) {
        filter.seller = req.query.seller;
      }
      if (req.query.isActive !== undefined && req.query.isActive !== 'all') {
        filter.isActive = req.query.isActive === 'true' || req.query.isActive === true;
      }
      if (req.query.isApproved !== undefined && req.query.isApproved !== 'all') {
        filter.isApproved = req.query.isApproved === 'true' || req.query.isApproved === true;
      }
      if (req.query.approvalStatus && req.query.approvalStatus !== 'all') {
        filter.approvalStatus = req.query.approvalStatus;
      }
    }

    // Exclude auto-generated bundle "virtual" products from normal catalog
    // browsing/search — they're surfaced through the dedicated /api/bundles endpoints.
    if (req.query.includeBundles !== 'true') {
      filter.isBundle = { $ne: true };
    }

    // 3. Dynamic Price Filters
    if (req.query.minPrice || req.query.maxPrice) {
      filter.price = {};
      if (req.query.minPrice) filter.price.$gte = Number(req.query.minPrice);
      if (req.query.maxPrice) filter.price.$lte = Number(req.query.maxPrice);
    }

    // 4. Availability Filters (Only show items in stock)
    if (req.query.inStock === 'true') {
      filter.$expr = {
        $gt: [{ $subtract: ['$countInStock', '$reservedStock'] }, 0]
      };
    }

    // 5. Ratings Threshold Filters
    if (req.query.rating) {
      filter.averageRating = { $gte: Number(req.query.rating) };
    }

    // 6. Typo-Tolerant & Fuzzy Search Integration
    let isFuzzyFallbackUsed = false;
    if (req.query.search) {
      const searchPhrase = req.query.search.trim();
      
      // Async log for trending analytics
      searchService.logSearch(req.user ? req.user.id : null, searchPhrase);

      // Attempt primary full-text match
      filter.$text = { $search: searchPhrase };
      
      const primaryCount = await Product.countDocuments(filter);
      if (primaryCount === 0) {
        // Fallback to typo-tolerant regex bounds on search miss
        delete filter.$text;
        isFuzzyFallbackUsed = true;
        
        const fuzzyPatterns = searchService.getFuzzyRegex(searchPhrase);
        filter.$or = [
          { name: { $all: fuzzyPatterns } },
          { description: { $all: fuzzyPatterns } }
        ];
      }
    }

    // 7. Offer Type Filter (Deals & Discounts)
    if (req.query.offerType && req.query.offerType !== 'all') {
      const Offer = require('../models/Offer');
      const now = new Date();
      const offerQuery = { isActive: true, approvalStatus: 'approved', startDate: { $lte: now }, endDate: { $gte: now } };
      if (req.query.offerType !== 'any') {
        offerQuery.type = req.query.offerType;
      }
      const offerProductIds = await Offer.find(offerQuery).distinct('products');
      filter._id = { $in: offerProductIds };
    }

    // 8. Paginate results
    const populateOptions = [
      { path: 'seller', select: 'fullName shopName' },
      { path: 'brand', select: 'name logo' },
      { path: 'category', select: 'name' }
    ];

    // console.log("FILTER BUILT FOR PRODUCTS QUERY:", JSON.stringify(filter, null, 2));
    const result = await paginate(Product, filter, req, populateOptions);

    // Attach offer pricing to products
    if (result.data && result.data.length > 0) {
      await attachOfferPricing(result.data);
    }

    // Apply ranking sort based on Levenshtein distances if fuzzy regex fallback is active
    if (isFuzzyFallbackUsed && req.query.search) {
      const searchPhrase = req.query.search.trim();
      result.data.sort((a, b) => {
        const distA = searchService.getLevenshteinDistance(a.name, searchPhrase);
        const distB = searchService.getLevenshteinDistance(b.name, searchPhrase);
        return distA - distB;
      });
    }

    // Map populated category back to string for frontend compatibility, and provide categoryId
    const formattedData = result.data.map(p => {
      const pObj = p.toObject ? p.toObject() : { ...p };
      if (pObj.category && typeof pObj.category === 'object') {
        pObj.categoryId = pObj.category._id;
        pObj.category = pObj.category.name;
      }
      return pObj;
    });

    const outputPayload = {
      count: formattedData.length,
      totalResults: result.totalResults,
      totalPages: result.totalPages,
      page: result.page,
      limit: result.limit,
      fuzzyFallback: isFuzzyFallbackUsed,
      data: formattedData
    };

    // Store in-memory cache
    if (!req.query.offerType) cacheService.set(cacheKey, outputPayload, 300); // 5 minutes cache

    // Write to local debug file
    try {
      const fs = require('fs');
      const path = require('path');
      const debugPath = path.join(__dirname, '../../debug_products.json');
      fs.writeFileSync(debugPath, JSON.stringify({
        timestamp: new Date().toISOString(),
        query: req.query,
        builtFilter: filter,
        resultCount: result.data.length,
        results: result.data.map(p => ({
          _id: p._id,
          name: p.name,
          category: p.category,
          subcategory: p.subcategory,
          subsubcategory: p.subsubcategory
        }))
      }, null, 2));
    } catch (err) {
      console.error("Failed to write debug file:", err);
    }

    res.status(200).json({
      success: true,
      cached: false,
      ...outputPayload
    });
  } catch (error) {
    next(error);
  }
};

// In-memory cache for parsed smart-search queries (normalized query -> parsed filters)
const smartSearchCache = new Map();
const SMART_SEARCH_CACHE_LIMIT = 300;

function keywordFieldClause(term) {
  const regex = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  return {
    $or: [
      { name: regex },
      { description: regex },
      { 'specifications.material': regex },
      { 'specifications.colour': regex },
      { 'specifications.finish': regex },
      { 'specifications.pattern': regex }
    ]
  };
}

function humanizeSmartSearchValue(value) {
  return String(value).replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

function buildSmartSearchChips(parsed) {
  const chips = [];
  if (parsed.projectApplication) chips.push({ key: 'projectApplication', label: humanizeSmartSearchValue(parsed.projectApplication), value: parsed.projectApplication });
  if (parsed.grade) chips.push({ key: 'grade', label: humanizeSmartSearchValue(parsed.grade), value: parsed.grade });
  if (parsed.stock) chips.push({ key: 'stock', label: humanizeSmartSearchValue(parsed.stock), value: parsed.stock });
  if (parsed.region) chips.push({ key: 'region', label: humanizeSmartSearchValue(parsed.region), value: parsed.region });
  if (parsed.minRating) chips.push({ key: 'minRating', label: `${parsed.minRating}+ Stars`, value: parsed.minRating });
  if (parsed.maxPrice) chips.push({ key: 'maxPrice', label: `Under ₹${Number(parsed.maxPrice).toLocaleString('en-IN')}`, value: parsed.maxPrice });
  if (parsed.minPrice) chips.push({ key: 'minPrice', label: `Above ₹${Number(parsed.minPrice).toLocaleString('en-IN')}`, value: parsed.minPrice });
  if (parsed.antiSlip) chips.push({ key: 'antiSlip', label: 'Anti-Skid', value: true });
  if (parsed.waterproof) chips.push({ key: 'waterproof', label: 'Waterproof', value: true });
  if (parsed.fireProof) chips.push({ key: 'fireProof', label: 'Fire-Resistant', value: true });
  if (parsed.ecoFriendly) chips.push({ key: 'ecoFriendly', label: 'Eco-Friendly', value: true });
  (parsed.keywords || []).forEach((kw) => {
    const term = String(kw || '').trim();
    if (term) chips.push({ key: `keyword:${term}`, label: humanizeSmartSearchValue(term), value: term });
  });
  return chips;
}

function buildSmartSearchInterpretation(parsed) {
  const parts = [];
  if (parsed.keywords?.length) parts.push(parsed.keywords.slice(0, 4).map(humanizeSmartSearchValue).join(', '));
  if (parsed.projectApplication) parts.push(humanizeSmartSearchValue(parsed.projectApplication));
  if (parsed.maxPrice) parts.push(`Under ₹${Number(parsed.maxPrice).toLocaleString('en-IN')}`);
  else if (parsed.minPrice) parts.push(`Above ₹${Number(parsed.minPrice).toLocaleString('en-IN')}`);
  if (parsed.minRating) parts.push(`${parsed.minRating}+ Stars`);
  if (parsed.region) parts.push(humanizeSmartSearchValue(parsed.region));
  return parts.join(' · ');
}

// @desc    Natural-language product search. Parses a free-text query (e.g.
//          "white marble for luxury reception under Rs 250/sq.ft") into
//          structured filters via OpenAI. Pass `filters` (a previously
//          returned parsedFilters object, JSON-encoded) instead of `search`
//          to re-run with an adjusted filter set (chip removal) without
//          re-invoking OpenAI.
// @route   GET /api/products/smart-search
// @access  Public
exports.smartSearch = async (req, res, next) => {
  try {
    const searchService = require('../services/searchService');
    const filterService = require('../services/filterService');

    const rawQuery = (req.query.search || '').trim();
    let parsedFilters = null;
    let usedAi = false;
    let fuzzyFallback = false;

    if (req.query.filters) {
      try {
        parsedFilters = JSON.parse(req.query.filters);
      } catch (e) {
        parsedFilters = null;
      }
    }

    if (!parsedFilters && rawQuery) {
      const cacheKey = rawQuery.toLowerCase();
      if (smartSearchCache.has(cacheKey)) {
        parsedFilters = smartSearchCache.get(cacheKey);
        usedAi = true;
      } else if (process.env.OPENAI_API_KEY) {
        try {
          const openaiClient = require('../services/openaiService');
          const OpenAIErrorHandler = require('../utils/openaiErrorHandler');
          const OpenAIUsageTracker = require('../services/openaiUsageTracker');

          const filterOptions = await filterService.getFilterOptions();
          const projectApplications = filterOptions.projectApplication.options.map(o => o.value);
          const grades = filterOptions.grade.options.map(o => o.value);
          const stockStatuses = filterOptions.availability.options.map(o => o.value);
          const regions = filterOptions.region.options.map(o => o.value);

          const systemPrompt = `You are a search-query parser for "Riddha Interior Mart", an e-commerce platform selling marble, tiles, furniture, lighting, sanitaryware, and building materials. Convert the shopper's free-text search into strict JSON describing what they want. Only use these exact enum values where applicable — never invent new ones:
- projectApplication: one of ${JSON.stringify(projectApplications)} or null
- grade: one of ${JSON.stringify(grades)} or null
- stock: one of ${JSON.stringify(stockStatuses)} or null (only set if the shopper explicitly asks about availability, e.g. "in stock", "ready to ship")
- region: one of ${JSON.stringify(regions)} or null (only set if a place name is mentioned)

Return exactly this JSON shape:
{
  "minPrice": number|null,
  "maxPrice": number|null,
  "minRating": number|null,
  "projectApplication": string|null,
  "grade": string|null,
  "stock": string|null,
  "region": string|null,
  "antiSlip": boolean,
  "waterproof": boolean,
  "fireProof": boolean,
  "ecoFriendly": boolean,
  "keywords": string[]
}
Rules:
- "keywords" holds every remaining descriptive term (product type, material, colour, finish, size/dimensions, pattern, style) lowercased, e.g. "white marble 600x600" -> ["marble","white","600x600"]. Never drop the shopper's core product intent from keywords.
- Prices are in Indian Rupees. "under X"/"below X" -> maxPrice. "above X"/"over X" -> minPrice. Ignore unit suffixes like "/sq.ft", just use the number.
- Only set antiSlip/waterproof/fireProof/ecoFriendly to true when the text implies it (e.g. "anti-skid"/"non-slip" -> antiSlip, "waterproof"/"water resistant" -> waterproof, "fireproof"/"fire rated" -> fireProof, "eco-friendly"/"sustainable" -> ecoFriendly). Otherwise false.
- Respond with ONLY the JSON object, no other text.`;

          const result = await OpenAIErrorHandler.callWithRetry(
            () => openaiClient.generateText(rawQuery, {
              systemPrompt,
              modelType: 'general',
              expectJson: true,
              temperature: 0.2,
              maxTokens: 400
            }),
            2
          );

          OpenAIUsageTracker.trackUsage(result, 'smart-search', req.user ? req.user.id : null, '/api/products/smart-search', result.model);

          parsedFilters = JSON.parse(result.text.replace(/```json|```/g, '').trim());
          usedAi = true;

          if (smartSearchCache.size >= SMART_SEARCH_CACHE_LIMIT) {
            smartSearchCache.delete(smartSearchCache.keys().next().value);
          }
          smartSearchCache.set(cacheKey, parsedFilters);
        } catch (aiErr) {
          console.error('[Smart Search] OpenAI parse failed, falling back to fuzzy search:', aiErr.message);
          parsedFilters = null;
        }
      }
    }

    if (rawQuery) {
      searchService.logSearch(req.user ? req.user.id : null, rawQuery);
    }

    // Base visibility filter — mirrors getProducts' default (non-admin) protections
    const filter = { isActive: true, isApproved: true, isBundle: { $ne: true } };
    const unverifiedSellers = await Seller.find({ isVerified: { $ne: true } }).select('_id');
    const unverifiedIdSet = new Set(unverifiedSellers.map(s => String(s._id)));
    filter.seller = { $nin: unverifiedSellers.map(s => s._id) };

    let keywordTerms = [];

    if (parsedFilters) {
      Object.assign(filter, filterService.buildFilterQuery({
        minPrice: parsedFilters.minPrice,
        maxPrice: parsedFilters.maxPrice,
        minRating: parsedFilters.minRating,
        grade: parsedFilters.grade,
        stock: parsedFilters.stock,
        projectApplication: parsedFilters.projectApplication,
        ecoFriendly: parsedFilters.ecoFriendly,
        waterproof: parsedFilters.waterproof
      }));
      // buildFilterQuery re-asserts isActive/isApproved but knows nothing about
      // seller verification — restore our exclusion after merging its output.
      filter.seller = { $nin: unverifiedSellers.map(s => s._id) };

      if (parsedFilters.antiSlip) filter['specifications.antiSlip'] = true;
      if (parsedFilters.fireProof) filter['specifications.fireProof'] = true;

      if (parsedFilters.region) {
        const sellerIds = await filterService.resolveSellerIds({ region: parsedFilters.region });
        if (sellerIds) {
          filter.seller = { $in: sellerIds.filter(id => !unverifiedIdSet.has(String(id))) };
        }
      }

      keywordTerms = (parsedFilters.keywords || []).map(kw => String(kw).trim()).filter(Boolean);
      if (keywordTerms.length > 0) {
        // AND the keywords together (each must match *somewhere*, any field) —
        // OR-ing every keyword/field pair together let a single generic word
        // like "marble" pull in results that ignored a more specific term like
        // "italian" entirely. If this strict match comes back empty, retry once
        // with the old loose OR behavior below so a real term isn't a dead end.
        filter.$and = keywordTerms.map(term => keywordFieldClause(term));
      }
    } else if (rawQuery) {
      // No AI available / parse failed — plain fuzzy fallback (same approach as getProducts)
      fuzzyFallback = true;
      const fuzzyPatterns = searchService.getFuzzyRegex(rawQuery);
      filter.$or = [
        { name: { $all: fuzzyPatterns } },
        { description: { $all: fuzzyPatterns } }
      ];
    }

    const populateOptions = [
      { path: 'seller', select: 'fullName shopName' },
      { path: 'brand', select: 'name logo' },
      { path: 'category', select: 'name' }
    ];

    let result = await paginate(Product, filter, req, populateOptions);
    let relaxedMatch = false;

    // Strict AND-of-keywords came back empty — relax to the old OR-across-everything
    // behavior once, rather than leaving a real search term as a dead end.
    if (result.totalResults === 0 && keywordTerms.length > 1) {
      const relaxedFilter = { ...filter };
      delete relaxedFilter.$and;
      relaxedFilter.$or = keywordTerms.flatMap(term => keywordFieldClause(term).$or);
      result = await paginate(Product, relaxedFilter, req, populateOptions);
      relaxedMatch = result.totalResults > 0;
    }

    if (result.data && result.data.length > 0) {
      await attachOfferPricing(result.data);
    }

    const formattedData = result.data.map(p => {
      const pObj = p.toObject ? p.toObject() : { ...p };
      if (pObj.category && typeof pObj.category === 'object') {
        pObj.categoryId = pObj.category._id;
        pObj.category = pObj.category.name;
      }
      return pObj;
    });

    res.status(200).json({
      success: true,
      data: formattedData,
      count: formattedData.length,
      totalResults: result.totalResults,
      totalPages: result.totalPages,
      page: result.page,
      limit: result.limit,
      usedAi,
      fuzzyFallback,
      relaxedMatch,
      parsedFilters,
      chips: parsedFilters ? buildSmartSearchChips(parsedFilters) : [],
      interpretation: parsedFilters ? buildSmartSearchInterpretation(parsedFilters) : ''
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get autocomplete recommendations, recent queries and trending terms
// @route   GET /api/products/search/suggestions
// @access  Public (Optional auth)
exports.getSearchSuggestions = async (req, res, next) => {
  try {
    const searchService = require('../services/searchService');
    const q = req.query.q || '';
    const userId = req.user ? req.user.id : null;

    const data = await searchService.getSuggestions(userId, q);
    
    res.status(200).json({
      success: true,
      data
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create new product
exports.createProduct = async (req, res, next) => {
  try {
    const { source = 'new' } = req.body;
    syncShippingDimensions(req.body);
    
    // Clean up empty string fields to avoid BSON CastErrors
    ['category', 'subcategory', 'subsubcategory', 'brand'].forEach(field => {
      if (req.body[field] === '' || req.body[field] === null || req.body[field] === 'undefined') {
        delete req.body[field];
      }
    });
    
    // Resolve brand if passed as brand name string or 'other'
    if (req.body.brand && typeof req.body.brand === 'string') {
      const mongoose = require('mongoose');
      const Brand = require('../models/Brand');
      if (!mongoose.Types.ObjectId.isValid(req.body.brand)) {
        let targetBrandName = req.body.brand;
        if (targetBrandName === 'other' && req.body.customBrandName) {
          targetBrandName = req.body.customBrandName;
        }
        if (targetBrandName && targetBrandName !== 'other') {
          const escaped = targetBrandName.trim().replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
          let foundBrand = await Brand.findOne({
            name: { $regex: new RegExp('^' + escaped + '$', 'i') }
          });
          if (!foundBrand) {
            foundBrand = await Brand.create({
              name: targetBrandName.trim(),
              isActive: req.user?.role === 'admin'
            });
          }
          req.body.brand = foundBrand._id;
        }
      }
    }

    if (!req.body.brand || req.body.brand === 'other') {
      const Brand = require('../models/Brand');
      let defaultBrand = await Brand.findOne({ name: 'General' });
      if (!defaultBrand) {
        defaultBrand = await Brand.findOne();
      }
      if (!defaultBrand) {
        defaultBrand = await Brand.create({ name: 'General', isActive: true });
      }
      req.body.brand = defaultBrand._id;
    }
    
    // Automatically set seller and sellerType based on role if not provided
    if (!req.body.seller) {
      req.body.seller = req.user.id;
      if (!req.body.sellerType) {
        req.body.sellerType = req.user.role === 'admin' ? 'Admin' : 'Seller';
      }
    } else if (req.user.role === 'admin') {
      const Admin = require('../models/Admin');
      const isAdminSeller = await Admin.findById(req.body.seller);
      req.body.sellerType = isAdminSeller ? 'Admin' : 'Seller';
    }

    // Handle Auto-approval logic
    // 1. Admin added products via Admin Panel (sends isApproved: true) are auto-approved
    // 2. Products added via Seller Panel (no isApproved flag) need approval, even if added by Admin
    if (req.user.role === 'admin' && req.body.isApproved === true) {
      req.body.isApproved = true;
      req.body.approvalStatus = 'approved';
    } else {
      req.body.isApproved = false;
      req.body.approvalStatus = 'pending';
    }

    // Set initial sellerPrice from the provided price
    if (req.body.price) {
      req.body.sellerPrice = req.body.price;
    }
    if (req.body.b2bPrice) {
      req.body.sellerB2bPrice = req.body.b2bPrice;
    }

    // Resolve Category, Subcategory, Subsubcategory from Strings to ObjectIds
    if (req.body.category && typeof req.body.category === 'string') {
      const mongoose = require('mongoose');
      const Category = require('../models/Category');
      if (!mongoose.Types.ObjectId.isValid(req.body.category)) {
        const foundCat = await Category.findOne({ name: { $regex: new RegExp(`^${escapeRegex(req.body.category.trim())}$`, 'i') } });
        if (foundCat) {
          req.body.category = foundCat._id;
          
          if (req.body.subcategory && typeof req.body.subcategory === 'string') {
            if (!mongoose.Types.ObjectId.isValid(req.body.subcategory)) {
              const subRegex = new RegExp(`^${escapeRegex(req.body.subcategory.trim())}$`, 'i');
              const subObj = foundCat.subcategories.find(s => subRegex.test(s.name));
              if (subObj) {
                req.body.subcategory = subObj._id;
                
                if (req.body.subsubcategory && typeof req.body.subsubcategory === 'string') {
                  if (!mongoose.Types.ObjectId.isValid(req.body.subsubcategory)) {
                    const subsubRegex = new RegExp(`^${escapeRegex(req.body.subsubcategory.trim())}$`, 'i');
                    if (subObj.subsubcategories) {
                      const subsubObj = subObj.subsubcategories.find(ss => subsubRegex.test(ss.name));
                      if (subsubObj) {
                        req.body.subsubcategory = subsubObj._id;
                      } else delete req.body.subsubcategory;
                    } else delete req.body.subsubcategory;
                  }
                }
              } else {
                delete req.body.subcategory;
                delete req.body.subsubcategory;
              }
            }
          } else {
            // If there's no subcategory, we can't have a subsubcategory
            delete req.body.subsubcategory;
          }
        } else {
          // If category not found, we can't save it because it's required to be an ObjectId
          // Or we create a new one? For now, if not found, we delete it to trigger validation error
          delete req.body.category;
          delete req.body.subcategory;
          delete req.body.subsubcategory;
        }
      }
    }

    // Safety net: ensure any remaining subcategory/subsubcategory are valid ObjectIds
    // to prevent Cast to ObjectId errors
    const mongoose = require('mongoose');
    if (!req.body.subcategory || req.body.subcategory === '' || !mongoose.Types.ObjectId.isValid(req.body.subcategory)) {
      delete req.body.subcategory;
    }
    if (!req.body.subsubcategory || req.body.subsubcategory === '' || !mongoose.Types.ObjectId.isValid(req.body.subsubcategory)) {
      delete req.body.subsubcategory;
    }

    // 2. Create the product
    const product = await Product.create(req.body);

    // Admin is notified only when seller submits a batch, not on individual product adds
    const cacheService = require('../services/cacheService');
    cacheService.delPattern('products:list:*');
    cacheService.delPattern('search:*');
    
    res.status(201).json({ success: true, data: product });
  } catch (error) {
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map(val => val.message);
      return res.status(400).json({ success: false, error: messages.join(', ') });
    }
    next(error);
  }
};

// Shared by single + bulk publish. Only DRAFT products are published, and only when the minimum
// listing data is present. Prices are left exactly as the admin reviewed them (no commission
// recalculation, unlike the approve flow for seller submissions).
const publishDraftProducts = async (ids) => {
  const mongoose = require('mongoose');
  const validIds = [...new Set((ids || []).map(String))].filter(id => mongoose.Types.ObjectId.isValid(id));
  const products = await Product.find({ _id: { $in: validIds } })
    .select('name description price category brand approvalStatus countInStock')
    .lean();

  const found = new Set(products.map(p => String(p._id)));
  const published = [];
  const skipped = validIds.filter(id => !found.has(id)).map(id => ({ id, name: '', reason: 'Product not found' }));

  for (const p of products) {
    const problems = [];
    if (p.approvalStatus !== 'draft') problems.push('not a draft');
    if (!p.name) problems.push('name is missing');
    if (!p.description) problems.push('description is missing');
    if (!(Number(p.price) > 0)) problems.push('price must be greater than 0');
    if (!p.category) problems.push('category is missing');
    if (!p.brand) problems.push('brand is missing');
    if (problems.length) skipped.push({ id: String(p._id), name: p.name || '', reason: problems.join(', ') });
    else published.push(p);
  }

  if (published.length) {
    await Product.updateMany(
      { _id: { $in: published.map(p => p._id) } },
      { $set: { approvalStatus: 'approved', isApproved: true } }
    );
    const cacheService = require('../services/cacheService');
    cacheService.delPattern('products:list:*');
    cacheService.delPattern('search:*');
    published.forEach(p => cacheService.del(`products:single:${p._id}`));
  }
  return { published, skipped };
};

const logPublish = async (req, count, target) => {
  try {
    const { logSystemActivity } = require('../utils/activityLogger');
    await logSystemActivity({
      action: 'Published Draft Products',
      target,
      user: req.user ? req.user.fullName : 'Admin',
      role: req.user && req.user.role === 'admin' ? 'Super Admin' : 'System',
      ipAddress: req.ip
    });
  } catch (e) {
    console.error('Failed to log publish action:', e.message);
  }
};

// @desc    Admin: publish many draft products at once
// @route   POST /api/products/bulk/publish   body: { ids: [...] }
exports.bulkPublishProducts = async (req, res, next) => {
  try {
    const ids = Array.isArray(req.body.ids) ? req.body.ids : [];
    if (ids.length === 0) {
      return res.status(400).json({ success: false, error: 'Select at least one draft product to publish.' });
    }
    if (ids.length > 2000) {
      return res.status(400).json({ success: false, error: 'You can publish at most 2000 products at a time.' });
    }
    const { published, skipped } = await publishDraftProducts(ids);
    if (published.length) await logPublish(req, published.length, `${published.length} product(s)`);
    res.json({ success: true, data: { published: published.length, publishedIds: published.map(p => String(p._id)), skipped } });
  } catch (error) {
    next(error);
  }
};

// @desc    Admin: publish a single draft product
// @route   PATCH /api/products/:id/publish
exports.publishProduct = async (req, res, next) => {
  try {
    const { published, skipped } = await publishDraftProducts([req.params.id]);
    if (published.length === 0) {
      const reason = skipped[0]?.reason || 'Product not found';
      return res.status(400).json({ success: false, error: `Cannot publish: ${reason}.` });
    }
    await logPublish(req, 1, published[0].name);
    res.json({ success: true, data: { id: String(published[0]._id) } });
  } catch (error) {
    next(error);
  }
};

// @desc    Admin: Approve or Reject product
exports.updateApprovalStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { approvalStatus } = req.body; // 'approved' or 'rejected'

    if (!['approved', 'rejected', 'pending'].includes(approvalStatus)) {
      return res.status(400).json({ success: false, error: 'Invalid approval status' });
    }

    const { adminCommission } = req.body;
    const updateData = {
      approvalStatus,
      isApproved: approvalStatus === 'approved'
    };

    if (adminCommission !== undefined) {
      updateData.adminCommission = adminCommission;
    }
    
    const { b2bAdminCommission } = req.body;
    if (b2bAdminCommission !== undefined) {
      updateData.b2bAdminCommission = b2bAdminCommission;
    }

    // Recalculate price if approved
    const existingProduct = await Product.findById(id);
    if (!existingProduct) {
      return res.status(404).json({ success: false, error: 'Product not found' });
    }

    if (approvalStatus === 'approved') {
      // Admin must specify commission or it defaults to existing (or 0 if never set)
      const commission = adminCommission !== undefined ? adminCommission : (existingProduct.adminCommission || 0);
      const sPrice = existingProduct.sellerPrice || existingProduct.price;
      updateData.adminCommission = commission;
      updateData.price = Math.round(sPrice * (1 + commission / 100));
      updateData.sellerPrice = sPrice;
      updateData.discountPrice = 0; // Clear stale discount — seller price may have changed after commission

      const b2bComm = b2bAdminCommission !== undefined ? b2bAdminCommission : (existingProduct.b2bAdminCommission || 0);
      const sB2bPrice = existingProduct.sellerB2bPrice || existingProduct.b2bPrice;
      if (sB2bPrice) {
         updateData.b2bAdminCommission = b2bComm;
         updateData.b2bPrice = Math.round(sB2bPrice * (1 + b2bComm / 100));
         updateData.sellerB2bPrice = sB2bPrice;
      }
    }

    const product = await Product.findByIdAndUpdate(id, updateData, { new: true });

    if (!product) {
      return res.status(404).json({ success: false, error: 'Product not found' });
    }

    // Notify seller about approval/rejection
    const { notifySellerProductApproval } = require('../socket');
    notifySellerProductApproval(product.seller, {
      message: `Your product "${product.name}" has been ${approvalStatus}.`,
      productId: product._id,
      status: approvalStatus
    });

    // Log the admin action
    try {
      const { logSystemActivity } = require('../utils/activityLogger');
      const action = approvalStatus === 'approved' ? 'Approved Product Listing' 
        : approvalStatus === 'rejected' ? 'Rejected Product Listing'
        : 'Updated Product Approval Status';
      await logSystemActivity({
        action,
        target: product.name,
        user: req.user ? req.user.fullName : 'Admin',
        role: req.user && req.user.role === 'admin' ? 'Super Admin' : 'System',
        ipAddress: req.ip
      });
    } catch (logErr) {
      console.error('Failed to log admin action:', logErr.message);
    }

    const cacheService = require('../services/cacheService');
    cacheService.delPattern('products:list:*');
    cacheService.delPattern('search:*');
    cacheService.del(`products:single:${id}`);

    res.status(200).json({ success: true, data: product });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single product details
exports.getProduct = async (req, res, next) => {
  try {
    const cacheService = require('../services/cacheService');
    const cacheKey = `products:single:${req.params.id}`;
    
    let product = cacheService.get(cacheKey);
    let cached = true;

    if (!product) {
      cached = false;
      product = await Product.findById(req.params.id)
        .populate('seller', 'fullName shopName isVerified email phone shopAddress')
        .populate('brand', 'name logo')
        .populate('category', 'name')
        .lean();
      
      if (!product) {
        return res.status(404).json({ success: false, error: 'Product not found' });
      }

      cacheService.set(cacheKey, product, 300); // 5 minutes cache
    }

    // Logic: Admin can see everything, others only see verified/approved products
    const isAdmin = req.user && req.user.role === 'admin';
    const isOwner = req.user && product.seller && (product.seller._id?.toString() === req.user._id?.toString());
    
    // Check Seller Verification (Skip if seller is Admin)
    const isSellerAdmin = product.sellerType === 'Admin';
    if (!isAdmin && !isOwner && !isSellerAdmin && !product.seller?.isVerified) {
       return res.status(401).json({ success: false, error: 'This product is currently unavailable (Seller verification pending)' });
    }

    // Check Product Approval
    if (!isAdmin && !isOwner && !product.isApproved) {
      return res.status(401).json({ success: false, error: 'This product is currently under review.' });
    }

    // Format category for frontend
    if (product.category && typeof product.category === 'object') {
      product.categoryId = product.category._id;
      product.category = product.category.name;
    }

    // Resolve subcategory / sub-subcategory names for the storefront breadcrumb
    if (product.subcategoryName === undefined) {
      product.subcategoryName = '';
      product.subsubcategoryName = '';
      if (product.subcategory && product.categoryId) {
        const Category = require('../models/Category');
        const catDoc = await Category.findById(product.categoryId).select('subcategories').lean();
        const sub = catDoc?.subcategories?.find((x) => String(x._id) === String(product.subcategory));
        if (sub) {
          product.subcategoryName = sub.name;
          const subsub = sub.subsubcategories?.find((x) => String(x._id) === String(product.subsubcategory));
          if (subsub) product.subsubcategoryName = subsub.name;
        }
      }
    }

    // Attach offer pricing
    await attachOfferPricing(product);

    res.status(200).json({ success: true, cached, data: product });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all products for the logged in seller
exports.getSellerProducts = async (req, res, next) => {
  try {
    const products = await Product.find({ seller: req.user.id })
      .populate('category', 'name')
      .populate('brand', 'name')
      .sort({ createdAt: -1 });
    const data = products.map(p => {
      const pObj = p.toObject();
      if (pObj.category && typeof pObj.category === 'object') {
        pObj.categoryId = pObj.category._id;
        pObj.category = pObj.category.name;
      }
      return pObj;
    });
    res.status(200).json({ success: true, count: data.length, data });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete product
exports.deleteProduct = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({ success: false, error: 'Product not found' });
    }

    // Make sure user is product owner or admin
    if (product.seller.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(401).json({ success: false, error: 'User not authorized to delete this product' });
    }

    await Product.findByIdAndDelete(req.params.id);

    try {
      if (product.seller && req.user && req.user.role === 'admin') {
        const { notifySellerProductDeleted } = require('../socket');
        await notifySellerProductDeleted(product.seller, {
          message: `Your product "${product.name}" was deleted by the admin team.`,
          productId: product._id,
          productName: product.name,
          deletedBy: req.user.fullName || req.user.name || 'Admin'
        });
      }
    } catch (notifyErr) {
      console.error('Failed to notify seller about product deletion:', notifyErr.message);
    }

    // Log the deletion action if it's done by admin
    if (req.user && req.user.role === 'admin') {
      try {
        const { logSystemActivity } = require('../utils/activityLogger');
        await logSystemActivity({
          action: 'Deleted Product',
          target: product.name,
          user: req.user.fullName,
          role: 'Super Admin',
          ipAddress: req.ip
        });
      } catch (logErr) {
        console.error('Failed to log admin action:', logErr.message);
      }
    }

    const cacheService = require('../services/cacheService');
    cacheService.delPattern('products:list:*');
    cacheService.delPattern('search:*');
    cacheService.del(`products:single:${req.params.id}`);

    res.status(200).json({ success: true, data: {} });
  } catch (error) {
    console.error('Delete controller error:', error);
    next(error);
  }
};

// @desc    Update product
exports.updateProduct = async (req, res, next) => {
  try {
    syncShippingDimensions(req.body);
    let product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({ success: false, error: 'Product not found' });
    }

    // Make sure user is product owner or admin (support both .id and ._id)
    const userId = req.user._id?.toString() || req.user.id?.toString();
    if (product.seller.toString() !== userId && req.user.role !== 'admin') {
      return res.status(401).json({ success: false, error: 'User not authorized to update this product' });
    }

    // Clean up empty string ObjectId fields to avoid BSON cast errors
    if (req.body.brand === '') delete req.body.brand;
    if (req.body.subcategory === '') delete req.body.subcategory;
    if (req.body.subsubcategory === '') delete req.body.subsubcategory;
    if (req.body.category === '') delete req.body.category;

      // If admin is updating, handle commission logic and seller assignment
    if (req.user.role === 'admin') {
      if (req.body.seller) {
        const Admin = require('../models/Admin');
        const isAdminSeller = await Admin.findById(req.body.seller);
        req.body.sellerType = isAdminSeller ? 'Admin' : 'Seller';
      }
      const { adminCommission, b2bAdminCommission, price: newPrice, sellerPrice: newSPrice, b2bPrice: newB2b, sellerB2bPrice: newSB2b } = req.body;
      
      const sPrice = newSPrice || product.sellerPrice || product.price;
      const commission = adminCommission !== undefined ? adminCommission : product.adminCommission;
      
      // If adminCommission was updated, recalculate price
      if (adminCommission !== undefined || newSPrice || newPrice) {
        req.body.price = Math.round(sPrice * (1 + (commission || 0) / 100));
        req.body.sellerPrice = sPrice;
      }

      const sbPrice = newSB2b || product.sellerB2bPrice || product.b2bPrice;
      const bComm = b2bAdminCommission !== undefined ? b2bAdminCommission : (product.b2bAdminCommission || 0);
      
      // If b2bAdminCommission was updated, recalculate b2bPrice
      if ((b2bAdminCommission !== undefined || newSB2b || newB2b) && sbPrice) {
         req.body.b2bPrice = Math.round(sbPrice * (1 + (bComm || 0) / 100));
         req.body.sellerB2bPrice = sbPrice;
      }
    } else {
      // If seller is updating, update sellerPrice instead of final price if they try to change price
      if (req.body.price) {
        req.body.sellerPrice = req.body.price;
        // Automatically apply the product's existing commission rate.
        // No additional approval is required for commission recalculation.
        req.body.price = Math.round(req.body.price * (1 + (product.adminCommission || 0) / 100));
      }
      if (req.body.b2bPrice) {
        req.body.sellerB2bPrice = req.body.b2bPrice;
        req.body.b2bPrice = Math.round(req.body.b2bPrice * (1 + (product.b2bAdminCommission || 0) / 100));
      }
      // Sellers shouldn't touch commission
      delete req.body.adminCommission;
      delete req.body.b2bAdminCommission;
      
      // Ensure product stays approved if it was already approved
      delete req.body.approvalStatus;
      delete req.body.isApproved;
    }

    // Resolve Category, Subcategory, Subsubcategory from Strings to ObjectIds
    if (req.body.category && typeof req.body.category === 'string') {
      const mongoose = require('mongoose');
      const Category = require('../models/Category');
      if (!mongoose.Types.ObjectId.isValid(req.body.category)) {
        const foundCat = await Category.findOne({ name: { $regex: new RegExp(`^${escapeRegex(req.body.category.trim())}$`, 'i') } });
        if (foundCat) {
          req.body.category = foundCat._id;
          
          if (req.body.subcategory && typeof req.body.subcategory === 'string') {
            if (!mongoose.Types.ObjectId.isValid(req.body.subcategory)) {
              const subRegex = new RegExp(`^${escapeRegex(req.body.subcategory.trim())}$`, 'i');
              const subObj = foundCat.subcategories.find(s => subRegex.test(s.name));
              if (subObj) {
                req.body.subcategory = subObj._id;
                
                if (req.body.subsubcategory && typeof req.body.subsubcategory === 'string') {
                  if (!mongoose.Types.ObjectId.isValid(req.body.subsubcategory)) {
                    const subsubRegex = new RegExp(`^${escapeRegex(req.body.subsubcategory.trim())}$`, 'i');
                    if (subObj.subsubcategories) {
                      const subsubObj = subObj.subsubcategories.find(ss => subsubRegex.test(ss.name));
                      if (subsubObj) {
                        req.body.subsubcategory = subsubObj._id;
                      } else delete req.body.subsubcategory;
                    } else delete req.body.subsubcategory;
                  }
                }
              } else delete req.body.subcategory;
            }
          }
        } else {
          delete req.body.category;
        }
      }
    }

    product = await Product.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    });

    const cacheService = require('../services/cacheService');
    cacheService.delPattern('products:list:*');
    cacheService.delPattern('search:*');
    cacheService.del(`products:single:${req.params.id}`);

    res.status(200).json({ success: true, data: product });
  } catch (error) {
    next(error);
  }
};

// @desc    Create multiple products
// @route   POST /api/products/bulk
// @access  Private/Admin or Seller
exports.createBulkProducts = async (req, res, next) => {
  try {
    const { products } = req.body;
    const Brand = require('../models/Brand');

    if (!products || !Array.isArray(products)) {
      return res.status(400).json({ success: false, error: 'Please provide an array of products' });
    }

    const seller = req.user.id;
    const sellerType = req.user.role === 'admin' ? 'Admin' : 'Seller';
    const isApproved = req.user.role === 'admin';
    const approvalStatus = req.user.role === 'admin' ? 'approved' : 'pending';

    const productsToCreate = await Promise.all(products.map(async (p, index) => {
      let brandId = p.brand;
      
      // If brand is a string (name), find or create it
      if (typeof p.brand === 'string' && p.brand.trim() !== '') {
        let brand = await Brand.findOne({ name: { $regex: new RegExp(`^${escapeRegex(p.brand.trim())}$`, 'i') } });
        if (!brand) {
          console.log(`Creating new brand: ${p.brand.trim()}`);
          brand = await Brand.create({ name: p.brand.trim() });
        }
        brandId = brand._id;
      } else if (!p.brand) {
        let defaultBrand = await Brand.findOne({ name: 'General' });
        if (!defaultBrand) {
          defaultBrand = await Brand.create({ name: 'General' });
        }
        brandId = defaultBrand._id;
      }

      let catId = p.category;
      let subcatId = p.subcategory;
      let subsubId = p.subsubcategory;

      if (p.category && typeof p.category === 'string') {
        const mongoose = require('mongoose');
        const Category = require('../models/Category');
        if (!mongoose.Types.ObjectId.isValid(p.category)) {
          const foundCat = await Category.findOne({ name: { $regex: new RegExp(`^${escapeRegex(p.category.trim())}$`, 'i') } });
          if (foundCat) {
            catId = foundCat._id;
            if (p.subcategory && typeof p.subcategory === 'string' && !mongoose.Types.ObjectId.isValid(p.subcategory)) {
              const subRegex = new RegExp(`^${escapeRegex(p.subcategory.trim())}$`, 'i');
              const subObj = foundCat.subcategories.find(s => subRegex.test(s.name));
              if (subObj) {
                subcatId = subObj._id;
                if (p.subsubcategory && typeof p.subsubcategory === 'string' && !mongoose.Types.ObjectId.isValid(p.subsubcategory)) {
                  const subsubRegex = new RegExp(`^${escapeRegex(p.subsubcategory.trim())}$`, 'i');
                  if (subObj.subsubcategories) {
                    const subsubObj = subObj.subsubcategories.find(ss => subsubRegex.test(ss.name));
                    if (subsubObj) subsubId = subsubObj._id;
                    else subsubId = undefined;
                  } else subsubId = undefined;
                }
              } else {
                subcatId = undefined;
                subsubId = undefined;
              }
            }
          } else {
            catId = undefined;
          }
        }
      }

      return {
        ...p,
        category: catId,
        subcategory: subcatId,
        subsubcategory: subsubId,
        brand: brandId,
        seller,
        sellerType,
        isApproved,
        approvalStatus,
        sellerPrice: p.price,
        sellerB2bPrice: p.b2bPrice,
        description: p.description || `${p.name} - Quality product from Riddha Mart.`
      };
    }));

    const createdProducts = await Product.insertMany(productsToCreate);

    const cacheService = require('../services/cacheService');
    cacheService.delPattern('products:list:*');
    cacheService.delPattern('search:*');

    res.status(201).json({
      success: true,
      count: createdProducts.length,
      data: createdProducts
    });
  } catch (error) {
    console.error('Bulk Create Error:', error.message);
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map(val => val.message);
      console.error('Validation Errors:', messages);
    }
    next(error);
  }
};

// @desc    Update stock for multiple products
// @route   PATCH /api/products/bulk-stock
// @access  Private/Admin or Seller
exports.updateBulkStock = async (req, res, next) => {
  try {
    const { updates } = req.body; // Array of { productId, newStock }
    const results = [];

    for (const update of updates) {
      const { productId, newStock } = update;
      
      const product = await Product.findById(productId);
      if (!product) {
        results.push({ productId, success: false, message: 'Product not found' });
        continue;
      }

      // Sellers can only update their own products
      if (req.user.role !== 'admin' && product.seller.toString() !== req.user.id) {
        results.push({ productId, success: false, message: 'Not authorized' });
        continue;
      }

      product.countInStock = newStock;
      await product.save();
      results.push({ productId, success: true, countInStock: newStock });
    }

    const cacheService = require('../services/cacheService');
    cacheService.delPattern('products:list:*');
    cacheService.delPattern('search:*');
    if (updates && Array.isArray(updates)) {
      for (const update of updates) {
        cacheService.del(`products:single:${update.productId}`);
      }
    }

    res.status(200).json({ success: true, data: results });
  } catch (error) {
    next(error);
  }
};

// @desc    Check SKU uniqueness in live products
// @route   GET /api/products/check-sku/:sku
// @access  Private/Admin
exports.checkProductSku = async (req, res, next) => {
  try {
    const { sku } = req.params;
    const exists = await Product.findOne({ sku: sku.trim() });
    res.status(200).json({ success: true, exists: !!exists });
  } catch (error) {
    next(error);
  }
};

// @desc    Generate HSN code using AI
// @route   POST /api/products/generate-hsn
// @access  Private/Admin or Seller
exports.generateHSNCodeHandler = async (req, res, next) => {
  try {
    const { category, subcategory, subsubcategory, name, description } = req.body;
    const aiService = require('../services/aiService');
    const hsnCode = await aiService.generateHSNCode(
      category, 
      subcategory, 
      subsubcategory, 
      name, 
      description
    );

    if (hsnCode) {
      res.status(200).json({ success: true, hsnCode });
    } else {
      res.status(500).json({ success: false, error: 'Failed to generate HSN code' });
    }
  } catch (error) {
    console.error('HSN Code Generation Error:', error);
    res.status(500).json({ success: false, error: 'AI Service Error: ' + error.message });
  }
};

// Helper function to attach offer pricing to products
async function attachOfferPricing(products) {
  try {
    const Offer = require('../models/Offer');
    const { pickBestOffer } = require('../utils/offerPricing');

    const list = Array.isArray(products) ? products : [products];
    const ids = list.map(p => p._id);
    const now = new Date();

    const offers = await Offer.find({
      products: { $in: ids },
      isActive: true,
      approvalStatus: 'approved',
      startDate: { $lte: now },
      endDate: { $gte: now }
    }).lean();

    for (const product of list) {
      const applicable = offers.filter(o =>
        o.products.some(id => id.toString() === product._id.toString())
      );

      if (!applicable.length) continue;

      const best = pickBestOffer(product.price, applicable);
      if (best && best.price < (product.discountPrice || product.price)) {
        const priceBefore = product.discountPrice || product.price;
        product.discountPrice = Math.round(best.price);
        product.appliedOffer = {
          id: best.offer._id,
          type: best.offer.type,
          title: best.offer.title,
          discountType: best.offer.discountType,
          discountValue: best.offer.discountValue,
          // what the offer takes off on top of the product's own price/discount
          extraOff: Math.max(0, Math.round(priceBefore - best.price))
        };
      }
    }
  } catch (err) {
    console.error('Error attaching offer pricing:', err);
  }
  return products;
}

// @desc    Generate Product description, sku, hsn, keywords using AI
// @route   POST /api/products/generate-content
// @access  Private/Admin or Seller
exports.generateProductContentHandler = async (req, res, next) => {
  try {
    const { name, category, subcategory, subsubcategory, brand, material, color, dimensions, thickness, sku, generateImage, customPrompt, imageCount, originalImage } = req.body;
    // Image generation is admin-only: sellers can still generate description/SKU/HSN/SEO
    // content, but any requested image generation is ignored server-side for non-admins,
    // regardless of what the client sends.
    const isAdmin = (req.user?.role || '').toLowerCase() === 'admin';
    const generateImageBool = isAdmin && (generateImage === true || generateImage === 'true');
    const parsedImageCount = parseInt(imageCount, 10);
    const resolvedImageCount = generateImageBool && Number.isFinite(parsedImageCount)
      ? Math.min(Math.max(parsedImageCount, 1), 10)
      : (originalImage ? 10 : null);
    console.log("POST /api/products/generate-content body:", req.body, "parsed generateImage:", generateImageBool, "imageCount:", resolvedImageCount, "hasOriginalImage:", !!originalImage);
    let resolvedBrandName = brand;
    if (brand && typeof brand === 'string' && brand !== 'other' && brand !== 'N/A') {
      const mongoose = require('mongoose');
      if (mongoose.Types.ObjectId.isValid(brand)) {
        const Brand = require('../models/Brand');
        const b = await Brand.findById(brand).select('name');
        if (b) resolvedBrandName = b.name;
      }
    }

    const aiService = require('../services/aiService');
    const content = await aiService.generateProductContent(
      name,
      category,
      subcategory,
      subsubcategory,
      resolvedBrandName,
      material,
      color,
      dimensions,
      thickness,
      sku,
      generateImageBool,
      customPrompt,
      resolvedImageCount,
      originalImage
    );

    if (content) {
      res.status(200).json({ success: true, ...content });
    } else {
      res.status(500).json({ success: false, error: 'Failed to generate product content' });
    }
  } catch (error) {
    console.error('Product Content Generation Error:', error);
    res.status(500).json({ success: false, error: 'AI Service Error: ' + error.message });
  }
};

// @desc    Analyze uploaded product photo with GPT-4o Vision & generate matching photos
// @route   POST /api/products/ai-scan-photo
// @access  Private/Admin or Seller
exports.analyzeProductPhotoHandler = async (req, res, next) => {
  try {
    const { image, generateMatchingImages = true, imageCount = 3, customInstructions = '' } = req.body;
    if (!image) {
      return res.status(400).json({ success: false, error: 'Please upload an image to analyze.' });
    }

    const Category = require('../models/Category');
    const categories = await Category.find({}).select('name subcategories.name subcategories.subsubcategories.name').lean();
    
    // Format categories for AI context
    const categorySummary = categories.map(c => ({
      category: c.name,
      subcategories: (c.subcategories || []).map(s => ({
        subcategory: s.name,
        subsubcategories: (s.subsubcategories || []).map(ss => ss.name)
      }))
    }));

    const aiService = require('../services/aiService');
    const parsedCount = parseInt(imageCount, 10);
    const resolvedCount = Number.isFinite(parsedCount) ? Math.min(Math.max(parsedCount, 1), 5) : 3;

    const result = await aiService.analyzeProductPhotoAndGenerate(
      image,
      categorySummary,
      generateMatchingImages === true || generateMatchingImages === 'true',
      resolvedCount,
      customInstructions
    );

    res.status(200).json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error('Analyze Product Photo Error:', error);
    res.status(500).json({ success: false, error: 'AI Photo Analysis Error: ' + error.message });
  }
};

// @desc    Generate matching AI images from a seller's uploaded product photo
// @route   POST /api/products/ai-generate-images
// @access  Private/Admin or Seller
exports.generateSellerAiImagesHandler = async (req, res) => {
  try {
    const { image, imageCount = 3, customInstructions = '' } = req.body;
    if (!image) {
      return res.status(400).json({ success: false, error: 'Please upload a product photo first.' });
    }
    const aiService = require('../services/aiService');
    const images = await aiService.generateSellerAiImages(image, imageCount, customInstructions);
    res.status(200).json({ success: true, data: { images } });
  } catch (error) {
    console.error('Seller AI Images Error:', error);
    // Admins see the real reason (billing/quota/key problems); sellers get a safe generic message
    // for account-level failures so provider details are not exposed.
    const accountLevel = ['BILLING', 'AUTH', 'MODEL'].includes(error.aiCategory);
    const isAdmin = req.user?.role === 'admin';
    const message = accountLevel && !isAdmin
      ? 'AI image service is temporarily unavailable. Please try again later.'
      : error.message;
    res.status(500).json({
      success: false,
      error: 'AI image generation failed: ' + message,
      ...(isAdmin && error.aiCategory ? { aiCategory: error.aiCategory } : {}),
    });
  }
};

// @desc    Get available filter options for the UI
// @route   GET /api/products/filters/options
// @access  Public
exports.getFilterOptions = async (req, res, next) => {
  try {
    const filterService = require('../services/filterService');
    const options = await filterService.getFilterOptions();

    res.status(200).json({
      success: true,
      data: options
    });
  } catch (error) {
    console.error('[Filter Options Error]:', error);
    res.status(500).json({ success: false, error: error.message });
  }
};

// @desc    Get products with advanced filtering (location, specs, delivery, etc.)
// @route   GET /api/products/filters/search
// @access  Public
exports.getProductsWithFilters = async (req, res, next) => {
  try {
    const filterService = require('../services/filterService');
    const cacheService = require('../services/cacheService');
    const paginate = require('../utils/paginate');

    // Build cache key from all filter parameters
    const cacheKey = `products:filters:${JSON.stringify(req.query)}`;
    // Offer-filtered lists depend on the clock (offers start/expire), so they are never served from cache
    const cachedData = req.query.offerType ? null : cacheService.get(cacheKey);
    if (cachedData) {
      return res.status(200).json({
        success: true,
        cached: true,
        ...cachedData
      });
    }

    // Parse user location from query
    let userLocation = null;
    if (req.query.userLat && req.query.userLon) {
      userLocation = [Number(req.query.userLon), Number(req.query.userLat)];
    }

    // Build base product filter (price, stock, specs, delivery, payment — all Product-level)
    const productFilter = filterService.buildFilterQuery(req.query);

    // Resolve seller-side (verification/region/distance) and offer-type restrictions
    // against their full collections — NOT scoped to any one page — then fold the
    // resulting id lists into the main query. Doing this before paginate() runs means
    // totalResults/totalPages reflect the true filtered count, and no matching product
    // is silently dropped just because it fell outside the first page's unfiltered slice.
    const sellerIds = await filterService.resolveSellerIds({
      verifiedOnly: req.query.verifiedOnly,
      verificationStatus: req.query.verificationStatus,
      region: req.query.region,
      distance: req.query.distance,
      userCoordinates: userLocation
    });
    if (sellerIds) {
      productFilter.seller = { $in: sellerIds };
    }

    const offerProductIds = await filterService.resolveOfferProductIds(req.query.offerType);
    if (offerProductIds) {
      productFilter._id = { $in: offerProductIds };
    }

    // Get paginated products
    const populateOptions = [
      { path: 'seller', select: 'fullName shopName location region verificationStatus deliveryCapabilities' },
      { path: 'brand', select: 'name logo' },
      { path: 'category', select: 'name' }
    ];

    let result = await paginate(Product, productFilter, req, populateOptions);

    // Attach offer pricing
    if (result.data && result.data.length > 0) {
      await attachOfferPricing(result.data);
    }

    // Format response
    const formattedData = result.data.map(p => {
      const pObj = p.toObject ? p.toObject() : { ...p };
      if (pObj.category && typeof pObj.category === 'object') {
        pObj.categoryId = pObj.category._id;
        pObj.category = pObj.category.name;
      }
      return pObj;
    });

    const outputPayload = {
      count: formattedData.length,
      totalResults: result.totalResults,
      totalPages: result.totalPages,
      page: result.page,
      limit: result.limit,
      data: formattedData
    };

    // Cache results
    cacheService.set(cacheKey, outputPayload, 300);

    res.status(200).json({
      success: true,
      cached: false,
      ...outputPayload
    });
  } catch (error) {
    console.error('[Products with Filters Error]:', error);
    res.status(500).json({ success: false, error: error.message });
  }
};

// @desc    Generate the same product in selected colours from one original image (AI)
// @route   POST /api/products/generate-colour-variants
// @access  Private (seller, admin)
exports.generateColourVariantsHandler = async (req, res) => {
  try {
    const { originalImage, colours, name } = req.body;
    const colourList = Array.isArray(colours)
      ? [...new Set(colours.map(c => String(c).trim()).filter(Boolean))].slice(0, 8)
      : [];
    if (!originalImage) {
      return res.status(400).json({ success: false, error: 'Original product image is required.' });
    }
    if (colourList.length === 0) {
      return res.status(400).json({ success: false, error: 'Select at least one colour.' });
    }

    const aiService = require('../services/aiService');
    const variants = await aiService.generateColourVariantImages(originalImage, colourList, { name });
    res.status(200).json({ success: true, variants });
  } catch (error) {
    console.error('Colour Variant Generation Error:', error);
    res.status(500).json({ success: false, error: 'AI Service Error: ' + error.message });
  }
};
