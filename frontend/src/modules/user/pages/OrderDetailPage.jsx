import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  FiArrowLeft, FiCheck, FiChevronRight, FiChevronDown, FiChevronUp,
  FiDownload, FiMessageSquare, FiRefreshCw, FiStar, FiMapPin, FiUser, FiTruck, FiPrinter
} from 'react-icons/fi';
import api from '../../../shared/utils/api';
import ProfileBreadcrumb from '../components/ProfileBreadcrumb';
import ReviewFeedbackModal from '../components/ReviewFeedbackModal';
import ExistingReviewCard from '../components/ExistingReviewCard';
import ReturnRequestModal from '../components/ReturnRequestModal';
import toast from 'react-hot-toast';

const OrderDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reviews, setReviews] = useState([]);
  const [deliveryOpen, setDeliveryOpen] = useState(true);
  const [priceOpen, setPriceOpen] = useState(true);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const handleDownloadInvoicePdf = async () => {
    if (!order?._id || downloadingPdf) return;
    setDownloadingPdf(true);
    try {
      const res = await api.get(`/invoices/orders/${order._id}/invoice/customer`, {
        responseType: 'blob',
      });
      const blob = res.data instanceof Blob ? res.data : new Blob([res.data], { type: 'application/pdf' });
      const header = await blob.slice(0, 5).text().catch(() => '');
      if (!header.startsWith('%PDF-')) {
        let msg = 'Invoice is not available yet for this order.';
        try {
          const parsed = JSON.parse(await blob.text());
          msg = parsed?.message || parsed?.error || msg;
        } catch {}
        toast.error(msg, { id: 'order-invoice-dl', duration: 3000 });
        return;
      }
      const pdfUrl = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = pdfUrl;
      a.download = `Invoice_${String(order._id).slice(-8).toUpperCase()}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(pdfUrl), 1000);
      toast.success('Invoice PDF downloaded!', { id: 'order-invoice-dl', duration: 3000 });
    } catch {
      toast.error('Unable to download invoice PDF right now.', { id: 'order-invoice-dl', duration: 3000 });
    } finally {
      setDownloadingPdf(false);
    }
  };

  // Review modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeProduct, setActiveProduct] = useState(null);
  const [modalInitialData, setModalInitialData] = useState(null);

  // Return modal state
  const [isReturnModalOpen, setIsReturnModalOpen] = useState(false);
  const [returnItem, setReturnItem] = useState(null);

  const fetchOrder = async () => {
    try {
      setLoading(true);
      const { data } = await api.get(`/orders/${id}`);
      if (data?.success) {
        setOrder(data.data);
      } else {
        toast.error('Order not found');
      }
    } catch (err) {
      console.error('Failed to fetch order details:', err);
      toast.error(err.response?.data?.message || 'Failed to load order details');
    } finally {
      setLoading(false);
    }
  };

  const fetchReviews = async () => {
    try {
      const { data } = await api.get('/reviews/me');
      if (data?.success) {
        setReviews(data.data || []);
      }
    } catch (err) {
      console.error('Failed to fetch reviews:', err);
    }
  };

  useEffect(() => {
    fetchOrder();
    fetchReviews();
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F1F3F6] flex flex-col items-center justify-center p-6">
        <div className="w-9 h-9 border-2 border-gray-200 border-t-[#189D91] rounded-full animate-spin mb-3" />
        <p className="text-xs font-semibold text-gray-500">Loading order details...</p>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen bg-[#F1F3F6] flex flex-col items-center justify-center p-6 text-center space-y-4">
        <p className="text-base font-bold text-slate-800">Order not found</p>
        <button
          type="button"
          onClick={() => navigate('/orders')}
          className="px-5 py-2.5 rounded-xl bg-[#189D91] text-white text-xs font-bold cursor-pointer"
        >
          Back to My Orders
        </button>
      </div>
    );
  }

  const orderCode = order.orderId || order.orderNumber || `#${order._id.slice(-8).toUpperCase()}`;
  const items = order.orderItems || [];
  const primaryItem = items[0];
  const sellerName =
    order.seller?.shopName ||
    order.seller?.fullName ||
    order.sellerName ||
    'Riddha Interior Mart';

  const placedDate = new Date(order.createdAt).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
  });
  const updatedDate = new Date(order.deliveredAt || order.updatedAt || order.createdAt).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
  });

  const isDelivered = order.status === 'Delivered';
  const isCancelled = order.status === 'Cancelled';
  const returnDeadline = order.deliveredAt
    ? new Date(new Date(order.deliveredAt).getTime() + 7 * 24 * 60 * 60 * 1000).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
      })
    : null;

  const shippingAddr = order.shippingAddress || {};
  const addressText = [
    shippingAddr.address,
    shippingAddr.landmark,
    shippingAddr.city,
    shippingAddr.state,
    shippingAddr.postalCode || shippingAddr.pincode,
  ]
    .filter(Boolean)
    .join(', ');

  const openFeedback = (item, existing = null) => {
    setActiveProduct(item);
    setModalInitialData(existing);
    setIsModalOpen(true);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="min-h-screen bg-[#F1F3F6] py-5 md:py-6 pb-20 font-sans"
    >
      <div className="w-full max-w-[1700px] mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
        {/* Breadcrumb */}
        <div>
          <ProfileBreadcrumb
            currentLabel={orderCode}
            defaultParent={[
              { label: 'Profile', path: '/profile' },
              { label: 'My Orders', path: '/orders' },
            ]}
          />
        </div>

        {/* Main 2-Column Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT COLUMN: Product Details, Milestone Timeline, Actions, Rate Experience */}
          <div className="lg:col-span-8 space-y-4">
            <div className="bg-white rounded-xl border border-gray-200/80 shadow-xs overflow-hidden">
              {/* Order Items List */}
              <div className="divide-y divide-gray-100">
                {items.map((item, idx) => {
                  const productId =
                    item.product?._id ||
                    (typeof item.product === 'string' ? item.product : null) ||
                    item.productId;
                  return (
                    <div
                      key={idx}
                      onClick={() => productId && navigate(`/product/${productId}`)}
                      className={`p-5 flex items-start justify-between gap-4 ${
                        productId ? 'cursor-pointer hover:bg-gray-50/70 transition-colors group' : ''
                      }`}
                    >
                      <div className="space-y-1.5 min-w-0 flex-1">
                        <h1 className="text-base sm:text-lg font-bold text-slate-900 group-hover:text-[#189D91] transition-colors">
                          {item.name}
                        </h1>
                        <p className="text-xs text-gray-500">
                          Qty: {item.quantity} &middot; ₹{(item.price || 0).toLocaleString('en-IN')} each
                          {item.variantName ? ` · ${item.variantName}` : ''}
                        </p>
                        <p className="text-xs text-gray-500">
                          Seller: <span className="font-semibold text-slate-700">{sellerName}</span>
                        </p>
                        <p className="text-lg font-extrabold text-slate-900 pt-1">
                          ₹{((item.price || 0) * (item.quantity || 1)).toLocaleString('en-IN')}
                        </p>
                      </div>

                      <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl border border-gray-100 bg-white overflow-hidden shrink-0 flex items-center justify-center p-1">
                        <img
                          src={item.image || item.product?.images?.[0]}
                          alt={item.name}
                          className="w-full h-full object-contain"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Milestone Status */}
              <div className="px-5 py-4 border-t border-gray-100 space-y-3">
                <div className="relative pl-6 space-y-4">
                  <div className="absolute left-[7px] top-2 bottom-2 w-0.5 bg-emerald-500" />

                  <div className="relative flex items-center gap-2">
                    <span className="absolute -left-6 w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                      <FiCheck size={10} />
                    </span>
                    <span className="text-xs sm:text-sm font-semibold text-slate-800">
                      Order Confirmed, {placedDate}
                    </span>
                  </div>

                  <div className="relative flex items-center gap-2">
                    <span
                      className={`absolute -left-6 w-4 h-4 rounded-full text-white flex items-center justify-center ${
                        isCancelled ? 'bg-rose-500' : isDelivered ? 'bg-emerald-500' : 'bg-[#189D91]'
                      }`}
                    >
                      <FiCheck size={10} />
                    </span>
                    <span className="text-xs sm:text-sm font-semibold text-slate-800">
                      {order.status}, {updatedDate}
                    </span>
                  </div>
                </div>

                <div>
                  <button
                    type="button"
                    onClick={() => navigate(`/track-order/${order._id}`, {
                      state: {
                        from: [
                          { label: 'Profile', path: '/profile' },
                          { label: 'My Orders', path: '/orders' },
                          { label: orderCode, path: `/orders/${order._id}` },
                        ],
                      },
                    })}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#189D91] hover:underline cursor-pointer"
                  >
                    <span>See All Updates &amp; Live Tracking</span>
                    <FiChevronRight size={14} />
                  </button>
                </div>

                {isDelivered && returnDeadline && (
                  <p className="text-xs text-gray-500 pt-1">
                    Return policy valid till {returnDeadline}{' '}
                    <Link to="/policies/returns" className="text-[#189D91] font-semibold hover:underline">
                      Know more
                    </Link>
                  </p>
                )}
              </div>

              {/* Action Buttons Row */}
              <div className="grid grid-cols-2 border-t border-gray-100 divide-x divide-gray-100">
                {isDelivered && primaryItem?.returnStatus === 'None' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setReturnItem(primaryItem);
                      setIsReturnModalOpen(true);
                    }}
                    className="py-3.5 text-xs sm:text-sm font-bold text-slate-700 hover:bg-gray-50 flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <FiRefreshCw size={14} /> Return
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => navigate(`/track-order/${order._id}`, {
                      state: {
                        from: [
                          { label: 'Profile', path: '/profile' },
                          { label: 'My Orders', path: '/orders' },
                          { label: orderCode, path: `/orders/${order._id}` },
                        ],
                      },
                    })}
                    className="py-3.5 text-xs sm:text-sm font-bold text-[#189D91] hover:bg-teal-50/40 flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <FiTruck size={15} /> Track Live Order
                  </button>
                )}

                <Link
                  to="/contact"
                  className="py-3.5 text-xs sm:text-sm font-bold text-slate-700 hover:bg-gray-50 flex items-center justify-center gap-2 transition-colors"
                >
                  <FiMessageSquare size={14} /> Chat with us
                </Link>
              </div>
            </div>

            {/* Rate Your Experience Card */}
            {isDelivered && (
              <div className="bg-white rounded-xl border border-gray-200/80 shadow-xs p-5 space-y-4">
                <h2 className="text-base font-extrabold text-slate-900">Rate your experience</h2>
                <div className="space-y-3">
                  {items.map((item, idx) => {
                    const productId =
                      item.product?._id ||
                      (typeof item.product === 'string' ? item.product : null) ||
                      item.productId;
                    const existingReview = reviews.find(
                      (r) => r.product && (r.product._id === productId || r.product === productId)
                    );

                    if (existingReview) {
                      return (
                        <ExistingReviewCard
                          key={idx}
                          review={existingReview}
                          onEdit={() => openFeedback(item, existingReview)}
                          onDelete={fetchReviews}
                        />
                      );
                    }

                    return (
                      <div key={idx} className="p-4 rounded-xl bg-gray-50/80 border border-gray-100 space-y-3">
                        <p className="text-xs font-bold text-slate-700">
                          Rate {items.length > 1 ? item.name : 'the product'}
                        </p>
                        <div className="flex items-center justify-center gap-3 py-2 bg-white rounded-lg border border-gray-100">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              type="button"
                              onClick={() => openFeedback(item)}
                              className="p-1 text-gray-300 hover:text-amber-400 transition-colors cursor-pointer"
                              title={`Rate ${star} star${star > 1 ? 's' : ''}`}
                            >
                              <FiStar size={22} />
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* RIGHT COLUMN: Delivery Details & Price Details */}
          <div className="lg:col-span-4 space-y-4">
            {/* Delivery Details Card */}
            <div className="bg-white rounded-xl border border-gray-200/80 shadow-xs overflow-hidden">
              <button
                type="button"
                onClick={() => setDeliveryOpen((p) => !p)}
                className="w-full px-5 py-4 flex items-center justify-between text-left cursor-pointer"
              >
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900">Delivery details</h2>
                {deliveryOpen ? <FiChevronUp size={16} className="text-gray-500" /> : <FiChevronDown size={16} className="text-gray-500" />}
              </button>

              {deliveryOpen && (
                <div className="px-5 pb-5">
                  <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-100 space-y-2 text-xs">
                    <div className="flex items-start gap-2.5 text-slate-700">
                      <FiMapPin size={14} className="text-[#189D91] shrink-0 mt-0.5" />
                      <p className="leading-relaxed">
                        <span className="font-bold text-slate-900">
                          {shippingAddr.addressType || 'Delivery'}:
                        </span>{' '}
                        {addressText || 'Address unavailable'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5 text-slate-700 pt-1 border-t border-gray-200/60">
                      <FiUser size={14} className="text-gray-400 shrink-0" />
                      <p className="font-semibold">
                        {shippingAddr.fullName || order.user?.fullName || 'Customer'}{' '}
                        {shippingAddr.mobileNumber || shippingAddr.phone ? (
                          <span className="text-gray-500 font-normal">
                            · {shippingAddr.mobileNumber || shippingAddr.phone}
                          </span>
                        ) : null}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Price Details Card */}
            <div className="bg-white rounded-xl border border-gray-200/80 shadow-xs overflow-hidden">
              <button
                type="button"
                onClick={() => setPriceOpen((p) => !p)}
                className="w-full px-5 py-4 flex items-center justify-between text-left cursor-pointer"
              >
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900">Price details</h2>
                {priceOpen ? <FiChevronUp size={16} className="text-gray-500" /> : <FiChevronDown size={16} className="text-gray-500" />}
              </button>

              {priceOpen && (
                <div className="px-5 pb-5 space-y-3">
                  <div className="p-4 rounded-xl bg-gray-50 border border-gray-100 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between text-slate-700">
                      <span>Items price</span>
                      <span className="font-semibold">₹{(order.itemsPrice ?? order.totalPrice ?? 0).toLocaleString('en-IN')}</span>
                    </div>

                    {order.taxAmount > 0 && (
                      <div className="flex items-center justify-between text-slate-700">
                        <span>GST / Tax</span>
                        <span className="font-semibold">₹{order.taxAmount.toLocaleString('en-IN')}</span>
                      </div>
                    )}

                    <div className="flex items-center justify-between text-slate-700">
                      <span>Delivery / Shipping</span>
                      <span className="font-semibold">
                        {order.shippingPrice > 0 ? `₹${order.shippingPrice.toLocaleString('en-IN')}` : 'FREE'}
                      </span>
                    </div>

                    {order.discountAmount > 0 && (
                      <div className="flex items-center justify-between text-emerald-700">
                        <span>Discount</span>
                        <span className="font-semibold">-₹{order.discountAmount.toLocaleString('en-IN')}</span>
                      </div>
                    )}

                    <div className="pt-2.5 border-t border-gray-200 flex items-center justify-between text-sm font-extrabold text-slate-900">
                      <span>Total amount</span>
                      <span>₹{(order.totalPrice || 0).toLocaleString('en-IN')}</span>
                    </div>

                    <div className="pt-2 border-t border-gray-200/70 flex items-center justify-between text-xs">
                      <span className="text-gray-500">Paid By</span>
                      <span className="font-bold text-slate-800">
                        {order.paymentMethod || (order.isPaid ? 'Online Payment' : 'Cash On Delivery')}
                      </span>
                    </div>
                  </div>

                  {!isCancelled && (
                    <div className="space-y-2 print:hidden">
                      <button
                        type="button"
                        disabled={downloadingPdf}
                        onClick={handleDownloadInvoicePdf}
                        className="w-full py-2.5 px-3 rounded-xl bg-[#189D91] hover:bg-[#14847a] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors shadow-xs cursor-pointer disabled:opacity-60"
                      >
                        <FiDownload size={14} />
                        {downloadingPdf ? 'Downloading...' : 'Download PDF'}
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate(`/order/invoice/${order._id}`)}
                        className="w-full py-2 px-4 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-slate-600 text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        View Full Invoice
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Bottom Back Button */}
        <div className="pt-2">
          <button
            type="button"
            onClick={() => navigate('/orders')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white border border-gray-200 text-xs font-bold text-slate-700 hover:text-[#189D91] shadow-xs cursor-pointer"
          >
            <FiArrowLeft size={14} /> Back to My Orders
          </button>
        </div>
      </div>

      <ReviewFeedbackModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        orderId={order._id}
        product={activeProduct}
        initialData={modalInitialData}
        onStatusChange={fetchReviews}
      />

      {returnItem && (
        <ReturnRequestModal
          isOpen={isReturnModalOpen}
          onClose={() => setIsReturnModalOpen(false)}
          order={order}
          orderItem={returnItem}
          onSuccess={fetchOrder}
        />
      )}
    </motion.div>
  );
};

export default OrderDetailPage;
