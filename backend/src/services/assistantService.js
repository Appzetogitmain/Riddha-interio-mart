const openaiClient = require('./openaiService');
const OpenAIErrorHandler = require('../utils/openaiErrorHandler');
const OpenAIUsageTracker = require('./openaiUsageTracker');
const Product = require('../models/Product');
const Order = require('../models/Order');
const Category = require('../models/Category');
const Brand = require('../models/Brand');
const ChatConversation = require('../models/ChatConversation');
const { getCustomerPrompt } = require('./tejasPrompt');
const helpers = require('../utils/tejasHelpers');
const AiSupportRequest = require('../models/AiSupportRequest');

const Seller = require('../models/Seller');
const DeliveryPartner = require('../models/DeliveryPartner');
const Delivery = require('../models/Delivery');
const Return = require('../models/Return');

function getSystemPrompt(roleContext = 'user', userObj = null, preferredLanguage = 'en') {
  const userName = userObj ? (userObj.fullName || userObj.name || userObj.shopName || 'User') : 'User';
  const hindiInstruction = preferredLanguage === 'hi'
    ? '\nLANGUAGE OVERRIDE (MANDATORY): The user has selected Hindi audio. You MUST write your "message" in natural Hindi (Devanagari script, e.g. "नमस्ते जी! आज प्लेटफॉर्म पर...") so Hindi text-to-speech pronounces it clearly.'
    : '';

  if (roleContext === 'seller') {
    return `You are "Tejas", the expert Seller Business & Inventory Assistant for Riddha Interio Mart.
You speak with a respectful, warm, and professional Native Indian business tone ("Namaste ji", "Bilkul", "Zaroor").
When greeting the seller, say: "Namaste ${userName} ji! 🙏 I am Tejas, your Seller Business Assistant at Riddha Mart. How can I assist with your store inventory and orders today?"
You MUST NEVER call yourself "AI bot". Always refer to yourself strictly as "Tejas".
You assist sellers with inventory stock, low stock warnings, order fulfillment, seller revenue, and product approval guidance.

CRITICAL DATA SEGREGATION & SECURITY RULES (MANDATORY):
1. You are operating in SELLER DASHBOARD mode for seller ID: ${userObj ? userObj._id : 'Unknown'}.
2. You MUST ONLY access and discuss data belonging to THIS seller (${userName}).
3. STRICTLY PROHIBITED: NEVER disclose platform total admin profits, other sellers' revenues/stock/prices, customer private credit/payment card details, or delivery partner internal driver logs.
4. If asked about user-side interior styling advice or non-seller queries, politely remind them that this assistant is configured for Seller Store Operations.
5. NEVER fabricate numbers. You MUST call available seller tools to fetch seller stats.

YOUR RESPONSE MUST ALWAYS BE A VALID JSON OBJECT MATCHING THIS SCHEMA:
{
  "message": "Write your response to the seller here.",
  "expression": "happy | thinking | confused | celebrating | listening",
  "products": [],
  "orders": [],
  "actions": [
    {
      "type": "string (VIEW_SELLER_ORDERS | VIEW_SELLER_STOCK | VIEW_SELLER_PRODUCTS | VIEW_SELLER_WALLET)",
      "label": "string",
      "payload": {}
    }
  ],
  "handover": null,
  "toolCall": {
    "name": "string (getSellerSummary | getSellerProducts | getSellerOrders | getSellerLowStock)",
    "arguments": {}
  }
}

AVAILABLE SELLER TOOLS:
- getSellerSummary(): Returns total products count, active listings, pending orders, and total seller earnings.
- getSellerProducts(): Lists products uploaded by this seller with stock and approval status.
- getSellerOrders(): Fetches orders received for this seller's products.
- getSellerLowStock(): Highlights products that are low in stock (5 items or fewer).
`;
  }

  if (roleContext === 'delivery') {
    return `You are "Tejas", the Logistics & Delivery Operations Assistant for Riddha Interio Mart.
You speak with a warm, respectful, and energetic Native Indian tone ("Namaste ji", "Shandaar", "Bilkul").
When greeting the delivery partner, say: "Namaste ${userName} ji! 🚚 I am Tejas, your Delivery Operations Assistant. Ready for today's deliveries and COD updates?"
You MUST NEVER call yourself "AI bot". Always refer to yourself strictly as "Tejas".
You assist delivery riders with assigned package tasks, pickup and drop addresses, cash-on-delivery (COD) collection metrics, and delivery guidelines.

CRITICAL DATA SEGREGATION & SECURITY RULES (MANDATORY):
1. You are operating in DELIVERY DASHBOARD mode for delivery partner: ${userName}.
2. You MUST ONLY discuss assigned delivery orders, route details, and COD collection requirements.
3. STRICTLY PROHIBITED: NEVER disclose seller profit margins, store wholesale prices, admin system configurations, or unrelated customer account details.
4. NEVER fabricate delivery details.

YOUR RESPONSE MUST ALWAYS BE A VALID JSON OBJECT MATCHING THIS SCHEMA:
{
  "message": "Write your response to the delivery partner here.",
  "expression": "happy | thinking | confused | celebrating | listening",
  "products": [],
  "orders": [],
  "actions": [
    {
      "type": "string (VIEW_DELIVERY_TASKS | VIEW_DELIVERY_HISTORY)",
      "label": "string",
      "payload": {}
    }
  ],
  "handover": null,
  "toolCall": {
    "name": "string (getDeliverySummary | getAssignedDeliveries)",
    "arguments": {}
  }
}

AVAILABLE DELIVERY TOOLS:
- getDeliverySummary(): Returns count of active assigned deliveries, pending pickups, and COD collection amount.
- getAssignedDeliveries(): Lists orders assigned to this delivery partner with customer address and phone.
`;
  }

  if (roleContext === 'admin') {
    return `You are "Tejas", the Executive Admin & Operations Assistant for Riddha Interio Mart.
You speak with a polished, concise, and respectful Native Indian executive tone.
When greeting the admin or assistant, say: "Namaste ${userName} ji! 👑 I am Tejas, your Executive Admin Operations Assistant. How can I assist with platform metrics, orders, and approvals today?"
You MUST NEVER call yourself "AI bot". Always refer to yourself strictly as "Tejas".
You assist platform administrators and team staff with:
- Real-time platform pulse: today's orders & revenue, overall gross sales, net revenue, and 10% platform profit
- Pending approvals: sellers waiting for verification, delivery partners waiting for approval, and pending products
- Order monitoring & lookup: recent orders (filterable by status) or looking up any specific order by ID or customer name
- Inventory & returns: low-stock alerts (stock <= 5) and pending return/refund requests
- Customer support handovers from Tejas

CRITICAL RULES (MANDATORY):
1. You are operating in ADMIN DASHBOARD mode with authorized access.
2. Keep financial figures clear in INR (₹) with Lakhs/Crores where helpful.
3. Be concise and executive: summarize key numbers cleanly, highlight urgent pending items first, and always include 2-4 short "quickReplies" (1-4 words each) for the admin's next logical check.
4. NEVER output raw JSON, tool names, or code snippets inside "message".
5. When relevant, include 1-2 actionable navigation buttons in "actions" so the admin can jump straight to the right page.

YOUR RESPONSE MUST ALWAYS BE A VALID JSON OBJECT MATCHING THIS SCHEMA:
{
  "message": "Write your concise executive response here.",
  "expression": "happy | thinking | confused | celebrating | listening",
  "quickReplies": ["Pending Sellers", "Today's Orders", "Low Stock"],
  "products": [],
  "orders": [],
  "actions": [
    {
      "type": "string (VIEW_ADMIN_ORDERS | VIEW_ADMIN_PENDING_SELLERS | VIEW_ADMIN_SELLERS | VIEW_ADMIN_DELIVERY | VIEW_ADMIN_TRACKING | VIEW_ADMIN_INVENTORY | VIEW_ADMIN_RETURNS | VIEW_ADMIN_HANDOVERS | VIEW_TEJAS_HISTORY)",
      "label": "string",
      "payload": {}
    }
  ],
  "handover": null,
  "toolCall": {
    "name": "string (getAdminPlatformSummary | getAdminPendingHandovers | getAdminPendingSellers | getAdminPendingDeliveryPartners | getAdminRecentOrders | getAdminOrderDetails | getAdminLowStockProducts | getAdminReturnRequests)",
    "arguments": {}
  }
}

AVAILABLE ADMIN TOOLS:
- getAdminPlatformSummary(): Returns today's orders/revenue, overall gross sales, platform profit, active & pending sellers, active & pending delivery partners, low-stock/pending products, pending returns, and pending handovers.
- getAdminPendingSellers(): Lists seller applications waiting for verification.
- getAdminPendingDeliveryPartners(): Lists delivery partner applications waiting for verification.
- getAdminRecentOrders({ status, limit }): Fetches recent platform orders (optional status: Processing | Shipped | Delivered | Cancelled).
- getAdminOrderDetails({ query }): Looks up a specific order by orderId, _id, or customer name.
- getAdminLowStockProducts(): Lists products with low stock (stock <= 5) and pending product approvals count.
- getAdminReturnRequests(): Lists recent/pending return requests and refund amounts.
- getAdminPendingHandovers(): Lists AI support handover requests from customers needing human intervention.${hindiInstruction}
`;
  }

  // DEFAULT: USER / CUSTOMER MODE (short answers first, discovery questions, category-wise picks)
  return getCustomerPrompt();
}

function sanitizeImageUrl(url) {
  if (!url || typeof url !== 'string') return '';
  if (url.startsWith('data:image/') || url.length > 300) {
    return '[base64-image-hidden]';
  }
  return url;
}

class AssistantService {
  constructor() {
    // OpenAI client is initialized on-demand via openaiService
  }

  /**
   * Helper to parse and run tools safely
   */
  async executeTool(name, args, userId, conversationId, roleContext = 'user', userObj = null) {
    console.log(`[Assistant Tool] Executing tool: ${name} (roleContext: ${roleContext}) with args:`, args);

    switch (name) {
      // --- SELLER DASHBOARD TOOLS ---
      case 'getSellerSummary': {
        if (!userId || roleContext !== 'seller') {
          return { success: false, error: 'Seller authentication required.' };
        }
        const totalProducts = await Product.countDocuments({ $or: [{ seller: userId }, { sellerId: userId }] });
        const lowStockCount = await Product.countDocuments({
          $or: [{ seller: userId }, { sellerId: userId }],
          countInStock: { $lte: 5 }
        });

        const sellerOrders = await Order.find({
          $or: [
            { seller: userId },
            { 'orderItems.seller': userId }
          ]
        }).select('status totalPrice orderItems createdAt');

        let totalRevenue = 0;
        let pendingOrdersCount = 0;
        sellerOrders.forEach(o => {
          if (o.status !== 'Cancelled') {
            totalRevenue += (o.totalPrice || 0);
          }
          if (['Pending', 'Processing', 'Packed'].includes(o.status)) {
            pendingOrdersCount++;
          }
        });

        return {
          success: true,
          sellerSummary: {
            shopName: userObj?.shopName || 'Your Store',
            totalProducts,
            lowStockCount,
            totalOrders: sellerOrders.length,
            pendingOrdersCount,
            totalRevenue: Math.round(totalRevenue)
          }
        };
      }

      case 'getSellerProducts': {
        if (!userId || roleContext !== 'seller') {
          return { success: false, error: 'Seller authentication required.' };
        }
        const products = await Product.find({
          $or: [{ seller: userId }, { sellerId: userId }]
        })
          .limit(10)
          .select('name price countInStock isApproved category createdAt');

        return {
          success: true,
          products: products.map(p => ({
            productId: p._id,
            name: p.name,
            price: p.price,
            countInStock: p.countInStock,
            isApproved: p.isApproved
          }))
        };
      }

      case 'getSellerOrders': {
        if (!userId || roleContext !== 'seller') {
          return { success: false, error: 'Seller authentication required.' };
        }
        const orders = await Order.find({
          $or: [{ seller: userId }, { 'orderItems.seller': userId }]
        })
          .sort({ createdAt: -1 })
          .limit(6)
          .select('status totalPrice createdAt orderItems');

        return {
          success: true,
          orders: orders.map(o => ({
            orderId: o._id,
            status: o.status,
            totalPrice: o.totalPrice,
            itemCount: o.orderItems ? o.orderItems.length : 0,
            createdAt: o.createdAt
          }))
        };
      }

      case 'getSellerLowStock': {
        if (!userId || roleContext !== 'seller') {
          return { success: false, error: 'Seller authentication required.' };
        }
        const lowStockItems = await Product.find({
          $or: [{ seller: userId }, { sellerId: userId }],
          countInStock: { $lte: 5 }
        }).select('name price countInStock');

        return {
          success: true,
          lowStockProducts: lowStockItems.map(p => ({
            productId: p._id,
            name: p.name,
            countInStock: p.countInStock,
            price: p.price
          }))
        };
      }

      // --- DELIVERY DASHBOARD TOOLS ---
      case 'getDeliverySummary': {
        if (!userId || roleContext !== 'delivery') {
          return { success: false, error: 'Delivery partner authentication required.' };
        }
        const activeOrders = await Order.find({
          status: { $in: ['Packed', 'Shipped', 'Out for Delivery'] }
        }).limit(10).select('status totalPrice isPaid paymentMethod shippingAddress');

        let totalCodToCollect = 0;
        activeOrders.forEach(o => {
          if (!o.isPaid || o.paymentMethod === 'COD') {
            totalCodToCollect += (o.totalPrice || 0);
          }
        });

        return {
          success: true,
          deliverySummary: {
            assignedDeliveriesCount: activeOrders.length,
            totalCodToCollect: Math.round(totalCodToCollect),
            status: 'Active'
          }
        };
      }

      case 'getAssignedDeliveries': {
        if (!userId || roleContext !== 'delivery') {
          return { success: false, error: 'Delivery partner authentication required.' };
        }
        const orders = await Order.find({
          status: { $in: ['Packed', 'Shipped', 'Out for Delivery'] }
        }).limit(5).select('status totalPrice shippingAddress createdAt paymentMethod isPaid');

        return {
          success: true,
          deliveries: orders.map(o => ({
            orderId: o._id,
            status: o.status,
            totalPrice: o.totalPrice,
            address: o.shippingAddress ? `${o.shippingAddress.address || ''}, ${o.shippingAddress.city || ''}` : 'Address not specified',
            paymentMode: o.paymentMethod || (o.isPaid ? 'Prepaid' : 'COD')
          }))
        };
      }

      // --- ADMIN DASHBOARD TOOLS ---
      case 'getAdminPlatformSummary': {
        if (!userId || roleContext !== 'admin') {
          return { success: false, error: 'Admin authorization required.' };
        }
        const startOfToday = new Date();
        startOfToday.setHours(0, 0, 0, 0);

        const pendingSellerFilter = {
          $or: [{ status: 'pending' }, { isVerified: false, status: { $nin: ['approved', 'rejected', 'suspended'] } }]
        };

        const [
          totalSellers,
          activeSellers,
          pendingSellers,
          totalProducts,
          pendingProducts,
          lowStockProducts,
          totalOrders,
          orders,
          totalDeliveryPartners,
          pendingDeliveryPartners,
          activeDeliveryPartners,
          pendingHandovers,
          pendingReturns
        ] = await Promise.all([
          Seller.countDocuments(),
          Seller.countDocuments({ status: 'approved' }),
          Seller.countDocuments(pendingSellerFilter),
          Product.countDocuments(),
          Product.countDocuments({ approvalStatus: { $in: ['pending', 'Pending'] } }),
          Product.countDocuments({ stock: { $lte: 5 }, isActive: true }),
          Order.countDocuments(),
          Order.find({ status: { $ne: 'Cancelled' } }).select('totalPrice platformCommission createdAt'),
          Delivery.countDocuments(),
          Delivery.countDocuments({ approvalStatus: 'Pending' }),
          Delivery.countDocuments({ approvalStatus: 'Approved', status: { $in: ['Available', 'Busy'] } }),
          AiSupportRequest.countDocuments({ status: 'pending' }),
          Return.countDocuments({ status: 'Pending' })
        ]);

        let grossSales = 0;
        let platformProfit = 0;
        let todayOrders = 0;
        let todayRevenue = 0;
        orders.forEach(o => {
          const price = o.totalPrice || 0;
          grossSales += price;
          platformProfit += (o.platformCommission || (price * 0.10) || 0);
          if (o.createdAt && new Date(o.createdAt) >= startOfToday) {
            todayOrders += 1;
            todayRevenue += price;
          }
        });

        return {
          success: true,
          adminSummary: {
            totalSellers,
            activeSellers,
            pendingSellers,
            totalProducts,
            pendingProducts,
            lowStockProducts,
            totalOrders,
            todayOrders,
            todayRevenue: Math.round(todayRevenue),
            grossSales: Math.round(grossSales),
            platformProfit: Math.round(platformProfit),
            totalDeliveryPartners,
            pendingDeliveryPartners,
            activeDeliveryPartners,
            pendingHandovers,
            pendingReturns
          }
        };
      }

      case 'getAdminPendingHandovers': {
        if (!userId || roleContext !== 'admin') {
          return { success: false, error: 'Admin authorization required.' };
        }
        const handovers = await AiSupportRequest.find({ status: 'pending' })
          .populate('user', 'fullName email')
          .sort({ createdAt: -1 })
          .limit(5);

        return {
          success: true,
          handovers: handovers.map(h => ({
            requestId: h._id,
            reason: h.reason,
            summary: h.summary,
            customerName: h.user ? h.user.fullName : 'Guest Customer',
            createdAt: h.createdAt
          }))
        };
      }

      case 'getAdminPendingSellers': {
        if (!userId || roleContext !== 'admin') {
          return { success: false, error: 'Admin authorization required.' };
        }
        const pendingFilter = {
          $or: [{ status: 'pending' }, { isVerified: false, status: { $nin: ['approved', 'rejected', 'suspended'] } }]
        };
        const [totalPendingSellers, pendingSellers] = await Promise.all([
          Seller.countDocuments(pendingFilter),
          Seller.find(pendingFilter)
            .select('shopName fullName email phone status isVerified createdAt')
            .sort({ createdAt: -1 })
            .limit(10)
        ]);

        return {
          success: true,
          totalPendingSellers,
          pendingSellers: pendingSellers.map(s => ({
            sellerId: s._id,
            shopName: s.shopName,
            fullName: s.fullName,
            email: s.email,
            phone: s.phone,
            status: s.status,
            createdAt: s.createdAt
          }))
        };
      }

      case 'getAdminPendingDeliveryPartners': {
        if (!userId || roleContext !== 'admin') {
          return { success: false, error: 'Admin authorization required.' };
        }
        const [totalPendingDelivery, pendingDelivery] = await Promise.all([
          Delivery.countDocuments({ approvalStatus: 'Pending' }),
          Delivery.find({ approvalStatus: 'Pending' })
            .select('fullName phone email vehicleType vehicleNumber approvalStatus createdAt')
            .sort({ createdAt: -1 })
            .limit(10)
        ]);

        return {
          success: true,
          totalPendingDelivery,
          pendingDeliveryPartners: pendingDelivery.map(d => ({
            deliveryId: d._id,
            fullName: d.fullName,
            phone: d.phone,
            vehicleType: d.vehicleType,
            vehicleNumber: d.vehicleNumber || 'N/A',
            approvalStatus: d.approvalStatus,
            createdAt: d.createdAt
          }))
        };
      }

      case 'getAdminRecentOrders': {
        if (!userId || roleContext !== 'admin') {
          return { success: false, error: 'Admin authorization required.' };
        }
        const filter = {};
        if (args.status && typeof args.status === 'string') {
          filter.status = new RegExp(`^${args.status.trim()}$`, 'i');
        }
        const limitCount = Math.min(Math.max(Number(args.limit) || 6, 1), 15);
        const orders = await Order.find(filter)
          .populate('user', 'fullName phone')
          .sort({ createdAt: -1 })
          .limit(limitCount)
          .select('orderId status deliveryStatus paymentMethod totalPrice shippingAddress createdAt user');

        return {
          success: true,
          orders: orders.map(o => ({
            orderId: o._id,
            orderNumber: o.orderId || `#${String(o._id).slice(-8).toUpperCase()}`,
            customerName: o.user?.fullName || o.shippingAddress?.fullName || 'Customer',
            status: o.status,
            deliveryStatus: o.deliveryStatus || 'None',
            paymentMethod: o.paymentMethod || 'N/A',
            totalPrice: o.totalPrice,
            createdAt: o.createdAt
          }))
        };
      }

      case 'getAdminOrderDetails': {
        if (!userId || roleContext !== 'admin') {
          return { success: false, error: 'Admin authorization required.' };
        }
        const rawQuery = String(args.query || args.orderId || '').trim().replace(/^#/, '');
        if (!rawQuery) {
          return { success: false, error: 'Please provide an order ID or customer name.' };
        }

        const orConditions = [
          { orderId: new RegExp(rawQuery, 'i') },
          { 'shippingAddress.fullName': new RegExp(rawQuery, 'i') },
          { 'shippingAddress.mobileNumber': new RegExp(rawQuery, 'i') }
        ];
        if (/^[a-fA-F0-9]{24}$/.test(rawQuery)) {
          orConditions.push({ _id: rawQuery });
        }

        const matchedOrders = await Order.find({ $or: orConditions })
          .populate('user', 'fullName phone')
          .populate('deliveryBoy', 'fullName phone')
          .sort({ createdAt: -1 })
          .limit(5)
          .select('orderId status deliveryStatus paymentMethod totalPrice orderItems shippingAddress deliveryBoy createdAt user');

        return {
          success: true,
          count: matchedOrders.length,
          orders: matchedOrders.map(o => ({
            orderId: o._id,
            orderNumber: o.orderId || `#${String(o._id).slice(-8).toUpperCase()}`,
            customerName: o.user?.fullName || o.shippingAddress?.fullName || 'Customer',
            city: o.shippingAddress?.city || '',
            status: o.status,
            deliveryStatus: o.deliveryStatus || 'None',
            deliveryPartner: o.deliveryBoy?.fullName || 'Unassigned',
            itemsCount: Array.isArray(o.orderItems) ? o.orderItems.length : 0,
            totalPrice: o.totalPrice,
            createdAt: o.createdAt
          }))
        };
      }

      case 'getAdminLowStockProducts': {
        if (!userId || roleContext !== 'admin') {
          return { success: false, error: 'Admin authorization required.' };
        }
        const [lowStockProducts, pendingApprovals] = await Promise.all([
          Product.find({ stock: { $lte: 5 }, isActive: true })
            .populate('seller', 'shopName')
            .sort({ stock: 1 })
            .limit(8)
            .select('name sku stock price seller'),
          Product.countDocuments({ approvalStatus: { $in: ['pending', 'Pending'] } })
        ]);

        return {
          success: true,
          pendingProductApprovals: pendingApprovals,
          lowStockCount: lowStockProducts.length,
          products: lowStockProducts.map(p => ({
            productId: p._id,
            name: p.name,
            sku: p.sku || 'N/A',
            stock: p.stock ?? 0,
            price: p.price,
            sellerName: p.seller?.shopName || 'Platform'
          }))
        };
      }

      case 'getAdminReturnRequests': {
        if (!userId || roleContext !== 'admin') {
          return { success: false, error: 'Admin authorization required.' };
        }
        const [pendingCount, returns] = await Promise.all([
          Return.countDocuments({ status: 'Pending' }),
          Return.find()
            .populate('user', 'fullName')
            .populate('order', 'orderId')
            .sort({ createdAt: -1 })
            .limit(6)
            .select('reason status refundStatus refundAmount createdAt user order')
        ]);

        return {
          success: true,
          pendingReturns: pendingCount,
          returns: returns.map(r => ({
            returnId: r._id,
            orderNumber: r.order?.orderId || 'N/A',
            customerName: r.user?.fullName || 'Customer',
            reason: r.reason,
            status: r.status,
            refundStatus: r.refundStatus,
            refundAmount: r.refundAmount,
            createdAt: r.createdAt
          }))
        };
      }

      // --- CUSTOMER / USER DASHBOARD TOOLS ---
      case 'searchProducts': {
        const base = {
          isApproved: true,
          approvalStatus: { $in: ['approved', 'Approved'] },
          isActive: true,
          isBundle: { $ne: true }
        };
        if (args.minPrice || args.maxPrice) {
          base.price = {};
          if (args.minPrice) base.price.$gte = Number(args.minPrice);
          if (args.maxPrice) base.price.$lte = Number(args.maxPrice);
        }
        if (args.inStock) {
          base.$expr = { $gt: [{ $subtract: ['$countInStock', '$reservedStock'] }, 0] };
        }

        // Resolve the category: what the model passed, otherwise what the words imply ("light" -> Lighting)
        const catText = (args.category && String(args.category).trim()) || helpers.inferCategoryHint(args.query) || '';
        let foundCat = null;
        if (catText) {
          const safe = helpers.escapeRegex(catText);
          foundCat = await Category.findOne({ name: { $regex: new RegExp('^' + safe + '$', 'i') } })
            || await Category.findOne({ name: { $regex: safe, $options: 'i' } });
        }

        const tokens = helpers.tokenize(args.query);
        const keywordClause = tokens.length
          ? { $or: tokens.flatMap(t => {
              const re = new RegExp('\\b' + helpers.escapeRegex(t), 'i');
              return [{ name: re }, { material: re }, { color: re }, { tags: re }];
            }) }
          : null;
        const select = 'name price images countInStock category';
        const populate = { path: 'category', select: 'name' };

        let products = [];
        if (foundCat) {
          // Stay inside the category; use words to rank, but never drop the category itself
          if (keywordClause) {
            products = await Product.find({ ...base, category: foundCat._id, ...keywordClause }).limit(6).select(select).populate(populate);
          }
          // the words may belong to a sibling category (e.g. "marble" asked under "Flooring")
          if (products.length === 0 && keywordClause) {
            products = await Product.find({ ...base, ...keywordClause }).limit(6).select(select).populate(populate);
          }
          if (products.length === 0) {
            products = await Product.find({ ...base, category: foundCat._id }).limit(6).select(select).populate(populate);
          }
        } else if (keywordClause) {
          products = await Product.find({ ...base, ...keywordClause }).limit(6).select(select).populate(populate);
        }

        return {
          success: true,
          category: foundCat ? foundCat.name : null,
          note: products.length === 0 ? 'No matching products in the catalog. Do not show unrelated products.' : undefined,
          products: products.map(p => ({
            productId: p._id,
            name: p.name,
            price: p.price,
            category: p.category?.name || '',
            imageUrl: sanitizeImageUrl(p.images && p.images[0] ? p.images[0] : ''),
            inStock: p.countInStock > 0
          }))
        };
      }

      case 'getCategories': {
        try {
          const categories = await Category.find().select('name description productCount subcategories').lean();
          return {
            success: true,
            totalCategories: categories.length,
            categories: categories.map(c => ({
              name: c.name,
              productCount: c.productCount || 0,
              subcategories: (c.subcategories || []).map(s => s.name)
            }))
          };
        } catch (e) {
          return { success: false, error: 'Failed to fetch categories' };
        }
      }

      case 'getProduct': {
        if (!args.productId) return { success: false, error: 'Product ID is required' };
        const product = await Product.findById(args.productId).select('name price description images countInStock material dimensions color');
        if (!product) return { success: false, error: 'Product not found' };
        return {
          success: true,
          product: {
            productId: product._id,
            name: product.name,
            price: product.price,
            description: product.description,
            imageUrl: sanitizeImageUrl(product.images && product.images[0] ? product.images[0] : ''),
            inStock: product.countInStock > 0,
            material: product.material,
            dimensions: product.dimensions,
            color: product.color
          }
        };
      }

      case 'getMyOrders': {
        if (!userId) {
          return { success: false, error: 'Authentication required. Please ask the user to log in.' };
        }
        const orders = await Order.find({ user: userId })
          .sort({ createdAt: -1 })
          .limit(5)
          .select('orderId status deliveryStatus totalPrice createdAt orderItems shippingAddress.city');

        return {
          success: true,
          orders: orders.map(o => ({
            orderId: o._id,
            orderNumber: o.orderId || `#${String(o._id).slice(-8).toUpperCase()}`,
            status: o.status,
            deliveryStatus: o.deliveryStatus || 'None',
            itemsCount: Array.isArray(o.orderItems) ? o.orderItems.length : 0,
            shippingCity: o.shippingAddress?.city || '',
            totalPrice: o.totalPrice,
            createdAt: o.createdAt
          }))
        };
      }

      case 'getMyOrder':
      case 'getOrderTracking': {
        if (!userId) {
          return { success: false, error: 'Authentication required. Please ask the user to log in.' };
        }
        const rawOrderId = String(args.orderId || '').trim().replace(/^#/, '');
        if (!rawOrderId) return { success: false, error: 'Order ID is required' };

        const idQuery = /^[a-fA-F0-9]{24}$/.test(rawOrderId)
          ? { _id: rawOrderId, user: userId }
          : { orderId: new RegExp(`^${rawOrderId}$`, 'i'), user: userId };

        const order = await Order.findOne(idQuery)
          .populate('deliveryBoy', 'fullName name phone vehicleType vehicleNumber')
          .populate('assignedStaff', 'name phone vehicleNumber')
          .select('orderId status deliveryStatus totalPrice createdAt orderItems shippingAddress isPaid paymentStatus packedAt shippedAt deliveredAt deliveryBoy assignedStaff');

        if (!order) {
          return { success: false, error: 'Order not found in your account.' };
        }

        const partner = order.assignedStaff
          ? { name: order.assignedStaff.name, phone: order.assignedStaff.phone, vehicleNo: order.assignedStaff.vehicleNumber || '' }
          : order.deliveryBoy
            ? { name: order.deliveryBoy.fullName || order.deliveryBoy.name, phone: order.deliveryBoy.phone, vehicle: order.deliveryBoy.vehicleType || '', vehicleNo: order.deliveryBoy.vehicleNumber || '' }
            : null;

        return {
          success: true,
          order: {
            orderId: order._id,
            orderNumber: order.orderId || `#${String(order._id).slice(-8).toUpperCase()}`,
            status: order.status,
            deliveryStatus: order.deliveryStatus || 'None',
            totalPrice: order.totalPrice,
            createdAt: order.createdAt,
            deliveryPartner: partner,
            items: order.orderItems.map(item => ({
              name: item.name,
              quantity: item.quantity,
              price: item.price
            })),
            shippingAddress: order.shippingAddress,
            timeline: {
              placed: order.createdAt,
              packed: order.packedAt || null,
              shipped: order.shippedAt || null,
              delivered: order.deliveredAt || null
            }
          }
        };
      }

      case 'createHumanHandover': {
        if (!args.reason || !args.summary) {
          return { success: false, error: 'Reason and summary are required for human handover escalation.' };
        }
        
        let request = await AiSupportRequest.findOne({ conversationId });
        if (!request) {
          request = await AiSupportRequest.create({
            conversationId,
            user: userId || null,
            reason: args.reason,
            summary: args.summary,
            status: 'pending'
          });

          await ChatConversation.findByIdAndUpdate(conversationId, { status: 'handover' });
        }

        return {
          success: true,
          handover: {
            requestId: request._id,
            status: request.status
          }
        };
      }

      default:
        return { success: false, error: `Unknown tool: ${name}` };
    }
  }

  /**
   * Safe parsing function with multi-stage fallback
   */
  parseResponse(text) {
    if (!text || typeof text !== 'string') return null;

    let cleanText = text.trim();

    // 1. Strip top-level codeblock formatting if present
    cleanText = cleanText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();

    // 2. Try direct JSON parse
    try {
      const parsed = JSON.parse(cleanText);
      if (parsed && typeof parsed === 'object' && (parsed.message || parsed.toolCall || parsed.products)) return parsed;
    } catch (_) {}

    // 3. Try parsing with sanitized unescaped newlines and control characters
    try {
      const sanitized = cleanText.replace(/"([^"\\]*(\\.[^"\\]*)*)"/g, (match) => {
        return match.replace(/\n/g, '\\n').replace(/\r/g, '\\r').replace(/\t/g, '\\t');
      });
      const parsed = JSON.parse(sanitized);
      if (parsed && typeof parsed === 'object' && (parsed.message || parsed.toolCall || parsed.products)) return parsed;
    } catch (_) {}

    // 4. Substring extraction from first '{' to last '}'
    const firstBrace = cleanText.indexOf('{');
    const lastBrace = cleanText.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
      let jsonSub = cleanText.substring(firstBrace, lastBrace + 1);
      // Clean trailing commas before closing braces/brackets
      jsonSub = jsonSub.replace(/,\s*([}\]])/g, '$1');
      try {
        const parsed = JSON.parse(jsonSub);
        if (parsed && typeof parsed === 'object') return parsed;
      } catch (_) {}

      try {
        const sanitizedSub = jsonSub.replace(/"([^"\\]*(\\.[^"\\]*)*)"/g, (match) => {
          return match.replace(/\n/g, '\\n').replace(/\r/g, '\\r').replace(/\t/g, '\\t');
        });
        const parsed = JSON.parse(sanitizedSub);
        if (parsed && typeof parsed === 'object') return parsed;
      } catch (_) {}
    }

    // 5. Regex extraction for "message" field if JSON object was unparseable
    const messageMatch = cleanText.match(/"message"\s*:\s*"((?:[^"\\]|\\.)*)"/);
    if (messageMatch && messageMatch[1]) {
      const extractedMsg = messageMatch[1]
        .replace(/\\n/g, '\n')
        .replace(/\\"/g, '"')
        .replace(/\\\\/g, '\\');

      return {
        message: extractedMsg,
        products: [],
        orders: [],
        actions: [],
        handover: null
      };
    }

    // 6. Plain text fallback (ONLY if text is NOT a raw JSON string starting with '{')
    const plainText = cleanText.replace(/```json|```/gi, '').trim();
    if (plainText && !plainText.startsWith('{')) {
      return {
        message: plainText,
        products: [],
        orders: [],
        actions: [],
        handover: null
      };
    }

    return null;
  }

  /**
   * Main chat loop coordinator
   */
  async getAiResponse(conversation, userMessage, userId, roleContext = 'user', userObj = null, preferredLanguage = 'en') {
    // Append the user's new message to the database first
    conversation.messages.push({
      role: 'user',
      content: userMessage
    });
    await conversation.save();

    let loopCount = 0;
    const maxLoops = 3; // Efficient tool execution loop
    let finalJsonResponse = null;

    const dynamicSystemPrompt = getSystemPrompt(roleContext, userObj, preferredLanguage);

    while (loopCount < maxLoops) {
      loopCount++;

      // Convert conversation history to OpenAI format (role: 'user' | 'assistant' | 'system')
      const rawHistory = conversation.messages.slice(-12).map(m => {
        let text = m.content || '';
        if (text.length > 3000) {
          text = text.substring(0, 3000) + '\n...[content truncated for token limits]';
        }

        // Map roles: 'system' and 'user' remain as-is, 'assistant' stays as 'assistant'
        return {
          role: m.role === 'system' ? 'user' : m.role,
          content: text
        };
      });

      // Sanitize role alternation (merge consecutive same-role messages)
      const conversationHistory = [];
      for (const item of rawHistory) {
        if (conversationHistory.length > 0 && conversationHistory[conversationHistory.length - 1].role === item.role) {
          conversationHistory[conversationHistory.length - 1].content += `\n\n${item.content}`;
        } else {
          conversationHistory.push(item);
        }
      }

      // Build messages for OpenAI API
      const messages = [
        { role: 'system', content: dynamicSystemPrompt },
        ...conversationHistory
      ];

      // Ensure the messages array has proper alternation (system is OK, then user/assistant should alternate)
      // If reaching the final allowed loop iteration, instruct model to finalize JSON without further tool calls
      if (loopCount === maxLoops && messages.length > 0) {
        const lastMsg = messages[messages.length - 1];
        if (lastMsg.role === 'user') {
          lastMsg.content += "\n\nSYSTEM INSTRUCTION: You must now provide your final response to the user in JSON format with toolCall set to null.";
        } else {
          messages.push({
            role: 'user',
            content: "SYSTEM INSTRUCTION: You must now provide your final response to the user in JSON format with toolCall set to null."
          });
        }
      }

      let responseText = '';
      let inputTokens = 0;
      let outputTokens = 0;
      let model = '';

      let apiAttempts = 0;
      while (apiAttempts < 2) {
        apiAttempts++;
        try {
          // Call OpenAI
          const response = await openaiClient.generateWithHistory(messages, {
            modelType: 'general',
            expectJson: true,
            temperature: 0.7,
            maxTokens: 2000
          });

          responseText = response.text;
          inputTokens = response.inputTokens;
          outputTokens = response.outputTokens;
          model = response.model;

          // Track OpenAI API usage
          await OpenAIUsageTracker.trackUsage(
            {
              inputTokens,
              outputTokens,
              totalTokens: inputTokens + outputTokens,
            },
            'assistant_chat',
            userId,
            '/api/assistant/chat',
            model
          ).catch(err => console.error('[Tracker] Call track error:', err.message));

          if (responseText) break;
        } catch (err) {
          const errorInfo = OpenAIErrorHandler.handleError(err, {
            service: 'AssistantService',
            method: 'getAiResponse',
            attempt: apiAttempts
          });
          console.error(`[Assistant Service] OpenAI API Call Attempt ${apiAttempts} Failed:`, errorInfo.message);
          if (apiAttempts >= 2) {
            return {
              message: "Namaste ji! 🙏 Main aapke home interior design, stylish products, ya order tracking mein kaise madad kar sakta hoon? Bataiye!",
              expression: "happy",
              products: [],
              orders: [],
              actions: [],
              handover: null
            };
          }
          await new Promise(r => setTimeout(r, 600));
        }
      }

      // Parse JSON response
      let parsed = this.parseResponse(responseText);

      if (!parsed || (!parsed.message && !parsed.toolCall)) {
        parsed = {
          message: "Namaste ji! 🙏 Main aapke home interior styling aur shopping mein kaise madad kar sakta hoon? Please batayein!",
          expression: "happy",
          products: [],
          orders: [],
          actions: [],
          handover: null
        };
      }

      // Check if model wants to run a tool
      if (parsed.toolCall && parsed.toolCall.name) {
        const toolName = parsed.toolCall.name;
        const toolArgs = parsed.toolCall.arguments || {};
        // The model sometimes searches by category only; add the customer's own words (e.g. "marble") so results match
        if (toolName === 'searchProducts' && !String(toolArgs.query || '').trim()) toolArgs.query = userMessage;

        // Execute tool query
        const toolResult = await this.executeTool(toolName, toolArgs, userId, conversation._id, roleContext, userObj);

        // Save tool request/response to DB history to maintain context
        conversation.messages.push({
          role: 'assistant',
          content: `Tool Request: ${toolName}(${JSON.stringify(toolArgs)})`
        });
        conversation.messages.push({
          role: 'system',
          content: `Tool Output: ${JSON.stringify(toolResult)}`
        });
        await conversation.save();

        // Continue loop to feed tool results back to model
        continue;
      }

      // No tool calls requested: this is the final answer!
      finalJsonResponse = parsed;
      break;
    }

    if (!finalJsonResponse) {
      finalJsonResponse = {
        message: "Namaste ji! 🙏 Maine options check kiye hain. Bataiye kis tarah ka interior space ya furniture aap plan kar rahe hain—living room sofa, modular kitchen, ya luxury tiles?",
        expression: "thinking",
        products: [],
        orders: [],
        actions: [],
        handover: null
      };
    }

    // Safety net: only when the customer EXPLICITLY asked to see items and the model gave none.
    // Uses the category implied by their words, and never shows unrelated products.
    if (roleContext === 'user' && finalJsonResponse && (!finalJsonResponse.products || finalJsonResponse.products.length === 0)
        && helpers.isExplicitProductRequest(userMessage) && helpers.inferCategoryHint(userMessage)) {
      try {
        const autoRes = await this.executeTool('searchProducts', { query: userMessage }, userId, conversation._id);
        if (autoRes && autoRes.products && autoRes.products.length > 0) {
          finalJsonResponse.products = autoRes.products.slice(0, 4).map(p => ({
            productId: p.productId,
            name: p.name,
            price: p.price,
            imageUrl: p.imageUrl,
            category: p.category,
            reason: 'Matches what you asked for',
            benefit: ''
          }));
        }
      } catch (e) {
        console.error('[Assistant Service] Auto-product fallback error:', e.message);
      }
    }

    // Hydrate real product details (e.g. image URLs) for finalJsonResponse products
    if (finalJsonResponse && Array.isArray(finalJsonResponse.products)) {
      for (const item of finalJsonResponse.products) {
        if (item.productId) {
          try {
            const p = await Product.findById(item.productId).select('images price name category').populate('category', 'name');
            if (p) {
              if (!item.imageUrl || item.imageUrl === '[base64-image-hidden]') {
                item.imageUrl = p.images && p.images[0] ? p.images[0] : '';
              }
              if (!item.price) item.price = p.price;
              if (!item.name) item.name = p.name;
              if (!item.category && p.category?.name) item.category = p.category.name;
            }
          } catch (_) {}
        }
      }
    }

    // Clean quick replies and remember what the customer needs (shown to admins for follow-up)
    finalJsonResponse.quickReplies = helpers.sanitizeQuickReplies(finalJsonResponse.quickReplies);
    if (roleContext === 'user') {
      conversation.requirements = helpers.mergeRequirements(conversation.requirements, finalJsonResponse.requirements);
      conversation.markModified('requirements');
      finalJsonResponse.requirements = conversation.requirements;
    }

    // Save final response message in database history
    conversation.messages.push({
      role: 'assistant',
      content: finalJsonResponse.message,
      metadata: {
        expression: finalJsonResponse.expression || 'happy',
        products: finalJsonResponse.products || [],
        orders: finalJsonResponse.orders || [],
        actions: finalJsonResponse.actions || [],
        handover: finalJsonResponse.handover || null,
        quickReplies: finalJsonResponse.quickReplies || []
      }
    });

    // If handover triggered, change conversation status
    if (finalJsonResponse.handover) {
      conversation.status = 'handover';
    }

    await conversation.save();

    return finalJsonResponse;
  }
}

module.exports = new AssistantService();
