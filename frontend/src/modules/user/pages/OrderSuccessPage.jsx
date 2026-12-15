import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
  FiCheck, FiArrowRight, FiShoppingBag, FiAlertCircle,
  FiCopy, FiCheckCircle, FiPackage, FiCreditCard, FiMapPin,
  FiShield, FiClock, FiTruck, FiFileText
} from 'react-icons/fi';
import api from '../../../shared/utils/api';
import toast from 'react-hot-toast';

const formatPaymentMethodLabel = (method) => {
  const m = (method || 'Online').toLowerCase();
  if (m === 'cod') return 'Cash on Delivery (COD)';
  if (m === 'wallet') return 'Riddha Privilege Wallet';
  if (m === 'emi') return 'EMI (Card Installments)';
  return 'Online Payment (Razorpay)';
};

const OrderSuccessPage = () => {
  const navigate = useNavigate();
  const [orders, setOrders]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [noOrder, setNoOrder] = useState(false);
  const [copiedId, setCopiedId] = useState(null);

  useEffect(() => {
    const load = async () => {
      try {
        let ids = [];
        const saved = localStorage.getItem('last_order_ids');
        if (saved) ids = JSON.parse(saved);
        else { const old = localStorage.getItem('last_order_id'); if (old) ids = [old]; }

        if (!ids.length) { setNoOrder(true); setLoading(false); return; }

        const fetched = await Promise.all(
          ids.map(id => api.get(`/orders/${id}`).then(r => r.data?.data || null).catch(() => null))
        );
        const valid = fetched.filter(Boolean);
        if (!valid.length) setNoOrder(true);
        else setOrders(valid);
      } catch { setNoOrder(true); }
      finally { setLoading(false); }
    };
    load();
  }, []);

  const handleCopy = (val) => {
    if (!val) return;
    navigator.clipboard.writeText(val);
    setCopiedId(val);
    toast.success('Copied!');
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleExit = (path) => {
    localStorage.removeItem('last_order_ids');
    localStorage.removeItem('last_order_id');
    navigate(path);
  };

  if (loading) return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-[#F5F5F5]">
      <div className="w-9 h-9 border-[3px] border-[#189D91] border-t-transparent rounded-full animate-spin" />
      <p className="text-xs text-gray-500 font-semibold uppercase tracking-wider">Verifying your order…</p>
    </div>
  );

  if (noOrder) return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center bg-[#F5F5F5]">
      <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-100 flex items-center justify-center mb-4 text-amber-500">
        <FiAlertCircle size={30} />
      </div>
      <h2 className="text-lg font-bold text-gray-900 mb-1">No Order Found</h2>
      <p className="text-xs text-gray-500 mb-6 max-w-xs leading-relaxed">This page was accessed directly or your session expired.</p>
      <button onClick={() => navigate('/products')}
        className="px-8 py-3 rounded-xl bg-[#189D91] text-white text-xs font-bold uppercase tracking-wider hover:bg-[#14847a] transition-colors cursor-pointer">
        Browse Products
      </button>
    </div>
  );

  const totalAmount = orders.reduce((s, o) => s + (o.totalPrice || 0), 0);
  const totalDiscount = orders.reduce((s, o) => s + (o.discountAmount || 0), 0);
  const itemsSubtotal = orders.reduce(
    (s, o) => s + (o.pricingBreakdown?.subtotal ?? ((o.itemsPrice || 0) + (o.discountAmount || 0))),
    0
  );
  const totalTax = orders.reduce((s, o) => s + (o.taxAmount || 0), 0);
  const totalShipping = orders.reduce((s, o) => s + (o.shippingPrice || 0), 0);
  const orderGstRates = orders
    .flatMap((o) => (o.orderItems || []).map((i) => i.gstRate))
    .filter((r) => r !== undefined && r !== null);
  const uniqOrderGstRates = [...new Set(orderGstRates)];
  const gstLabel = uniqOrderGstRates.length === 1 ? `Taxes & GST (${uniqOrderGstRates[0]}%)` : 'Taxes & GST';
  const totalItemCount = orders.reduce(
    (s, o) => s + (o.orderItems || []).reduce((acc, it) => acc + (it.quantity || 1), 0),
    0
  );

  const first = orders[0] || {};
  const paymentMethod = first.paymentMethod || 'Online';
  const methodKey = paymentMethod.toLowerCase();
  const isAllPaid = orders.every(o => o.isPaid || o.paymentStatus === 'paid');
  const statusLabel = isAllPaid ? 'Paid & Captured' : methodKey === 'cod' ? 'Pay on Delivery (COD)' : 'Pending';
  const transactionId = first.paymentResult?.id || first.razorpayPaymentId || first.razorpayOrderId || `ORD-${first._id?.slice(-8).toUpperCase()}`;
  const orderDate = first.createdAt
    ? new Date(first.createdAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true })
    : '—';
  const shippingAddr = first.shippingAddress || {};

  const timelineSteps = [
    {
      label: 'Order Placed',
      desc: `Confirmed on ${orderDate}`,
      done: true,
      pulse: false,
      icon: FiCheck,
    },
    {
      label: 'Payment Verified',
      desc: methodKey === 'cod'
        ? 'Cash / UPI on delivery confirmed.'
        : methodKey === 'wallet'
          ? 'Paid instantly via Riddha Privilege Wallet.'
          : 'Captured securely via payment gateway.',
      done: isAllPaid || methodKey === 'cod',
      pulse: false,
      icon: FiCreditCard,
    },
    {
      label: 'Seller Processing',
      desc: 'Items are being packed for dispatch (Est. 24–48 hrs).',
      done: true,
      pulse: true,
      icon: FiPackage,
    },
    {
      label: 'Out for Delivery',
      desc: 'Courier will be dispatched to your delivery address.',
      done: false,
      pulse: false,
      icon: FiTruck,
    },
    {
      label: 'Delivered',
      desc: shippingAddr.city ? `To ${shippingAddr.city}${shippingAddr.pincode ? ` - ${shippingAddr.pincode}` : ''}` : 'At your doorstep.',
      done: false,
      pulse: false,
      icon: FiCheckCircle,
    },
  ];

  const paymentOptions = [
    {
      id: 'online',
      title: 'UPI / Cards / NetBanking / Wallets',
      subtitle: 'Instant payment via Razorpay gateway',
      active: methodKey === 'online' || methodKey === 'razorpay',
    },
    {
      id: 'emi',
      title: 'EMI (No-Cost & Standard Card EMI)',
      subtitle: 'Available on eligible credit & debit cards at checkout',
      active: methodKey === 'emi',
    },
    {
      id: 'cod',
      title: 'Cash on Delivery (COD)',
      subtitle: 'Pay by cash or UPI at the time of delivery on eligible orders',
      active: methodKey === 'cod',
    },
    {
      id: 'wallet',
      title: 'Riddha Privilege Wallet',
      subtitle: 'Instant one-click checkout using wallet credits',
      active: methodKey === 'wallet',
    },
  ];

  return (
    <div className="min-h-screen bg-[#F5F5F5] pb-12">

      {/* ── Top Confirmation Banner (Full Width) ── */}
      <div className="bg-[#189D91] text-white border-b border-[#14847a]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-5">
            <div className="flex items-start sm:items-center gap-4">
              <motion.div
                initial={{ scale: 0 }} animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 260, damping: 20 }}
                className="w-14 h-14 rounded-2xl bg-white/15 border border-white/30 flex items-center justify-center shrink-0"
              >
                <FiCheck size={28} className="text-white stroke-[3]" />
              </motion.div>
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-xl sm:text-2xl font-black tracking-tight">
                    {orders.length > 1 ? `Thank you! ${orders.length} Orders Confirmed` : 'Thank you! Order Confirmed'}
                  </h1>
                  <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-[11px] font-bold uppercase tracking-wider">
                    {totalItemCount} {totalItemCount === 1 ? 'Item' : 'Items'}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-white/85 mt-1">
                  Placed on {orderDate} · Estimated dispatch within 24–48 hours
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                onClick={() => handleExit('/orders')}
                className="px-5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/30 text-white text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
              >
                View My Orders
              </button>
              <button
                onClick={() => handleExit('/')}
                className="px-5 py-2.5 rounded-xl bg-white text-[#189D91] hover:bg-gray-50 text-xs font-black uppercase tracking-wider transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                Continue Shopping <FiArrowRight size={14} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ── Main Two-Column Full-Screen Content ── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">

          {/* ═══════════════════════════════════════════════════════
              LEFT SECTION: Product Name & Image, Transaction Details, Payment Details
             ═══════════════════════════════════════════════════════ */}
          <div className="lg:col-span-7 space-y-5">

            {/* 1. Ordered Products (Name & Image) */}
            <motion.div
              initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
              className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden"
            >
              <div className="px-5 py-3.5 border-b border-gray-100 flex items-center justify-between bg-gray-50/70">
                <div className="flex items-center gap-2">
                  <FiShoppingBag className="text-[#189D91]" size={16} />
                  <h2 className="text-xs font-black uppercase tracking-wider text-gray-700">
                    Ordered Items ({totalItemCount})
                  </h2>
                </div>
                <span className="text-xs font-bold text-gray-500">
                  {orders.length} {orders.length === 1 ? 'Shipment' : 'Shipments'}
                </span>
              </div>

              <div className="divide-y divide-gray-100">
                {orders.map((order) => (
                  <div key={order._id} className="p-5 space-y-4">
                    {/* Shipment Header */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-dashed border-gray-100">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-black text-gray-800 font-mono">
                          Order #{order._id?.slice(-8).toUpperCase()}
                        </span>
                        <button
                          onClick={() => handleCopy(order._id)}
                          title="Copy full Order ID"
                          className="p-1 rounded hover:bg-gray-100 text-gray-400 hover:text-[#189D91] transition-colors cursor-pointer"
                        >
                          {copiedId === order._id ? <FiCheckCircle size={13} className="text-emerald-500" /> : <FiCopy size={13} />}
                        </button>
                        <span className="text-[11px] font-semibold text-gray-400">
                          · {order.seller?.shopName || 'Riddha Seller'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-teal-50 text-[#189D91] border border-teal-100 text-[10px] font-bold uppercase tracking-wide">
                          {order.status || 'Processing'}
                        </span>
                        <button
                          onClick={() => handleExit(`/order/invoice/${order._id}`)}
                          className="text-[11px] font-bold text-gray-500 hover:text-[#189D91] flex items-center gap-1 cursor-pointer"
                        >
                          <FiFileText size={12} /> Invoice
                        </button>
                      </div>
                    </div>

                    {/* Items in this order */}
                    <div className="space-y-3">
                      {(order.orderItems || []).map((item, i) => {
                        const variantEntries = item.variantAttributes
                          ? Object.entries(item.variantAttributes).filter(([, v]) => v)
                          : [];
                        return (
                          <div key={item._id || i} className="flex items-start gap-4">
                            <div className="w-20 h-20 rounded-lg border border-gray-200 bg-gray-50 overflow-hidden shrink-0 flex items-center justify-center">
                              {item.image ? (
                                <img
                                  src={item.image}
                                  alt={item.name}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <FiPackage size={24} className="text-gray-300" />
                              )}
                            </div>

                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-bold text-gray-900 leading-snug">
                                {item.name}
                              </p>
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs text-gray-500">
                                <span className="font-semibold text-gray-700">Qty: {item.quantity}</span>
                                <span>Unit Price: ₹{(item.price || 0).toLocaleString('en-IN')}</span>
                                {item.sku && <span className="font-mono text-[11px] text-gray-400">SKU: {item.sku}</span>}
                              </div>
                              {variantEntries.length > 0 && (
                                <div className="flex flex-wrap gap-1.5 mt-1.5">
                                  {variantEntries.map(([k, v]) => (
                                    <span key={k} className="px-2 py-0.5 bg-gray-100 text-gray-600 rounded text-[10px] font-medium">
                                      {k}: {v}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>

                            <div className="text-right shrink-0">
                              <p className="text-sm font-black text-gray-900">
                                ₹{((item.price || 0) * (item.quantity || 1)).toLocaleString('en-IN')}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>

            {/* 2. Transaction Details */}
            <motion.div
              initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
              className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden"
            >
              <div className="px-5 py-3.5 border-b border-gray-100 flex items-center justify-between bg-gray-50/70">
                <div className="flex items-center gap-2">
                  <FiShield className="text-[#189D91]" size={16} />
                  <h2 className="text-xs font-black uppercase tracking-wider text-gray-700">
                    Transaction Details
                  </h2>
                </div>
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wide border ${
                  isAllPaid ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-700 border-amber-200'
                }`}>
                  {statusLabel}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-gray-100">
                <div className="divide-y divide-gray-100">
                  <MetaCell label="Transaction / Reference ID">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-gray-900 font-mono truncate">{transactionId}</span>
                      <button
                        onClick={() => handleCopy(transactionId)}
                        className="p-1 rounded hover:bg-gray-100 text-gray-400 hover:text-[#189D91] transition-colors shrink-0 cursor-pointer"
                      >
                        {copiedId === transactionId ? <FiCheckCircle size={12} className="text-emerald-500" /> : <FiCopy size={12} />}
                      </button>
                    </div>
                  </MetaCell>
                  <MetaCell label="Order Date & Time" value={orderDate} />
                </div>

                <div className="divide-y divide-gray-100">
                  <MetaCell label="Payment Method" value={formatPaymentMethodLabel(paymentMethod)} />
                  <MetaCell label="Delivery Address">
                    <div className="flex items-start gap-1.5 text-xs text-gray-700 leading-relaxed">
                      <FiMapPin size={13} className="text-[#189D91] mt-0.5 shrink-0" />
                      <span>
                        <strong className="text-gray-900">{shippingAddr.fullName || 'Customer'}</strong>
                        {shippingAddr.fullAddress ? ` — ${shippingAddr.fullAddress}` : ''}
                        {shippingAddr.landmark ? `, ${shippingAddr.landmark}` : ''}
                        {shippingAddr.city ? `, ${shippingAddr.city}` : ''}
                        {shippingAddr.pincode ? ` - ${shippingAddr.pincode}` : ''}
                        {shippingAddr.mobileNumber ? ` (Mob: ${shippingAddr.mobileNumber})` : ''}
                      </span>
                    </div>
                  </MetaCell>
                </div>
              </div>
            </motion.div>

            {/* 3. Payment Details & Price Breakdown */}
            <motion.div
              initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
              className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden"
            >
              <div className="px-5 py-3.5 border-b border-gray-100 flex items-center gap-2 bg-gray-50/70">
                <FiCreditCard className="text-[#189D91]" size={16} />
                <h2 className="text-xs font-black uppercase tracking-wider text-gray-700">
                  Payment Details
                </h2>
              </div>

              <div className="p-5 space-y-2.5 text-sm">
                <div className="flex items-center justify-between text-gray-600">
                  <span>{totalDiscount > 0 ? `Subtotal (MRP, ${totalItemCount} ${totalItemCount === 1 ? 'item' : 'items'})` : `Items Subtotal (${totalItemCount} ${totalItemCount === 1 ? 'item' : 'items'})`}</span>
                  <span className="font-semibold text-gray-900">₹{itemsSubtotal.toLocaleString('en-IN')}</span>
                </div>
                {totalDiscount > 0 && (
                  <div className="flex items-center justify-between text-emerald-600">
                    <span>Discount / Coupon Applied</span>
                    <span className="font-bold">-₹{totalDiscount.toLocaleString('en-IN')}</span>
                  </div>
                )}
                <div className="flex items-center justify-between text-gray-600">
                  <span>{gstLabel}</span>
                  <span className="font-semibold text-gray-900">+₹{totalTax.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex items-center justify-between text-gray-600">
                  <span>Delivery Charges</span>
                  <span className={`font-semibold ${totalShipping === 0 ? 'text-emerald-600' : 'text-gray-900'}`}>
                    {totalShipping === 0 ? 'FREE' : `₹${totalShipping.toLocaleString('en-IN')}`}
                  </span>
                </div>

                <div className="pt-3 mt-2 border-t border-gray-200 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-black text-gray-900">
                      {isAllPaid ? 'Total Amount Paid' : 'Total Payable Amount'}
                    </p>
                    <p className="text-[11px] text-gray-400">Inclusive of all applicable taxes</p>
                  </div>
                  <p className="text-xl font-black text-[#189D91]">
                    ₹{totalAmount.toLocaleString('en-IN')}
                  </p>
                </div>
              </div>
            </motion.div>

          </div>

          {/* ═══════════════════════════════════════════════════════
              RIGHT SECTION: Order Tracking Timeline & Payment Options
             ═══════════════════════════════════════════════════════ */}
          <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-6">

            {/* 1. Order Tracking Timeline */}
            <motion.div
              initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}
              className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden"
            >
              <div className="px-5 py-3.5 border-b border-gray-100 flex items-center justify-between bg-gray-50/70">
                <div className="flex items-center gap-2">
                  <FiTruck className="text-[#189D91]" size={16} />
                  <h2 className="text-xs font-black uppercase tracking-wider text-gray-700">
                    Order Tracking Timeline
                  </h2>
                </div>
                <span className="text-[11px] font-bold text-[#189D91] flex items-center gap-1">
                  <FiClock size={12} /> 24–48h Dispatch
                </span>
              </div>

              <div className="p-5 relative">
                <div className="absolute left-[33px] top-8 bottom-8 w-0.5 bg-gray-100" />
                <div className="space-y-5">
                  {timelineSteps.map((step, i) => {
                    const StepIcon = step.icon;
                    return (
                      <div key={i} className="flex items-start gap-3.5 relative">
                        <div className={`w-7 h-7 rounded-full shrink-0 flex items-center justify-center border-2 border-white relative z-10 ${
                          step.done ? 'bg-[#189D91] text-white' : 'bg-gray-100 text-gray-400'
                        } ${step.pulse ? 'ring-4 ring-[#189D91]/20' : ''}`}>
                          <StepIcon size={13} />
                        </div>
                        <div className={`flex-1 pt-0.5 ${!step.done ? 'opacity-55' : ''}`}>
                          <p className="text-xs font-black text-gray-800 uppercase tracking-wide flex items-center gap-2">
                            {step.label}
                            {step.pulse && <span className="w-1.5 h-1.5 bg-[#189D91] rounded-full animate-ping inline-block" />}
                          </p>
                          <p className="text-xs text-gray-500 mt-0.5 leading-relaxed">{step.desc}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <button
                  onClick={() => handleExit(orders.length === 1 && first._id ? `/orders/${first._id}` : '/orders')}
                  className="mt-5 w-full py-2.5 rounded-xl bg-teal-50 hover:bg-teal-100 text-[#189D91] text-xs font-black uppercase tracking-wider transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  Track Live Order Status <FiArrowRight size={14} />
                </button>
              </div>
            </motion.div>

            {/* 2. Payment Options & Details (EMI, COD, Online, Wallet) */}
            <motion.div
              initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}
              className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden"
            >
              <div className="px-5 py-3.5 border-b border-gray-100 flex items-center gap-2 bg-gray-50/70">
                <FiCreditCard className="text-[#189D91]" size={16} />
                <h2 className="text-xs font-black uppercase tracking-wider text-gray-700">
                  Payment Options &amp; Method Details
                </h2>
              </div>

              <div className="p-4 space-y-2.5">
                {paymentOptions.map((opt) => (
                  <div
                    key={opt.id}
                    className={`p-3 rounded-xl border transition-colors ${
                      opt.active
                        ? 'border-[#189D91] bg-teal-50/40'
                        : 'border-gray-100 bg-gray-50/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className={`text-xs font-bold ${opt.active ? 'text-gray-900' : 'text-gray-700'}`}>
                        {opt.title}
                      </p>
                      {opt.active && (
                        <span className="px-2 py-0.5 rounded-full bg-[#189D91] text-white text-[9px] font-black uppercase tracking-wider shrink-0">
                          Selected
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-gray-500 mt-0.5 leading-snug">{opt.subtitle}</p>
                  </div>
                ))}
              </div>
            </motion.div>

            {/* 3. Action Buttons */}
            <motion.div
              initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45 }}
              className="space-y-2.5"
            >
              <button
                onClick={() => handleExit('/')}
                className="w-full h-12 rounded-xl bg-[#189D91] hover:bg-[#14847a] text-white font-black text-xs uppercase tracking-wider transition-colors flex items-center justify-center gap-2 shadow-sm cursor-pointer"
              >
                Continue Shopping <FiArrowRight size={15} />
              </button>
              <button
                onClick={() => handleExit('/orders')}
                className="w-full h-11 rounded-xl bg-white border border-gray-200 text-gray-700 hover:border-gray-400 font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer"
              >
                View My Orders
              </button>
            </motion.div>

          </div>

        </div>
      </div>
    </div>
  );
};

/* ── Helper Cell ── */
const MetaCell = ({ label, value, bold = false, children }) => (
  <div className="px-5 py-3.5">
    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">{label}</p>
    {children ?? (
      <p className={`text-xs ${bold ? 'font-black text-gray-900' : 'font-semibold text-gray-800'} leading-snug`}>
        {value}
      </p>
    )}
  </div>
);

export default OrderSuccessPage;
