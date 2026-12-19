import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiPackage, FiShoppingBag, FiChevronRight, FiChevronDown, FiChevronUp, FiClock,
  FiArrowLeft, FiSearch, FiStar, FiRefreshCw, FiFileText, FiFilter
} from 'react-icons/fi';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../../shared/utils/api';
import ReviewFeedbackModal from '../components/ReviewFeedbackModal';
import ExistingReviewCard from '../components/ExistingReviewCard';
import ReturnRequestModal from '../components/ReturnRequestModal';
import ProfileBreadcrumb from '../components/ProfileBreadcrumb';

const PAGE_SIZE = 100;
const ROWS_PER_PAGE = 8;

const STATUS_FILTERS = [
  { id: 'on_the_way', label: 'On the way', statuses: ['Pending', 'Processing', 'Packed', 'Shipped'] },
  { id: 'delivered', label: 'Delivered', statuses: ['Delivered'] },
  { id: 'cancelled', label: 'Cancelled', statuses: ['Cancelled'] },
  { id: 'returned', label: 'Returned', statuses: ['Returned'] },
];

const PAYMENT_FILTERS = [
  { id: 'online', label: 'Paid Online' },
  { id: 'cod', label: 'Cash on Delivery' },
];

const Orders = () => {
  const currentYear = new Date().getFullYear();
  const prevYear = currentYear - 1;

  const TIME_FILTERS = useMemo(() => [
    { id: 'last_30', label: 'Last 30 days' },
    { id: `year_${currentYear}`, label: String(currentYear), year: currentYear },
    { id: `year_${prevYear}`, label: String(prevYear), year: prevYear },
    { id: 'older', label: 'Older' },
  ], [currentYear, prevYear]);

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalResults, setTotalResults] = useState(0);
  const [reviews, setReviews] = useState([]);

  // Sidebar Filters & Search
  const [selectedStatuses, setSelectedStatuses] = useState([]);
  const [selectedTimes, setSelectedTimes] = useState([]);
  const [selectedCategories, setSelectedCategories] = useState([]);
  const [selectedSubcategories, setSelectedSubcategories] = useState([]);
  const [selectedPayments, setSelectedPayments] = useState([]);
  const [categoryDropdownOpen, setCategoryDropdownOpen] = useState(true);
  const [subcategoryDropdownOpen, setSubcategoryDropdownOpen] = useState(true);
  const [categoriesTree, setCategoriesTree] = useState([]);
  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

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

  const fetchMyOrders = async (pageToFetch, statusKeys = selectedStatuses) => {
    try {
      setLoading(true);
      const params = { page: pageToFetch, limit: PAGE_SIZE };
      if (statusKeys.length > 0) {
        const statuses = statusKeys.flatMap(
          (id) => STATUS_FILTERS.find((f) => f.id === id)?.statuses || []
        );
        if (statuses.length > 0) params.status = statuses.join(',');
      }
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
    fetchMyOrders(1, selectedStatuses);
  }, [selectedStatuses]);

  useEffect(() => {
    fetchReviews();
    api.get('/categories')
      .then(({ data }) => {
        const list = Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : [];
        setCategoriesTree(list);
      })
      .catch(() => {});
  }, []);

  const toggleFilter = (setter, id) => {
    setter((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const clearAllFilters = () => {
    setSelectedStatuses([]);
    setSelectedTimes([]);
    setSelectedCategories([]);
    setSelectedSubcategories([]);
    setSelectedPayments([]);
    setSearchInput('');
    setSearchTerm('');
    setPage(1);
  };

  const hasActiveFilters =
    selectedStatuses.length > 0 ||
    selectedTimes.length > 0 ||
    selectedCategories.length > 0 ||
    selectedSubcategories.length > 0 ||
    selectedPayments.length > 0 ||
    searchTerm.trim() !== '';

  useEffect(() => {
    setPage(1);
  }, [selectedStatuses, selectedTimes, selectedCategories, selectedSubcategories, selectedPayments, searchTerm]);

  const openFeedbackModal = (orderId, product, existingReview = null) => {
    setActiveOrder(orderId);
    setActiveProduct(product);
    setModalInitialData(existingReview);
    setIsModalOpen(true);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setSearchTerm(searchInput);
  };

  const getStatusMeta = (order) => {
    const status = order.status || 'Pending';
    const dateStr = new Date(order.deliveredAt || order.updatedAt || order.createdAt).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
    });

    switch (status) {
      case 'Delivered':
        return {
          dot: 'bg-emerald-500',
          title: `Delivered on ${dateStr}`,
          subtitle: 'Your item has been delivered',
        };
      case 'Shipped':
        return {
          dot: 'bg-amber-500',
          title: 'On the way (Shipped)',
          subtitle: 'Your order is in transit to your address',
        };
      case 'Packed':
        return {
          dot: 'bg-blue-500',
          title: 'Packed & Ready for Pickup',
          subtitle: 'Seller has packed your item',
        };
      case 'Processing':
        return {
          dot: 'bg-blue-500',
          title: 'Processing',
          subtitle: 'Order is being prepared',
        };
      case 'Cancelled':
        return {
          dot: 'bg-rose-500',
          title: `Cancelled on ${dateStr}`,
          subtitle: order.isPaid
            ? `₹${order.totalPrice?.toLocaleString('en-IN')} refunded to Riddha Wallet`
            : 'This order was cancelled',
        };
      case 'Returned':
        return {
          dot: 'bg-purple-500',
          title: `Returned on ${dateStr}`,
          subtitle: 'Return completed',
        };
      default:
        return {
          dot: 'bg-amber-500',
          title: `Order Placed on ${dateStr}`,
          subtitle: 'Order confirmed & awaiting dispatch',
        };
    }
  };

  // Lookup maps for category & subcategory names
  const { categoryNameById, subcategoryNameById } = useMemo(() => {
    const catMap = {};
    const subMap = {};
    categoriesTree.forEach((cat) => {
      if (cat?._id && cat?.name) catMap[String(cat._id)] = cat.name;
      (cat?.subcategories || []).forEach((sub) => {
        if (sub?._id && sub?.name) subMap[String(sub._id)] = sub.name;
      });
    });
    return { categoryNameById: catMap, subcategoryNameById: subMap };
  }, [categoriesTree]);

  const getItemCategoryName = (item) => {
    if (item?.product?.category?.name) return item.product.category.name.trim();
    const rawId = typeof item?.product?.category === 'string' ? item.product.category : item?.category;
    if (rawId && categoryNameById[String(rawId)]) return categoryNameById[String(rawId)].trim();
    return null;
  };

  const getItemSubcategoryName = (item) => {
    if (item?.product?.subcategory?.name) return item.product.subcategory.name.trim();
    const rawId = typeof item?.product?.subcategory === 'string' ? item.product.subcategory : item?.subcategory;
    if (rawId && subcategoryNameById[String(rawId)]) return subcategoryNameById[String(rawId)].trim();
    return null;
  };

  // Extract unique category & subcategory names from user's orders (fallback to store categories if none)
  const availableCategories = useMemo(() => {
    const cats = new Set();
    orders.forEach((order) => {
      (order.orderItems || []).forEach((item) => {
        const name = getItemCategoryName(item);
        if (name) cats.add(name);
      });
    });
    if (cats.size === 0) {
      categoriesTree.forEach((c) => c?.name && cats.add(c.name.trim()));
    }
    return Array.from(cats).sort((a, b) => a.localeCompare(b));
  }, [orders, categoriesTree, categoryNameById]);

  const availableSubcategories = useMemo(() => {
    const subs = new Set();
    orders.forEach((order) => {
      (order.orderItems || []).forEach((item) => {
        const catName = getItemCategoryName(item);
        if (selectedCategories.length > 0 && (!catName || !selectedCategories.includes(catName))) return;
        const subName = getItemSubcategoryName(item);
        if (subName) subs.add(subName);
      });
    });
    if (subs.size === 0 && categoriesTree.length > 0) {
      categoriesTree.forEach((c) => {
        if (selectedCategories.length > 0 && !selectedCategories.includes(c.name?.trim())) return;
        (c.subcategories || []).forEach((s) => s?.name && subs.add(s.name.trim()));
      });
    }
    return Array.from(subs).sort((a, b) => a.localeCompare(b));
  }, [orders, categoriesTree, selectedCategories, categoryNameById, subcategoryNameById]);

  // Client-side filter for Order Time, Category, Subcategory, Payment Type, and Search
  const filteredOrders = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    const now = Date.now();
    const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;

    return orders.filter((order) => {
      // Search
      if (term) {
        const matchesId = order._id.slice(-8).toLowerCase().includes(term);
        const matchesTotal = String(order.totalPrice).includes(term);
        const matchesItem = (order.orderItems || []).some(
          (item) => item.name?.toLowerCase().includes(term) || String(item.price).includes(term)
        );
        if (!matchesId && !matchesTotal && !matchesItem) return false;
      }

      // Order Time
      if (selectedTimes.length > 0) {
        const created = new Date(order.createdAt);
        const orderYear = created.getFullYear();
        const matchesTime = selectedTimes.some((tId) => {
          if (tId === 'last_30') return now - created.getTime() <= thirtyDaysMs;
          if (tId === `year_${currentYear}`) return orderYear === currentYear;
          if (tId === `year_${prevYear}`) return orderYear === prevYear;
          if (tId === 'older') return orderYear < prevYear;
          return true;
        });
        if (!matchesTime) return false;
      }

      // Category & Subcategory
      if (selectedCategories.length > 0 || selectedSubcategories.length > 0) {
        const matchesCatSub = (order.orderItems || []).some((item) => {
          const cat = getItemCategoryName(item);
          const sub = getItemSubcategoryName(item);
          const catOk = selectedCategories.length === 0 || (cat && selectedCategories.includes(cat));
          const subOk = selectedSubcategories.length === 0 || (sub && selectedSubcategories.includes(sub));
          return catOk && subOk;
        });
        if (!matchesCatSub) return false;
      }

      // Payment
      if (selectedPayments.length > 0) {
        const isCod = String(order.paymentMethod || '').toLowerCase() === 'cod';
        const matchesPayment = selectedPayments.some((pId) => {
          if (pId === 'cod') return isCod;
          if (pId === 'online') return !isCod;
          return true;
        });
        if (!matchesPayment) return false;
      }

      return true;
    });
  }, [orders, searchTerm, selectedTimes, selectedCategories, selectedSubcategories, selectedPayments, currentYear, prevYear, categoryNameById, subcategoryNameById]);

  // Flatten orders into item rows for clean Flipkart-style order rows
  const orderRows = useMemo(() => {
    const rows = [];
    filteredOrders.forEach((order) => {
      (order.orderItems || []).forEach((item, idx) => {
        if (selectedCategories.length > 0) {
          const cat = getItemCategoryName(item);
          if (!cat || !selectedCategories.includes(cat)) return;
        }
        if (selectedSubcategories.length > 0) {
          const sub = getItemSubcategoryName(item);
          if (!sub || !selectedSubcategories.includes(sub)) return;
        }
        rows.push({ order, item, itemIndex: idx });
      });
    });
    return rows;
  }, [filteredOrders, selectedCategories, selectedSubcategories, categoryNameById, subcategoryNameById]);

  const computedTotalPages = Math.max(1, Math.ceil(orderRows.length / ROWS_PER_PAGE));
  const safePage = Math.min(page, computedTotalPages);
  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * ROWS_PER_PAGE;
    return orderRows.slice(start, start + ROWS_PER_PAGE);
  }, [orderRows, safePage]);

  const filterSidebarContent = (
    <div className="bg-white rounded-xl border border-gray-200/80 shadow-xs overflow-hidden">
      <div className="px-4 py-3.5 border-b border-gray-100 flex items-center justify-between">
        <h2 className="text-base font-extrabold text-slate-900">Filters</h2>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={clearAllFilters}
            className="text-[11px] font-bold text-[#189D91] hover:underline uppercase tracking-wider cursor-pointer"
          >
            Clear All
          </button>
        )}
      </div>

      {/* ORDER STATUS */}
      <div className="px-4 py-3.5 border-b border-gray-100 space-y-2.5">
        <p className="text-[11px] font-black text-slate-700 uppercase tracking-wider">Order Status</p>
        <div className="space-y-2">
          {STATUS_FILTERS.map((f) => (
            <label key={f.id} className="flex items-center gap-2.5 text-xs font-medium text-slate-700 cursor-pointer select-none hover:text-[#189D91]">
              <input
                type="checkbox"
                checked={selectedStatuses.includes(f.id)}
                onChange={() => toggleFilter(setSelectedStatuses, f.id)}
                className="w-3.5 h-3.5 rounded border-gray-300 text-[#189D91] focus:ring-[#189D91] accent-[#189D91]"
              />
              <span>{f.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* ORDER TIME */}
      <div className="px-4 py-3.5 border-b border-gray-100 space-y-2.5">
        <p className="text-[11px] font-black text-slate-700 uppercase tracking-wider">Order Time</p>
        <div className="space-y-2">
          {TIME_FILTERS.map((f) => (
            <label key={f.id} className="flex items-center gap-2.5 text-xs font-medium text-slate-700 cursor-pointer select-none hover:text-[#189D91]">
              <input
                type="checkbox"
                checked={selectedTimes.includes(f.id)}
                onChange={() => toggleFilter(setSelectedTimes, f.id)}
                className="w-3.5 h-3.5 rounded border-gray-300 text-[#189D91] focus:ring-[#189D91] accent-[#189D91]"
              />
              <span>{f.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* CATEGORY DROPDOWN */}
      {availableCategories.length > 0 && (
        <div className="px-4 py-3.5 border-b border-gray-100 space-y-2.5">
          <button
            type="button"
            onClick={() => setCategoryDropdownOpen((p) => !p)}
            className="w-full flex items-center justify-between text-[11px] font-black text-slate-700 uppercase tracking-wider cursor-pointer"
          >
            <span>Category</span>
            {categoryDropdownOpen ? <FiChevronUp size={14} className="text-gray-400" /> : <FiChevronDown size={14} className="text-gray-400" />}
          </button>
          {categoryDropdownOpen && (
            <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
              {availableCategories.map((cat) => (
                <label key={cat} className="flex items-center gap-2.5 text-xs font-medium text-slate-700 cursor-pointer select-none hover:text-[#189D91]">
                  <input
                    type="checkbox"
                    checked={selectedCategories.includes(cat)}
                    onChange={() => toggleFilter(setSelectedCategories, cat)}
                    className="w-3.5 h-3.5 rounded border-gray-300 text-[#189D91] focus:ring-[#189D91] accent-[#189D91]"
                  />
                  <span className="truncate">{cat}</span>
                </label>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SUBCATEGORY DROPDOWN */}
      {availableSubcategories.length > 0 && (
        <div className="px-4 py-3.5 border-b border-gray-100 space-y-2.5">
          <button
            type="button"
            onClick={() => setSubcategoryDropdownOpen((p) => !p)}
            className="w-full flex items-center justify-between text-[11px] font-black text-slate-700 uppercase tracking-wider cursor-pointer"
          >
            <span>Subcategory</span>
            {subcategoryDropdownOpen ? <FiChevronUp size={14} className="text-gray-400" /> : <FiChevronDown size={14} className="text-gray-400" />}
          </button>
          {subcategoryDropdownOpen && (
            <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
              {availableSubcategories.map((sub) => (
                <label key={sub} className="flex items-center gap-2.5 text-xs font-medium text-slate-700 cursor-pointer select-none hover:text-[#189D91]">
                  <input
                    type="checkbox"
                    checked={selectedSubcategories.includes(sub)}
                    onChange={() => toggleFilter(setSelectedSubcategories, sub)}
                    className="w-3.5 h-3.5 rounded border-gray-300 text-[#189D91] focus:ring-[#189D91] accent-[#189D91]"
                  />
                  <span className="truncate">{sub}</span>
                </label>
              ))}
            </div>
          )}
        </div>
      )}

      {/* PAYMENT MODE */}
      <div className="px-4 py-3.5 space-y-2.5">
        <p className="text-[11px] font-black text-slate-700 uppercase tracking-wider">Payment</p>
        <div className="space-y-2">
          {PAYMENT_FILTERS.map((f) => (
            <label key={f.id} className="flex items-center gap-2.5 text-xs font-medium text-slate-700 cursor-pointer select-none hover:text-[#189D91]">
              <input
                type="checkbox"
                checked={selectedPayments.includes(f.id)}
                onChange={() => toggleFilter(setSelectedPayments, f.id)}
                className="w-3.5 h-3.5 rounded border-gray-300 text-[#189D91] focus:ring-[#189D91] accent-[#189D91]"
              />
              <span>{f.label}</span>
            </label>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="min-h-screen bg-[#F1F3F6] py-5 md:py-6 font-sans pb-20"
    >
      <div className="w-full max-w-[1700px] mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
        {/* Top Breadcrumb */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <ProfileBreadcrumb currentLabel="My Orders" />
          <button
            type="button"
            onClick={() => setMobileFiltersOpen((prev) => !prev)}
            className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-gray-200 text-xs font-bold text-slate-700 shadow-xs cursor-pointer"
          >
            <FiFilter size={13} /> Filters
          </button>
        </div>

        {/* Mobile Filters Drawer */}
        {mobileFiltersOpen && (
          <div className="lg:hidden">
            {filterSidebarContent}
          </div>
        )}

        {/* Main 2-Column Layout: Left Filters + Right Search & Order Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Sidebar Filters */}
          <aside className="hidden lg:block lg:col-span-3 lg:sticky lg:top-20">
            {filterSidebarContent}
          </aside>

          {/* Right Main Area */}
          <main className="lg:col-span-9 space-y-4">
            {/* Search Bar */}
            <form onSubmit={handleSearchSubmit} className="flex items-stretch shadow-xs rounded-lg overflow-hidden border border-gray-200/80 bg-white">
              <input
                type="text"
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  setSearchTerm(e.target.value);
                }}
                placeholder="Search your orders here"
                className="flex-1 px-4 py-2.5 text-sm text-gray-800 placeholder:text-gray-400 focus:outline-none bg-white"
              />
              <button
                type="submit"
                className="px-5 py-2.5 bg-[#189D91] hover:bg-[#14847a] text-white text-xs sm:text-sm font-bold flex items-center gap-2 transition-colors shrink-0 cursor-pointer"
              >
                <FiSearch className="w-4 h-4" />
                <span>Search Orders</span>
              </button>
            </form>

            {loading ? (
              <div className="py-20 bg-white rounded-xl border border-gray-200/80 flex flex-col items-center justify-center">
                <div className="w-8 h-8 border-2 border-gray-200 border-t-[#189D91] rounded-full animate-spin mb-4" />
                <p className="text-xs font-medium text-gray-400">Loading your orders...</p>
              </div>
            ) : orderRows.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 bg-white border border-gray-200/80 rounded-xl shadow-xs px-4 text-center">
                <div className="w-16 h-16 rounded-full bg-gray-50 flex items-center justify-center mb-4">
                  <FiShoppingBag className="h-8 w-8 text-gray-300" />
                </div>
                <h3 className="text-lg font-bold text-gray-900 mb-1">
                  {hasActiveFilters ? 'No matching orders found' : 'No orders placed yet'}
                </h3>
                <p className="text-gray-500 text-xs sm:text-sm mb-6 max-w-sm">
                  {hasActiveFilters
                    ? 'Try clearing some filters or searching with a different keyword.'
                    : "You haven't placed any orders yet. Explore our collection to get started."}
                </p>
                {hasActiveFilters ? (
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="px-6 py-2.5 rounded-lg bg-[#189D91] text-white text-xs font-bold hover:bg-[#14847a] transition-colors cursor-pointer"
                  >
                    Clear All Filters
                  </button>
                ) : (
                  <Link
                    to="/products"
                    className="px-6 py-2.5 rounded-lg bg-[#189D91] text-white text-xs font-bold hover:bg-[#14847a] transition-colors"
                  >
                    Browse Products
                  </Link>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <AnimatePresence>
                  {paginatedRows.map(({ order, item, itemIndex }) => {
                    const meta = getStatusMeta(order);
                    const productId = item.product?._id || (typeof item.product === 'string' ? item.product : null) || item.productId;
                    const existingReview = reviews.find(
                      (r) => r.product && (r.product._id === productId || r.product === productId)
                    );

                    return (
                      <motion.div
                        key={`${order._id}-${itemIndex}`}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        onClick={() => navigate(`/orders/${order._id}`)}
                        className="bg-white rounded-xl border border-gray-200/80 hover:border-[#189D91]/40 hover:shadow-md transition-all p-4 sm:px-6 sm:py-5 cursor-pointer"
                      >
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                          {/* Product Info */}
                          <div className="flex items-start gap-4 min-w-0 flex-1 group">
                            <div
                              onClick={(e) => {
                                const pid = item.product?._id || item.product;
                                if (pid) {
                                  e.stopPropagation();
                                  navigate(`/product/${pid}`);
                                }
                              }}
                              className="w-16 h-16 sm:w-20 sm:h-20 rounded-lg border border-gray-100 bg-white overflow-hidden shrink-0 flex items-center justify-center p-1 hover:border-[#189D91]/50 transition-colors cursor-pointer"
                              title="View product details"
                            >
                              <img
                                src={item.image}
                                alt={item.name}
                                className="w-full h-full object-contain"
                              />
                            </div>
                            <div className="min-w-0 flex-1 space-y-1">
                              <h3
                                onClick={(e) => {
                                  const pid = item.product?._id || item.product;
                                  if (pid) {
                                    e.stopPropagation();
                                    navigate(`/product/${pid}`);
                                  }
                                }}
                                className="text-sm font-bold text-slate-900 hover:text-[#189D91] hover:underline transition-colors line-clamp-1 w-fit cursor-pointer"
                                title="View product details"
                              >
                                {item.name}
                              </h3>
                              <p className="text-xs text-gray-500">
                                Qty: {item.quantity} &middot; Order #{order._id.slice(-8).toUpperCase()}
                              </p>
                              <p className="text-[11px] text-gray-400">
                                Ordered on {new Date(order.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                              </p>
                            </div>
                          </div>

                          {/* Price */}
                          <div className="md:w-28 shrink-0 text-left md:text-center">
                            <p className="text-sm sm:text-base font-bold text-slate-900">
                              ₹{(item.price * item.quantity).toLocaleString('en-IN')}
                            </p>
                            {item.quantity > 1 && (
                              <p className="text-[10px] text-gray-400">₹{item.price.toLocaleString('en-IN')} each</p>
                            )}
                          </div>

                          {/* Status & Actions */}
                          <div className="md:w-72 shrink-0 space-y-1.5">
                            <div className="flex items-center gap-2">
                              <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${meta.dot}`} />
                              <span className="text-xs sm:text-sm font-bold text-slate-900">{meta.title}</span>
                            </div>
                            <p className="text-xs text-gray-500 pl-4.5">{meta.subtitle}</p>

                            {order.deliveryTimeline?.expectedDeliveryTime && !['Delivered', 'Cancelled'].includes(order.status) && (
                              <p className="text-[11px] font-semibold text-[#189D91] flex items-center gap-1 pl-4.5">
                                <FiClock size={11} />
                                Est. Delivery: {new Date(order.deliveryTimeline.expectedDeliveryTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </p>
                            )}

                            <div className="flex flex-wrap items-center gap-3 pt-1 pl-4.5" onClick={(e) => e.stopPropagation()}>
                              {order.status === 'Delivered' && !existingReview && (
                                <button
                                  type="button"
                                  onClick={() => openFeedbackModal(order._id, item)}
                                  className="inline-flex items-center gap-1 text-xs font-bold text-[#189D91] hover:underline cursor-pointer"
                                >
                                  <FiStar className="w-3.5 h-3.5 fill-current" />
                                  Rate &amp; Review Product
                                </button>
                              )}

                              {order.status === 'Delivered' && item.returnStatus === 'None' && (
                                <button
                                  type="button"
                                  onClick={() => openReturnModal(order, item)}
                                  className="inline-flex items-center gap-1 text-xs font-bold text-orange-600 hover:underline cursor-pointer"
                                >
                                  <FiRefreshCw className="w-3 h-3" />
                                  Return
                                </button>
                              )}

                              {item.returnStatus && item.returnStatus !== 'None' && (
                                <span className="text-[10px] font-bold text-orange-600 bg-orange-50 px-2 py-0.5 rounded border border-orange-100">
                                  Return {item.returnStatus}
                                </span>
                              )}

                              {order.status !== 'Delivered' && order.status !== 'Cancelled' && (
                                <button
                                  type="button"
                                  onClick={() => navigate(`/track-order/${order._id}`, {
                                    state: {
                                      from: [
                                        { label: 'Profile', path: '/profile' },
                                        { label: 'My Orders', path: '/orders' },
                                      ],
                                    },
                                  })}
                                  className="inline-flex items-center gap-1 text-xs font-bold text-[#189D91] hover:underline cursor-pointer"
                                >
                                  <FiPackage className="w-3.5 h-3.5" />
                                  Track Order
                                  <FiChevronRight className="w-3.5 h-3.5" />
                                </button>
                              )}

                              {order.status !== 'Cancelled' && (
                                <button
                                  type="button"
                                  onClick={() => navigate(`/order/invoice/${order._id}`)}
                                  className="inline-flex items-center gap-1 text-xs font-bold text-gray-500 hover:text-slate-800 hover:underline cursor-pointer"
                                >
                                  <FiFileText className="w-3 h-3" />
                                  Invoice
                                </button>
                              )}
                            </div>
                          </div>
                        </div>

                        {existingReview && (
                          <div className="mt-3 pt-3 border-t border-gray-100">
                            <ExistingReviewCard
                              review={existingReview}
                              onEdit={() => openFeedbackModal(order._id, item, existingReview)}
                              onDelete={fetchReviews}
                            />
                          </div>
                        )}
                      </motion.div>
                    );
                  })}
                </AnimatePresence>

                {/* Pagination Bar */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 bg-white rounded-xl border border-gray-200/80 px-4 py-3">
                  <span className="text-xs font-semibold text-gray-500">
                    Showing {(safePage - 1) * ROWS_PER_PAGE + 1}–{Math.min(safePage * ROWS_PER_PAGE, orderRows.length)} of {orderRows.length} item{orderRows.length === 1 ? '' : 's'} (Page {safePage} of {computedTotalPages})
                  </span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      disabled={safePage <= 1}
                      className="px-3 py-1.5 rounded-lg border border-gray-200 bg-white text-xs font-bold text-gray-700 hover:border-[#189D91] hover:text-[#189D91] transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      Previous
                    </button>
                    {Array.from({ length: computedTotalPages }, (_, idx) => idx + 1).map((pNum) => (
                      <button
                        key={pNum}
                        type="button"
                        onClick={() => setPage(pNum)}
                        className={`w-8 h-8 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          pNum === safePage
                            ? 'bg-[#189D91] text-white shadow-xs'
                            : 'bg-white border border-gray-200 text-gray-700 hover:border-[#189D91] hover:text-[#189D91]'
                        }`}
                      >
                        {pNum}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setPage((p) => Math.min(computedTotalPages, p + 1))}
                      disabled={safePage >= computedTotalPages}
                      className="px-3 py-1.5 rounded-lg border border-gray-200 bg-white text-xs font-bold text-gray-700 hover:border-[#189D91] hover:text-[#189D91] transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      Next
                    </button>
                  </div>
                </div>
              </div>
            )}
          </main>
        </div>

        {/* Bottom Back Button */}
        <div className="pt-2">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white border border-gray-200 text-xs font-bold text-slate-700 hover:text-[#189D91] shadow-xs cursor-pointer"
          >
            <FiArrowLeft size={14} /> Back
          </button>
        </div>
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
          onSuccess={() => fetchMyOrders(page, selectedStatuses)}
        />
      )}
    </motion.div>
  );
};

export default Orders;
