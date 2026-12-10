import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FiPackage, FiShoppingBag, FiChevronRight, FiClock, FiCheckCircle, FiTruck, FiArrowLeft, FiSearch } from 'react-icons/fi';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../../shared/utils/api';
import ReviewFeedbackModal from '../components/ReviewFeedbackModal';
import ExistingReviewCard from '../components/ExistingReviewCard';
import ReturnRequestModal from '../components/ReturnRequestModal';
import ProfileBreadcrumb from '../components/ProfileBreadcrumb';
import { FiMessageCircle, FiRefreshCw } from 'react-icons/fi';

const PAGE_SIZE = 10;

const STATUS_TABS = [
  { id: 'all', label: 'All', statuses: null },
  { id: 'pending', label: 'Pending', statuses: ['Pending', 'Processing', 'Packed'] },
  { id: 'shipped', label: 'Shipped', statuses: ['Shipped'] },
  { id: 'completed', label: 'Completed', statuses: ['Delivered'] },
  { id: 'returned', label: 'Returned', statuses: ['Returned'] },
  { id: 'cancelled', label: 'Cancelled', statuses: ['Cancelled'] }
];

const Orders = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalResults, setTotalResults] = useState(0);
  const [activeTab, setActiveTab] = useState('all');
  const [reviews, setReviews] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const navigate = useNavigate();

  // Feedback Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeOrder, setActiveOrder] = useState(null);
  const [activeProduct, setActiveProduct] = useState(null);
  const [modalInitialData, setModalInitialData] = useState(null);

  // Return Modal State
  const [isReturnModalOpen, setIsReturnModalOpen] = useState(false);
  const [returnOrder, setReturnOrder] = useState(null);
  const [returnItem, setReturnItem] = useState(null);

  const openReturnModal = (order, item) => {
    setReturnOrder(order);
    setReturnItem(item);
    setIsReturnModalOpen(true);
  };

  const fetchReviews = async () => {
    try {
      const { data } = await api.get('/reviews/me');
      if (data.success) {
        setReviews(data.data);
      }
    } catch (error) {
      console.error('Failed to fetch user reviews:', error);
    }
  };

  const fetchMyOrders = async (pageToFetch, tabId) => {
    try {
      setLoading(true);
      const tab = STATUS_TABS.find((t) => t.id === tabId) || STATUS_TABS[0];
      const params = { page: pageToFetch, limit: PAGE_SIZE };
      if (tab.statuses) params.status = tab.statuses.join(',');
      const { data } = await api.get('/orders/my-orders', { params });
      if (data.success) {
        setOrders(data.data);
        setPage(data.page || pageToFetch);
        setTotalPages(data.totalPages || 1);
        setTotalResults(data.totalResults ?? data.data.length);
      }
    } catch (err) {
      console.error('Failed to fetch orders:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMyOrders(1, activeTab);
    setSearchTerm('');
  }, [activeTab]);

  useEffect(() => {
    fetchReviews();
  }, []);

  const goToPage = (nextPage) => {
    if (nextPage < 1 || nextPage > totalPages || nextPage === page) return;
    fetchMyOrders(nextPage, activeTab);
  };

  const openFeedbackModal = (orderId, product, existingReview = null) => {
    setActiveOrder(orderId);
    setActiveProduct(product);
    setModalInitialData(existingReview);
    setIsModalOpen(true);
  };

  const getStatusStyle = (status) => {
    switch (status) {
      case 'Delivered': return 'bg-green-50 text-green-700 border-green-100';
      case 'Processing': return 'bg-blue-50 text-blue-700 border-blue-100';
      case 'Shipped': return 'bg-purple-50 text-purple-700 border-purple-100';
      case 'Returned': return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'Cancelled': return 'bg-rose-50 text-rose-700 border-rose-100';
      default: return 'bg-amber-50 text-amber-700 border-amber-100';
    }
  };

  // Client-side filter over the already-fetched page — searches product name, order id, and
  // price (either the order total or any single item's price).
  const term = searchTerm.trim().toLowerCase();
  const filteredOrders = !term ? orders : orders.filter((order) => {
    const matchesId = order._id.slice(-8).toLowerCase().includes(term);
    const matchesTotal = String(order.totalPrice).includes(term);
    const matchesItem = (order.orderItems || []).some((item) =>
      item.name?.toLowerCase().includes(term) || String(item.price).includes(term)
    );
    return matchesId || matchesTotal || matchesItem;
  });

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="min-h-screen bg-[#F4F6F9] py-6 md:py-8 font-sans"
    >
      <div className="w-full px-4 sm:px-6 lg:px-8">
        <div className="mb-3">
          <ProfileBreadcrumb currentLabel="My Orders" />
        </div>
        {/* Header */}
        <div className="mb-4">
          <button 
            onClick={() => navigate(-1)} 
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-gray-200 text-gray-600 hover:text-[#189D91] transition-colors shadow-xs"
          >
            <FiArrowLeft size={15} /> <span className="text-xs font-bold">Back</span>
          </button>
        </div>
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6"
        >
          <div className="flex items-center gap-2 text-[#189D91] mb-1.5">
            <FiPackage className="h-4 w-4" />
            <span className="text-[10px] uppercase tracking-widest font-bold">Order History</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-sans font-extrabold tracking-tight text-gray-900 mb-1">
            Your <span className="text-[#189D91]">Orders</span>
          </h1>
          <p className="text-gray-500 text-xs sm:text-sm">
            Review and track the journey of your premium interiors.
          </p>
        </motion.div>

        {/* Status Filter Tabs & Search Toolbar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-6">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all shrink-0 ${
                  activeTab === tab.id
                    ? 'bg-[#189D91] text-white shadow-sm'
                    : 'bg-white border border-gray-200 text-gray-600 hover:border-[#189D91]/40 hover:text-[#189D91]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {!loading && orders.length > 0 && (
            <div className="relative w-full lg:w-80 shrink-0">
              <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 h-4 w-4" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search product, price, or order ID..."
                className="w-full pl-10 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#189D91]/20 focus:border-[#189D91] shadow-xs"
              />
            </div>
          )}
        </div>

        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center">
            <div className="w-8 h-8 border-2 border-gray-200 border-t-teal-600 rounded-full animate-spin mb-4" />
            <p className="text-xs font-medium text-gray-400">Loading your history...</p>
          </div>
        ) : orders.length === 0 ? (
          /* Empty State */
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex flex-col items-center justify-center py-16 md:py-24 bg-white border border-gray-200 rounded-2xl shadow-sm"
          >
            <div className="w-20 h-20 rounded-full bg-gray-50 flex items-center justify-center mb-6">
              <FiShoppingBag className="h-10 w-10 text-gray-300" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-2">
              {activeTab === 'all' ? 'No orders found' : `No ${STATUS_TABS.find((t) => t.id === activeTab)?.label} orders`}
            </h3>
            <p className="text-gray-500 text-sm mb-8 text-center max-w-xs px-6">
              {activeTab === 'all'
                ? "You haven't placed any orders yet. Start your premium collection today."
                : 'Try a different filter tab to see your other orders.'}
            </p>
            <Link
              to="/products"
              className="bg-gray-900 text-white rounded-xl px-10 py-3.5 font-bold text-xs hover:bg-teal-600 transition-all active:scale-95 shadow-lg shadow-gray-200"
            >
              Browse Products
            </Link>
          </motion.div>
        ) : filteredOrders.length === 0 ? (
          /* No search results */
          <div className="flex flex-col items-center justify-center py-16 bg-white border border-gray-200 rounded-2xl shadow-sm">
            <div className="w-16 h-16 rounded-full bg-gray-50 flex items-center justify-center mb-4">
              <FiSearch className="h-8 w-8 text-gray-300" />
            </div>
            <h3 className="text-lg font-bold text-gray-900 mb-1">No matching orders</h3>
            <p className="text-gray-500 text-sm">Try a different product name, price, or order ID.</p>
          </div>
        ) : (
          /* Order List — 4-Column Responsive Card Grid */
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 items-stretch">
            <AnimatePresence>
              {filteredOrders.map((order, idx) => (
                <motion.div
                  key={order._id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.03 }}
                  className="bg-white rounded-2xl border border-gray-200/80 shadow-sm overflow-hidden hover:border-[#189D91]/40 hover:shadow-md transition-all group flex flex-col justify-between"
                >
                  <div className="p-4 flex flex-col flex-1 justify-between">
                    {/* Header: ID, Status & Price */}
                    <div>
                    <div className="flex items-start justify-between gap-2 mb-3.5 pb-3 border-b border-gray-100">
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-0.5">Order ID</p>
                        <p className="text-sm font-extrabold text-gray-900 tracking-tight truncate">#{order._id.slice(-8).toUpperCase()}</p>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider border ${getStatusStyle(order.status)}`}>
                          {order.status}
                        </span>
                        {(order.refundStatus === 'Refunded to Wallet' || order.paymentStatus === 'refunded') && (
                          <span className="px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-wider bg-purple-100 text-purple-700 border border-purple-200">
                            Refunded
                          </span>
                        )}
                        <p className="text-base font-extrabold text-gray-900">₹{order.totalPrice.toLocaleString()}</p>
                      </div>
                    </div>

                    {order.deliveryTimeline?.expectedDeliveryTime && !['Delivered', 'Cancelled'].includes(order.status) && (
                      <p className="text-[10px] font-bold text-[#189D91] flex items-center gap-1 mb-2.5">
                        <FiClock size={10} />
                        Est. Delivery: {new Date(order.deliveryTimeline.expectedDeliveryTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    )}

                    {/* Order Items */}
                    <div className="space-y-2 mb-4 max-h-48 overflow-y-auto pr-0.5">
                       {order.orderItems.map((item, i) => {
                          const existingReview = reviews.find(r => r.product && (r.product._id === item.product || r.product === item.product));
                          
                          return (
                            <div key={i} className="flex flex-col">
                              <div className="flex items-center justify-between gap-2.5 bg-gray-50 rounded-xl p-2.5 border border-gray-100">
                                 <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                   <img 
                                     src={item.image} 
                                     alt={item.name} 
                                     className="w-10 h-10 object-cover rounded-lg shadow-xs shrink-0 bg-white"
                                   />
                                   <div className="min-w-0 flex-1">
                                      <p className="text-xs font-bold text-gray-900 truncate">{item.name}</p>
                                      <p className="text-[10px] text-gray-500 font-medium">Qty: {item.quantity} · ₹{item.price.toLocaleString()}</p>
                                   </div>
                                 </div>
                                 
                                 <div className="flex flex-col gap-1.5 shrink-0">
                                   {order.status === 'Delivered' && !existingReview && (
                                     <button
                                       onClick={() => openFeedbackModal(order._id, item)}
                                       className="flex items-center justify-center gap-1.5 px-3 py-1.5 bg-white border border-gray-200 text-teal-600 rounded-lg hover:bg-teal-50 hover:border-teal-200 transition-all text-[10px] font-black uppercase tracking-widest shadow-sm active:scale-95"
                                     >
                                       <FiMessageCircle size={12} />
                                       Feedback
                                     </button>
                                   )}
                                   {order.status === 'Delivered' && item.returnStatus === 'None' && (
                                     <button
                                       onClick={() => openReturnModal(order, item)}
                                       className="flex items-center justify-center gap-1.5 px-3 py-1.5 bg-white border border-gray-200 text-orange-600 rounded-lg hover:bg-orange-50 hover:border-orange-200 transition-all text-[10px] font-black uppercase tracking-widest shadow-sm active:scale-95"
                                     >
                                       <FiRefreshCw size={12} />
                                       Return
                                     </button>
                                   )}
                                   {item.returnStatus !== 'None' && (
                                      <span className="text-[10px] font-bold text-orange-600 bg-orange-50 px-2 py-1 rounded-md text-center border border-orange-100">
                                        Return {item.returnStatus}
                                      </span>
                                   )}
                                 </div>
                              </div>

                              {existingReview && (
                                <ExistingReviewCard 
                                  review={existingReview} 
                                  onEdit={() => openFeedbackModal(order._id, item, existingReview)}
                                  onDelete={fetchReviews}
                                />
                              )}
                            </div>
                          );
                       })}
                    </div>
                    </div>

                    {/* Refund note for a cancelled order that was actually paid online */}
                    {order.status === 'Cancelled' && order.isPaid && (
                      <p className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-lg px-3 py-2 mb-3">
                        ₹{order.totalPrice?.toLocaleString('en-IN')} refunded to your Riddha Wallet — use it on your next order.
                      </p>
                    )}

                    {/* Footer: Date & Actions */}
                    <div className="flex items-center justify-between pt-3 border-t border-gray-100 mt-auto">
                       <div>
                          <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                            {new Date(order.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}
                          </p>
                       </div>

                       <div className="flex items-center gap-2.5">
                          {order.status !== 'Cancelled' && (
                            <button
                              onClick={() => navigate(`/order/invoice/${order._id}`)}
                              className="text-xs font-bold text-gray-500 hover:text-[#189D91] transition-colors"
                            >
                              Invoice
                            </button>
                          )}
                           {order.status !== 'Delivered' && order.status !== 'Cancelled' && (
                             <button
                              onClick={() => navigate(`/track-order/${order._id}`)}
                              className="flex items-center gap-1 bg-[#189D91] text-white px-3.5 py-1.5 rounded-lg hover:bg-[#14847a] transition-all active:scale-95 shadow-xs"
                             >
                                <span className="text-xs font-bold">Track</span>
                                <FiChevronRight className="w-3.5 h-3.5" />
                             </button>
                           )}
                       </div>
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
            </div>
            {totalPages > 1 && (
              <div className="flex items-center justify-between pt-4">
                <span className="text-xs font-semibold text-gray-500">
                  Page {page} of {totalPages} &middot; {totalResults} order{totalResults === 1 ? '' : 's'}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => goToPage(page - 1)}
                    disabled={page <= 1}
                    className="px-4 py-2 rounded-lg border border-gray-200 bg-white text-xs font-bold text-gray-700 hover:border-teal-300 hover:text-teal-600 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    Previous
                  </button>
                  <button
                    onClick={() => goToPage(page + 1)}
                    disabled={page >= totalPages}
                    className="px-4 py-2 rounded-lg border border-gray-200 bg-white text-xs font-bold text-gray-700 hover:border-teal-300 hover:text-teal-600 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <ReviewFeedbackModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        orderId={activeOrder}
        product={activeProduct}
        initialData={modalInitialData}
        onStatusChange={fetchReviews}
      />

      {returnOrder && returnItem && (
        <ReturnRequestModal
          isOpen={isReturnModalOpen}
          onClose={() => setIsReturnModalOpen(false)}
          order={returnOrder}
          orderItem={returnItem}
          onSuccess={() => fetchMyOrders(page, activeTab)}
        />
      )}

    </motion.div>
  );
};

export default Orders;
