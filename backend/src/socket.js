const jwt = require('jsonwebtoken');
const { Server } = require('socket.io');
const Notification = require('./models/Notification');
const User = require('./models/User');
const { sendPushNotificationForUser } = require('./services/firebaseAdmin');

let io;

function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin:
        process.env.NODE_ENV === 'production'
          ? (process.env.SOCKET_CORS_ORIGIN || '').split(',').map((s) => s.trim()).filter(Boolean)
          : true,
      methods: ['GET', 'POST'],
      credentials: true
    }
  });

  io.use(async (socket, next) => {
    try {
      const authHeader = socket.handshake.headers?.authorization;
      const bearerToken =
        typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
          ? authHeader.slice('Bearer '.length)
          : null;

      // Helper to parse cookies from handshake headers
      const parseCookies = (cookieString) => {
        if (!cookieString) return {};
        return cookieString.split(';').reduce((acc, pair) => {
          const [key, value] = pair.split('=').map(c => c.trim());
          if (key && value) acc[key] = decodeURIComponent(value);
          return acc;
        }, {});
      };

      const cookies = parseCookies(socket.handshake.headers?.cookie);
      
      let token =
        socket.handshake.auth?.token ||
        bearerToken ||
        socket.handshake.query?.token ||
        cookies.access_token;

      // Handle case where token itself might have "Bearer " prefix from frontend
      if (token && token.startsWith('Bearer ')) {
        token = token.slice(7);
      }

      if (!token) {
        console.error('[Socket Auth] No token provided');
        return next(new Error('AUTH_TOKEN_REQUIRED'));
      }

      const secret = process.env.ACCESS_TOKEN_SECRET || process.env.JWT_SECRET;
      if (!secret) {
        console.error('[Socket Auth ERROR] ACCESS_TOKEN_SECRET or JWT_SECRET environment variables are missing!');
        return next(new Error('AUTH_CONFIG_ERROR'));
      }
      console.log(`[Socket Auth] Attempting verification. Token length: ${token.length}, Secret exists: true`);

      try {
        const decoded = jwt.verify(token, secret);
        socket.user = { id: decoded.id, role: decoded.role || 'user' };
        console.log(`[Socket Auth] Success! User ID: ${decoded.id}, Role: ${decoded.role}`);
      } catch (jwtErr) {
        console.error('[Socket Auth] JWT Verification failed:', jwtErr.message);
        return next(new Error('AUTH_INVALID'));
      }

      // Allow 'admin', 'seller', 'delivery', and 'user' roles
      if (!['seller', 'admin', 'delivery', 'user'].includes(socket.user.role)) {
        console.error(`[Socket Auth] Role ${socket.user.role} not allowed`);
        return next(new Error('AUTH_ROLE_NOT_ALLOWED'));
      }

      return next();
    } catch (err) {
      console.error('[Socket Auth] Invalid token:', err.message);
      return next(new Error('AUTH_INVALID'));
    }
  });

  io.on('connection', (socket) => {
    const { id, role } = socket.user || {};
    console.log(`[Socket] New connection: ${role}:${id}`);
    
    socket.join(`${role}:${id}`);
    console.log(`[Socket] Joined room: ${role}:${id}`);
    
    // Also join a generic role room for broadcasting to all admins or sellers
    socket.join(`role:${role}`);
    console.log(`[Socket] Joined generic role room: role:${role}`);
    
    socket.emit('socket:ready', { role, id });
  });

  return io;
}

function getIO() {
  if (!io) throw new Error('socket.io not initialized');
  return io;
}

// -----------------------------------------------------------------------------
// Presence Detection
// -----------------------------------------------------------------------------

/**
 * Check if a user/role is currently connected via Socket.IO.
 * Uses the in-memory adapter room map — zero DB cost.
 * @param {string} role  - 'user' | 'seller' | 'admin' | 'delivery'
 * @param {string|ObjectId} id
 * @returns {boolean}
 */
function isUserOnline(role, id) {
  if (!io) return false;
  const room = `${role}:${id}`;
  const roomSockets = io.sockets.adapter.rooms.get(room);
  return !!(roomSockets && roomSockets.size > 0);
}

// -----------------------------------------------------------------------------
// Database Persistence Helpers
// -----------------------------------------------------------------------------

// The Notification schema's userId field has no role discriminator (unlike Order's
// refPath pattern) — it just stores whatever ObjectId is given, regardless of whether that id
// actually belongs to the User, Seller, Admin, or Delivery collection. recipientModel is kept as
// a call-site parameter (harmless if unused) purely for readability at each call site below.
const NOTIFICATION_TYPE_CATEGORY = {
  order_update: 'orders',
  delivery_update: 'orders',
  stock_alert: 'orders',
  seller_approval: 'account',
  admin_alert: 'account'
};
const categoryForType = (type) => NOTIFICATION_TYPE_CATEGORY[type] || 'orders';

async function persistNotification({ recipient, recipientModel, title, message, type, metadata, actionUrl }) {
  try {
    const notification = await Notification.create({
      userId: recipient,
      title,
      message,
      type,
      category: categoryForType(type),
      isRead: false,
      actionUrl: actionUrl || undefined,
      data: { ...(metadata || {}), ...(actionUrl ? { actionUrl } : {}) }
    });
    return notification;
  } catch (err) {
    console.error('Failed to persist notification:', err);
    return null;
  }
}

async function persistForAdmins({ title, message, type, metadata, actionUrl }) {
  try {
    const Admin = require('./models/Admin');
    const admins = await Admin.find({}).lean();
    const notifications = admins.map(admin => ({
      userId: admin._id,
      title,
      message,
      type,
      category: categoryForType(type),
      isRead: false,
      actionUrl: actionUrl || undefined,
      data: { ...(metadata || {}), ...(actionUrl ? { actionUrl } : {}) }
    }));
    if (notifications.length > 0) {
      const saved = await Notification.insertMany(notifications);
      return { admins, sample: saved[0] }; // Return admins list for per-admin FCM check
    }
  } catch (err) {
    console.error('Failed to persist admin notifications:', err);
  }
  return { admins: [], sample: null };
}

// -----------------------------------------------------------------------------
// FCM Push Helper (dispatches device push notifications)
// -----------------------------------------------------------------------------

/**
 * Dispatch FCM push for a single recipient.
 * Sent even when a Socket.IO connection exists so backgrounded/minimized tabs
 * and mobile devices still receive OS-level push notifications.
 */
async function maybePushToUser(role, id, recipientModel, { title, body, data }) {
  await sendPushNotificationForUser(id, recipientModel, { title, body, data });
}

/**
 * Dispatch FCM push to each admin.
 * @param {Array} admins - Admin documents
 * @param {{ title, body, data }} pushPayload
 */
async function maybePushToOfflineAdmins(admins, pushPayload) {
  for (const admin of admins) {
    await sendPushNotificationForUser(admin._id, 'Admin', pushPayload);
  }
}

// -----------------------------------------------------------------------------
// Emitting Helpers
// -----------------------------------------------------------------------------

async function notifySellerNewOrder(sellerId, payload) {
  if (!io) return;
  const notif = await persistNotification({
    recipient: sellerId,
    recipientModel: 'Seller',
    title: 'New Order',
    message: payload.message || 'You have received a new order.',
    type: 'order_update',
    metadata: payload
  });
  io.to(`seller:${sellerId}`).emit('order:new', payload);
  if (notif) io.to(`seller:${sellerId}`).emit('notification:new', notif);

  // FCM: push only if seller is offline
  await maybePushToUser('seller', sellerId, 'Seller', {
    title: 'New Order',
    body: payload.message || 'You have received a new order.',
    data: { type: 'order_update', orderId: String(payload.orderId || '') }
  });
}

async function notifySellerReturnRequest(sellerId, payload) {
  if (!io || !sellerId) return;
  const notif = await persistNotification({
    recipient: sellerId,
    recipientModel: 'Seller',
    title: 'New Return Request',
    message: payload.message || 'A customer requested a return.',
    type: 'order_update',
    metadata: payload,
    actionUrl: '/seller/returns'
  });
  io.to(`seller:${sellerId}`).emit('return:new', payload);
  if (notif) io.to(`seller:${sellerId}`).emit('notification:new', notif);

  await maybePushToUser('seller', sellerId, 'Seller', {
    title: 'New Return Request',
    body: payload.message || 'A customer requested a return.',
    data: { type: 'order_update', returnId: String(payload.returnId || ''), orderId: String(payload.orderId || ''), actionUrl: '/seller/returns' }
  });
}

async function notifyAdminNewOrder(adminId, payload) {
  if (!io) return;
  if (adminId) {
    const notif = await persistNotification({
      recipient: adminId,
      recipientModel: 'Admin',
      title: 'New Order',
      message: payload.message || 'A new order was placed.',
      type: 'order_update',
      metadata: payload
    });
    io.to(`admin:${adminId}`).emit('order:new', payload);
    if (notif) io.to(`admin:${adminId}`).emit('notification:new', notif);

    // FCM: push only if this admin is offline
    await maybePushToUser('admin', adminId, 'Admin', {
      title: 'New Order',
      body: payload.message || 'A new order was placed.',
      data: { type: 'order_update', orderId: String(payload.orderId || '') }
    });
  } else {
    const { admins, sample: notif } = await persistForAdmins({
      title: 'New Order',
      message: payload.message || 'A new order was placed.',
      type: 'order_update',
      metadata: payload
    });
    io.to('role:admin').emit('order:new', payload);
    if (notif) io.to('role:admin').emit('notification:new', notif);

    // FCM: push to each offline admin individually
    await maybePushToOfflineAdmins(admins, {
      title: 'New Order',
      body: payload.message || 'A new order was placed.',
      data: { type: 'order_update', orderId: String(payload.orderId || '') }
    });
  }
}

async function notifyAdminNewProduct(payload) {
  if (!io) return;
  const { admins, sample: notif } = await persistForAdmins({
    title: 'New Product Approval',
    message: payload.message || 'A seller has requested product approval.',
    type: 'admin_alert',
    metadata: payload,
    actionUrl: '/admin/inventory/pending'
  });
  io.to('role:admin').emit('product:new_request', payload);
  if (notif) io.to('role:admin').emit('notification:new', notif);

  await maybePushToOfflineAdmins(admins, {
    title: 'New Product Approval',
    body: payload.message || 'A seller has requested product approval.',
    data: { type: 'admin_alert', productId: String(payload.productId || '') }
  });
}

async function notifySellerProductApproval(sellerId, payload) {
  if (!io) return;
  const notif = await persistNotification({
    recipient: sellerId,
    recipientModel: 'Seller',
    title: 'Product Status Update',
    message: payload.message || 'Your product status has been updated.',
    type: 'seller_approval',
    metadata: payload,
    actionUrl: '/seller/my-products'
  });
  io.to(`seller:${sellerId}`).emit('product:approval_update', payload);
  if (notif) io.to(`seller:${sellerId}`).emit('notification:new', notif);

  await maybePushToUser('seller', sellerId, 'Seller', {
    title: 'Product Status Update',
    body: payload.message || 'Your product status has been updated.',
    data: { type: 'seller_approval', productId: String(payload.productId || '') }
  });
}

async function notifySellerAccountSuspended(sellerId, payload) {
  if (!io) return;
  const notif = await persistNotification({
    recipient: sellerId,
    recipientModel: 'Seller',
    title: 'Account Suspended',
    message: payload.message || 'Your seller account has been suspended.',
    type: 'admin_alert',
    metadata: payload
  });
  io.to(`seller:${sellerId}`).emit('seller:account_suspended', payload);
  if (notif) io.to(`seller:${sellerId}`).emit('notification:new', notif);

  await maybePushToUser('seller', sellerId, 'Seller', {
    title: 'Account Suspended',
    body: payload.message || 'Your seller account has been suspended.',
    data: { type: 'admin_alert', sellerId: String(sellerId || '') }
  });
}

async function notifySellerProductDeleted(sellerId, payload) {
  if (!io) return;
  const notif = await persistNotification({
    recipient: sellerId,
    recipientModel: 'Seller',
    title: 'Product Deleted',
    message: payload.message || 'A product was removed from your catalog.',
    type: 'admin_alert',
    metadata: payload
  });
  io.to(`seller:${sellerId}`).emit('product:deleted', payload);
  if (notif) io.to(`seller:${sellerId}`).emit('notification:new', notif);

  await maybePushToUser('seller', sellerId, 'Seller', {
    title: 'Product Deleted',
    body: payload.message || 'A product was removed from your catalog.',
    data: { type: 'admin_alert', productId: String(payload.productId || '') }
  });
}

async function getDeliveryFeeRate() {
  try {
    const SystemSettings = require('./models/SystemSettings');
    const settings = await SystemSettings.findOne().select('deliveryCommissionRate').lean();
    if (settings && typeof settings.deliveryCommissionRate === 'number') {
      return settings.deliveryCommissionRate;
    }
  } catch {
    /* fallback to default */
  }
  return 50;
}

async function notifyDeliveryAssignment(deliveryBoyId, payload) {
  const actionUrl = '/delivery/orders';
  const expectedEarning = payload.expectedEarning ?? payload.deliveryFee ?? await getDeliveryFeeRate();
  const enrichedPayload = { ...payload, expectedEarning, deliveryFee: expectedEarning };
  const notif = await persistNotification({
    recipient: deliveryBoyId,
    recipientModel: 'Delivery',
    title: 'New Delivery Assignment',
    message: enrichedPayload.message || 'You have been assigned a new delivery.',
    type: 'delivery_update',
    metadata: enrichedPayload,
    actionUrl
  });
  if (io) {
    io.to(`delivery:${deliveryBoyId}`).emit('delivery:assigned', enrichedPayload);
    if (notif) io.to(`delivery:${deliveryBoyId}`).emit('notification:new', notif);
  }

  await maybePushToUser('delivery', deliveryBoyId, 'Delivery', {
    title: 'New Delivery Assignment',
    body: enrichedPayload.message || 'You have been assigned a new delivery.',
    data: { type: 'delivery_update', orderId: String(enrichedPayload.orderId || ''), actionUrl }
  });
}

async function notifyDeliveryDispatchOffer(deliveryBoyId, payload) {
  const actionUrl = '/delivery/orders';
  const expectedEarning = payload.expectedEarning ?? payload.deliveryFee ?? await getDeliveryFeeRate();
  const enrichedPayload = { ...payload, expectedEarning, deliveryFee: expectedEarning };
  const message = `New delivery offer for Order #${enrichedPayload.orderNumber || ''} (${enrichedPayload.deliveryAddress || 'Pickup ready'}).`;
  const notif = await persistNotification({
    recipient: deliveryBoyId,
    recipientModel: 'Delivery',
    title: 'New Delivery Request',
    message,
    type: 'delivery_update',
    metadata: { ...enrichedPayload, link: actionUrl },
    actionUrl
  });
  if (io) {
    io.to(`delivery:${deliveryBoyId}`).emit('dispatch:offer', enrichedPayload);
    if (notif) io.to(`delivery:${deliveryBoyId}`).emit('notification:new', notif);
  }
  await maybePushToUser('delivery', deliveryBoyId, 'Delivery', {
    title: 'New Delivery Request',
    body: message,
    data: {
      type: 'delivery_update',
      orderId: String(enrichedPayload.orderId || ''),
      eventId: String(enrichedPayload.eventId || ''),
      actionUrl
    }
  });
}

async function notifySellerDeliveryResponse(sellerId, payload) {
  if (!io) return;
  const notif = await persistNotification({
    recipient: sellerId,
    recipientModel: 'Seller',
    title: 'Delivery Status Update',
    message: payload.message || 'A delivery status has been updated.',
    type: 'delivery_update',
    metadata: payload
  });
  io.to(`seller:${sellerId}`).emit('delivery:response', payload);
  if (notif) io.to(`seller:${sellerId}`).emit('notification:new', notif);

  await maybePushToUser('seller', sellerId, 'Seller', {
    title: 'Delivery Status Update',
    body: payload.message || 'A delivery status has been updated.',
    data: { type: 'delivery_update', orderId: String(payload.orderId || '') }
  });
}

async function notifyAdminDeliveryResponse(adminId, payload) {
  if (!io) return;
  if (adminId) {
    const notif = await persistNotification({
      recipient: adminId,
      recipientModel: 'Admin',
      title: 'Delivery Status Update',
      message: payload.message || 'A delivery status has been updated.',
      type: 'delivery_update',
      metadata: payload
    });
    io.to(`admin:${adminId}`).emit('delivery:response', payload);
    if (notif) io.to(`admin:${adminId}`).emit('notification:new', notif);

    await maybePushToUser('admin', adminId, 'Admin', {
      title: 'Delivery Status Update',
      body: payload.message || 'A delivery status has been updated.',
      data: { type: 'delivery_update', orderId: String(payload.orderId || '') }
    });
  } else {
    const { admins, sample: notif } = await persistForAdmins({
      title: 'Delivery Status Update',
      message: payload.message || 'A delivery status has been updated.',
      type: 'delivery_update',
      metadata: payload
    });
    io.to('role:admin').emit('delivery:response', payload);
    if (notif) io.to('role:admin').emit('notification:new', notif);

    await maybePushToOfflineAdmins(admins, {
      title: 'Delivery Status Update',
      body: payload.message || 'A delivery status has been updated.',
      data: { type: 'delivery_update', orderId: String(payload.orderId || '') }
    });
  }
}

// Multi-device sync only (seller responded from another tab/OrderDetail.jsx) — not a new
// alert the seller needs to be notified about, so no persisted notification or FCM push.
async function notifySellerOrderResponseEcho(sellerId, payload) {
  if (!io) return;
  io.to(`seller:${sellerId}`).emit('order:seller_response', payload);
}

async function notifyAdminOrderResponse(adminId, payload) {
  if (!io) return;
  if (adminId) {
    const notif = await persistNotification({
      recipient: adminId,
      recipientModel: 'Admin',
      title: 'Seller Order Response',
      message: payload.message || `Seller ${payload.sellerResponse} order.`,
      type: 'order_update',
      metadata: payload
    });
    io.to(`admin:${adminId}`).emit('order:seller_response', payload);
    if (notif) io.to(`admin:${adminId}`).emit('notification:new', notif);

    await maybePushToUser('admin', adminId, 'Admin', {
      title: 'Seller Order Response',
      body: payload.message || `Seller ${payload.sellerResponse} order.`,
      data: { type: 'order_update', orderId: String(payload.orderId || '') }
    });
  } else {
    const { admins, sample: notif } = await persistForAdmins({
      title: 'Seller Order Response',
      message: payload.message || `Seller ${payload.sellerResponse} order.`,
      type: 'order_update',
      metadata: payload
    });
    io.to('role:admin').emit('order:seller_response', payload);
    if (notif) io.to('role:admin').emit('notification:new', notif);

    await maybePushToOfflineAdmins(admins, {
      title: 'Seller Order Response',
      body: payload.message || `Seller ${payload.sellerResponse} order.`,
      data: { type: 'order_update', orderId: String(payload.orderId || '') }
    });
  }
}

async function notifyAdminNewDelivery(payload) {
  if (!io) return;
  const { admins, sample: notif } = await persistForAdmins({
    title: 'New Delivery Partner',
    message: payload.message || 'A new delivery partner has registered.',
    type: 'admin_alert',
    metadata: payload,
    actionUrl: '/admin/delivery/pending'
  });
  io.to('role:admin').emit('delivery:new_registration', payload);
  if (notif) io.to('role:admin').emit('notification:new', notif);

  await maybePushToOfflineAdmins(admins, {
    title: 'New Delivery Partner',
    body: payload.message || 'A new delivery partner has registered.',
    data: { type: 'admin_alert' }
  });
}

async function notifyAdminNewSeller(payload) {
  if (!io) return;
  const { admins, sample: notif } = await persistForAdmins({
    title: 'New Seller Registration',
    message: payload.message || `${payload.fullName} has registered a new seller account.`,
    type: 'admin_alert',
    metadata: payload,
    actionUrl: '/admin/sellers/pending'
  });
  io.to('role:admin').emit('seller:new_registration', payload);
  if (notif) io.to('role:admin').emit('notification:new', notif);

  await maybePushToOfflineAdmins(admins, {
    title: 'New Seller Registration',
    body: payload.message || `${payload.fullName} has registered a new seller account.`,
    data: { type: 'admin_alert' }
  });
}

async function notifyDeliveryApproval(deliveryBoyId, payload) {
  const status = payload.status || 'Approved';
  const title =
    status === 'Approved'
      ? 'Account Approved'
      : status === 'Rejected'
      ? 'Account Rejected'
      : status === 'Suspended'
      ? 'Account Suspended'
      : 'Account Status Updated';
  const message = payload.message || 'Your delivery account status has been updated.';

  const notif = await persistNotification({
    recipient: deliveryBoyId,
    recipientModel: 'Delivery',
    title,
    message,
    type: 'admin_alert',
    metadata: payload,
    actionUrl: '/delivery/dashboard'
  });

  if (io) {
    io.to(`delivery:${deliveryBoyId}`).emit('delivery:approval_update', payload);
    if (notif) io.to(`delivery:${deliveryBoyId}`).emit('notification:new', notif);
  }

  await maybePushToUser('delivery', deliveryBoyId, 'Delivery', {
    title,
    body: message,
    data: {
      type: 'delivery_approval',
      status: String(status),
      actionUrl: '/delivery/dashboard'
    }
  });
}

async function notifySellerApproval(sellerId, payload) {
  const status = String(payload.status || 'approved').toLowerCase();
  const title =
    status === 'approved'
      ? 'Seller Account Approved'
      : status === 'rejected'
      ? 'Seller Application Rejected'
      : status === 'suspended'
      ? 'Seller Account Suspended'
      : 'Seller Account Updated';
  const message = payload.message || 'Your seller account status has been updated.';

  const notif = await persistNotification({
    recipient: sellerId,
    recipientModel: 'Seller',
    title,
    message,
    type: 'seller_approval',
    metadata: payload,
    actionUrl: '/seller/dashboard'
  });

  if (io) {
    io.to(`seller:${sellerId}`).emit('seller:approval_update', payload);
    if (notif) io.to(`seller:${sellerId}`).emit('notification:new', notif);
  }

  await maybePushToUser('seller', sellerId, 'Seller', {
    title,
    body: message,
    data: {
      type: 'seller_approval',
      status: String(status),
      actionUrl: '/seller/dashboard'
    }
  });
}

async function notifyUserOrderStatus(userId, payload) {
  if (!io) return;
  const notif = await persistNotification({
    recipient: userId,
    recipientModel: 'User',
    title: 'Order Status Update',
    message: payload.message || 'Your order status has changed.',
    type: 'order_update',
    metadata: payload
  });
  io.to(`user:${userId}`).emit('order:status_update', payload);
  if (notif) io.to(`user:${userId}`).emit('notification:new', notif);

  await maybePushToUser('user', userId, 'User', {
    title: 'Order Status Update',
    body: payload.message || 'Your order status has changed.',
    data: { type: 'order_update', orderId: String(payload.orderId || '') }
  });
}

async function notifyAdminNewBatch(payload) {
  if (!io) return;
  const { admins, sample: notif } = await persistForAdmins({
    title: 'New Product Batch',
    message: `${payload.shopName} submitted ${payload.totalProducts} product${payload.totalProducts !== 1 ? 's' : ''} for review.`,
    type: 'admin_alert',
    metadata: payload,
    actionUrl: '/admin/product-batches'
  });
  io.to('role:admin').emit('batch:new', payload);
  if (notif) io.to('role:admin').emit('notification:new', notif);
  await maybePushToOfflineAdmins(admins, {
    title: 'New Product Batch',
    body: `${payload.shopName} submitted ${payload.totalProducts} products for review.`,
    data: { type: 'admin_alert', batchId: String(payload.batchId || '') }
  });
}

async function notifySellerBatchReview(sellerId, payload) {
  if (!io) return;
  const notif = await persistNotification({
    recipient: sellerId,
    recipientModel: 'Seller',
    title: payload.action === 'approved' ? 'Product Approved' : 'Product Rejected',
    message: payload.message || 'Your product has been reviewed.',
    type: 'seller_approval',
    metadata: payload,
    actionUrl: '/seller/my-products'
  });
  io.to(`seller:${sellerId}`).emit('batch:product_reviewed', payload);
  if (notif) io.to(`seller:${sellerId}`).emit('notification:new', notif);
  await maybePushToUser('seller', sellerId, 'Seller', {
    title: payload.action === 'approved' ? 'Product Approved' : 'Product Rejected',
    body: payload.message || 'Your product has been reviewed.',
    data: { type: 'seller_approval', productId: String(payload.productId || '') }
  });
}

async function notifySellerBulkOrder(sellerId, payload) {
  if (!io) return;
  const itemCount = (payload.items || []).length;
  const notif = await persistNotification({
    recipient: sellerId,
    recipientModel: 'Seller',
    title: 'New Bulk Order Inquiry',
    message: `${payload.customerName} placed a bulk order with ${itemCount} product${itemCount !== 1 ? 's' : ''} from your store.`,
    type: 'order_update',
    metadata: payload
  });
  io.to(`seller:${sellerId}`).emit('bulk_order:new', payload);
  if (notif) io.to(`seller:${sellerId}`).emit('notification:new', notif);

  await maybePushToUser('seller', sellerId, 'Seller', {
    title: 'New Bulk Order Inquiry',
    body: `${payload.customerName} placed a bulk order with ${itemCount} product${itemCount !== 1 ? 's' : ''} from your store.`,
    data: { type: 'order_update' }
  });
}

async function notifyAdminNewBulkOrder(payload) {
  if (!io) return;
  const itemCount = (payload.items || []).length;
  const message = `${payload.customerName} submitted a bulk order request with ${itemCount} product${itemCount !== 1 ? 's' : ''}.`;

  const { admins, sample: adminNotif } = await persistForAdmins({
    title: 'New Bulk Order Request',
    message,
    type: 'order_update',
    metadata: payload,
    actionUrl: '/admin/bulk-orders'
  });
  io.to('role:admin').emit('bulk_order:new', payload);
  if (adminNotif) io.to('role:admin').emit('notification:new', adminNotif);

  await maybePushToOfflineAdmins(admins, {
    title: 'New Bulk Order Request',
    body: message,
    data: { type: 'order_update' }
  });
}

// Admin assigned an existing bulk order request to a seller for a quote (as opposed to
// notifySellerBulkOrder, which fires when the customer's own products already belong to
// that seller — this covers the admin-driven category-match distribution path too).
async function notifySellerBulkOrderAssignment(sellerId, payload) {
  if (!io) return;
  const message = `Admin assigned you a bulk order request from ${payload.customerName} — please review and respond with availability, pricing, and delivery estimate.`;
  const notif = await persistNotification({
    recipient: sellerId,
    recipientModel: 'Seller',
    title: 'Bulk Order Assigned to You',
    message,
    type: 'order_update',
    metadata: payload
  });
  io.to(`seller:${sellerId}`).emit('bulk_order:assigned', payload);
  if (notif) io.to(`seller:${sellerId}`).emit('notification:new', notif);

  await maybePushToUser('seller', sellerId, 'Seller', {
    title: 'Bulk Order Assigned to You',
    body: message,
    data: { type: 'order_update' }
  });
}

// Seller accepted/rejected an assigned bulk order — let admin know so they can pick the
// best response to send back to the customer.
async function notifyAdminBulkOrderResponse(payload) {
  if (!io) return;
  const message = payload.decision === 'accepted'
    ? `${payload.sellerName} accepted the bulk order from ${payload.customerName} — Qty: ${payload.availableQuantity}, Rs. ${payload.unitPrice}/unit, ETA: ${payload.deliveryEstimate}.`
    : `${payload.sellerName} declined the bulk order request from ${payload.customerName}.`;

  const { admins, sample: adminNotif } = await persistForAdmins({
    title: payload.decision === 'accepted' ? 'Seller Responded to Bulk Order' : 'Seller Declined Bulk Order',
    message,
    type: 'order_update',
    metadata: payload
  });
  io.to('role:admin').emit('bulk_order:seller_response', payload);
  if (adminNotif) io.to('role:admin').emit('notification:new', adminNotif);

  await maybePushToOfflineAdmins(admins, {
    title: payload.decision === 'accepted' ? 'Seller Responded to Bulk Order' : 'Seller Declined Bulk Order',
    body: message,
    data: { type: 'order_update' }
  });
}

// Customer clicked "Confirm" on the final offer emailed to them for their bulk order.
async function notifyAdminBulkOrderConfirmed(payload) {
  if (!io) return;
  const message = `${payload.customerName} confirmed the bulk order offer. Proceed to finalize the order/payment.`;

  const { admins, sample: adminNotif } = await persistForAdmins({
    title: 'Bulk Order Offer Confirmed',
    message,
    type: 'order_update',
    metadata: payload
  });
  io.to('role:admin').emit('bulk_order:confirmed', payload);
  if (adminNotif) io.to('role:admin').emit('notification:new', adminNotif);

  await maybePushToOfflineAdmins(admins, {
    title: 'Bulk Order Offer Confirmed',
    body: message,
    data: { type: 'order_update' }
  });
}

function formatLowStockMessage(payload = {}) {
  if (payload.message) return payload.message;
  const name = payload.name || 'A product';
  const skuPart = payload.sku ? ` (SKU: ${payload.sku})` : '';
  const remaining = typeof payload.remainingStock === 'number' ? payload.remainingStock : null;
  if (remaining === 0) {
    return `Product "${name}"${skuPart} is now out of stock (0 units remaining).`;
  }
  if (remaining !== null) {
    return `Product "${name}"${skuPart} is running low on stock (${remaining} ${remaining === 1 ? 'unit' : 'units'} remaining).`;
  }
  return `Product "${name}"${skuPart} is running low on stock.`;
}

async function notifyLowStock(sellerId, payload = {}) {
  if (!io) return;
  const message = formatLowStockMessage(payload);
  const productIdStr = payload.productId ? String(payload.productId) : '';
  const sellerActionUrl = productIdStr ? `/seller/stock-management?productId=${productIdStr}` : '/seller/stock-management';
  const adminActionUrl = productIdStr ? `/admin/stock-management?productId=${productIdStr}` : '/admin/stock-management';
  const enrichedPayload = { ...payload, message };

  // Notify specific seller
  if (sellerId) {
    const notif = await persistNotification({
      recipient: sellerId,
      recipientModel: 'Seller',
      title: 'Low Stock Alert',
      message,
      type: 'stock_alert',
      metadata: enrichedPayload,
      actionUrl: sellerActionUrl
    });
    io.to(`seller:${sellerId}`).emit('product:low_stock', { ...enrichedPayload, actionUrl: sellerActionUrl });
    if (notif) io.to(`seller:${sellerId}`).emit('notification:new', notif);

    await maybePushToUser('seller', sellerId, 'Seller', {
      title: 'Low Stock Alert',
      body: message,
      data: { type: 'stock_alert', productId: productIdStr, actionUrl: sellerActionUrl }
    });
  }

  // Also notify admins
  const { admins, sample: adminNotif } = await persistForAdmins({
    title: 'Low Stock Alert',
    message,
    type: 'stock_alert',
    metadata: enrichedPayload,
    actionUrl: adminActionUrl
  });
  io.to('role:admin').emit('product:low_stock', { ...enrichedPayload, actionUrl: adminActionUrl });
  if (adminNotif) io.to('role:admin').emit('notification:new', adminNotif);

  await maybePushToOfflineAdmins(admins, {
    title: 'Low Stock Alert',
    body: message,
    data: { type: 'stock_alert', productId: productIdStr, actionUrl: adminActionUrl }
  });
}

// Generic "a request was submitted to admin" notification.
// kind: short id (e.g. 'return', 'support_ticket'); actionUrl: admin page where it can be approved/handled.
async function notifyAdminRequest({ kind = 'request', title, message, actionUrl, metadata = {} }) {
  if (!io) return;
  const payload = { ...metadata, kind, title, message, actionUrl };
  const { admins, sample: notif } = await persistForAdmins({
    title,
    message,
    type: 'admin_alert',
    metadata: payload,
    actionUrl
  });
  io.to('role:admin').emit('admin:request', payload);
  if (notif) io.to('role:admin').emit('notification:new', notif);

  await maybePushToOfflineAdmins(admins, {
    title,
    body: message,
    data: { type: 'admin_alert', kind, actionUrl: actionUrl || '' }
  });
}

// Admin approved / rejected a seller's offer
async function notifySellerOfferReview(sellerId, payload) {
  if (!io) return;
  const approved = payload.status === 'approved';
  const title = approved ? 'Offer Approved' : 'Offer Rejected';
  const message = payload.message || (approved ? 'Your offer is approved and now live.' : 'Your offer was rejected.');
  const notif = await persistNotification({
    recipient: sellerId,
    recipientModel: 'Seller',
    title,
    message,
    type: 'seller_approval',
    metadata: payload,
    actionUrl: '/seller/offers'
  });
  io.to(`seller:${sellerId}`).emit('offer:review_update', payload);
  if (notif) io.to(`seller:${sellerId}`).emit('notification:new', notif);

  await maybePushToUser('seller', sellerId, 'Seller', {
    title,
    body: message,
    data: { type: 'seller_approval', offerId: String(payload.offerId || ''), actionUrl: '/seller/offers' }
  });
}

module.exports = {
  notifySellerOfferReview,
  notifyAdminRequest,
  initSocket,
  getIO,
  isUserOnline,
  notifySellerNewOrder,
  notifySellerReturnRequest,
  notifyAdminNewOrder,
  notifyAdminNewProduct,
  notifySellerProductApproval,
  notifySellerAccountSuspended,
  notifySellerProductDeleted,
  notifyDeliveryAssignment,
  notifyDeliveryDispatchOffer,
  notifySellerDeliveryResponse,
  notifyAdminDeliveryResponse,
  notifySellerOrderResponseEcho,
  notifyAdminOrderResponse,
  notifyAdminNewDelivery,
  notifyAdminNewSeller,
  notifyDeliveryApproval,
  notifySellerApproval,
  notifyUserOrderStatus,
  notifyLowStock,
  notifyAdminNewBatch,
  notifySellerBatchReview,
  notifySellerBulkOrder,
  notifyAdminNewBulkOrder,
  notifySellerBulkOrderAssignment,
  notifyAdminBulkOrderResponse,
  notifyAdminBulkOrderConfirmed
};
