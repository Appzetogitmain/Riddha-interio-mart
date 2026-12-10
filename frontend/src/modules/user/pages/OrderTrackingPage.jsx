import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiMapPin, FiTruck, FiClock, FiCheckCircle, FiAlertTriangle, FiPhoneCall,
  FiMessageSquare, FiShield, FiStar, FiCamera, FiRefreshCw, FiArrowLeft,
  FiFileText, FiUser, FiInfo, FiChevronRight, FiNavigation, FiPackage, FiCheck
} from 'react-icons/fi';
import { LuSparkles, LuBrain, LuNavigation, LuBoxes, LuCheckCheck } from 'react-icons/lu';
import { trackingService } from '../services/trackingService';
import api from '../../../shared/utils/api';
import ProfileBreadcrumb from '../components/ProfileBreadcrumb';
import toast from 'react-hot-toast';
import ProductImage from '../../../shared/components/ProductImage';

const STATUS_PIPELINE = [
  { id: 'placed', label: 'Order Placed', desc: 'Order confirmed & payment verified' },
  { id: 'processing', label: 'Processing', desc: 'Items picked from inventory & packed' },
  { id: 'ready', label: 'Ready for Pickup', desc: 'QC passed & ready for dispatch' },
  { id: 'picked-up', label: 'Picked Up', desc: 'Handed over to delivery agent' },
  { id: 'in-transit', label: 'In Transit', desc: 'On the way to destination' },
  { id: 'out-for-delivery', label: 'Out for Delivery', desc: 'Near destination address' },
  { id: 'delivered', label: 'Delivered', desc: 'Handed over with OTP verification' }
];

const OrderTrackingPage = () => {
  // Mounted under both /orders/:orderId/track and /track-order/:id — read whichever param the
  // matched route actually supplies so a real order id is never silently dropped in favor of
  // the 'demo-order-1' fallback below.
  const { orderId: orderIdParam, id: idParam } = useParams();
  const orderId = orderIdParam || idParam;
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [order, setOrder] = useState(null);
  const [activeTab, setActiveTab] = useState('timeline'); // 'timeline' | 'pod' | 'live-map'

  // Modals
  const [showIssueModal, setShowIssueModal] = useState(false);
  const [issueType, setIssueType] = useState('delivery_delayed');
  const [issueDesc, setIssueDesc] = useState('');
  const [submittingIssue, setSubmittingIssue] = useState(false);
  const [issueResult, setIssueResult] = useState(null);

  const [showRatingModal, setShowRatingModal] = useState(false);
  const [starRating, setStarRating] = useState(5);
  const [reviewText, setReviewText] = useState('');
  const [submittingRating, setSubmittingRating] = useState(false);

  // Live Location, Route Progress & Speed (Dynamic — only active once dispatched)
  const [driverLoc, setDriverLoc] = useState({ speed: 0 });
  const [routeProgress, setRouteProgress] = useState(0); // 0% (hub) to 100% (destination)

  // Bezier curve calculations for SVG viewBox 0 0 600 360
  // Start: (70, 280) -> C1: (190, 280), C2: (260, 110) -> End: (520, 80)
  const getCurvePoint = (p) => {
    const t = Math.max(0, Math.min(100, p)) / 100;
    const p0x = 70, p0y = 280;
    const p1x = 190, p1y = 280;
    const p2x = 260, p2y = 110;
    const p3x = 520, p3y = 80;

    const mt = 1 - t;
    const x = mt * mt * mt * p0x + 3 * mt * mt * t * p1x + 3 * mt * t * t * p2x + t * t * t * p3x;
    const y = mt * mt * mt * p0y + 3 * mt * mt * t * p1y + 3 * mt * t * t * p2y + t * t * t * p3y;

    return {
      x,
      y,
      leftPercent: ((x / 600) * 100).toFixed(2),
      topPercent: ((y / 360) * 100).toFixed(2)
    };
  };

  useEffect(() => {
    fetchTrackingData();
  }, [orderId]);

  // Live dynamic polling (only advances telemetry when order is actually dispatched)
  useEffect(() => {
    if (!orderId) return;

    const interval = setInterval(async () => {
      try {
        const liveRes = await trackingService.getLiveLocation(orderId).catch(() => null);
        if (liveRes?.success && liveRes.data) {
          const live = liveRes.data;
          const liveStatus = String(live.status || '').toLowerCase();
          const liveDeliveryStatus = String(live.deliveryStatus || '').toLowerCase();
          const isDelivered = liveStatus === 'delivered' || liveDeliveryStatus === 'delivered';
          const hasPartner = Boolean(live.deliveryPartner?.name);
          const isLiveMoving = hasPartner && ['shipped', 'picked', 'picked-up', 'in-transit', 'out-for-delivery', 'out for delivery'].some(
            (st) => liveStatus.includes(st) || liveDeliveryStatus.includes(st)
          );

          if (hasPartner || live.status || live.deliveryStatus) {
            setOrder(prev => prev ? {
              ...prev,
              deliveryPartnerDetails: hasPartner ? live.deliveryPartner : prev.deliveryPartnerDetails,
              status: live.status || prev.status,
              deliveryStatus: live.deliveryStatus || prev.deliveryStatus
            } : prev);
          }

          if (isDelivered) {
            setRouteProgress(100);
            setDriverLoc({ speed: 0 });
          } else if (isLiveMoving) {
            const nextSpeed = typeof live.speed === 'number' ? live.speed : 28;
            setDriverLoc({ speed: nextSpeed });
            setRouteProgress(prev => {
              if (prev >= 94) return prev;
              return +(Math.max(15, prev) + 0.4).toFixed(2);
            });
          } else {
            // Order not dispatched yet — keep parked at hub
            setRouteProgress(0);
            setDriverLoc({ speed: 0 });
          }
        }
      } catch (err) {
        console.error('Live telemetry poll error:', err);
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [orderId]);

  const fetchTrackingData = async () => {
    try {
      setLoading(true);
      const targetId = orderId || 'demo-order-1';
      const res = await trackingService.getOrderTracking(targetId).catch(() => null);

      if (res && res.success && res.data) {
        setOrder(res.data);
        const s = String(res.data.status || '').toLowerCase();
        const ds = String(res.data.deliveryStatus || '').toLowerCase();
        const hasPartner = Boolean(res.data.deliveryPartnerDetails?.name);
        if (s === 'delivered' || ds === 'delivered') {
          setRouteProgress(100);
          setDriverLoc({ speed: 0 });
        } else if (hasPartner && (ds === 'out for delivery' || s === 'out-for-delivery')) {
          setRouteProgress(prev => (prev < 62 ? 62 : prev));
          setDriverLoc({ speed: 28 });
        } else if (hasPartner && (s === 'shipped' || ds === 'picked' || ds === 'in-transit' || s === 'in-transit')) {
          setRouteProgress(prev => (prev < 35 ? 35 : prev));
          setDriverLoc({ speed: 26 });
        } else {
          // Order is still Pending / Processing / Packed or no partner assigned — keep at hub (0%)
          setRouteProgress(0);
          setDriverLoc({ speed: 0 });
        }
      } else {
        // Fallback demo order object if backend has no orders yet
        setOrder({
          _id: targetId,
          orderNumber: 'ORD-2026-8912',
          status: 'out-for-delivery',
          totalPrice: 48950,
          shippingAddress: {
            fullName: 'Ankit Ahirwar',
            fullAddress: 'Suite 402, Indiranagar 100ft Road, Bengaluru, KA - 560038',
            mobileNumber: '+91 98765 43210'
          },
          orderItems: [
            { name: 'Modern L-Shaped Sectional Sofa Set', quantity: 1, price: 34990, image: 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=300&q=80' },
            { name: 'Warm LED Architectural Floor Lamp', quantity: 2, price: 6980, image: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=300&q=80' }
          ],
          deliveryPartnerDetails: {
            name: 'Rajesh Meena',
            phone: '+91 98292 44102',
            vehicle: 'delivery-van',
            vehicleNo: 'RJ-14-GC-5892',
            rating: 4.9,
            photo: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80'
          },
          proofOfDelivery: {
            otp: '4892'
          },
          aiPredictions: {
            estimatedDeliveryTime: '04:45 PM',
            confidenceLevel: 'high',
            factors: ['Optimal route selected', 'Clear traffic flow', 'Top rated driver'],
            message: 'Your interior furniture items are on track and expected to arrive in 18 minutes.'
          },
          statusHistory: [
            { status: 'placed', timestamp: new Date(Date.now() - 4 * 3600000).toISOString(), notes: 'Order confirmed' },
            { status: 'processing', timestamp: new Date(Date.now() - 3 * 3600000).toISOString(), notes: 'Items packed at central hub' },
            { status: 'picked-up', timestamp: new Date(Date.now() - 1 * 3600000).toISOString(), notes: 'Picked up by delivery partner' },
            { status: 'out-for-delivery', timestamp: new Date(Date.now() - 15 * 60000).toISOString(), notes: 'Out for final delivery' }
          ]
        });
        setRouteProgress(62);
      }
    } catch (e) {
      toast.error('Failed to load tracking details.');
    } finally {
      setLoading(false);
    }
  };

  const handleReportIssue = async (e) => {
    e.preventDefault();
    if (!order) return;
    setSubmittingIssue(true);
    try {
      const res = await trackingService.reportIssue(order._id, {
        issueType,
        description: issueDesc
      });

      if (res.success && res.data) {
        setIssueResult(res.data.aiAnalysis || res.data.issue?.aiAnalysis);
        toast.success('Issue reported! AI resolution plan generated.');
        fetchTrackingData();
      }
    } catch (e) {
      toast.error('Failed to report issue.');
    } finally {
      setSubmittingIssue(false);
    }
  };

  const handleSubmitRating = async (e) => {
    e.preventDefault();
    if (!order) return;
    setSubmittingRating(true);
    try {
      const res = await trackingService.rateDelivery(order._id, {
        rating: starRating,
        review: reviewText
      });
      if (res.success) {
        toast.success('Thank you for rating your delivery!');
        setShowRatingModal(false);
        fetchTrackingData();
      }
    } catch (e) {
      toast.error('Failed to submit rating.');
    } finally {
      setSubmittingRating(false);
    }
  };

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/orders');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center px-4 relative">
        <button
          type="button"
          onClick={handleBack}
          className="absolute top-6 left-4 sm:left-8 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-200 shadow-xs text-xs sm:text-sm font-bold transition-all active:scale-95"
        >
          <FiArrowLeft className="w-4 h-4 text-[#189D91]" />
          <span>Back</span>
        </button>
        <div className="text-center space-y-3">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-amber-600 mx-auto"></div>
          <p className="text-slate-500 text-sm font-semibold">Loading Live Order Tracking...</p>
        </div>
      </div>
    );
  }

  const currentStatus = order?.status?.toLowerCase() || 'processing';
  const deliveryStatusLower = String(order?.deliveryStatus || '').toLowerCase();

  const resolvePipelineIdx = (raw) => {
    if (!raw) return -1;
    if (raw.includes('delivered')) return 6;
    if (raw.includes('out for delivery') || raw.includes('out-for-delivery')) return 5;
    if (raw.includes('shipped') || raw.includes('shipping') || raw.includes('in transit') || raw.includes('in-transit') || raw.includes('dispatched')) return 4;
    if (raw.includes('picked')) return 3;
    if (raw.includes('packed') || raw.includes('ready') || raw.includes('accepted') || raw.includes('assigned')) return 2;
    if (raw.includes('processing') || raw.includes('confirmed')) return 1;
    if (raw.includes('pending') || raw.includes('placed')) return 0;
    return -1;
  };

  const currentPipelineIdx = Math.max(0, resolvePipelineIdx(currentStatus), resolvePipelineIdx(deliveryStatusLower));
  const partner = order?.deliveryPartnerDetails?.name ? order.deliveryPartnerDetails : null;
  const aiPred = order?.aiPredictions?.estimatedDeliveryTime ? order.aiPredictions : {};
  const otpCode = order?.deliveryOtp || null;
  const fallbackEta = order?.deliveryTimeline?.expectedDeliveryTime
    ? new Date(order.deliveryTimeline.expectedDeliveryTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : null;

  // Real seller-to-shipping-address distance (haversine); null when coordinates are missing
  const realTotalDistanceKm = (() => {
    const seller = order?.sellerCoordinates;
    const shipping = order?.shippingCoordinates;
    if (!seller?.latitude || !shipping?.latitude) return null;
    const R = 6371;
    const dLat = ((shipping.latitude - seller.latitude) * Math.PI) / 180;
    const dLng = ((shipping.longitude - seller.longitude) * Math.PI) / 180;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos((seller.latitude * Math.PI) / 180) * Math.cos((shipping.latitude * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
    const dist = Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 100) / 100;
    return dist > 0 ? dist : null;
  })();

  const isDelivered = currentStatus === 'delivered' || deliveryStatusLower === 'delivered';
  const isDispatched = !isDelivered && Boolean(partner) && ['shipped', 'picked', 'picked-up', 'in-transit', 'out-for-delivery', 'out for delivery'].some(
    (st) => currentStatus.includes(st) || deliveryStatusLower.includes(st)
  );
  const effectiveProgress = isDelivered ? 100 : isDispatched ? routeProgress : 0;
  const totalDistanceKm = realTotalDistanceKm;
  const remainingDistanceKm = isDelivered
    ? '0.00'
    : totalDistanceKm !== null
      ? Math.max(0.05, totalDistanceKm * (1 - effectiveProgress / 100)).toFixed(2)
      : null;
  const displaySpeed = isDispatched ? driverLoc.speed : 0;
  const dynamicEstMinutes = isDelivered
    ? 0
    : isDispatched && remainingDistanceKm !== null
      ? Math.max(1, Math.round((Number(remainingDistanceKm) / (displaySpeed || 30)) * 60))
      : null;
  const truckPos = getCurvePoint(effectiveProgress);

  return (
    <div className="min-h-screen bg-[#F4F6F9] py-5 pb-24 sm:py-6 md:pb-10 px-4 sm:px-6 lg:px-8">
      <div className="w-full space-y-4 sm:space-y-5">
        <ProfileBreadcrumb
          currentLabel="Order Tracking"
          defaultParent={
            orderId
              ? [
                  { label: 'Profile', path: '/profile' },
                  { label: 'My Orders', path: '/orders' },
                ]
              : { label: 'Profile', path: '/profile' }
          }
        />

        {/* Compact Hero Header Bar */}
        <div className="bg-gradient-to-r from-[#0d2824] via-[#09413b] to-[#125950] rounded-2xl px-4 py-3.5 sm:px-6 text-white shadow-md flex flex-col md:flex-row items-start md:items-center justify-between gap-3 border border-teal-900/40">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-lg sm:text-xl font-sans font-extrabold text-white tracking-tight">
                Order #{order?.orderNumber || 'ORD-2026-8912'}
              </h1>
              <span className="bg-[#189D91] text-white text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full">
                {currentStatus}
              </span>
            </div>
            <p className="text-teal-100/80 text-xs truncate">
              Live GPS tracking, delivery OTP &amp; issue resolution
            </p>
          </div>

          {/* Compact Delivery OTP & Report Issue */}
          <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto justify-between md:justify-end shrink-0">
            <div className="flex items-center gap-2 bg-white/10 border border-white/20 px-3 py-1.5 rounded-xl">
              <span className="text-[10px] text-teal-200 font-bold uppercase tracking-wider">OTP:</span>
              <span className="text-base font-extrabold text-[#FFC93C] tracking-widest font-mono">
                {otpCode || '— — — —'}
              </span>
            </div>
            <button
              onClick={() => setShowIssueModal(true)}
              className="px-3.5 py-1.5 bg-white/15 hover:bg-red-500/80 text-white border border-white/25 rounded-xl text-xs font-bold transition-all cursor-pointer"
            >
              Report Issue
            </button>
          </div>
        </div>

        {/* Back Navigation Bar */}
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-800 border border-slate-200/80 shadow-xs text-xs font-bold transition-all active:scale-95 cursor-pointer"
          >
            <FiArrowLeft className="w-4 h-4 text-[#189D91]" />
            <span>Back</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/orders')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-teal-50 text-[#189D91] border border-teal-200/80 shadow-xs text-xs font-bold transition-all active:scale-95 cursor-pointer"
            >
              <FiPackage className="w-3.5 h-3.5" />
              <span>My Orders</span>
            </button>
          </div>
        </div>

        {/* MAIN 2-COLUMN WORKSPACE */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">

          {/* Left 8 Cols: Ordered Product, ETA, Tabs & Active Tracker */}
          <div className="lg:col-span-8 space-y-5">

            {/* Ordered Product Card */}
            {order && (
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs divide-y divide-slate-100">
                {(order.orderItems || []).map((item, idx) => {
                  const productId = item.product?._id || (typeof item.product === 'string' ? item.product : null) || item.productId;
                  const sellerName = order.seller?.shopName || order.seller?.fullName || 'Riddha Interior Mart';
                  return (
                    <div
                      key={idx}
                      onClick={() => productId && navigate(`/product/${productId}`)}
                      className={`p-4 sm:p-5 flex items-start justify-between gap-4 ${
                        productId ? 'cursor-pointer hover:bg-slate-50/70 transition-colors group' : ''
                      }`}
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <h3 className="text-sm sm:text-base font-bold text-slate-900 group-hover:text-[#189D91] transition-colors">
                          {item.name}
                        </h3>
                        <p className="text-xs text-slate-500">
                          Qty: {item.quantity} &middot; ₹{(item.price || 0).toLocaleString('en-IN')} each
                        </p>
                        <p className="text-xs text-slate-500">
                          Seller: <span className="font-semibold text-slate-700">{sellerName}</span>
                        </p>
                        <p className="text-base font-extrabold text-slate-900 pt-0.5">
                          ₹{((item.price || 0) * (item.quantity || 1)).toLocaleString('en-IN')}
                        </p>
                      </div>
                      <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl border border-slate-100 bg-white overflow-hidden shrink-0 flex items-center justify-center p-1">
                        <ProductImage src={item.image || item.product?.images?.[0]} alt={item.name} className="w-full h-full object-contain" />
                      </div>
                    </div>
                  );
                })}

                {/* Compact Status Summary & Quick Actions */}
                <div className="px-4 sm:px-5 py-3.5 bg-slate-50/50 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                        <span className="w-4 h-4 rounded-full bg-[#189D91] text-white flex items-center justify-center text-[9px] shrink-0">✓</span>
                        <span>
                          Order Confirmed, {new Date(order.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                        <span className={`w-4 h-4 rounded-full text-white flex items-center justify-center text-[9px] shrink-0 ${
                          order.status === 'Cancelled' ? 'bg-rose-500' : 'bg-[#189D91]'
                        }`}>
                          {order.status === 'Cancelled' ? '✕' : '✓'}
                        </span>
                        <span>
                          {order.status || 'Confirmed'}, {new Date(order.deliveredAt || order.updatedAt || order.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 text-xs font-bold">
                      <button
                        type="button"
                        onClick={() => setActiveTab('timeline')}
                        className="text-[#189D91] hover:underline cursor-pointer inline-flex items-center gap-1"
                      >
                        <span>See All Updates</span>
                        <span>&rsaquo;</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('/contact')}
                        className="text-slate-600 hover:text-[#189D91] cursor-pointer inline-flex items-center gap-1"
                      >
                        <FiMessageSquare size={12} />
                        <span>Chat with us</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* AI Delivery ETA Card */}
            {(aiPred.estimatedDeliveryTime || fallbackEta) ? (
              <div className="bg-gradient-to-r from-[#189D91] to-[#125950] rounded-2xl p-4 sm:px-5 sm:py-4 text-white shadow-md flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div className="flex items-center space-x-3.5">
                  <div className="p-2.5 bg-white/15 text-white rounded-xl shrink-0">
                    <FiClock className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center space-x-2">
                      <span className="text-[10px] font-black uppercase tracking-wider bg-white/15 px-2 py-0.5 rounded-full">
                        AI Arrival Prediction
                      </span>
                      <span className="text-[10px] font-bold bg-white text-[#125950] px-2 py-0.5 rounded-full uppercase">
                        Confidence: {aiPred.confidenceLevel || 'high'}
                      </span>
                    </div>
                    <p className="text-sm sm:text-base font-sans font-extrabold text-white mt-1">
                      Expected Arrival: {aiPred.estimatedDeliveryTime || fallbackEta}
                    </p>
                    <p className="text-xs font-medium text-teal-50 max-w-2xl">
                      {aiPred.message || 'Your interior decor items are being transported safely along an optimized route.'}
                    </p>
                  </div>
                </div>
                <button
                  onClick={fetchTrackingData}
                  className="px-3.5 py-2 bg-white hover:bg-teal-50 text-[#125950] font-bold text-xs rounded-xl shadow-xs inline-flex items-center gap-2 shrink-0 self-start md:self-auto cursor-pointer"
                >
                  <FiRefreshCw size={13} /> Refresh Live Status
                </button>
              </div>
            ) : (
              <div className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                <div className="flex items-center gap-3.5">
                  <div className="w-10 h-10 bg-[#189D91]/10 text-[#189D91] rounded-xl flex items-center justify-center shrink-0">
                    <FiClock className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-sans font-bold text-slate-900">Estimated arrival not available yet</p>
                    <p className="text-xs font-medium text-slate-500 mt-0.5">
                      We&apos;ll show a delivery time estimate here once your order is dispatched and out for delivery.
                    </p>
                  </div>
                </div>
                <button
                  onClick={fetchTrackingData}
                  className="px-3.5 py-2 bg-[#189D91]/10 hover:bg-[#189D91]/20 text-[#189D91] font-bold text-xs rounded-xl inline-flex items-center gap-1.5 shrink-0 self-start sm:self-auto transition-colors cursor-pointer"
                >
                  <FiRefreshCw size={13} /> Refresh Status
                </button>
              </div>
            )}

            {/* Tab Navigation */}
            <div className="flex items-center gap-2 border-b border-slate-200 overflow-x-auto pb-2.5 scrollbar-none max-w-full">
              {[
                { id: 'timeline', label: 'Order Timeline', icon: FiCheckCircle },
                { id: 'pod', label: 'Proof of Delivery & Rating', icon: FiShield },
                { id: 'live-map', label: 'Live GPS Map', icon: FiNavigation }
              ].map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3.5 py-2 text-xs font-bold rounded-xl transition-all whitespace-nowrap inline-flex items-center gap-1.5 shrink-0 cursor-pointer ${activeTab === tab.id
                    ? 'bg-[#189D91] text-white shadow-sm'
                    : 'bg-white border border-slate-200/80 text-slate-600 hover:text-[#189D91] hover:border-[#189D91]/40'
                    }`}
                >
                  <tab.icon className={activeTab === tab.id ? 'text-white text-sm' : 'text-slate-400 text-sm'} />
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>

            {/* TAB 1: LIVE GPS MAP */}
            {activeTab === 'live-map' && (
              <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm space-y-4">
                <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="text-sm sm:text-base font-bold text-slate-900 font-sans">Live Partner GPS Tracker</h3>
                    <p className="text-xs text-slate-500">
                      {isDispatched
                        ? 'Real-time driver telemetry updates streamed dynamically every 5 seconds.'
                        : isDelivered
                          ? 'Delivery completed at destination.'
                          : 'Live GPS tracking starts once the seller dispatches your order with a delivery partner.'}
                    </p>
                  </div>
                  {isDispatched ? (
                    <span className="flex items-center space-x-1.5 bg-emerald-100 text-emerald-800 border border-emerald-200 px-2.5 py-1 rounded-full text-xs font-bold shrink-0">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span>
                      <span>GPS Active ({displaySpeed} km/h)</span>
                    </span>
                  ) : isDelivered ? (
                    <span className="flex items-center space-x-1.5 bg-emerald-100 text-emerald-800 border border-emerald-200 px-2.5 py-1 rounded-full text-xs font-bold shrink-0">
                      <span>Delivered</span>
                    </span>
                  ) : (
                    <span className="flex items-center space-x-1.5 bg-slate-100 text-slate-600 border border-slate-200 px-2.5 py-1 rounded-full text-xs font-bold shrink-0">
                      <span>Awaiting Dispatch</span>
                    </span>
                  )}
                </div>

                {/* SVG / Canvas Interactive Map Container */}
                <div className="relative w-full h-[300px] sm:h-[320px] bg-[#0B1F1D] rounded-2xl overflow-hidden border border-teal-900/50 flex items-center justify-center p-4 shadow-inner">
                  {/* Subtle Grid Lines */}
                  <div className="absolute inset-0 bg-[radial-gradient(#1e3a38_1px,transparent_1px)] [background-size:18px_18px] opacity-50"></div>

                  {/* Route Visual SVG */}
                  <svg className="absolute inset-0 w-full h-full" viewBox="0 0 600 360" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
                    <defs>
                      <linearGradient id="traceGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#189D91" />
                        <stop offset="100%" stopColor="#10b981" />
                      </linearGradient>
                      <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
                        <feGaussianBlur stdDeviation="3" result="blur" />
                        <feComposite in="SourceGraphic" in2="blur" operator="over" />
                      </filter>
                    </defs>

                    {/* Underlying Route Track */}
                    <path
                      d="M 70 280 C 190 280, 260 110, 520 80"
                      fill="none"
                      stroke="#133330"
                      strokeWidth="7"
                      strokeLinecap="round"
                    />

                    {/* Completed Trace Travelled by Delivery Partner */}
                    {effectiveProgress > 0 && (
                      <path
                        d="M 70 280 C 190 280, 260 110, 520 80"
                        pathLength="100"
                        fill="none"
                        stroke="url(#traceGrad)"
                        strokeWidth="5"
                        strokeLinecap="round"
                        strokeDasharray="100"
                        strokeDashoffset={100 - effectiveProgress}
                        filter="url(#glow)"
                        className="transition-all duration-1000 ease-linear"
                      />
                    )}

                    {/* Remaining Trace Route Ahead */}
                    <path
                      d="M 70 280 C 190 280, 260 110, 520 80"
                      pathLength="100"
                      fill="none"
                      stroke="#2dd4bf"
                      strokeWidth="3"
                      strokeDasharray="4 4"
                      strokeDashoffset={-effectiveProgress}
                      opacity={isDispatched ? 0.9 : 0.4}
                    />
                  </svg>

                  {/* Origin Warehouse / Seller Node */}
                  <div className="absolute left-[30px] sm:left-[50px] bottom-[50px] flex flex-col items-center z-10">
                    <div className="w-11 h-11 bg-[#0d2824] border-2 border-[#189D91] rounded-2xl flex items-center justify-center text-white text-xl shadow-xl">
                      🏬
                    </div>
                    <span className="text-[10px] font-black text-teal-100 bg-[#0d2824]/90 px-2.5 py-0.5 rounded-full mt-1.5 border border-[#189D91]/40 shadow-md whitespace-nowrap max-w-[130px] truncate">
                      {order?.seller?.shopName || order?.seller?.fullName || 'Dispatch Hub'}
                    </span>
                  </div>

                  {/* Live Dynamic Delivery Truck Marker — only shown once a delivery partner is assigned/dispatched */}
                  {(isDispatched || isDelivered) && (
                    <div
                      className="absolute flex flex-col items-center -translate-x-1/2 -translate-y-1/2 z-20 transition-all duration-1000 ease-out pointer-events-none"
                      style={{
                        left: `${truckPos.leftPercent}%`,
                        top: `${truckPos.topPercent}%`
                      }}
                    >
                      <div className="relative">
                        {isDispatched && <span className="absolute -inset-2 rounded-full bg-[#189D91]/40 animate-ping"></span>}
                        <div className="w-12 h-12 bg-gradient-to-r from-[#189D91] to-emerald-500 text-white rounded-full border-2 border-white flex items-center justify-center text-xl font-bold shadow-2xl">
                          🚚
                        </div>
                      </div>
                      <div className="bg-[#0d2824]/95 text-white px-3 py-1 rounded-xl text-[11px] font-black border border-[#189D91]/70 shadow-2xl mt-1.5 text-center whitespace-nowrap backdrop-blur-md">
                        {partner ? `${partner.name} (${displaySpeed} km/h)` : `Delivery Partner (${displaySpeed} km/h)`}
                      </div>
                    </div>
                  )}

                  {/* Destination Customer Node */}
                  <div className="absolute right-[30px] sm:right-[50px] top-[50px] flex flex-col items-center z-10">
                    <div className="w-11 h-11 bg-emerald-600 border-2 border-white rounded-2xl flex items-center justify-center text-white text-xl shadow-xl">
                      📍
                    </div>
                    <span className="text-[10px] font-black text-emerald-100 bg-[#0d2824]/90 px-2.5 py-0.5 rounded-full mt-1.5 border border-emerald-500/40 shadow-md whitespace-nowrap max-w-[140px] truncate">
                      {order?.shippingAddress?.fullName ? `${order.shippingAddress.fullName.split(' ')[0]}'s Address` : 'Destination'}
                    </span>
                  </div>
                </div>

                {/* Driver Live Telemetry Metrics Card */}
                <div className="grid grid-cols-3 gap-3 text-xs">
                  <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 text-center space-y-0.5">
                    <span className="text-slate-400 font-black text-[9.5px] uppercase tracking-wider">Distance Remaining</span>
                    <div className="text-lg font-black text-slate-900">
                      {remainingDistanceKm !== null ? `${remainingDistanceKm} km` : '—'}
                    </div>
                    <span className="text-[10px] text-slate-500 font-semibold block">
                      {isDelivered
                        ? 'Arrived at destination'
                        : totalDistanceKm !== null
                          ? `of ${totalDistanceKm} km total`
                          : 'Calculated on dispatch'}
                    </span>
                  </div>

                  <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 text-center space-y-0.5">
                    <span className="text-slate-400 font-black text-[9.5px] uppercase tracking-wider">Current Speed</span>
                    <div className="text-lg font-black text-[#189D91]">{displaySpeed} km/h</div>
                    <span className="text-[10px] text-slate-500 font-semibold block">
                      {isDelivered ? 'Vehicle parked' : isDispatched ? 'Live GPS telemetry' : 'Waiting for dispatch'}
                    </span>
                  </div>

                  <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 text-center space-y-0.5">
                    <span className="text-slate-400 font-black text-[9.5px] uppercase tracking-wider">Est. Arrival Time</span>
                    <div className="text-lg font-black text-emerald-600">
                      {isDelivered ? '0 mins' : dynamicEstMinutes !== null ? `${dynamicEstMinutes} mins` : 'Pending'}
                    </div>
                    <span className="text-[10px] text-slate-500 font-semibold block">
                      {isDelivered ? 'Order Delivered' : isDispatched ? 'Dynamic ETA countdown' : 'Once dispatched'}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: STATUS PIPELINE (Compact Vertical Timeline) */}
            {activeTab === 'timeline' && (
              <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm space-y-4">
                <div className="border-b border-slate-100 pb-3">
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 font-sans">Delivery Timeline</h3>
                  <p className="text-xs text-slate-500">Milestone progress from order confirmation to doorstep delivery.</p>
                </div>

                <div className="relative pl-6 space-y-3">
                  <div className="absolute left-[11px] top-2 bottom-2 w-0.5 bg-slate-200" />
                  {STATUS_PIPELINE.map((step, idx) => {
                    const isCompleted = idx <= currentPipelineIdx;
                    const isCurrent = idx === currentPipelineIdx;
                    const historyMatch = (order?.statusHistory || []).find((h) => {
                      const s = String(h?.status || '').toLowerCase();
                      return s === step.id || s === step.label.toLowerCase() ||
                        (step.id === 'ready' && s.includes('packed')) ||
                        (step.id === 'placed' && (s.includes('pending') || s.includes('confirm')));
                    });
                    const rawDate = historyMatch?.timestamp || historyMatch?.updatedAt || historyMatch?.createdAt ||
                      (step.id === 'placed' ? order?.createdAt : step.id === 'delivered' ? order?.deliveredAt : isCompleted ? (order?.updatedAt || order?.createdAt) : null);
                    const formattedDate = isCompleted && rawDate
                      ? new Date(rawDate).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
                      : null;
                    const pickupLocation = [
                      order?.seller?.shopName || order?.seller?.fullName,
                      order?.seller?.shopAddress || order?.seller?.address || order?.seller?.city
                    ].filter(Boolean).join(' — ');

                    return (
                      <div key={step.id} className="relative flex items-start justify-between gap-3 py-1">
                        <div className={`absolute -left-6 top-1 w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold border-2 border-white shadow-xs z-10 ${
                          isCurrent
                            ? 'bg-[#189D91] text-white ring-4 ring-[#189D91]/20'
                            : isCompleted
                              ? 'bg-emerald-500 text-white'
                              : 'bg-slate-200 text-slate-500'
                        }`}>
                          {isCompleted ? <FiCheck size={12} /> : idx + 1}
                        </div>

                        <div className={`flex-1 min-w-0 rounded-xl px-3.5 py-2 border transition-colors ${
                          isCurrent
                            ? 'bg-[#189D91]/5 border-[#189D91]/40'
                            : 'bg-slate-50/70 border-slate-100'
                        }`}>
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <h4 className="font-sans font-bold text-xs text-slate-900 truncate">{step.label}</h4>
                            <div className="flex items-center gap-2 shrink-0">
                              {formattedDate && (
                                <span className="text-[10px] font-semibold text-slate-500">{formattedDate}</span>
                              )}
                              {isCurrent ? (
                                <span className="text-[9px] font-black uppercase tracking-wider bg-[#189D91] text-white px-2 py-0.5 rounded-full">
                                  Current
                                </span>
                              ) : isCompleted ? (
                                <span className="text-[9px] font-bold uppercase text-emerald-600">Done</span>
                              ) : null}
                            </div>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">{step.desc}</p>
                          {(step.id === 'ready' || step.id === 'picked-up') && pickupLocation && (
                            <p className="text-[11px] font-semibold text-[#189D91] mt-1 flex items-center gap-1">
                              <FiMapPin size={11} className="shrink-0" />
                              <span>Pickup Location: {pickupLocation}</span>
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 3: ORDER ITEMS */}
            {activeTab === 'items' && (
              <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm space-y-4">
                <h3 className="text-sm sm:text-base font-bold text-slate-900 font-sans">Order Package Items</h3>
                <div className="space-y-3">
                  {(order?.orderItems || []).map((item, idx) => {
                    const productId = item.product?._id || (typeof item.product === 'string' ? item.product : null) || item.productId;
                    return (
                      <div
                        key={idx}
                        onClick={() => productId && navigate(`/product/${productId}`)}
                        className={`p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 flex items-center space-x-3.5 text-xs transition-all ${
                          productId ? 'cursor-pointer hover:border-[#189D91]/50 hover:bg-teal-50/30 group' : ''
                        }`}
                      >
                        <div className="w-14 h-14 rounded-xl overflow-hidden border border-slate-200 shrink-0">
                          <ProductImage src={item.image || item.product?.images?.[0]} alt={item.name} className="w-full h-full object-cover" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="font-sans font-bold text-slate-900 group-hover:text-[#189D91] text-sm truncate transition-colors">{item.name}</h4>
                          <p className="text-slate-500 mt-0.5">Qty: {item.quantity} · ₹{(item.price || 0).toLocaleString('en-IN')}</p>
                        </div>
                        {productId && (
                          <FiChevronRight className="w-4 h-4 text-slate-400 group-hover:text-[#189D91] shrink-0 transition-colors" />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 4: PROOF OF DELIVERY */}
            {activeTab === 'pod' && (() => {
              const podPhoto = order?.proofOfDelivery?.photos?.[0] || order?.deliveryProofImages?.[0] || null;
              const podSignature = order?.proofOfDelivery?.signature || null;
              const existingRating = order?.deliveryRating?.rating || null;
              return (
                <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                    <div>
                      <h3 className="text-sm sm:text-base font-bold text-slate-900 font-sans">Proof of Delivery &amp; Customer Rating</h3>
                      <p className="text-xs text-slate-500">Live delivery photo, recipient signature &amp; rating once delivered.</p>
                    </div>
                    {existingRating ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-xl text-xs font-bold shrink-0">
                        <FiStar className="fill-emerald-500 text-emerald-500" /> Rated {existingRating}/5
                      </span>
                    ) : isDelivered ? (
                      <button
                        onClick={() => setShowRatingModal(true)}
                        className="px-4 py-2 bg-[#189D91] hover:bg-[#14847a] text-white font-bold text-xs rounded-xl shadow-xs shrink-0"
                      >
                        Rate Delivery
                      </button>
                    ) : (
                      <span className="px-3 py-1.5 bg-slate-100 text-slate-500 rounded-xl text-xs font-bold shrink-0">
                        Available after delivery
                      </span>
                    )}
                  </div>

                  {!isDelivered && !podPhoto && !podSignature ? (
                    <div className="py-10 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200 px-4 space-y-2">
                      <div className="w-11 h-11 rounded-full bg-[#189D91]/10 text-[#189D91] flex items-center justify-center mx-auto">
                        <FiCamera size={18} />
                      </div>
                      <p className="text-sm font-bold text-slate-800">Proof of Delivery Pending</p>
                      <p className="text-xs text-slate-500 max-w-md mx-auto">
                        The delivery photo and recipient verification will appear here automatically once the delivery partner completes handover.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                      <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                        <span className="font-bold text-slate-700 block">Delivery Photo Verification</span>
                        {podPhoto ? (
                          <img
                            src={podPhoto}
                            alt="Delivery Proof"
                            className="w-full h-44 rounded-xl object-cover border border-slate-200"
                          />
                        ) : (
                          <div className="w-full h-44 rounded-xl bg-white border border-dashed border-slate-200 flex items-center justify-center text-slate-400">
                            No delivery photo uploaded
                          </div>
                        )}
                      </div>
                      <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                        <span className="font-bold text-slate-700 block">Digital Signature Verification</span>
                        {podSignature ? (
                          <img
                            src={podSignature}
                            alt="Recipient Signature"
                            className="w-full h-44 rounded-xl object-contain bg-white border border-slate-200 p-2"
                          />
                        ) : (
                          <div className="w-full h-44 rounded-xl bg-white border border-dashed border-slate-200 flex items-center justify-center text-slate-400">
                            No signature captured
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

          </div>

          {/* Right 4 Cols: Price Details, Delivery Partner & Destination */}
          <div className="lg:col-span-4 space-y-4 lg:sticky lg:top-20">

            {/* Price Details Card */}
            {order && (
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-2.5 text-xs">
                <h3 className="text-sm sm:text-base font-bold text-slate-900 border-b border-slate-100 pb-2.5">Price Details</h3>
                {(order.orderItems || []).length > 0 && (
                  <div className="space-y-1.5 pb-2 border-b border-slate-100">
                    {(order.orderItems || []).map((item, idx) => (
                      <div key={idx} className="flex items-start justify-between gap-2 text-slate-700">
                        <span className="font-semibold leading-snug truncate">
                          {item.name} <span className="text-slate-400 font-normal">(x{item.quantity || 1})</span>
                        </span>
                        <span className="font-semibold text-slate-900 shrink-0">
                          ₹{((item.price || 0) * (item.quantity || 1)).toLocaleString('en-IN')}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
                <div className="flex items-center justify-between text-slate-600">
                  <span>Items price</span>
                  <span className="font-semibold text-slate-800">₹{(order.itemsPrice ?? order.totalPrice ?? 0).toLocaleString('en-IN')}</span>
                </div>
                {order.taxAmount > 0 && (
                  <div className="flex items-center justify-between text-slate-600">
                    <span>GST / Tax</span>
                    <span className="font-semibold text-slate-800">₹{order.taxAmount.toLocaleString('en-IN')}</span>
                  </div>
                )}
                <div className="flex items-center justify-between text-slate-600">
                  <span>Shipping</span>
                  <span className="font-semibold text-slate-800">{order.shippingPrice > 0 ? `₹${order.shippingPrice.toLocaleString('en-IN')}` : 'FREE'}</span>
                </div>
                {(order.discountAmount > 0 || order.couponDiscount > 0) && (
                  <div className="flex items-center justify-between text-emerald-600">
                    <span>Discount</span>
                    <span className="font-semibold">-₹{(order.discountAmount || order.couponDiscount || 0).toLocaleString('en-IN')}</span>
                  </div>
                )}
                <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-sm font-extrabold text-slate-900">
                  <span>Total amount</span>
                  <span>₹{(order.totalPrice || 0).toLocaleString('en-IN')}</span>
                </div>
                <div className="pt-1 flex items-center justify-between text-[11px] text-slate-500">
                  <span>Paid By</span>
                  <span className="font-bold text-slate-700">{order.paymentMethod || (order.isPaid ? 'Online Payment' : 'Cash On Delivery')}</span>
                </div>
                {order.status !== 'Cancelled' && (
                  <button
                    type="button"
                    onClick={() => navigate(`/order/invoice/${order._id}`)}
                    className="w-full mt-2 py-2.5 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-800 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <FiFileText size={13} className="text-[#189D91]" /> Download Invoice
                  </button>
                )}
              </div>
            )}

            {/* Delivery Partner Card */}
            <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm sm:text-base font-bold text-slate-900 font-sans">Assigned Delivery Partner</h3>
                <span className="px-2 py-0.5 rounded-full bg-teal-50 border border-teal-200 text-[#189D91] text-[9px] font-black uppercase tracking-wider">
                  {partner ? 'ASSIGNED' : 'PENDING'}
                </span>
              </div>

              {partner ? (
                <>
                  <div className="flex items-center space-x-3.5">
                    <img
                      src={partner.photo || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80'}
                      alt={partner.name}
                      className="w-14 h-14 rounded-2xl object-cover border border-amber-500/50 shadow-md shrink-0"
                    />
                    <div>
                      <div className="font-extrabold text-slate-900 text-sm">{partner.name}</div>
                      <div className="flex items-center space-x-1 text-xs text-amber-600 font-bold mt-0.5">
                        <FiStar className="fill-amber-500 text-amber-500" />
                        <span>{partner.rating || 4.9} rating • Verified Partner</span>
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                        Vehicle: <span className="font-bold text-slate-800">{partner.vehicleNo || 'RJ-14-GC-5892'}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-2 pt-1">
                    <a
                      href={`tel:${partner.phone || ''}`}
                      className="flex-1 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl shadow-sm inline-flex items-center justify-center gap-2 transition-all active:scale-95"
                    >
                      <FiPhoneCall /> Call Driver
                    </a>
                    <button
                      onClick={() => toast.success(`Connecting to ${partner.name} via in-app chat...`)}
                      className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-xl inline-flex items-center justify-center gap-2 border border-slate-200 transition-all active:scale-95"
                    >
                      <FiMessageSquare /> In-App Chat
                    </button>
                  </div>
                </>
              ) : (
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 text-center space-y-2">
                  <FiTruck className="w-8 h-8 text-slate-400 mx-auto" />
                  <p className="text-xs font-bold text-slate-700">Driver Assignment in Progress</p>
                  <p className="text-[11px] text-slate-500">
                    A delivery partner will be assigned automatically by the seller once pickup is verified.
                  </p>
                </div>
              )}
            </div>

            {/* Delivery Destination Card */}
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-3 text-xs">
              <h3 className="font-bold text-slate-900 font-display text-sm">Delivery Destination</h3>
              <div className="space-y-1">
                <div className="font-bold text-slate-800">
                  {order?.shippingAddress?.fullName || 'Ankit Ahirwar'}
                  {order?.shippingAddress?.addressType ? ` (${order.shippingAddress.addressType})` : ''}
                </div>
                <div className="text-slate-600 leading-relaxed">
                  {[
                    order?.shippingAddress?.fullAddress,
                    order?.shippingAddress?.landmark,
                    order?.shippingAddress?.city,
                    order?.shippingAddress?.state
                  ].filter(Boolean).join(', ') || 'Suite 402, Indiranagar 100ft Road, Bengaluru, KA'}
                  {order?.shippingAddress?.pincode ? ` – ${order.shippingAddress.pincode}` : ''}
                </div>
                <div className="text-slate-500 font-mono pt-1">Phone: +91 {order?.shippingAddress?.mobileNumber || '98765 43210'}</div>
              </div>
            </div>

          </div>

        </div>

        {/* ISSUE REPORTING MODAL */}
        <AnimatePresence>
          {showIssueModal && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
            >
              <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-slate-200 text-xs">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h3 className="text-base font-bold text-slate-900 font-display">Report Delivery Issue</h3>
                  <button onClick={() => setShowIssueModal(false)} className="p-1 text-slate-400 hover:text-slate-700">✕</button>
                </div>

                <form onSubmit={handleReportIssue} className="space-y-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Issue Category</label>
                    <select
                      value={issueType}
                      onChange={(e) => setIssueType(e.target.value)}
                      className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl font-semibold"
                    >
                      <option value="delivery_delayed">Delivery Delayed / Stuck</option>
                      <option value="damaged_item">Item Received Damaged</option>
                      <option value="missing_item">Item Missing from Parcel</option>
                      <option value="unreachable_address">Address / Driver Unreachable</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Issue Description</label>
                    <textarea
                      rows="3"
                      required
                      placeholder="Describe what happened..."
                      value={issueDesc}
                      onChange={(e) => setIssueDesc(e.target.value)}
                      className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl"
                    ></textarea>
                  </div>
                  <button
                    type="submit"
                    disabled={submittingIssue}
                    className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 text-deep-espresso font-bold rounded-xl shadow-sm"
                  >
                    {submittingIssue ? 'Analyzing Solution...' : 'Submit Issue'}
                  </button>
                </form>

                {issueResult && (
                  <div className="p-4 bg-slate-900 text-white rounded-2xl space-y-2">
                    <div className="font-bold text-amber-400">AI Recommended Solution:</div>
                    <p className="text-slate-300 leading-relaxed">{issueResult.customerMessage || issueResult.recommendedSolution}</p>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* 5-STAR RATING MODAL */}
        <AnimatePresence>
          {showRatingModal && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
            >
              <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-slate-200 text-xs">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h3 className="text-base font-bold text-slate-900 font-display">Rate Your Delivery Experience</h3>
                  <button onClick={() => setShowRatingModal(false)} className="p-1 text-slate-400 hover:text-slate-700">✕</button>
                </div>

                <form onSubmit={handleSubmitRating} className="space-y-4 text-center">
                  <div className="flex justify-center space-x-2 text-2xl">
                    {[1, 2, 3, 4, 5].map(star => (
                      <button
                        type="button"
                        key={star}
                        onClick={() => setStarRating(star)}
                        className={star <= starRating ? 'text-amber-500' : 'text-slate-300'}
                      >
                        ★
                      </button>
                    ))}
                  </div>

                  <textarea
                    rows="3"
                    placeholder="Write a quick review for your delivery partner..."
                    value={reviewText}
                    onChange={(e) => setReviewText(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-left"
                  ></textarea>

                  <button
                    type="submit"
                    disabled={submittingRating}
                    className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-amber-400 font-bold rounded-xl shadow-sm"
                  >
                    Submit Rating
                  </button>
                </form>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

      </div>
    </div>
  );
};

export default OrderTrackingPage;
