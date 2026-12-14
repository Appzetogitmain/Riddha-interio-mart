import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiX, FiCheck, FiZap, FiShield, FiStar, FiAward,
  FiTruck, FiCreditCard, FiUser
} from 'react-icons/fi';
import { LuCrown, LuHammer, LuPalette, LuBuilding2 } from 'react-icons/lu';
import { useNavigate } from 'react-router-dom';
import { useUser } from '../data/UserContext';
import api from '../../../shared/utils/api';

const loadRazorpayScript = () => {
  return new Promise((resolve) => {
    if (window.Razorpay) { resolve(true); return; }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
};

// Fallback plans if API fails
const FALLBACK_PLANS = [
  {
    id: 'b2c-silver', name: '🥈 SILVER', emoji: '🥈', price: 1999,
    displayPrice: '₹1,999', billingCycle: 'Monthly', subText: 'Billed monthly',
    emiAvailable: true, emiMonths: 3, fastestDelivery: true,
    hireDesigner: true, hireContractor: false, hireArchitect: false,
    border: 'border-gray-300', btnColor: 'bg-[#189D91] hover:bg-[#148379] text-white',
    features: ['⚡ Fastest Express Delivery (24-48h)', '💳 EMI in 3 months', '🎨 Hire Verified Designers', '🚚 Priority Order Processing']
  },
  {
    id: 'b2c-gold', name: '🥇 GOLD', emoji: '🥇', price: 3999,
    displayPrice: '₹3,999', billingCycle: 'Quarterly', subText: 'Billed every 3 months', popular: true,
    emiAvailable: true, emiMonths: 6, fastestDelivery: true,
    hireDesigner: true, hireContractor: true, hireArchitect: false,
    border: 'border-[#E6398B]', btnColor: 'bg-[#E6398B] hover:bg-[#CC2B78] text-white',
    features: ['⚡ All Silver Features', '👷 Hire Certified Contractors', '💳 0% EMI up to 6 months', '🎁 Exclusive B2C Discounts']
  },
  {
    id: 'b2c-platinum', name: '💎 PLATINUM', emoji: '💎', price: 6999,
    displayPrice: '₹6,999', billingCycle: 'Half-Yearly', subText: 'Billed every 6 months',
    emiAvailable: true, emiMonths: 12, fastestDelivery: true,
    hireDesigner: true, hireContractor: true, hireArchitect: true,
    border: 'border-[#189D91]', btnColor: 'bg-[#189D91] hover:bg-[#148379] text-white',
    features: ['⚡ All Gold Features', '🏛️ Hire Architects', '💳 EMI up to 12 months', '🌟 VIP Priority Dispatch']
  },
  {
    id: 'b2c-diamond', name: '👑 DIAMOND', emoji: '👑', price: 11999,
    displayPrice: '₹11,999', billingCycle: 'Yearly', subText: 'Billed annually (Best Savings)', bestValue: true,
    emiAvailable: true, emiMonths: 24, fastestDelivery: true,
    hireDesigner: true, hireContractor: true, hireArchitect: true,
    border: 'border-[#4F5DAA]', btnColor: 'bg-[#4F5DAA] hover:bg-[#424E92] text-white',
    features: ['👑 Full VIP: All Hire Services', '⚡ Same-Day Order Dispatch', '💳 0% EMI up to 24 months', '🎉 Zero Delivery Fees (1 Year)']
  }
];

const B2CSubscriptionModal = ({ isOpen, onClose, defaultPlanId = 'b2c-gold', onlySelectedPlan = false }) => {
  const { user, setUser } = useUser();
  const navigate = useNavigate();
  const [selectedPlanId, setSelectedPlanId] = useState(defaultPlanId);
  const [showAllPlans, setShowAllPlans] = useState(!onlySelectedPlan);
  const [loading, setLoading] = useState(false);
  const [loadingPlanId, setLoadingPlanId] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [plans, setPlans] = useState([]);

  useEffect(() => {
    if (defaultPlanId) setSelectedPlanId(defaultPlanId);
  }, [defaultPlanId]);

  useEffect(() => {
    if (isOpen) {
      setShowAllPlans(!onlySelectedPlan);
    }
  }, [isOpen, onlySelectedPlan, defaultPlanId]);

  // Preload Razorpay script when modal opens
  useEffect(() => {
    if (isOpen) {
      loadRazorpayScript();
      api.get('/b2c-subscription/plans')
        .then(res => {
          if (res.data.success && res.data.plans?.length > 0) {
            setPlans(res.data.plans.map(p => ({
              id: p.planId,
              name: p.name,
              emoji: p.emoji || '🚀',
              price: p.price,
              displayPrice: `₹${p.price.toLocaleString()}`,
              billingCycle: p.billingCycle,
              subText: p.description || `Billed ${p.billingCycle.toLowerCase()}`,
              popular: p.popular,
              bestValue: p.bestValue,
              emiAvailable: p.emiAvailable,
              emiMonths: p.emiMonths,
              fastestDelivery: p.fastestDelivery,
              hireDesigner: p.hireDesigner,
              hireContractor: p.hireContractor,
              hireArchitect: p.hireArchitect,
              features: p.features || [],
              border: p.popular ? 'border-[#E6398B]' : p.bestValue ? 'border-[#4F5DAA]' : 'border-gray-300',
              btnColor: p.popular ? 'bg-[#E6398B] hover:bg-[#CC2B78] text-white' : p.bestValue ? 'bg-[#4F5DAA] hover:bg-[#424E92] text-white' : 'bg-[#189D91] hover:bg-[#148379] text-white'
            })));
          }
        })
        .catch(() => {}); // Will fall back to FALLBACK_PLANS
    }
  }, [isOpen]);

  // Re-read the subscription on open, so a plan bought earlier shows even if the saved profile is stale
  useEffect(() => {
    if (!isOpen || !user?.email) return;
    api.get('/b2c-subscription/status')
      .then(res => {
        if (res.data.success) setUser(prev => prev && { ...prev, b2cSubscription: res.data.b2cSubscription });
      })
      .catch(() => {});
  }, [isOpen, user?.email, setUser]);

  const activePlans = plans.length > 0 ? plans : FALLBACK_PLANS;

  const isB2CActive = user?.b2cSubscription?.status === 'active' && user?.b2cSubscription?.endDate && new Date(user.b2cSubscription.endDate) > new Date();
  const currentPlanId = isB2CActive ? user?.b2cSubscription?.planId : null;
  const currentPlanObj = currentPlanId ? activePlans.find(p => p.id === currentPlanId) : null;
  const currentPlanPrice = currentPlanObj ? currentPlanObj.price : -1;

  if (!isOpen) return null;

  const handleSubscribe = async (plan) => {
    setErrorMsg('');
    setSuccessMsg('');
    setSelectedPlanId(plan.id);

    if (!user) {
      onClose();
      navigate('/login', { state: { redirect: window.location.pathname } });
      return;
    }

    try {
      setLoading(true);
      setLoadingPlanId(plan.id);

      const scriptLoaded = await loadRazorpayScript();
      if (!scriptLoaded) {
        setErrorMsg('Failed to load Razorpay payment SDK. Please check your internet connection.');
        setLoading(false);
        setLoadingPlanId(null);
        return;
      }

      const res = await api.post('/b2c-subscription/create-order', { planId: plan.id });
      if (!res.data.success) throw new Error(res.data.message || 'Could not initiate B2C subscription order.');

      const { order, key } = res.data;

      // Function to handle mock/instant activation verification
      const verifyAndActivatePlan = async (orderId, paymentId, signature = 'mock_signature') => {
        const verifyRes = await api.post('/b2c-subscription/verify-payment', {
          planId: plan.id,
          razorpay_order_id: orderId,
          razorpay_payment_id: paymentId,
          razorpay_signature: signature
        });
        if (verifyRes.data.success) {
          setSuccessMsg(`🎉 ${plan.name} Plan Activated! Hire features & express delivery unlocked.`);
          if (verifyRes.data.user) {
            let storedAuth = {};
            try {
              storedAuth = JSON.parse(localStorage.getItem('riddha_user') || '{}') || {};
            } catch {
              storedAuth = {};
            }
            setUser((prev) => {
              const base = prev || user || storedAuth || {};
              const nextUser = {
                ...storedAuth,
                ...base,
                b2cSubscription: verifyRes.data.user.b2cSubscription,
                role: base.role || storedAuth.role || 'user',
                token: storedAuth.token || base.token,
                refreshToken: storedAuth.refreshToken || base.refreshToken,
              };
              localStorage.setItem('riddha_user', JSON.stringify(nextUser));
              return nextUser;
            });
          }
          setTimeout(() => onClose(), 2500);
        } else {
          setErrorMsg(verifyRes.data.message || 'Payment verification failed.');
        }
        setLoading(false);
        setLoadingPlanId(null);
      };

      const cleanPlanName = (plan.name || '').replace(/[^\w\s-]/gi, '').trim() || 'PRO';

      const options = {
        key: key || 'rzp_test_TRZdg2aAOYv4KK',
        amount: order.amount,
        currency: order.currency,
        name: 'Riddha Interio Mart',
        description: `B2C Pro Plan - ${cleanPlanName}`,
        image: '/logo.png',
        order_id: order.id,
        prefill: {
          name: user.fullName || '',
          email: user.email || '',
          contact: user.phone || '9999999999'
        },
        remember_customer: false,
        theme: { color: '#189D91' },
        handler: async (response) => {
          try {
            setLoading(true);
            await verifyAndActivatePlan(
              response.razorpay_order_id,
              response.razorpay_payment_id,
              response.razorpay_signature
            );
          } catch (err) {
            setErrorMsg(err.response?.data?.message || 'Payment verification failed. Please contact support.');
            setLoading(false);
            setLoadingPlanId(null);
          }
        },
        modal: {
          ondismiss: () => {
            setLoading(false);
            setLoadingPlanId(null);
          },
          escape: false,
          backdropclose: false,
          confirm_close: true
        }
      };

      try {
        const rzp = new window.Razorpay(options);
        rzp.on('payment.failed', (response) => {
          setErrorMsg(response.error?.description || 'Payment was cancelled or failed.');
          setLoading(false);
          setLoadingPlanId(null);
        });
        rzp.open();
      } catch (rzpErr) {
        console.error('Razorpay popup failed to open:', rzpErr);
        setErrorMsg('Unable to open Razorpay checkout. Please check your internet connection and try again.');
        setLoading(false);
        setLoadingPlanId(null);
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.message || err.message || 'Failed to initiate purchase.');
      setLoading(false);
      setLoadingPlanId(null);
    }
  };

  const modalContent = (
    <AnimatePresence>
      <div className="fixed inset-0 z-[999999] flex items-center justify-center p-2 md:p-4 overflow-y-auto">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-black/75 backdrop-blur-md z-[999999]"
        />

        {/* Modal */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="relative w-full max-w-7xl bg-white rounded-3xl shadow-2xl overflow-hidden border border-gray-100 my-auto z-[1000000] max-h-[95vh] flex flex-col"
        >
          {/* Header */}
          <div className="bg-gradient-to-r from-[#189D91] via-[#2F7FA0] to-[#4F5DAA] py-4 px-6 text-white text-center relative shrink-0">
            <button onClick={onClose} className="absolute top-3.5 right-4 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-all cursor-pointer">
              <FiX className="w-5 h-5" />
            </button>
            <div className="inline-flex items-center gap-2 px-3 py-0.5 rounded-full bg-white/20 text-white text-[11px] font-black uppercase tracking-wider mb-1.5 backdrop-blur-sm">
              <LuCrown className="w-3.5 h-3.5 text-[#FFC93C]" />
              {isB2CActive ? 'B2C UPGRADE TO PRO PLAN' : 'B2C PRO SUBSCRIPTION'}
            </div>
            <h2 className="text-xl md:text-2xl font-black tracking-tight text-white drop-shadow-sm">
              {isB2CActive ? 'Upgrade to Pro Plan for B2C users' : 'Subscribe to Pro Plan for B2C users'}
            </h2>
            <p className="text-xs md:text-sm text-white/90 font-medium mt-0.5 max-w-xl mx-auto">
              Get Fastest Delivery, EMI options, and unlock Hire Designer, Contractor & Architect services.
            </p>

            {/* Quick Feature Icons */}
            <div className="flex items-center justify-center gap-4 mt-2.5 flex-wrap">
              {[
                { icon: FiZap, label: 'Fastest Delivery' },
                { icon: FiCreditCard, label: 'EMI Options' },
                { icon: LuPalette, label: 'Hire Designer' },
                { icon: LuHammer, label: 'Hire Contractor' },
                { icon: LuBuilding2, label: 'Hire Architect' },
              ].map(({ icon: Icon, label }) => (
                <div key={label} className="flex items-center gap-1.5 text-white/90 text-xs font-bold">
                  <Icon className="w-4 h-4 text-white" />
                  {label}
                </div>
              ))}
            </div>
          </div>

          {/* Messages */}
          {errorMsg && (
            <div className="mx-6 mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold text-center">{errorMsg}</div>
          )}
          {successMsg && (
            <div className="mx-6 mt-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-bold text-center flex items-center justify-center gap-2">
              <FiCheck className="w-5 h-5 text-emerald-600" /> {successMsg}
            </div>
          )}

          {/* Plans Grid */}
          <div className="p-4 md:p-5 lg:px-7 lg:pt-6 lg:pb-5 overflow-y-auto custom-scrollbar flex-1">
            {(() => {
              const displayedPlans = !showAllPlans && selectedPlanId
                ? activePlans.filter((p) => p.id === selectedPlanId)
                : activePlans;
              const isSinglePlanView = displayedPlans.length === 1;
              return (
                <>
                  <div className={isSinglePlanView ? 'max-w-md mx-auto' : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-5'}>
                    {displayedPlans.map((plan) => {
                const isSelected = selectedPlanId === plan.id;
                const isCurrentPlan = isB2CActive && currentPlanId === plan.id;
                const isDowngrade = isB2CActive && currentPlanPrice > -1 && plan.price < currentPlanPrice;
                const isBtnDisabled = loading || isCurrentPlan || isDowngrade;
                return (
                  <div
                    key={plan.id}
                    onClick={() => setSelectedPlanId(plan.id)}
                    className={`relative rounded-2xl p-4 border-2 transition-all cursor-pointer flex flex-col justify-between ${
                      isSelected
                        ? `${plan.border} shadow-xl bg-gradient-to-b from-white to-gray-50/50`
                        : 'border-gray-200 hover:border-gray-300 bg-white hover:shadow-md'
                    }`}
                  >
                    {/* Badges */}
                    {isCurrentPlan && (
                      <span className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap bg-[#189D91] text-white text-[10px] font-black uppercase tracking-wider px-3 py-0.5 rounded-full shadow-sm z-10">
                        Your Plan ✓
                      </span>
                    )}
                    {!isCurrentPlan && plan.popular && (
                      <span className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap bg-[#E6398B] text-white text-[10px] font-black uppercase tracking-wider px-3 py-0.5 rounded-full shadow-sm">
                        Most Popular 🔥
                      </span>
                    )}
                    {!isCurrentPlan && plan.bestValue && (
                      <span className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap bg-[#4F5DAA] text-white text-[10px] font-black uppercase tracking-wider px-3 py-0.5 rounded-full shadow-sm">
                        Best Value 👑
                      </span>
                    )}

                    <div>
                      {/* Plan Header */}
                      <div className="text-center pb-3 border-b border-gray-100">
                        <span className="text-xl mb-0.5 block">{plan.emoji}</span>
                        <h3 className="text-base font-black text-gray-900 tracking-tight">
                          {(plan.name || '').replace(/[^\w\s-]/g, '').trim() || plan.name}
                        </h3>
                        <p className="text-[11px] font-semibold text-gray-500">{plan.billingCycle}</p>
                        <div className="mt-2">
                          <span className="text-2xl font-black text-gray-900">{plan.displayPrice}</span>
                          <span className="text-[11px] text-gray-400 block font-medium mt-0.5">{plan.subText}</span>
                        </div>
                        {/* EMI badge */}
                        {plan.emiAvailable && (
                          <span className="inline-flex items-center gap-1 mt-2 px-2 py-0.5 bg-green-50 text-green-700 rounded-full text-[10px] font-black border border-green-200">
                            <FiCreditCard className="w-3 h-3" />
                            EMI up to {plan.emiMonths} months
                          </span>
                        )}
                      </div>

                      {/* Feature Flags */}
                      <div className="mt-3 grid grid-cols-3 gap-1.5">
                        {[
                          { enabled: plan.fastestDelivery, label: '⚡ Fast', icon: FiTruck },
                          { enabled: plan.hireDesigner, label: '🎨 Design', icon: FiUser },
                          { enabled: plan.hireContractor, label: '👷 Build', icon: LuHammer },
                          { enabled: plan.hireArchitect, label: '🏛️ Arch', icon: LuBuilding2 },
                          { enabled: plan.emiAvailable, label: '💳 EMI', icon: FiCreditCard },
                        ].map(({ enabled, label }) => (
                          <span
                            key={label}
                            className={`text-center text-[9px] font-bold px-1 py-1 rounded-lg ${
                              enabled
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-gray-50 text-gray-300 border border-gray-100'
                            }`}
                          >
                            {label}
                          </span>
                        ))}
                      </div>

                      {/* Features List */}
                      <ul className="py-2.5 space-y-1.5">
                        {plan.features.map((feat, i) => (
                          <li key={i} className="flex items-start gap-2 text-xs text-gray-700 font-medium leading-snug">
                            <FiCheck className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Subscribe Button */}
                    <button
                      disabled={isBtnDisabled}
                      onClick={(e) => { e.stopPropagation(); if (!isBtnDisabled) handleSubscribe(plan); }}
                      className={`w-full mt-3 py-2.5 px-4 rounded-xl font-bold text-xs shadow-md transition-all flex items-center justify-center gap-2 ${
                        isCurrentPlan || isDowngrade 
                          ? 'bg-gray-100 text-gray-400 cursor-not-allowed border border-gray-200 shadow-none' 
                          : plan.btnColor
                      } ${
                        loading ? 'opacity-50 cursor-not-allowed' : (isCurrentPlan || isDowngrade ? '' : 'active:scale-95')
                      }`}
                    >
                      {loading && loadingPlanId === plan.id ? (
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <>
                          {isCurrentPlan ? (
                            <><FiCheck className="w-4 h-4" /> Current Plan</>
                          ) : isDowngrade ? (
                            <>Downgrade Not Allowed</>
                          ) : (
                            <><FiZap className="w-4 h-4" /> {isB2CActive ? 'Upgrade to' : 'Subscribe'} {plan.name.replace(/[^a-zA-Z\s]/g, '').trim()}</>
                          )}
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
                  {isSinglePlanView && activePlans.length > 1 && (
                    <div className="mt-4 text-center">
                      <button
                        type="button"
                        onClick={() => setShowAllPlans(true)}
                        className="text-xs font-bold text-[#189D91] hover:underline cursor-pointer"
                      >
                        Compare all {activePlans.length} plans
                      </button>
                    </div>
                  )}
                </>
              );
            })()}

            {/* Trust Bar */}
            <div className="mt-4 pt-3 border-t border-gray-100 flex flex-wrap items-center justify-center gap-6 text-gray-500 text-xs font-semibold">
              <span className="flex items-center gap-1.5"><FiShield className="text-[#F7941D]" /> 100% Secure Razorpay Checkout</span>
              <span className="flex items-center gap-1.5"><FiTruck className="text-[#189D91]" /> Express Delivery Activated Instantly</span>
              <span className="flex items-center gap-1.5"><FiAward className="text-[#4F5DAA]" /> Hire Professional Services Unlocked</span>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};

export default B2CSubscriptionModal;
