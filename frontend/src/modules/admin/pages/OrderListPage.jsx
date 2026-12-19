import React, { useState, useMemo, useEffect } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import PageWrapper from "../components/PageWrapper";
import api from "../../../shared/utils/api";
import { getSocket } from "../../../shared/utils/socket";
import {
  LuSearch,
  LuFilter,
  LuEye,
  LuPackage,
  LuTruck,
  LuClock,
  LuClipboardList,
  LuUser,
  LuChevronRight,
  LuX,
  LuDownload,
  LuRotateCcw
} from "react-icons/lu";
import { FiCheckCircle, FiXCircle, FiFlag } from "react-icons/fi";
import { toast } from "react-hot-toast";
import Pagination from '../../../shared/components/Pagination';
import OrderFilterBar from '../../../shared/components/OrderFilterBar';
import { EMPTY_ORDER_FILTERS, matchesOrderFilters } from '../../../shared/utils/orderListFilters';

const initialOrders = [
  {
    _id: "1",
    orderId: "ORD-1001",
    user: { fullName: "Rohan Sharma" },
    seller: { shopName: "Fresh Mart" },
    totalPrice: 15499,
    status: "Pending",
    createdAt: "2024-04-14",
  },
  {
    _id: "2",
    orderId: "ORD-1002",
    user: { fullName: "Priya Patel" },
    seller: { shopName: "Daily Groceries" },
    totalPrice: 2499,
    status: "Processing",
    createdAt: "2024-04-14",
  },
  {
    _id: "3",
    orderId: "ORD-1003",
    user: { fullName: "Amit Gupta" },
    seller: { shopName: "Premium Foods" },
    totalPrice: 8999,
    status: "Processing",
    createdAt: "2024-04-13",
  },
  {
    _id: "4",
    orderId: "ORD-1004",
    user: { fullName: "Sneha Reddy" },
    seller: { shopName: "Fresh Mart" },
    totalPrice: 12500,
    status: "Shipped",
    createdAt: "2024-04-13",
  },
  {
    _id: "5",
    orderId: "ORD-1005",
    user: { fullName: "Vikram Singh" },
    seller: { shopName: "Daily Groceries" },
    totalPrice: 5600,
    status: "Shipped",
    createdAt: "2024-04-12",
  },
  {
    _id: "6",
    orderId: "ORD-1006",
    user: { fullName: "Anjali Verma" },
    seller: { shopName: "Premium Foods" },
    totalPrice: 3200,
    status: "Delivered",
    createdAt: "2024-04-12",
  },
  {
    _id: "7",
    orderId: "ORD-1007",
    user: { fullName: "Suresh Raina" },
    seller: { shopName: "Fresh Mart" },
    totalPrice: 1200,
    status: "Cancelled",
    createdAt: "2024-04-11",
  },
];

const statusIcons = {
  Pending: LuClock,
  Received: LuClipboardList,
  Processed: LuPackage,
  Shipped: FiFlag,
  "Out For Delivery": LuTruck,
  Delivered: FiCheckCircle,
  Returned: LuRotateCcw,
  Cancelled: FiXCircle,
};

const OrderListPage = ({ specificStatus }) => {
  const { status: urlStatus } = useParams();
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedSeller, setSelectedSeller] = useState("all");
  const [updatingStatusId, setUpdatingStatusId] = useState(null);
  const [activeTab, setActiveTab] = useState("all");
  const [filters, setFilters] = useState({ ...EMPTY_ORDER_FILTERS });
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [deliveryBoys, setDeliveryBoys] = useState([]);
  const [assignLoading, setAssignLoading] = useState(false);
  const [otpModalOrder, setOtpModalOrder] = useState(null);
  const [otpInput, setOtpInput] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedSeller, filters, activeTab, urlStatus, specificStatus]);

  const submitAdminStatusChange = async (orderId, newStatus, otp = '') => {
    if (!orderId || !newStatus) return false;
    setUpdatingStatusId(orderId);
    try {
      const payload = { status: newStatus };
      if (otp) payload.otp = otp;
      const { data } = await api.put(`/orders/${orderId}/status`, payload);
      if (data?.success && data.data) {
        setOrders((prev) =>
          prev.map((o) =>
            o._id === orderId
              ? {
                  ...o,
                  status: data.data.status,
                  deliveryStatus: data.data.deliveryStatus,
                  isDelivered: data.data.isDelivered,
                  isPaid: data.data.isPaid,
                }
              : o
          )
        );
        toast.success(`Order status updated to ${data.data.status}`);
        return true;
      } else {
        toast.error(data?.error || data?.message || "Failed to update order status");
        return false;
      }
    } catch (err) {
      toast.error(err.response?.data?.error || err.response?.data?.message || "Failed to update order status");
      return false;
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const handleAdminStatusChange = async (orderId, newStatus) => {
    if (!orderId || !newStatus) return;
    if (newStatus === 'Delivered') {
      const target = orders.find((o) => o._id === orderId);
      const displayId = (target?.orderNumber ? `#${target.orderNumber}` : null) || target?.orderId || `#${String(orderId).slice(-8).toUpperCase()}`;
      setOtpInput('');
      setOtpModalOrder({ orderId, displayId });
      return;
    }
    await submitAdminStatusChange(orderId, newStatus);
  };

  const fetchOrders = async () => {
    try {
      setLoading(true);
      const { data } = await api.get('/orders?limit=10000');
      if (data.success) {
        setOrders(data.data || []);
      }
    } catch (err) {
      console.error('Failed to fetch orders:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchDeliveryBoys = async () => {
    try {
      const { data } = await api.get('/delivery/available');
      if (data.success) {
        setDeliveryBoys(data.data || []);
      }
    } catch (err) {
      console.error('Failed to fetch delivery boys:', err);
    }
  };

  const location = useLocation();

  const exportToExcel = async () => {
    if (filteredOrders.length === 0) {
      toast.error('No orders available to export.');
      return;
    }
    try {
      const XLSX = await import('xlsx');
      const dataToExport = filteredOrders.map(order => ({
        'Order ID': (order.orderNumber ? `#${order.orderNumber}` : null) || order.orderId || (order._id ? `#${order._id.slice(-8).toUpperCase()}` : '#NEW'),
        'Products': (order.orderItems || []).map(i => i.name || i.product?.name || 'Product').join(', '),
        'Customer Name': order.user?.fullName || 'Guest User',
        'Seller': order.sellerType === 'Admin' ? 'Riddha Mart' : (order.seller?.shopName || order.seller?.fullName || "Mart Direct"),
        'Total Price (₹)': order.totalPrice || 0,
        'Payment Method': order.paymentMethod || 'Online',
        'Status': order.status || 'Pending',
        'Date': order.createdAt ? new Date(order.createdAt).toLocaleDateString() : 'Just now'
      }));

      const ws = XLSX.utils.json_to_sheet(dataToExport);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Orders");
      XLSX.writeFile(wb, `Admin_Orders_Report_${new Date().toLocaleDateString().replace(/\//g, '-')}.xlsx`);
      toast.success('Orders report exported successfully!');
    } catch (err) {
      console.error('Failed to export orders:', err);
      toast.error('Failed to export orders report.');
    }
  };

  useEffect(() => {
    fetchOrders();
    fetchDeliveryBoys();
    
    // Read search param from URL
    const searchParams = new URLSearchParams(location.search);
    const search = searchParams.get('search');
    if (search) {
      setSearchTerm(search);
    }
  }, [location.search]);

  // Live-patch a row's seller response the instant a seller accepts/rejects — reuses the
  // socket connection AdminNotifications.jsx already keeps alive at the app root.
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    const onSellerResponse = (payload) => {
      setOrders(prev => prev.map(o => (
        o._id === payload.orderId
          ? { ...o, sellerResponse: payload.sellerResponse, status: payload.status }
          : o
      )));
    };
    socket.on('order:seller_response', onSellerResponse);
    return () => socket.off('order:seller_response', onSellerResponse);
  }, []);

  const handleAssignClick = (order) => {
    setSelectedOrder(order);
    setIsAssignModalOpen(true);
  };

  const assignDeliveryBoy = async (deliveryBoyId) => {
    if (!selectedOrder) return;
    try {
      setAssignLoading(true);
      const { data } = await api.put(`/orders/${selectedOrder._id}/assign-delivery`, { deliveryBoyId });
      if (data.success) {
        setIsAssignModalOpen(false);
        fetchOrders(); // Refresh list to see updated status if needed
        alert('Delivery boy assigned successfully');
      }
    } catch (err) {
      console.error('Failed to assign delivery boy:', err);
      alert(err.response?.data?.error || 'Failed to assign delivery boy');
    } finally {
      setAssignLoading(false);
    }
  };

  // Normalize status for display
  const currentStatus =
    specificStatus ||
    urlStatus
      ?.split("-")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");

  const hasFixedStatus = Boolean(currentStatus) && !currentStatus.toLowerCase().includes('all');

  const sellerOptions = useMemo(() => {
    const map = new Map();
    orders.forEach((o) => {
      if (o.sellerType === 'Admin' || !o.seller) {
        map.set('__direct__', 'Riddha Mart (Direct)');
      } else {
        const key = o.seller?._id || (o.seller?.shopName || o.seller?.fullName);
        const label = o.seller?.shopName || o.seller?.fullName;
        if (key && label) map.set(String(key), label);
      }
    });
    return Array.from(map.entries())
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [orders]);

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      const customerName = order.user?.fullName || order.user?.name || "";
      const shippingName = order.shippingAddress?.fullName || order.shippingAddress?.name || "";
      const shippingPhone = order.shippingAddress?.phone || "";
      const orderId = String(order._id || "");
      const orderNumber = String(order.orderNumber || "");
      const sellerName = order.seller?.shopName || order.seller?.fullName || "";
      const sellerKey = String(order.seller?._id || sellerName);
      const displayId = String(order.orderId || "").toLowerCase();
      const q = searchTerm.trim().toLowerCase();
      const cleanQ = q.replace(/^#/, "");

      const matchesSeller =
        selectedSeller === 'all' ||
        (selectedSeller === '__direct__'
          ? (order.sellerType === 'Admin' || !order.seller)
          : sellerKey === selectedSeller);

      const matchesSearch =
        !q ||
        customerName.toLowerCase().includes(q) ||
        shippingName.toLowerCase().includes(q) ||
        shippingPhone.toLowerCase().includes(q) ||
        orderId.toLowerCase().includes(cleanQ) ||
        orderNumber.toLowerCase().includes(cleanQ) ||
        displayId.includes(cleanQ) ||
        sellerName.toLowerCase().includes(q) ||
        (Array.isArray(order.orderItems) &&
          order.orderItems.some((item) =>
            String(item?.name || "").toLowerCase().includes(q)
          ));

      const matchesTab =
        activeTab === 'all' ||
        (activeTab === 'direct' && order.sellerType === 'Admin') ||
        (activeTab === 'marketplace' && order.sellerType !== 'Admin');

      // Status filter is ignored when the route already fixes the status.
      const f = hasFixedStatus ? { ...filters, status: '' } : filters;
      if (!matchesSeller || !matchesTab || !matchesOrderFilters(order, f)) return false;

      // If viewing "All Orders" page or no specific status required
      if (currentStatus?.toLowerCase().includes('all') || !currentStatus) {
        return matchesSearch;
      }

      return matchesSearch && order.status?.toLowerCase() === currentStatus?.toLowerCase();
    });
  }, [searchTerm, selectedSeller, currentStatus, activeTab, orders, filters, hasFixedStatus]);

  const paginatedOrders = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredOrders.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredOrders, currentPage, itemsPerPage]);

  const totalPages = Math.ceil(filteredOrders.length / itemsPerPage);

  const hasActiveFilters =
    JSON.stringify(filters) !== JSON.stringify(EMPTY_ORDER_FILTERS) ||
    searchTerm.trim().length > 0 ||
    selectedSeller !== 'all';

  const resetFilters = () => {
    setSearchTerm('');
    setSelectedSeller('all');
    setFilters({ ...EMPTY_ORDER_FILTERS });
  };

  return (
    <PageWrapper>
      <div className="w-full space-y-6">
        <div className="flex border-b border-soft-oatmeal overflow-x-auto bg-white p-2 rounded-t-2xl shadow-sm">
          {[
            { id: 'all', label: 'All Orders' },
            { id: 'direct', label: 'Riddha Mart (Direct)' },
            { id: 'marketplace', label: 'Marketplace' }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-6 py-3.5 text-xs font-black uppercase tracking-widest border-b-2 transition-all whitespace-nowrap ${
                activeTab === tab.id 
                ? 'border-red-800 text-red-800 font-bold' 
                : 'border-transparent text-warm-sand hover:text-deep-espresso hover:bg-soft-oatmeal/10'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-xl md:text-2xl font-bold text-deep-espresso">
              {currentStatus || "All Orders"}
            </h1>
            <p className="text-warm-sand text-sm md:text-base">
              Manage and track your customer orders.
            </p>
          </div>
        </div>

        <div className="bg-white p-3 md:p-4 rounded-2xl border border-soft-oatmeal shadow-sm flex flex-col md:flex-row gap-3 md:gap-4">
          <div className="relative flex-grow">
            <LuSearch
              className="absolute left-4 top-1/2 -translate-y-1/2 text-warm-sand"
              size={18}
            />
            <input
              type="text"
              placeholder="Search by Order ID, Product, Customer or Seller..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-soft-oatmeal/10 border border-soft-oatmeal rounded-xl pl-11 pr-4 py-3 focus:outline-none focus:ring-2 focus:ring-warm-sand/20 transition-all text-sm"
            />
          </div>
          {hasActiveFilters && (
            <button
              onClick={resetFilters}
              className="flex items-center justify-center gap-2 border border-red-200 text-red-700 bg-red-50 hover:bg-red-100 px-5 py-3 md:py-0 rounded-xl font-bold text-xs uppercase tracking-widest transition-all"
            >
              <LuX size={16} />
              Reset
            </button>
          )}
          <button
            onClick={exportToExcel}
            className="flex items-center justify-center gap-2 bg-red-800 text-white px-6 py-3.5 md:py-0 rounded-xl font-bold text-xs uppercase tracking-widest hover:bg-deep-espresso transition-all shadow-md shadow-red-900/20 active:scale-95 cursor-pointer"
          >
            <LuDownload size={16} />
            Export Report
          </button>
        </div>

        <OrderFilterBar
          filters={filters}
          onApply={setFilters}
          orders={orders}
          sellers={sellerOptions}
          selectedSeller={selectedSeller}
          onSellerChange={setSelectedSeller}
          variant="admin"
          hideStatus={hasFixedStatus}
        />

        <div className="bg-white rounded-2xl border border-soft-oatmeal shadow-md overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-soft-oatmeal/20 border-b border-soft-oatmeal">
                <tr>
                  <th className="px-6 py-4 text-[10px] font-black text-warm-sand uppercase tracking-widest">
                    Order Details
                  </th>
                  <th className="px-6 py-4 text-[10px] font-black text-warm-sand uppercase tracking-widest">
                    Customer
                  </th>
                  <th className="px-6 py-4 text-[10px] font-black text-warm-sand uppercase tracking-widest">
                    Seller
                  </th>
                  <th className="px-6 py-4 text-[10px] font-black text-warm-sand uppercase tracking-widest">
                    Total Amount
                  </th>
                  <th className="px-6 py-4 text-[10px] font-black text-warm-sand uppercase tracking-widest">
                    Status
                  </th>
                  <th className="px-6 py-4 text-[10px] font-black text-warm-sand uppercase tracking-widest">
                    Date
                  </th>
                  <th className="px-6 py-4 text-[10px] font-black text-warm-sand uppercase tracking-widest text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-soft-oatmeal/50">
                {loading ? (
                  <tr>
                    <td colSpan="7" className="px-6 py-12 text-center">
                      <div className="w-10 h-10 border-4 border-soft-oatmeal border-t-red-800 rounded-full animate-spin mx-auto" />
                      <p className="text-[10px] font-black text-warm-sand mt-3 uppercase tracking-widest">Accessing Pipeline...</p>
                    </td>
                  </tr>
                ) : paginatedOrders.length > 0 ? (
                  paginatedOrders.map((order) => {
                    const StatusIcon = statusIcons[order.status] || LuClipboardList;
                    const orderDisplayId = (order.orderNumber ? `#${order.orderNumber}` : null) || order.orderId || (order._id ? `#${order._id.slice(-8).toUpperCase()}` : '#NEW');
                    
                    return (
                      <tr
                        key={order._id || Math.random()}
                        className="hover:bg-soft-oatmeal/5 transition-colors group"
                      >
                        <td className="px-6 py-4">
                          <p className="font-bold text-deep-espresso">
                            {orderDisplayId}
                          </p>
                          {order.orderItems?.length > 0 && (
                            <p className="text-xs font-semibold text-slate-700 max-w-[220px] truncate mt-0.5" title={(order.orderItems || []).map(i => i.name || i.product?.name).filter(Boolean).join(', ')}>
                              {order.orderItems[0]?.name || order.orderItems[0]?.product?.name || 'Product'}
                              {order.orderItems.length > 1 ? ` +${order.orderItems.length - 1} more` : ''}
                            </p>
                          )}
                          <p className="text-[10px] text-warm-sand uppercase tracking-wider font-bold mt-0.5">
                            {order.paymentMethod || 'Online'}
                          </p>
                        </td>
                        <td className="px-6 py-4 text-sm font-medium text-deep-espresso">
                          {order.user?.fullName || "Guest User"}
                        </td>
                        <td className="px-6 py-4 text-sm font-medium text-deep-espresso">
                          <div className="flex flex-col">
                            <span className="font-bold text-xs">
                              {order.sellerType === 'Admin' ? 'Riddha Mart' : (order.seller?.shopName || order.seller?.fullName || "Mart Direct")}
                            </span>
                            {order.sellerType === 'Admin' && <span className="text-[9px] text-red-800 font-black uppercase tracking-tighter">Admin Fulfilled</span>}
                          </div>
                        </td>
                        <td className="px-6 py-4 font-black text-deep-espresso text-sm">
                          ₹{order.totalPrice?.toLocaleString() || 0}
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex flex-col gap-1">
                            <div className="flex items-center gap-2">
                               <StatusIcon size={14} className={order.status === 'Returned' ? 'text-purple-600' : 'text-warm-sand'} />
                               <select
                                 value={order.deliveryStatus === 'Out for Delivery' && order.status !== 'Delivered' ? 'Out for Delivery' : (order.status || 'Pending')}
                                 disabled={updatingStatusId === order._id || order.status === 'Cancelled'}
                                 onChange={(e) => handleAdminStatusChange(order._id, e.target.value)}
                                 aria-label="Change order status"
                                 className={`text-[10px] font-bold uppercase tracking-wider bg-white border border-soft-oatmeal rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-[#189D91]/20 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                                   order.status === 'Returned' ? 'text-purple-700 font-black' : 'text-deep-espresso'
                                 }`}
                               >
                                 {['Pending', 'Processing', 'Packed', 'Shipped', 'Out for Delivery', 'Delivered', 'Returned', 'Cancelled'].map((st) => (
                                   <option key={st} value={st}>{st}</option>
                                 ))}
                               </select>
                            </div>
                            {(order.refundStatus === 'Refunded to Wallet' || order.paymentStatus === 'refunded') && (
                              <span className="inline-flex w-fit px-2 py-0.5 rounded-md text-[8px] font-black uppercase tracking-widest bg-purple-50 text-purple-700 border border-purple-200">
                                Refunded to Wallet
                              </span>
                            )}
                            {order.sellerType !== 'Admin' && (
                              order.sellerResponse && order.sellerResponse !== 'Pending' ? (
                                <span className={`inline-flex w-fit px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-widest ${
                                  order.sellerResponse === 'Accepted'
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : 'bg-rose-50 text-rose-700 border border-rose-200'
                                }`}>
                                  Seller {order.sellerResponse}
                                </span>
                              ) : (
                                !['Delivered', 'Cancelled'].includes(order.status) && (
                                  <span className="inline-flex w-fit px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-widest bg-amber-50 text-amber-700 border border-amber-200">
                                    Awaiting Seller
                                  </span>
                                )
                              )
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4 text-xs text-deep-espresso/70 font-medium">
                          {order.createdAt ? new Date(order.createdAt).toLocaleDateString() : 'Just now'}
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                             <button
                               onClick={() => handleAssignClick(order)}
                               disabled={order.deliveryBoy || order.deliveryStatus !== 'None'}
                               title={order.deliveryBoy ? "Already Assigned" : "Assign Delivery"}
                               className={`p-2 rounded-lg transition-colors ${
                                 order.deliveryBoy || order.deliveryStatus !== 'None'
                                   ? "text-gray-300 cursor-not-allowed"
                                   : "text-blue-600 hover:bg-blue-50"
                               }`}
                             >
                               <LuTruck size={18} />
                             </button>
                             <button
                               onClick={() => order._id && navigate(`/admin/orders/view/${order._id}`)}
                               className="p-2 text-deep-espresso hover:bg-soft-oatmeal rounded-lg transition-colors"
                             >
                               <LuEye size={18} />
                             </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td
                      colSpan="7"
                      className="px-6 py-24 text-center"
                    >
                      <div className="flex flex-col items-center justify-center space-y-4">
                        <div className="w-20 h-20 bg-soft-oatmeal/20 rounded-full flex items-center justify-center text-warm-sand/30">
                          <LuPackage size={40} />
                        </div>
                        <div className="space-y-1">
                          <h3 className="text-xl font-display font-bold text-deep-espresso">No Orders Found</h3>
                          <p className="text-sm text-warm-sand max-w-xs mx-auto">There are currently no orders for the "{currentStatus || 'All'}" status in your database.</p>
                        </div>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <Pagination page={currentPage} pageSize={itemsPerPage} total={filteredOrders.length} onPageChange={setCurrentPage} />
        </div>
      </div>

      {/* Assignment Modal */}
      {isAssignModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-deep-espresso/40 backdrop-blur-sm">
          <div className="bg-white rounded-[32px] w-full max-w-lg shadow-2xl border border-soft-oatmeal overflow-hidden">
            <div className="p-8 border-b border-soft-oatmeal flex justify-between items-center bg-soft-oatmeal/5">
              <div>
                <h3 className="text-2xl font-display font-bold text-deep-espresso">Assign Delivery Partner</h3>
                <p className="text-xs text-warm-sand font-bold uppercase tracking-widest mt-1">Select available personnel for order assignment</p>
              </div>
              <button 
                onClick={() => setIsAssignModalOpen(false)}
                className="p-3 hover:bg-soft-oatmeal/20 rounded-full transition-all"
              >
                <LuX size={24} className="text-warm-sand" />
              </button>
            </div>

            <div className="p-8 max-h-[60vh] overflow-y-auto">
              {selectedOrder && (
                <div className="mb-8 p-6 bg-red-800/5 rounded-2xl border border-red-800/10 flex items-center gap-4">
                  <div className="w-12 h-12 bg-red-800/10 rounded-full flex items-center justify-center text-red-800">
                    <LuPackage size={24} />
                  </div>
                  <div>
                    <p className="text-[10px] font-black text-red-800 uppercase tracking-widest">Selected Order</p>
                    <p className="text-lg font-bold text-deep-espresso">{(selectedOrder.orderNumber ? `#${selectedOrder.orderNumber}` : null) || selectedOrder.orderId || `#${selectedOrder._id?.slice(-8).toUpperCase()}`}</p>
                  </div>
                </div>
              )}

              <div className="space-y-4">
                <h4 className="text-[10px] font-black text-warm-sand uppercase tracking-widest pl-1">Available Delivery Partners</h4>
                {deliveryBoys.length === 0 ? (
                  <div className="py-12 text-center border-2 border-dashed border-soft-oatmeal rounded-2xl">
                    <LuUser size={40} className="mx-auto text-soft-oatmeal mb-3" />
                    <p className="text-sm text-warm-sand font-bold">No available partners found at the moment.</p>
                  </div>
                ) : (
                  deliveryBoys.map(boy => (
                    <button
                      key={boy._id}
                      disabled={assignLoading}
                      onClick={() => assignDeliveryBoy(boy._id)}
                      className="w-full flex items-center justify-between p-5 bg-white border border-soft-oatmeal rounded-2xl hover:border-red-800 hover:shadow-lg hover:shadow-red-800/5 transition-all group"
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-soft-oatmeal/20 rounded-xl flex items-center justify-center text-warm-sand group-hover:bg-red-800/10 group-hover:text-red-800 transition-colors">
                          <LuUser size={24} />
                        </div>
                        <div className="text-left">
                          <p className="text-sm font-bold text-deep-espresso">{boy.fullName}</p>
                          <p className="text-[10px] text-warm-sand font-bold uppercase tracking-wider">{boy.vehicleType} • {boy.phone}</p>
                        </div>
                      </div>
                      <LuChevronRight size={20} className="text-soft-oatmeal group-hover:text-red-800 transition-colors group-hover:translate-x-1" />
                    </button>
                  ))
                )}
              </div>
            </div>

            <div className="p-8 bg-soft-oatmeal/5 border-t border-soft-oatmeal">
              <button 
                onClick={() => setIsAssignModalOpen(false)}
                className="w-full py-4 rounded-xl text-xs font-black uppercase tracking-widest text-warm-sand hover:text-deep-espresso transition-colors font-bold"
              >
                Close & Cancel
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Delivery OTP Verification Modal */}
      {otpModalOrder && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden border border-slate-100">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-[#189D91]">
                  Delivery Verification
                </p>
                <h3 className="text-base font-bold text-slate-900">
                  Enter OTP &bull; {otpModalOrder.displayId}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setOtpModalOrder(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60"
              >
                <LuX size={18} />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!otpInput.trim()) {
                  toast.error('Please enter the 4-digit delivery OTP');
                  return;
                }
                const ok = await submitAdminStatusChange(otpModalOrder.orderId, 'Delivered', otpInput.trim());
                if (ok) setOtpModalOrder(null);
              }}
              className="p-6 space-y-4 text-xs"
            >
              <p className="text-slate-600 leading-relaxed">
                Ask the customer for their 4-digit delivery OTP to mark this order as <strong>Delivered</strong>.
                (Order must be marked <strong>Out for Delivery</strong> first to generate the OTP.)
              </p>
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1.5">
                  Delivery OTP
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  autoFocus
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value)}
                  placeholder="Enter 4-digit OTP"
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#189D91] text-center text-lg font-extrabold tracking-[0.3em] outline-none"
                />
              </div>
              <div className="pt-1 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setOtpModalOrder(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updatingStatusId === otpModalOrder.orderId}
                  className="px-5 py-2 rounded-xl bg-[#189D91] hover:bg-[#14847a] text-white font-bold disabled:opacity-50"
                >
                  {updatingStatusId === otpModalOrder.orderId ? 'Verifying...' : 'Verify & Deliver'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </PageWrapper>
  );
};

export default OrderListPage;
