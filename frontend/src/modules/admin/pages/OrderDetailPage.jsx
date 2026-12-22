import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import PageWrapper from '../components/PageWrapper';
import { motion } from 'framer-motion';
import {
  LuArrowLeft,
  LuPackage,
  LuTruck,
  LuClock,
  LuMapPin,
  LuUser,
  LuMail,
  LuPhone,
  LuCreditCard,
  LuPrinter,
  LuChevronDown,
  LuImage,
  LuVideo,
  LuUserCog
} from 'react-icons/lu';
import { FiCheckCircle } from 'react-icons/fi';
import api from '../../../shared/utils/api';
import { toast } from 'react-hot-toast';

const initialOrders = [
  {
    _id: "1",
    user: { fullName: "Rohan Sharma" },
    seller: { shopName: "Fresh Mart" },
    totalPrice: 15499,
    status: "Pending",
    createdAt: "2024-04-14",
    orderItems: [
      { name: "Carrara Marble Tiles", quantity: 2, price: 5000, image: "https://images.unsplash.com/photo-1516455590571-18256e5bb9ff?w=400" }
    ],
    shippingAddress: { fullName: "Rohan Sharma", mobileNumber: "9999999999", pincode: "110001", city: "Delhi", fullAddress: "123 Main Street", landmark: "Near Park" },
    paymentMethod: "Online",
    isPaid: true,
    isDelivered: false,
    shippingPrice: 500
  },
  {
    _id: "2",
    user: { fullName: "Priya Patel" },
    seller: { shopName: "Daily Groceries" },
    totalPrice: 2499,
    status: "Processing",
    createdAt: "2024-04-14",
    orderItems: [
      { name: "Vitrified Tiles", quantity: 5, price: 2000, image: "https://images.unsplash.com/photo-1516455590571-18256e5bb9ff?w=400" }
    ],
    shippingAddress: { fullName: "Priya Patel", mobileNumber: "9888888888", pincode: "400001", city: "Mumbai", fullAddress: "456 Oak Avenue", landmark: "Near Station" },
    paymentMethod: "Online",
    isPaid: true,
    isDelivered: false,
    shippingPrice: 600
  }
];

const statusColors = {
  Pending: 'bg-amber-50 text-amber-700 border-amber-200',
  Processing: 'bg-blue-50 text-blue-700 border-blue-200',
  Shipped: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Delivered: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Returned: 'bg-purple-50 text-purple-700 border-purple-200',
  Cancelled: 'bg-rose-50 text-rose-700 border-rose-200'
};

const OrderDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [showOtpModal, setShowOtpModal] = useState(false);
  const [otpInput, setOtpInput] = useState('');
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const dropdownRef = useRef(null);

  const availableStatuses = ['Pending', 'Processing', 'Packed', 'Shipped', 'Out for Delivery', 'Delivered', 'Returned', 'Cancelled'];

  const fetchOrderDetail = async () => {
    try {
      setLoading(true);
      const { data } = await api.get(`/orders/${id}`);
      if (data.success) {
        setOrder(data.data);
      }
    } catch (err) {
      console.error('Failed to fetch order details:', err);
    } finally {
      setLoading(false);
    }
  };

  const submitStatusUpdate = async (newStatus, otp = '') => {
    const prevStatus = order?.status;
    setOrder(prev => ({ ...prev, status: newStatus }));
    if (otp) setVerifyingOtp(true);

    try {
      const payload = { status: newStatus };
      if (otp) payload.otp = otp;
      const { data } = await api.put(`/orders/${id}/status`, payload);
      if (data.success && data.data) {
        setOrder(prev => ({
          ...prev,
          status: data.data.status,
          deliveryStatus: data.data.deliveryStatus,
          isDelivered: data.data.isDelivered,
          deliveredAt: data.data.deliveredAt,
          isPaid: data.data.isPaid,
          paymentStatus: data.data.paymentStatus,
        }));
        toast.success(`Order status updated to ${data.data.status}`);
        return true;
      } else {
        setOrder(prev => ({ ...prev, status: prevStatus }));
        toast.error(data?.error || data?.message || 'Failed to update status');
        return false;
      }
    } catch (err) {
      setOrder(prev => ({ ...prev, status: prevStatus }));
      toast.error(err.response?.data?.error || err.response?.data?.message || 'Failed to update status');
      return false;
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handleStatusUpdate = async (newStatus) => {
    if (newStatus === 'Delivered') {
      setOtpInput('');
      setShowOtpModal(true);
      return;
    }
    await submitStatusUpdate(newStatus);
  };

  useEffect(() => {
    fetchOrderDetail();
  }, [id]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const statusColors = {
    Pending: 'bg-yellow-100 text-yellow-700 border-yellow-200',
    Received: 'bg-blue-100 text-blue-700 border-blue-200',
    Processing: 'bg-indigo-100 text-indigo-700 border-indigo-200',
    Shipped: 'bg-purple-100 text-purple-700 border-purple-200',
    "Out For Delivery": 'bg-orange-100 text-orange-700 border-orange-200',
    Delivered: 'bg-green-100 text-green-700 border-green-200',
    Cancelled: 'bg-red-100 text-red-700 border-red-200',
  };

  const deliveryStatusColors = {
    None: 'bg-gray-100 text-gray-500 border-gray-200',
    Pending: 'bg-yellow-100 text-yellow-700 border-yellow-200',
    Accepted: 'bg-blue-100 text-blue-700 border-blue-200',
    Picked: 'bg-indigo-100 text-indigo-700 border-indigo-200',
    'Out for Delivery': 'bg-orange-100 text-orange-700 border-orange-200',
    Delivered: 'bg-green-100 text-green-700 border-green-200',
    Rejected: 'bg-red-100 text-red-700 border-red-200',
  };

  const deliveryTypeLabels = {
    'in-app': 'In-App Delivery Partner',
    'seller-managed': 'Self-Managed (Seller)',
    shiprocket: 'Shiprocket'
  };

  if (loading) {
    return (
      <PageWrapper>
        <div className="flex flex-col items-center justify-center min-h-[60vh]">
          <div className="w-12 h-12 border-4 border-gray-100 border-t-red-800 rounded-full animate-spin mb-4" />
          <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Decrypting Transaction...</p>
        </div>
      </PageWrapper>
    );
  }

  if (!order) {
    return (
      <PageWrapper>
        <div className="text-center py-20">
          <p className="text-gray-400 font-bold uppercase tracking-widest">Transaction not found</p>
          <button onClick={() => navigate('/admin/orders/all')} className="mt-4 text-red-800 font-black text-xs underline uppercase italic">Return to pipeline</button>
        </div>
      </PageWrapper>
    );
  }

  const timeline = [
    { status: "Order Placed", date: new Date(order.createdAt).toLocaleString(), active: true },
    { status: "Processing", date: (order.status === 'Processing' || order.status === 'Shipped' || order.status === 'Delivered') ? 'Internal Stage' : '', active: order.status !== 'Pending' },
    { status: "Shipped", date: (order.status === 'Shipped' || order.status === 'Delivered') ? 'Logistic Stage' : '', active: order.status === 'Shipped' || order.status === 'Delivered' },
    { status: "Delivered", date: order.deliveredAt ? new Date(order.deliveredAt).toLocaleString() : '', active: order.isDelivered }
  ];

  return (
    <PageWrapper>
      <div className="w-full space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate('/admin/orders/all')}
              className="p-3 bg-white rounded-2xl border border-soft-oatmeal text-warm-sand hover:text-deep-espresso hover:shadow-md transition-all"
            >
              <LuArrowLeft size={20} />
            </button>
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-xl md:text-2xl font-bold text-deep-espresso">
                  #{order.orderNumber || order.orderId || order._id.slice(-8).toUpperCase()}
                </h1>
                <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border ${statusColors[order.status] || 'bg-gray-100 text-gray-700'}`}>
                  {order.status}
                </span>
              </div>
              <p className="text-warm-sand mt-1 text-sm">
                Placed on {new Date(order.createdAt).toLocaleDateString()}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => setDropdownOpen(!dropdownOpen)}
                className="flex items-center gap-2 bg-gradient-to-r from-purple-600 to-indigo-600 text-white px-6 py-2.5 rounded-xl font-bold hover:shadow-lg transition-all text-xs uppercase tracking-widest"
              >
                Order Status
                <LuChevronDown size={16} className={`transition-transform ${dropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {dropdownOpen && (
                <div className="absolute top-full right-0 mt-2 w-56 bg-white border border-soft-oatmeal rounded-xl shadow-lg z-50">
                  <div className="p-2">
                    {availableStatuses.map((status) => (
                      <button
                        key={status}
                        onClick={() => {
                          handleStatusUpdate(status);
                          setDropdownOpen(false);
                        }}
                        className={`w-full text-left px-4 py-3 rounded-lg font-bold text-sm uppercase tracking-wider transition-all mb-1 ${order.status === status
                            ? 'bg-purple-100 text-purple-700'
                            : 'text-deep-espresso hover:bg-soft-oatmeal/20'
                          }`}
                      >
                        {status}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center gap-2 border border-soft-oatmeal text-deep-espresso px-5 py-2.5 rounded-xl font-bold hover:bg-soft-oatmeal/20 transition-all text-sm cursor-pointer print:hidden"
            >
              <LuPrinter size={16} /> Print
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Details (2/3) */}
          <div className="lg:col-span-2 space-y-8">
            {/* Order Items */}
            <div className="bg-white rounded-2xl border border-soft-oatmeal overflow-hidden shadow-sm">
              <div className="px-6 py-4 border-b border-soft-oatmeal bg-soft-oatmeal/10 flex items-center gap-2">
                <LuPackage className="text-warm-sand" size={18} />
                <h3 className="font-bold text-deep-espresso">Ordered Items</h3>
              </div>
              <div className="divide-y divide-soft-oatmeal">
                {order.orderItems.map((item, idx) => (
                  <div key={idx} className="p-6 flex items-center gap-6 group">
                    <div className="w-20 h-20 rounded-xl overflow-hidden bg-soft-oatmeal/20 border border-soft-oatmeal relative flex-shrink-0">
                      <img src={item.image} alt={item.name} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" />
                    </div>
                    <div className="flex-grow">
                      <h4 className="font-bold text-deep-espresso">{item.name}</h4>
                      <p className="text-sm text-warm-sand">Quantity: {item.quantity}</p>
                      {item.sellerType === 'Admin' ? (
                        <span className="inline-block mt-2 px-2 py-0.5 bg-red-800/10 text-red-800 text-[8px] font-black uppercase tracking-widest rounded border border-red-800/20">
                          Mart Direct Inventory
                        </span>
                      ) : (
                        <span className="inline-block mt-2 px-2 py-0.5 bg-emerald-800/10 text-emerald-800 text-[8px] font-black uppercase tracking-widest rounded border border-emerald-800/20">
                          Seller: {item.seller?.shopName || item.seller?.fullName || order.seller?.shopName || order.seller?.fullName || 'Seller Partner'}
                        </span>
                      )}
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-deep-espresso">₹{(item.price * item.quantity).toLocaleString()}</p>
                      <p className="text-xs text-warm-sand">₹{item.price.toLocaleString()} each</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="bg-soft-oatmeal/5 p-6 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-warm-sand">Subtotal</span>
                  <span className="font-medium text-deep-espresso">₹{(order.itemsPrice || order.pricingBreakdown?.subtotal || order.totalPrice - (order.shippingPrice || 0) - (order.taxAmount || 0)).toLocaleString()}</span>
                </div>
                {(order.taxAmount > 0 || order.pricingBreakdown?.taxAmount > 0) && (
                  <>
                    {order.taxType === 'inter-state' ? (
                      <div className="flex justify-between text-sm">
                        <span className="text-warm-sand">IGST</span>
                        <span className="font-medium text-deep-espresso">₹{(order.igst || order.pricingBreakdown?.igst || 0).toLocaleString()}</span>
                      </div>
                    ) : (
                      <>
                        <div className="flex justify-between text-sm">
                          <span className="text-warm-sand">CGST</span>
                          <span className="font-medium text-deep-espresso">₹{(order.cgst || order.pricingBreakdown?.cgst || 0).toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-warm-sand">SGST</span>
                          <span className="font-medium text-deep-espresso">₹{(order.sgst || order.pricingBreakdown?.sgst || 0).toLocaleString()}</span>
                        </div>
                      </>
                    )}
                  </>
                )}
                {(order.taxAmount > 0 || order.pricingBreakdown?.taxAmount > 0) && (
                  <div className="flex justify-between text-sm">
                    <span className="text-warm-sand">Total GST</span>
                    <span className="font-medium text-deep-espresso">₹{(order.taxAmount || order.pricingBreakdown?.taxAmount || 0).toLocaleString()}</span>
                  </div>
                )}
                {(order.discountAmount > 0 || order.pricingBreakdown?.discountAmount > 0) && (
                  <div className="flex justify-between text-sm">
                    <span className="text-warm-sand">Discount</span>
                    <span className="font-medium text-green-600">-₹{(order.discountAmount || order.pricingBreakdown?.discountAmount || 0).toLocaleString()}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm">
                  <span className="text-warm-sand">Shipping</span>
                  <span className="font-medium text-deep-espresso">₹{(order.shippingPrice || 0).toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-lg pt-2 border-t border-soft-oatmeal">
                  <span className="font-bold text-deep-espresso">Total Amount</span>
                  <span className="font-black text-red-800">₹{order.totalPrice.toLocaleString()}</span>
                </div>
              </div>
            </div>

            {/* Payment & Shipping */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="bg-white p-6 rounded-2xl border border-soft-oatmeal shadow-sm space-y-4">
                <div className="flex items-center gap-2 text-deep-espresso border-b border-soft-oatmeal pb-3">
                  <LuCreditCard className="text-warm-sand" size={18} />
                  <h3 className="font-bold">Payment Method</h3>
                </div>
                <p className="text-sm text-deep-espresso font-bold uppercase tracking-wider">
                  {order.paymentMethod} Payment
                </p>
                <div className="flex items-center gap-2">
                  {order.paymentStatus === 'refunded' || order.status === 'Returned' || order.refundStatus === 'Refunded to Wallet' ? (
                    <>
                      <div className="w-2 h-2 rounded-full bg-purple-500"></div>
                      <span className="text-xs font-bold text-purple-700 uppercase tracking-widest">
                        Refunded to Wallet (₹{(order.refundAmount || order.totalPrice).toLocaleString()})
                      </span>
                    </>
                  ) : order.isPaid ? (
                    <>
                      <div className="w-2 h-2 rounded-full bg-green-500"></div>
                      <span className="text-xs font-bold text-green-600 uppercase tracking-widest">Paid</span>
                    </>
                  ) : (
                    <>
                      <div className="w-2 h-2 rounded-full bg-amber-500"></div>
                      <span className="text-xs font-bold text-amber-600 uppercase tracking-widest">Pending</span>
                    </>
                  )}
                </div>
              </div>

              <div className="bg-white p-6 rounded-2xl border border-soft-oatmeal shadow-sm space-y-4">
                <div className="flex items-center gap-2 text-deep-espresso border-b border-soft-oatmeal pb-3">
                  <LuMapPin className="text-warm-sand" size={18} />
                  <h3 className="font-bold">Shipping Address</h3>
                </div>
                <p className="text-sm text-deep-espresso leading-relaxed italic uppercase font-medium">
                  {order.shippingAddress ? (
                    <>
                      {order.shippingAddress.fullAddress}, {order.shippingAddress.landmark && `${order.shippingAddress.landmark}, `}
                      {order.shippingAddress.city} - {order.shippingAddress.pincode}
                    </>
                  ) : 'N/A'}
                </p>
              </div>
            </div>

            {/* Delivery Proof */}
            {(order.pickupProofImages?.length > 0 || order.pickupProofVideo || order.deliveryProofImages?.length > 0) && (
              <div className="bg-white rounded-2xl border border-soft-oatmeal overflow-hidden shadow-sm">
                <div className="px-6 py-4 border-b border-soft-oatmeal bg-soft-oatmeal/10 flex items-center gap-2">
                  <LuImage className="text-warm-sand" size={18} />
                  <h3 className="font-bold text-deep-espresso">Delivery Proof</h3>
                  {order.deliveryType === 'seller-managed' && (
                    <span className="ml-1 px-2 py-0.5 bg-purple-100 text-purple-700 text-[9px] font-black uppercase tracking-widest rounded border border-purple-200">
                      Uploaded by Seller
                    </span>
                  )}
                </div>
                <div className="p-6 space-y-6">
                  {order.pickupProofImages?.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-bold text-warm-sand uppercase tracking-wider">Pickup Proof Images</p>
                      <div className="flex flex-wrap gap-3">
                        {order.pickupProofImages.map((img, idx) => (
                          <a key={idx} href={img} target="_blank" rel="noopener noreferrer" className="block w-24 h-24 rounded-xl overflow-hidden border border-soft-oatmeal hover:opacity-80 transition-opacity">
                            <img src={img} alt={`Pickup proof ${idx + 1}`} className="w-full h-full object-cover" />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}

                  {order.pickupProofVideo && (
                    <div className="space-y-2">
                      <p className="text-xs font-bold text-warm-sand uppercase tracking-wider flex items-center gap-1.5">
                        <LuVideo size={14} /> Pickup Proof Video
                      </p>
                      <video src={order.pickupProofVideo} controls className="w-full max-w-md rounded-xl border border-soft-oatmeal" />
                    </div>
                  )}

                  {order.deliveryProofImages?.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-bold text-warm-sand uppercase tracking-wider">Delivery Proof Images</p>
                      <div className="flex flex-wrap gap-3">
                        {order.deliveryProofImages.map((img, idx) => (
                          <a key={idx} href={img} target="_blank" rel="noopener noreferrer" className="block w-24 h-24 rounded-xl overflow-hidden border border-soft-oatmeal hover:opacity-80 transition-opacity">
                            <img src={img} alt={`Delivery proof ${idx + 1}`} className="w-full h-full object-cover" />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Sidebar (1/3) */}
          <div className="space-y-8">
            {/* Customer Information */}
            <div className="bg-white p-6 rounded-2xl border border-soft-oatmeal shadow-sm space-y-6">
              <div className="flex items-center gap-2 text-deep-espresso">
                <LuUser className="text-warm-sand" size={18} />
                <h3 className="font-bold">Customer Info</h3>
              </div>
              <div className="space-y-4">
                <div className="flex items-center gap-3 p-3 bg-soft-oatmeal/10 rounded-xl">
                  <div className="w-10 h-10 rounded-full bg-deep-espresso flex items-center justify-center text-white font-black">
                    {(order.user?.fullName || "G").charAt(0)}
                  </div>
                  <div>
                    <p className="font-bold text-deep-espresso text-sm">{order.user?.fullName || "Guest User"}</p>
                    <p className="text-[10px] text-warm-sand uppercase font-bold tracking-widest">Account Holder</p>
                  </div>
                </div>
                <div className="space-y-3 px-1">
                  <div className="flex items-center gap-3 text-xs text-deep-espresso font-medium">
                    <LuMail size={16} className="text-warm-sand" />
                    <span>{order.user?.email || "N/A"}</span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-deep-espresso font-medium">
                    <LuPhone size={16} className="text-warm-sand" />
                    <span>{order.shippingAddress?.mobileNumber || "N/A"}</span>
                  </div>
                </div>
              </div>
            </div>
              {/* Merchant / Seller info */}
              {order.seller && (
                <div className="bg-white p-6 rounded-2xl border border-soft-oatmeal shadow-sm space-y-4">
                  <div className="flex items-center justify-between border-b border-soft-oatmeal pb-3">
                    <div className="flex items-center gap-2 text-deep-espresso">
                      <LuPackage className="text-warm-sand" size={18} />
                      <h3 className="font-bold">Seller Information</h3>
                    </div>
                    {order.sellerType === 'Admin' ? (
                      <span className="px-2.5 py-0.5 bg-red-800/10 text-red-800 text-[9px] font-black uppercase tracking-widest rounded-full border border-red-800/20">
                        Mart Direct
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 bg-emerald-500/10 text-emerald-700 text-[9px] font-black uppercase tracking-widest rounded-full border border-emerald-500/20">
                        {order.seller.isVerified ? 'Verified Seller' : 'Registered Seller'}
                      </span>
                    )}
                  </div>
                  
                  <div className="space-y-3">
                    <div>
                      <p className="text-xs text-warm-sand font-bold uppercase tracking-wider">Shop Name</p>
                      <p className="text-base font-bold text-deep-espresso">
                        {order.sellerType === 'Admin' ? 'Riddha Mart Official' : (order.seller.shopName || order.seller.fullName || "Official Store")}
                      </p>
                    </div>

                    {order.seller.fullName && order.seller.shopName && order.seller.fullName !== order.seller.shopName && (
                      <div>
                        <p className="text-xs text-warm-sand font-bold uppercase tracking-wider">Owner / Contact Person</p>
                        <p className="text-sm font-semibold text-deep-espresso">{order.seller.fullName}</p>
                      </div>
                    )}

                    <div className="pt-2 border-t border-soft-oatmeal/60 space-y-2">
                      {order.seller.email && (
                        <div className="flex items-center gap-2 text-xs text-deep-espresso">
                          <LuMail size={14} className="text-warm-sand shrink-0" />
                          <span className="truncate">{order.seller.email}</span>
                        </div>
                      )}
                      {order.seller.phone && (
                        <div className="flex items-center gap-2 text-xs text-deep-espresso">
                          <LuPhone size={14} className="text-warm-sand shrink-0" />
                          <span>{order.seller.phone}</span>
                        </div>
                      )}
                      {(order.seller.shopAddress || order.seller.location?.address) && (
                        <div className="flex items-start gap-2 text-xs text-deep-espresso">
                          <LuMapPin size={14} className="text-warm-sand shrink-0 mt-0.5" />
                          <span className="text-[11px] leading-relaxed text-warm-sand">
                            {order.seller.shopAddress || order.seller.location?.address}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

            {/* Delivery Details */}
            <div className="bg-white p-6 rounded-2xl border border-soft-oatmeal shadow-sm space-y-4">
              <div className="flex items-center gap-2 text-deep-espresso border-b border-soft-oatmeal pb-3">
                <LuTruck className="text-warm-sand" size={18} />
                <h3 className="font-bold">Delivery Details</h3>
              </div>
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-warm-sand">Delivery Type:</span>
                  <span className="font-bold text-deep-espresso">{deliveryTypeLabels[order.deliveryType] || 'Not Set'}</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-warm-sand">Delivery Status:</span>
                  <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider border ${deliveryStatusColors[order.deliveryStatus] || 'bg-gray-100 text-gray-500 border-gray-200'}`}>
                    {order.deliveryStatus || 'None'}
                  </span>
                </div>

                {order.deliveryTimeline?.expectedDeliveryTime && (
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-warm-sand">Estimated Delivery:</span>
                    <span className="font-bold text-deep-espresso">
                      {new Date(order.deliveryTimeline.expectedDeliveryTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                )}

                {order.deliveryType === 'in-app' && order.deliveryBoy && (
                  <div className="flex items-center gap-3 p-3 bg-soft-oatmeal/10 rounded-xl mt-2">
                    <div className="w-9 h-9 rounded-full bg-[var(--color-primary)] flex items-center justify-center text-white font-black shrink-0">
                      {(order.deliveryBoy.fullName || "D").charAt(0)}
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-deep-espresso text-sm truncate">{order.deliveryBoy.fullName}</p>
                      <p className="text-[10px] text-warm-sand font-medium truncate">
                        {order.deliveryBoy.phone || 'N/A'}{order.deliveryBoy.vehicleType && ` · ${order.deliveryBoy.vehicleType}`}{order.deliveryBoy.vehicleNumber && ` (${order.deliveryBoy.vehicleNumber})`}
                      </p>
                    </div>
                  </div>
                )}

                {order.deliveryType === 'seller-managed' && (
                  order.assignedStaff ? (
                    <div className="flex items-center gap-3 p-3 bg-soft-oatmeal/10 rounded-xl mt-2">
                      <div className="w-9 h-9 rounded-full bg-purple-600 flex items-center justify-center text-white font-black shrink-0">
                        <LuUserCog size={16} />
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-deep-espresso text-sm truncate">{order.assignedStaff.name}</p>
                        <p className="text-[10px] text-warm-sand font-medium truncate">
                          {order.assignedStaff.phone || 'N/A'}{order.assignedStaff.vehicleNumber && ` · ${order.assignedStaff.vehicleNumber}`}
                        </p>
                        <p className="text-[9px] text-purple-600 font-bold uppercase tracking-widest mt-0.5">Seller's Staff</p>
                      </div>
                    </div>
                  ) : (
                    <p className="text-[10px] text-warm-sand italic">Seller is managing this delivery directly — no staff member on file.</p>
                  )
                )}

                {order.deliveryType !== 'seller-managed' && !order.deliveryBoy && (
                  <p className="text-[10px] text-warm-sand italic">No delivery partner assigned yet.</p>
                )}
              </div>
            </div>

            {/* Seller Invoice (Bill A) Card */}
            <div className="bg-white p-6 rounded-2xl border border-soft-oatmeal shadow-sm space-y-4">
              <div className="flex items-center gap-2 text-deep-espresso border-b border-soft-oatmeal pb-3">
                <LuPrinter className="text-warm-sand" size={18} />
                <h3 className="font-bold">Seller Invoice (Bill A)</h3>
              </div>
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-warm-sand">Sharing Status:</span>
                  <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                    order.sellerInvoiceShared 
                      ? 'bg-green-100 text-green-700 border border-green-200' 
                      : 'bg-yellow-100 text-yellow-700 border border-yellow-200'
                  }`}>
                    {order.sellerInvoiceShared ? 'Received ✓' : 'Pending'}
                  </span>
                </div>
                {order.sellerInvoiceSharedAt && (
                  <p className="text-[10px] text-warm-sand">
                    Received: {new Date(order.sellerInvoiceSharedAt).toLocaleString()}
                  </p>
                )}
                
                {order.sellerInvoiceShared ? (
                  <button
                    onClick={async () => {
                      try {
                        const authData = JSON.parse(localStorage.getItem('riddha_admin') || localStorage.getItem('riddha_user') || '{}');
                        const token = authData?.token || authData?.user?.token || '';
                        const API_BASE = import.meta.env.VITE_API_URL || `http://${window.location.hostname}:5000/api`;
                        const downloadUrl = `${API_BASE}/invoices/orders/${order._id}/invoice/seller`;
                        
                        const response = await fetch(downloadUrl, {
                          method: 'GET',
                          headers: {
                            'Authorization': `Bearer ${token}`,
                          },
                        });

                        if (!response.ok) {
                          throw new Error('Failed to download invoice');
                        }

                        const blob = await response.blob();
                        const blobUrl = window.URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
                        const a = document.createElement('a');
                        a.href = blobUrl;
                        const invNum = order.sellerInvoiceNumber ? order.sellerInvoiceNumber.replace(/\//g, '-') : order._id;
                        a.download = `Seller_Invoice_${invNum}.pdf`;
                        document.body.appendChild(a);
                        a.click();
                        document.body.removeChild(a);
                        window.URL.revokeObjectURL(blobUrl);
                      } catch (err) {
                        console.error('Failed to download seller invoice:', err);
                      }
                    }}
                    className="w-full py-2.5 bg-[#189D91] text-white rounded-xl font-bold text-xs uppercase tracking-wider hover:bg-[#137A71] transition-all flex items-center justify-center gap-2"
                  >
                    <LuPrinter size={14} /> Download Bill A
                  </button>
                ) : (
                  <p className="text-[10px] text-warm-sand italic text-center py-2">
                    Waiting for seller to generate and share invoice.
                  </p>
                )}
              </div>
            </div>

            {/* Customer Invoice (Bill C) Card */}
            <div className="bg-white p-6 rounded-2xl border border-soft-oatmeal shadow-sm space-y-4">
              <div className="flex items-center gap-2 text-deep-espresso border-b border-soft-oatmeal pb-3">
                <LuPrinter className="text-warm-sand" size={18} />
                <h3 className="font-bold">Customer Invoice (Bill C)</h3>
              </div>
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-warm-sand">Email Delivery:</span>
                  <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                    order.customerInvoiceSentStatus === 'sent' 
                      ? 'bg-green-100 text-green-700 border border-green-200' 
                      : order.customerInvoiceSentStatus === 'failed'
                      ? 'bg-red-100 text-red-700 border border-red-200'
                      : 'bg-yellow-100 text-yellow-700 border border-yellow-200'
                  }`}>
                    {order.customerInvoiceSentStatus || 'pending'}
                  </span>
                </div>
                {order.customerInvoiceSentAt && (
                  <p className="text-[10px] text-warm-sand">
                    Sent at: {new Date(order.customerInvoiceSentAt).toLocaleString()}
                  </p>
                )}
                
                <button
                  onClick={async () => {
                    try {
                      const authData = JSON.parse(localStorage.getItem('riddha_admin') || localStorage.getItem('riddha_user') || '{}');
                      const token = authData?.token || authData?.user?.token || '';
                      const API_BASE = import.meta.env.VITE_API_URL || `http://${window.location.hostname}:5000/api`;
                      const downloadUrl = `${API_BASE}/invoices/orders/${order._id}/invoice/customer`;
                      
                      const response = await fetch(downloadUrl, {
                        method: 'GET',
                        headers: {
                          'Authorization': `Bearer ${token}`,
                        },
                      });

                      if (!response.ok) {
                        throw new Error('Failed to download invoice');
                      }

                      const blob = await response.blob();
                      const blobUrl = window.URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
                      const a = document.createElement('a');
                      a.href = blobUrl;
                      const invNum = order.marketplaceInvoiceNumber ? order.marketplaceInvoiceNumber.replace(/\//g, '-') : order._id;
                      a.download = `Customer_Invoice_${invNum}.pdf`;
                      document.body.appendChild(a);
                      a.click();
                      document.body.removeChild(a);
                      window.URL.revokeObjectURL(blobUrl);
                    } catch (err) {
                      console.error('Failed to download customer invoice:', err);
                    }
                  }}
                  className="w-full py-2.5 bg-red-800 text-white rounded-xl font-bold text-xs uppercase tracking-wider hover:bg-red-900 transition-all flex items-center justify-center gap-2"
                >
                  <LuPrinter size={14} /> Download Bill C
                </button>
              </div>
            </div>

            {/* Order Timeline */}
            <div className="bg-white p-6 rounded-2xl border border-soft-oatmeal shadow-sm space-y-6">
              <div className="flex items-center gap-2 text-deep-espresso">
                <LuClock className="text-warm-sand" size={18} />
                <h3 className="font-bold">Order Timeline</h3>
              </div>
              <div className="relative space-y-8 before:absolute before:inset-0 before:left-3.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-soft-oatmeal">
                {timeline.map((step, idx) => (
                  <div key={idx} className="relative pl-10">
                    <div className={`absolute left-0 top-1 w-7 h-7 rounded-full border-4 border-white flex items-center justify-center z-10 ${step.active ? 'bg-red-800 text-white shadow-lg shadow-red-800/20' : 'bg-soft-oatmeal text-warm-sand'}`}>
                      {step.active && idx === timeline.filter(t => t.active).length - 1 ? (
                        <div className="w-1.5 h-1.5 bg-white rounded-full animate-ping"></div>
                      ) : (
                        <FiCheckCircle size={12} />
                      )}
                    </div>
                    <div>
                      <p className={`text-sm font-bold ${step.active ? 'text-deep-espresso' : 'text-warm-sand'}`}>{step.status}</p>
                      {step.date && <p className="text-[10px] text-warm-sand font-medium mt-0.5">{step.date}</p>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Delivery OTP Verification Modal */}
      {showOtpModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden border border-slate-100">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-[#189D91]">
                  Delivery Verification
                </p>
                <h3 className="text-base font-bold text-slate-900">
                  Enter Delivery OTP
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowOtpModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60"
              >
                ✕
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!otpInput.trim()) {
                  toast.error('Please enter the 4-digit delivery OTP');
                  return;
                }
                const ok = await submitStatusUpdate('Delivered', otpInput.trim());
                if (ok) setShowOtpModal(false);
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
                  onClick={() => setShowOtpModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={verifyingOtp}
                  className="px-5 py-2 rounded-xl bg-[#189D91] hover:bg-[#14847a] text-white font-bold disabled:opacity-50"
                >
                  {verifyingOtp ? 'Verifying...' : 'Verify & Deliver'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </PageWrapper>
  );
};

export default OrderDetailPage;
