import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { useCart } from "../data/CartContext";
import { useUser } from "../data/UserContext";
import ShippingBreakdownCard from "../../../shared/components/ShippingBreakdownCard";
import { getCachedLogisticsEstimate, setCachedLogisticsEstimate } from "../../../shared/utils/logisticsCache";
import {
  FiArrowLeft,
  FiChevronDown,
  FiChevronUp,
  FiCreditCard,
  FiCheck,
  FiGlobe,
  FiGift,
  FiX,
  FiInfo,
} from "react-icons/fi";
import { LuWallet } from "react-icons/lu";
import Button from "../../../shared/components/Button";
import api from "../../../shared/utils/api";
import toast from "react-hot-toast";
import WalletPayment from "../components/WalletPayment";

const PaymentPage = () => {
  const navigate = useNavigate();
  const { cart, loading: cartLoading, cartTotal, cartCount, clearCart, pricingBreakdown, getLinePricing } = useCart();
  const { address, user, loading: userLoading } = useUser();
  const [selectedSection, setSelectedSection] = useState("online");
  const [isProcessing, setIsProcessing] = useState(false);
  const [codEligibility, setCodEligibility] = useState({
    eligible: false,
    loading: true,
    reason: "",
  });
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [logisticsEstimate, setLogisticsEstimate] = useState(() => getCachedLogisticsEstimate(cart, address));
  const [logisticsLoading, setLogisticsLoading] = useState(false);

  // Load applied coupon from checkout session storage
  useEffect(() => {
    try {
      const savedCoupon = sessionStorage.getItem("applied_coupon");
      if (savedCoupon) {
        setAppliedCoupon(JSON.parse(savedCoupon));
      }
    } catch (e) {
      console.error("Failed to load coupon in PaymentPage:", e);
    }
  }, []);

  // Check COD eligibility based on address & cart
  useEffect(() => {
    const resolvedPincode = String(
      address?.pincode || address?.zipCode || address?.postalCode || ''
    ).trim();

    const checkEligibility = async () => {
      setCodEligibility((prev) => ({ ...prev, loading: true }));
      try {
        const payload = {
          orderItems: cart.map((item) => ({
            product: item._id || item.id,
            variantId: item.variantId || undefined,
            name: item.name,
            quantity: item.quantity,
          })),
          pincode: resolvedPincode,
        };
        const { data } = await api.post("/orders/cod-eligibility", payload);
        if (data.success) {
          setCodEligibility({
            eligible: data.eligible,
            loading: false,
            reason: data.reason,
          });
        }
      } catch (err) {
        console.error("Failed to check COD eligibility:", err);
        setCodEligibility({
          eligible: false,
          loading: false,
          reason: err.response?.data?.message || "Failed to verify Cash On Delivery eligibility.",
        });
      }
    };

    if (cartLoading || userLoading) {
      setCodEligibility((prev) => ({ ...prev, loading: true }));
      return;
    }

    if (cart && cart.length > 0 && resolvedPincode) {
      checkEligibility();
    } else if (!resolvedPincode) {
      setCodEligibility({
        eligible: false,
        loading: false,
        reason: "Please select a delivery address first.",
      });
    } else {
      setCodEligibility({
        eligible: false,
        loading: false,
        reason: "Your cart is empty.",
      });
    }
  }, [cart, cartLoading, address, userLoading]);

  // Pricing calculations accounting for Coupon & GST (matches backend orderController)
  const subtotal = pricingBreakdown?.subtotal || 0;
  const baseDiscount = pricingBreakdown?.discountAmount || 0;
  const gstAmount = pricingBreakdown?.taxAmount || 0;
  const sellingBeforeCoupon = Math.max(0, subtotal - baseDiscount);

  useEffect(() => {
    if (!cart || cart.length === 0) {
      setLogisticsEstimate(null);
      setLogisticsLoading(false);
      return;
    }
    let cancelled = false;
    setLogisticsLoading(true);
    let savedAddOns = {};
    try {
      savedAddOns = JSON.parse(sessionStorage.getItem("delivery_add_ons") || "{}");
    } catch {
      savedAddOns = {};
    }
    const destAddr = address
      ? [address.fullAddress, address.city, address.pincode].filter(Boolean).join(", ")
      : "";
    const destCoords =
      address && Number.isFinite(Number(address.latitude)) && Number.isFinite(Number(address.longitude)) && (Number(address.latitude) !== 0 || Number(address.longitude) !== 0)
        ? { latitude: Number(address.latitude), longitude: Number(address.longitude) }
        : null;
    api
      .post("/logistics/estimate", {
        items: cart.map((item) => ({
          productId: item.product || item._id || item.id,
          quantity: item.quantity || 1,
        })),
        destinationAddress: destAddr,
        destinationCoords: destCoords,
        deliveryAddOns: savedAddOns,
        orderSubtotal: sellingBeforeCoupon,
      })
      .then(({ data }) => {
        if (!cancelled && data?.success) {
          setLogisticsEstimate(data.data);
          setCachedLogisticsEstimate(cart, address, data.data);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLogisticsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [cart, address, sellingBeforeCoupon]);

  const deliveryCharges = logisticsEstimate?.isDynamicPricingEnabled
    ? (logisticsEstimate.requiresManualQuote ? 0 : (logisticsEstimate.breakdown?.totalDeliveryCharge ?? 0))
    : (pricingBreakdown?.shippingPrice || 0);
  const gstRates = (pricingBreakdown?.enrichedItems || [])
    .map((x) => x.gstRate)
    .filter((r) => r !== undefined && r !== null);
  const uniqueGstRates = [...new Set(gstRates)];
  const gstLabel = uniqueGstRates.length === 1 ? `GST (${uniqueGstRates[0]}%)` : 'GST';
  const couponDiscount = appliedCoupon ? appliedCoupon.discountAmount : 0;
  const baseTotal = sellingBeforeCoupon;
  const couponRatio = sellingBeforeCoupon > 0
    ? Math.max(0, sellingBeforeCoupon - couponDiscount) / sellingBeforeCoupon
    : 1;
  const effectiveGst = Number((gstAmount * couponRatio).toFixed(2));
  const finalTotal = subtotal > 0
    ? Number(Math.max(0, sellingBeforeCoupon - couponDiscount + effectiveGst + deliveryCharges).toFixed(2))
    : Math.max(0, (cartTotal || 0) - couponDiscount);

  const handlePayNow = () => {
    if (selectedSection === "cod") {
      handleCodPayment();
    } else if (selectedSection === "wallet") {
      handleWalletPayment();
    } else {
      handleOnlinePayment();
    }
  };

  const handleWalletPayment = async () => {
    setIsProcessing(true);
    const walletToast = toast.loading("Processing payment from your Riddha Wallet...");
    try {
      const orderData = {
        orderItems: cart.map((item) => ({
          name: item.name,
          quantity: item.quantity,
          image: (Array.isArray(item.images) ? item.images[0] : item.image) || "",
          price: item.price,
          product: item._id || item.id,
            variantId: item.variantId || undefined,
          seller: item.seller,
        })),
        shippingAddress: {
          fullName: address.fullName,
          mobileNumber: address.mobileNumber,
          pincode: address.pincode,
          city: address.city,
          fullAddress: address.fullAddress,
          landmark: address.landmark,
        },
        paymentMethod: "Wallet",
        itemsPrice: baseTotal,
        shippingPrice: deliveryCharges,
        totalPrice: finalTotal,
        couponCode: appliedCoupon?.code,
        businessDetails: user?.businessDetails,
        deliveryAddOns: JSON.parse(sessionStorage.getItem("delivery_add_ons") || "{}"),
      };

      const response = await api.post("/orders", orderData);

      if (response.data.success) {
        const orderIds = response.data.data.map((order) => order._id);
        localStorage.setItem("last_order_ids", JSON.stringify(orderIds));

        // Clear coupon data from session
        sessionStorage.removeItem("applied_coupon");
        sessionStorage.removeItem("delivery_add_ons");

        setTimeout(() => {
          toast.success("Order placed successfully with your wallet balance!", { id: walletToast });
          setIsProcessing(false);
          clearCart();
          navigate("/order-success");
        }, 1200);
      }
    } catch (err) {
      console.error("Failed to place Wallet order:", err);
      setIsProcessing(false);
      const errMsg =
        err.response?.data?.message ||
        "Failed to place order using Wallet balance. Please try another method.";
      toast.error(errMsg, { id: walletToast });
    }
  };

  const handleCodPayment = async () => {
    setIsProcessing(true);
    const codToast = toast.loading("Securing your COD order. Please wait...");
    try {
      const orderData = {
        orderItems: cart.map((item) => ({
          name: item.name,
          quantity: item.quantity,
          image: (Array.isArray(item.images) ? item.images[0] : item.image) || "",
          price: item.price,
          product: item._id || item.id,
            variantId: item.variantId || undefined,
          seller: item.seller,
        })),
        shippingAddress: {
          fullName: address.fullName,
          mobileNumber: address.mobileNumber,
          pincode: address.pincode,
          city: address.city,
          fullAddress: address.fullAddress,
          landmark: address.landmark,
        },
        paymentMethod: "COD",
        itemsPrice: baseTotal,
        shippingPrice: deliveryCharges,
        totalPrice: finalTotal,
        couponCode: appliedCoupon?.code,
        businessDetails: user?.businessDetails,
        deliveryAddOns: JSON.parse(sessionStorage.getItem("delivery_add_ons") || "{}"),
      };

      const response = await api.post("/orders", orderData);

      if (response.data.success) {
        const orderIds = response.data.data.map((order) => order._id);
        localStorage.setItem("last_order_ids", JSON.stringify(orderIds));

        // Clear coupon data from session
        sessionStorage.removeItem("applied_coupon");
        sessionStorage.removeItem("delivery_add_ons");

        setTimeout(() => {
          toast.success("COD Order placed successfully!", { id: codToast });
          setIsProcessing(false);
          clearCart();
          navigate("/order-success");
        }, 1500);
      }
    } catch (err) {
      console.error("Failed to place COD order:", err);
      setIsProcessing(false);
      const errMsg =
        err.response?.data?.message ||
        "Failed to place Cash On Delivery order. Please try again.";
      toast.error(errMsg, { id: codToast });
    }
  };

  const loadRazorpayScript = () => {
    return new Promise((resolve) => {
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => {
        resolve(true);
      };
      script.onerror = () => {
        resolve(false);
      };
      document.body.appendChild(script);
    });
  };

  const handleOnlinePayment = async () => {
    setIsProcessing(true);
    const rzpToast = toast.loading("Initializing secure checkout...");
    try {
      const isScriptLoaded = await loadRazorpayScript();
      if (!isScriptLoaded) {
        toast.error("Razorpay SDK failed to load. Are you online?", {
          id: rzpToast,
        });
        setIsProcessing(false);
        return;
      }

      // Prepare order data for backend
      const orderData = {
        orderItems: cart.map((item) => ({
          name: item.name,
          quantity: item.quantity,
          image: (Array.isArray(item.images) ? item.images[0] : item.image) || "",
          price: item.price,
          product: item._id || item.id,
            variantId: item.variantId || undefined,
          seller: item.seller,
        })),
        shippingAddress: {
          fullName: address.fullName,
          mobileNumber: address.mobileNumber,
          pincode: address.pincode,
          city: address.city,
          fullAddress: address.fullAddress,
          landmark: address.landmark,
        },
        paymentMethod: "Online",
        itemsPrice: baseTotal,
        shippingPrice: deliveryCharges,
        totalPrice: finalTotal,
        couponCode: appliedCoupon?.code,
        businessDetails: user?.businessDetails,
        deliveryAddOns: JSON.parse(sessionStorage.getItem("delivery_add_ons") || "{}"),
      };

      const response = await api.post("/orders", orderData);

      if (response.data.success && response.data.razorpayOrder) {
        const { razorpayOrder, data: createdOrders } = response.data;
        const orderIds = createdOrders.map((order) => order._id);

        // Get razorpay key from backend
        const configRes = await api.get("/config/razorpay");
        const rzpKey = configRes.data.key;

        toast.dismiss(rzpToast);

        const options = {
          key: rzpKey,
          amount: razorpayOrder.amount,
          currency: razorpayOrder.currency,
          name: "Riddha Interior Mart",
          description: "Purchase Payment",
          order_id: razorpayOrder.id,
          handler: async function (res) {
            const verificationToast = toast.loading(
              "Verifying secure transaction, please do not close this window...",
            );
            try {
              setIsProcessing(true);
              const verifyRes = await api.post("/orders/verify-payment", {
                razorpay_order_id: res.razorpay_order_id,
                razorpay_payment_id: res.razorpay_payment_id,
                razorpay_signature: res.razorpay_signature,
              });

              if (verifyRes.data.success) {
                localStorage.setItem(
                  "last_order_ids",
                  JSON.stringify(orderIds),
                );
                sessionStorage.removeItem("applied_coupon");
                toast.success("Payment verified successfully!", {
                  id: verificationToast,
                });
                clearCart();
                navigate("/order-success");
              }
            } catch (err) {
              console.error("Payment verification failed:", err);
              toast.error(
                "Payment verification failed. Please contact concierge support.",
                { id: verificationToast },
              );
            } finally {
              setIsProcessing(false);
            }
          },
          modal: {
            ondismiss: function () {
              setIsProcessing(false);
              toast.error("Checkout payment cancelled by user.");
            },
          },
          prefill: {
            name: address?.fullName || user?.fullName,
            email: user?.email,
            contact: address?.mobileNumber,
          },
          theme: {
            color: "#189D91",
          },
        };

        const rzp = new window.Razorpay(options);
        rzp.on("payment.failed", function (response) {
          toast.error(
            `Payment transaction failed: ${response.error.description}`,
          );
        });
        rzp.open();
      } else {
        toast.error("Failed to initialize premium gateway.", { id: rzpToast });
        setIsProcessing(false);
      }
    } catch (err) {
      console.error("Failed to place order:", err);
      setIsProcessing(false);
      // e.g. a per-product max B2C order quantity rejection — surface the backend's
      // actual reason (it names the product and suggests a Bulk Order Request) instead
      // of a generic message that would misleadingly send the customer to fix their address.
      const errMsg =
        err.response?.data?.message ||
        "Failed to initialize purchase order. Please verify address details.";
      toast.error(errMsg, { id: rzpToast });
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="min-h-screen bg-[#F8F8F8] pb-28 lg:pb-14"
    >
      <div className="w-full px-4 sm:px-6 lg:px-10 py-6 md:py-8">
        {/* Header & Stepper */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate("/checkout")}
              className="p-2 bg-white border border-gray-200 hover:bg-gray-50 rounded-full transition-colors shadow-sm"
            >
              <FiArrowLeft className="h-5 w-5 text-gray-800" />
            </button>
            <div>
              <div className="text-[10px] text-[#189D91] font-black uppercase tracking-widest">
                STEP 2 OF 3
              </div>
              <h1 className="text-xl sm:text-2xl font-sans font-extrabold text-gray-900">
                Choose Payment Method
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-6 px-1">
            <div className="flex items-center gap-2 opacity-50">
              <span className="w-5 h-5 rounded-full bg-gray-300 text-white flex items-center justify-center text-[10px] font-bold">
                1
              </span>
              <span className="text-xs font-semibold text-gray-500">Summary</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-[#189D91] text-white flex items-center justify-center text-[10px] font-bold">
                2
              </span>
              <span className="text-xs font-black text-[#189D91]">Payment</span>
            </div>
            <div className="flex items-center gap-2 opacity-35">
              <span className="w-5 h-5 rounded-full bg-gray-300 text-white flex items-center justify-center text-[10px] font-bold">
                3
              </span>
              <span className="text-xs font-semibold text-gray-500">Placed</span>
            </div>
          </div>
        </div>

        {/* 2-Column Layout matching Cart / Checkout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Address & Payment Options */}
          <div className="lg:col-span-7 space-y-6">
            {/* Delivering To Section */}
            <div className="space-y-3">
              <p className="px-1 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">
                DELIVERING TO
              </p>
              <div className="bg-white rounded-[20px] p-5 md:p-6 border border-gray-200 shadow-sm">
                <div className="flex justify-between items-start gap-4">
                  <div>
                    <p className="text-sm font-black text-gray-900 uppercase tracking-wide">
                      {address?.fullName || user?.fullName || "USER"}
                    </p>
                    <p className="text-xs text-gray-500 font-medium mt-1 leading-relaxed">
                      {address?.fullAddress},{" "}
                      {address?.landmark && `${address.landmark}, `}
                      {address?.city}, {address?.pincode}
                    </p>
                  </div>
                  <button
                    onClick={() => navigate("/address")}
                    className="text-[11px] font-black text-[#189D91] uppercase tracking-widest hover:underline shrink-0"
                  >
                    EDIT
                  </button>
                </div>
              </div>
            </div>

            {/* Payment Options */}
            <div className="space-y-3">
              <p className="px-1 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">
                PAYMENT OPTIONS
              </p>

              <div className="bg-white rounded-[20px] border border-gray-200 shadow-sm overflow-hidden">
            {/* Online Payment (Razorpay) Section */}
            <div className="border-b border-gray-50">
              <button
                onClick={() =>
                  setSelectedSection(
                    selectedSection === "online" ? null : "online",
                  )
                }
                className="w-full flex items-center justify-between p-4 md:p-5"
              >
                <div className="flex items-center gap-4">
                  <div className="w-12 h-10 rounded-lg bg-[#189D91]/10 flex items-center justify-center border border-[#189D91]/20">
                    <FiCreditCard className="text-[#189D91]" />
                  </div>
                  <div className="text-left">
                    <p className="text-sm font-black text-gray-800 uppercase tracking-tighter">
                      PAY ONLINE (RAZORPAY)
                    </p>
                    <p className="text-[9px] text-gray-400 font-bold uppercase tracking-widest">
                      UPI, CARDS, NETBANKING, WALLETS
                    </p>
                  </div>
                </div>
                {selectedSection === "online" ? (
                  <FiChevronUp className="text-gray-400" />
                ) : (
                  <FiChevronDown className="text-gray-400" />
                )}
              </button>

              <AnimatePresence>
                {selectedSection === "online" && (
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: "auto" }}
                    exit={{ height: 0 }}
                    className="overflow-hidden bg-gray-50/30 px-4 md:px-5 pb-4 md:pb-5 space-y-2 md:space-y-3"
                  >
                    <div className="p-4 bg-white border-2 border-[#189D91] rounded-xl flex items-center gap-3">
                      <div className="w-8 h-8 rounded bg-[#189D91]/10 flex items-center justify-center">
                        <FiGlobe className="text-[#189D91]" />
                      </div>
                      <div>
                        <p className="text-xs font-black text-gray-800">
                          Secure Online Payment
                        </p>
                        <p className="text-[10px] text-gray-500 font-medium mt-0.5">
                          You will be redirected to Razorpay to complete your
                          purchase securely.
                        </p>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Cash On Delivery Section */}
            <div className="border-b border-gray-50">
              <button
                onClick={() =>
                  setSelectedSection(selectedSection === "cod" ? null : "cod")
                }
                className="w-full flex items-center justify-between p-4 md:p-5"
              >
                <div className="flex items-center gap-4">
                  <div className="w-12 h-10 rounded-lg bg-amber-50 flex items-center justify-center border border-amber-100">
                    <FiCheck className="text-amber-600" />
                  </div>
                  <div className="text-left">
                    <p className="text-sm font-black text-gray-800 uppercase tracking-tighter">
                      CASH ON DELIVERY (COD)
                    </p>
                    <p className="text-[9px] text-gray-400 font-bold uppercase tracking-widest">
                      PAY WITH CASH ON DELIVERY
                    </p>
                  </div>
                </div>
                {selectedSection === "cod" ? (
                  <FiChevronUp className="text-gray-400" />
                ) : (
                  <FiChevronDown className="text-gray-400" />
                )}
              </button>

              <AnimatePresence>
                {selectedSection === "cod" && (
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: "auto" }}
                    exit={{ height: 0 }}
                    className="overflow-hidden bg-gray-50/30 px-4 md:px-5 pb-4 md:pb-5 space-y-2 md:space-y-3"
                  >
                    {codEligibility.loading ? (
                      <div className="p-4 flex items-center justify-center gap-3">
                        <div className="w-4 h-4 border-2 border-amber-300 border-t-amber-600 rounded-full animate-spin" />
                        <span className="text-xs font-bold text-gray-500 uppercase tracking-widest">
                          Checking Eligibility...
                        </span>
                      </div>
                    ) : codEligibility.eligible ? (
                      <div className="p-4 bg-emerald-50 border border-emerald-100 rounded-xl space-y-2">
                        <div className="flex items-center gap-2 text-emerald-700">
                          <FiCheck size={16} />
                          <span className="text-xs font-black uppercase tracking-wider">
                            Eligible for COD
                          </span>
                        </div>
                        <p className="text-[10px] text-emerald-600 font-bold uppercase tracking-wide leading-relaxed">
                          Your address and cart items are fully eligible for
                          Cash On Delivery!
                        </p>
                      </div>
                    ) : (
                      <div className="p-4 bg-rose-50 border border-rose-100 rounded-xl space-y-2">
                        <div className="flex items-center gap-2 text-rose-700">
                          <FiX size={16} />
                          <span className="text-xs font-black uppercase tracking-wider">
                            Ineligible for COD
                          </span>
                        </div>
                        <p className="text-[10px] text-rose-600 font-bold uppercase tracking-wide leading-relaxed">
                          {codEligibility.reason}
                        </p>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Wallet Payment Section */}
            <div>
              <button
                onClick={() =>
                  setSelectedSection(
                    selectedSection === "wallet" ? null : "wallet",
                  )
                }
                className="w-full flex items-center justify-between p-4 md:p-5"
              >
                <div className="flex items-center gap-4">
                  <div className="w-12 h-10 rounded-lg bg-emerald-50 flex items-center justify-center border border-emerald-100 text-[#189D91]">
                    <LuWallet size={20} />
                  </div>
                  <div className="text-left">
                    <p className="text-sm font-black text-gray-800 uppercase tracking-tighter">
                      RIDDHA PRIVILEGE WALLET
                    </p>
                    <p className="text-[9px] text-gray-400 font-bold uppercase tracking-widest">
                      DEDUCT DOCK ACCOUNT BALANCE DIRECTLY
                    </p>
                  </div>
                </div>
                {selectedSection === "wallet" ? (
                  <FiChevronUp className="text-gray-400" />
                ) : (
                  <FiChevronDown className="text-gray-400" />
                )}
              </button>

              <AnimatePresence>
                {selectedSection === "wallet" && (
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: "auto" }}
                    exit={{ height: 0 }}
                    className="overflow-hidden bg-gray-50/30 px-4 md:px-5 pb-4 md:pb-5 space-y-2"
                  >
                    <WalletPayment
                      cartTotal={finalTotal}
                      onPayWithWallet={handleWalletPayment}
                      isProcessing={isProcessing}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
          </div>

            {/* Referral Reward Info */}
            <div className="bg-[#F0F9F8] border border-[#189D91]/15 rounded-2xl p-4 flex items-center gap-3">
              <div className="h-8 w-8 bg-[#189D91]/10 rounded-full flex items-center justify-center text-[#189D91] shrink-0">
                <FiGift size={16} />
              </div>
              <p className="text-[10px] md:text-xs font-bold text-gray-600 uppercase tracking-tight">
                Referral reward will be applied after your first order.
                <span className="ml-1 text-[#189D91]">
                  Earn ₹100 for every friend!
                </span>
              </p>
            </div>
          </div>

          {/* Right Column: Sticky Order Summary + Side Pay Button (matching Checkout/Cart) */}
          <div className="lg:col-span-5">
            <div className="border border-gray-200 rounded-[20px] p-6 sm:p-8 bg-white shadow-sm lg:sticky lg:top-24">
              <h2 className="text-xl font-sans font-bold text-gray-900 mb-6">Order Summary</h2>

              {/* Mini Cart Items */}
              <div className="space-y-4 mb-6 border-b border-gray-100 pb-6 max-h-64 overflow-y-auto pr-1">
                {cart.map((item) => {
                  const img = Array.isArray(item.images) ? item.images[0] : item.image;
                  return (
                    <div key={`${item._id || item.id}-${item.variantId || ""}`} className="flex gap-3.5 items-center">
                      <div className="w-14 h-14 rounded-lg overflow-hidden bg-gray-50 border border-gray-100 shrink-0 flex items-center justify-center">
                        {img ? (
                          <img src={img} alt={item.name} className="w-full h-full object-cover" />
                        ) : (
                          <FiCreditCard className="text-gray-300" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between items-start gap-2">
                          <h4 className="text-sm font-sans font-bold text-gray-800 line-clamp-1">{item.name}</h4>
                          <span className="text-sm font-bold text-gray-900 shrink-0">
                            ₹{(((getLinePricing(item)?.price ?? item.price) || 0) * item.quantity).toLocaleString("en-IN")}
                          </span>
                        </div>
                        <p className="text-xs text-gray-500 mt-0.5">Qty: {item.quantity}</p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Price Breakdown */}
              <div className="space-y-3.5">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-gray-500 font-medium">
                    Subtotal ({cartCount} {cartCount === 1 ? "item" : "items"})
                  </span>
                  <div className="flex items-center gap-2">
                    {baseDiscount > 0 && (
                      <span className="text-gray-400 line-through font-medium">
                        ₹{subtotal.toLocaleString("en-IN")}
                      </span>
                    )}
                    <span className="text-gray-900 font-bold">
                      ₹{sellingBeforeCoupon.toLocaleString("en-IN")}
                    </span>
                  </div>
                </div>

                {appliedCoupon && (
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500 font-medium">Coupon ({appliedCoupon.code})</span>
                    <span className="text-emerald-600 font-bold">-₹{couponDiscount.toLocaleString("en-IN")}</span>
                  </div>
                )}

                {effectiveGst > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500 font-medium">{gstLabel}</span>
                    <span className="text-gray-900 font-bold">+₹{effectiveGst.toLocaleString("en-IN")}</span>
                  </div>
                )}

                <div className="flex justify-between text-sm">
                  <span className="text-gray-500 font-medium">
                    {logisticsEstimate?.selectedVehicle?.name
                      ? `Delivery (${logisticsEstimate.selectedVehicle.name})`
                      : "Shipping"}
                  </span>
                  <span className="text-[#189D91] font-bold uppercase tracking-wide">
                    {!logisticsEstimate && logisticsLoading
                      ? "Calculating..."
                      : logisticsEstimate?.requiresManualQuote
                      ? "Manual Quote"
                      : deliveryCharges === 0
                      ? "FREE"
                      : `₹${deliveryCharges.toLocaleString("en-IN")}`}
                  </span>
                </div>
                {logisticsEstimate?.isDynamicPricingEnabled && (
                  <ShippingBreakdownCard logisticsEstimate={logisticsEstimate} />
                )}

                <div className="pt-4 mt-2 border-t border-gray-100 flex justify-between items-center">
                  <span className="text-xl font-extrabold text-gray-900">Total</span>
                  <span className="text-xl font-extrabold text-gray-900">₹{finalTotal.toLocaleString("en-IN")}</span>
                </div>
              </div>

              <button
                onClick={handlePayNow}
                disabled={
                  isProcessing ||
                  (selectedSection === "cod" &&
                    (!codEligibility.eligible || codEligibility.loading))
                }
                className={`w-full mt-7 py-4 rounded-xl font-bold text-[15px] transition-all cursor-pointer ${
                  selectedSection === "cod" && (!codEligibility.eligible || codEligibility.loading)
                    ? "bg-gray-200 text-gray-400 cursor-not-allowed shadow-none"
                    : "bg-[#189D91] hover:bg-[#14847a] text-white shadow-md shadow-[#189D91]/15 hover:shadow-lg"
                }`}
              >
                {isProcessing
                  ? "Processing..."
                  : selectedSection === "cod"
                    ? "Place COD Order"
                    : selectedSection === "wallet"
                      ? "Pay with Wallet"
                      : "Pay Now"}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Sticky Footer */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] flex items-center justify-between gap-3 shadow-[0_-8px_24px_rgba(0,0,0,0.06)] z-40">
        <div className="min-w-0">
          <span className="text-lg font-black text-gray-900 block leading-tight">
            ₹{finalTotal.toLocaleString("en-IN")}
          </span>
          <span className="text-[10px] font-semibold text-[#189D91] block truncate mt-0.5">
            {effectiveGst > 0 ? `Includes ${gstLabel}: ₹${effectiveGst.toLocaleString("en-IN")}` : 'Total payable'}
          </span>
        </div>
        <button
          onClick={handlePayNow}
          disabled={
            isProcessing ||
            (selectedSection === "cod" &&
              (!codEligibility.eligible || codEligibility.loading))
          }
          className={`px-5 py-3 rounded-xl font-bold text-xs tracking-wide whitespace-nowrap shrink-0 transition-all cursor-pointer ${
            selectedSection === "cod" && (!codEligibility.eligible || codEligibility.loading)
              ? "bg-gray-200 text-gray-400 cursor-not-allowed"
              : "bg-[#189D91] hover:bg-[#14847a] text-white shadow-md shadow-[#189D91]/20"
          }`}
        >
          {isProcessing
            ? "Processing..."
            : selectedSection === "cod"
              ? "Place COD Order"
              : selectedSection === "wallet"
                ? "Pay with Wallet"
                : "Pay Now"}
        </button>
      </div>

      {/* Processing Loader Overlay */}
      {isProcessing && (selectedSection === "cod" || selectedSection === "wallet") && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="bg-white p-8 rounded-3xl shadow-2xl flex flex-col items-center space-y-6 max-w-sm w-full mx-4">
            <div className="w-16 h-16 border-4 border-[#189D91]/20 border-t-[#189D91] rounded-full animate-spin" />
            <h3 className="text-sm font-black text-gray-800 uppercase tracking-widest text-center">
              {selectedSection === "wallet" ? "Deducting Wallet Balance" : "Placing COD Order"}
            </h3>
            <p className="text-[9px] text-gray-400 font-bold uppercase tracking-[0.2em] text-center">
              Please do not refresh or close this tab
            </p>
          </div>
        </div>
      )}
    </motion.div>
  );
};

export default PaymentPage;
