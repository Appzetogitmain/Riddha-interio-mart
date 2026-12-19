import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiUser, FiPackage, FiMapPin, FiSettings, FiLogOut,
  FiChevronRight, FiGift, FiCopy, FiCheck, FiHeart,
  FiShield, FiPhone, FiFileText, FiAlertCircle, FiCompass, FiTruck, FiZap, FiCheckCircle, FiClock,
  FiCreditCard, FiExternalLink, FiBriefcase, FiLayers, FiDollarSign, FiEdit3, FiPlusCircle,
  FiActivity, FiArrowUpRight, FiTool, FiCheckSquare, FiInfo, FiShoppingBag, FiArrowDownLeft, FiRefreshCw, FiShare2, FiRotateCcw
} from 'react-icons/fi';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useUser } from '../data/UserContext';
import { useWishlist } from '../data/WishlistContext';
import ProductCard from '../components/ProductCard';
import { toast } from 'react-hot-toast';
import { 
  LuSparkles, LuPalette, LuLayoutDashboard, LuCalculator, LuCrown, LuHammer, 
  LuBuilding2, LuCircleCheck, LuTriangleAlert, LuBoxes, LuBrain, LuPenTool, 
  LuTrendingUp, LuArrowRight, LuFolderTree, LuBadgeCheck, LuStore, LuReceipt,
  LuFileSpreadsheet, LuMapPinned
} from 'react-icons/lu';
import SubscriptionModal from '../components/SubscriptionModal';
import B2CSubscriptionModal from '../components/B2CSubscriptionModal';
import ProfileBreadcrumb from '../components/ProfileBreadcrumb';
import ProfileDetailsCard from '../components/ProfileDetailsCard';
import ProfileReturnsSection from '../components/ProfileReturnsSection';
import UserWalletSection from '../components/UserWalletSection';
import ProductImage from '../../../shared/components/ProductImage';
import api from '../../../shared/utils/api';
import {
  DEFAULT_FEATURE_VISIBILITY,
  mergeFeatureVisibility,
  isFeatureEnabledForRole
} from '../../../shared/constants/featureVisibility';

/* ── Standard Consumer Menu Items ── */
const consumerMenuItems = [
  { icon: FiUser,    title: 'My Profile',        subtitle: 'View and edit personal information',     link: '/profile/edit' },
  { icon: FiCompass, title: 'My Design Profile',  subtitle: 'View your AI style blueprint & matches',  link: '/designer-quiz/results' },
  { icon: FiPackage, title: 'Orders',             subtitle: 'Track, manage and reorder',              link: '/orders' },
  { icon: FiHeart,   title: 'Wishlist',           subtitle: 'Saved items and collections',            scrollTarget: 'wishlist-section' },
  { icon: FiMapPin,  title: 'Addresses',          subtitle: 'Manage delivery addresses',              link: '/addresses' },
  { icon: FiGift,    title: 'Referral & Rewards', subtitle: 'Earn credits by referring friends',      link: '/referral-rewards' },
  { icon: FiSettings,title: 'Account Settings',   subtitle: 'Privacy, security and preferences',     link: '/profile/edit' },
];

/* ── Enterprise AI Pro Studio Tools List ── */
const enterpriseAITools = [
  { 
    id: 'content-generator',
    icon: LuSparkles, 
    title: 'Seller AI Marketing & Copywriting Studio', 
    subtitle: 'Auto-generate titles, SEO tags, social media copy & email campaigns', 
    link: '/seller/content-generator', 
    badge: 'AI GENIUS',
    accent: 'from-amber-500/20 to-orange-500/20 text-amber-600'
  },
  { 
    id: 'orders-track',
    icon: FiTruck, 
    title: 'Real-Time Order Tracking & AI Maps', 
    subtitle: 'Live GPS truck location, AI estimated arrival predictions & delivery OTP proof', 
    link: '/orders/track', 
    badge: 'LIVE GPS',
    accent: 'from-blue-500/20 to-cyan-500/20 text-blue-600'
  },
  { 
    id: 'quotation-generator',
    icon: FiFileText, 
    title: 'Professional B2B Quotation Generator', 
    subtitle: 'Create GST-compliant legally compliant quotes with payment schedules & AI clauses', 
    link: '/quotation-generator', 
    badge: 'GST READY',
    accent: 'from-teal-500/20 to-emerald-500/20 text-[#189D91]'
  },
  { 
    id: 'boq-generator',
    icon: LuFileSpreadsheet, 
    title: 'BOQ Generator (Bill of Quantities)', 
    subtitle: 'Generate itemized architecture & procurement shopping lists with automated pricing', 
    link: '/boq-generator', 
    badge: 'AUTOMATED',
    accent: 'from-purple-500/20 to-indigo-500/20 text-purple-600'
  },
  { 
    id: 'cost-estimator',
    icon: LuCalculator, 
    title: 'AI Room Cost Estimator', 
    subtitle: 'Itemized material costing, budget estimation tiers & Gemini AI intelligence', 
    link: '/cost-estimator', 
    badge: 'ESTIMATOR',
    accent: 'from-emerald-500/20 to-teal-500/20 text-emerald-600'
  },
  { 
    id: 'projects',
    icon: LuLayoutDashboard, 
    title: 'My Enterprise Projects Studio', 
    subtitle: 'Manage client deliverables, execution milestones, budgets & design specs', 
    link: '/projects', 
    badge: 'STUDIO',
    accent: 'from-sky-500/20 to-blue-500/20 text-sky-600'
  },
  { 
    id: 'client-brief',
    icon: FiFileText, 
    title: 'AI Project Brief Generator', 
    subtitle: '8-section comprehensive interior project design brief with AI synthesis', 
    link: '/client-brief', 
    badge: 'AI DOC',
    accent: 'from-pink-500/20 to-rose-500/20 text-pink-600'
  },
  { 
    id: 'ai-room-visualizer',
    icon: LuSparkles, 
    title: 'AI Room Visualizer & Staging', 
    subtitle: 'Upload space photos and transform styling, textures and furniture with AI', 
    link: '/ai-room-visualizer', 
    badge: 'VISION AI',
    accent: 'from-violet-500/20 to-purple-500/20 text-violet-600'
  },
  { 
    id: 'ai-mood-board',
    icon: LuPalette, 
    title: 'AI Mood Board Generator', 
    subtitle: 'Curate aesthetic style palettes, material textures and color swatches', 
    link: '/ai-mood-board', 
    badge: 'CREATIVE',
    accent: 'from-amber-500/20 to-yellow-500/20 text-amber-600'
  },
  { 
    id: 'designer-quiz',
    icon: FiCompass, 
    title: 'Design Persona & Style Blueprint', 
    subtitle: 'Tailored architectural preferences & matched catalog suggestions', 
    link: '/designer-quiz/results', 
    badge: 'BLUEPRINT',
    accent: 'from-teal-500/20 to-cyan-500/20 text-teal-600'
  }
];

const supportLinks = [
  { title: 'Contact Enterprise Support', icon: FiPhone,      link: '/contact' },
  { title: 'Privacy & Refund Policy',    icon: FiShield,     link: '/policies/refund' },
  { title: 'B2B Terms & Conditions',     icon: FiFileText,   link: '/terms' },
  { title: 'Cancellation Policy',        icon: FiAlertCircle,link: '/policies/cancellation' },
];

/* ── Reusable Wallet Transactions Ledger ── */
const WalletTransactionsLedger = ({ transactions = [], loading = false }) => {
  return (
    <div className="pt-2 space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h4 className="text-base font-black text-slate-900 flex items-center gap-2">
            <LuReceipt className="text-[#189D91]" /> Transaction History & Credit Ledger
          </h4>
          <p className="text-xs text-gray-500 font-medium">
            Complete transaction record of return refunds, referral rewards, and order deductions.
          </p>
        </div>
        <span className="text-xs font-bold text-gray-600 bg-gray-100 px-3 py-1 rounded-full border border-gray-200/60">
          {transactions.length} transaction{transactions.length === 1 ? '' : 's'}
        </span>
      </div>

      {loading ? (
        <div className="py-12 flex flex-col items-center justify-center text-gray-400 space-y-2 bg-gray-50/50 rounded-2xl border border-gray-100">
          <FiClock className="animate-spin text-2xl text-[#189D91]" />
          <p className="text-xs font-medium">Loading ledger transactions...</p>
        </div>
      ) : transactions.length === 0 ? (
        <div className="py-12 text-center bg-gray-50/60 rounded-2xl border border-dashed border-gray-200 p-8 space-y-2">
          <div className="h-12 w-12 rounded-full bg-gray-100 text-gray-400 flex items-center justify-center mx-auto">
            <FiCreditCard className="text-xl" />
          </div>
          <p className="text-sm font-bold text-slate-800">No Transactions Yet</p>
          <p className="text-xs text-gray-500 max-w-sm mx-auto">
            Refund credits from returned orders and referral bonuses will be logged here automatically.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-gray-100 rounded-2xl border border-gray-200/80 overflow-hidden bg-white shadow-sm">
          {transactions.map((tx, idx) => {
            const isCredit = tx.amount > 0 && tx.type !== 'purchase_debit';
            const isRefund = tx.type === 'refund_credit';
            const isReferral = tx.type === 'referral_bonus';
            const isSignup = tx.type === 'signup_bonus';

            return (
              <div key={tx._id || idx} className="p-3.5 sm:p-5 flex items-start justify-between gap-3 sm:gap-4 hover:bg-gray-50/80 transition-colors">
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <div className={`h-9 w-9 sm:h-11 sm:w-11 rounded-xl flex items-center justify-center shrink-0 mt-0.5 shadow-sm ${
                    isRefund 
                      ? 'bg-emerald-50 text-emerald-600 border border-emerald-100'
                      : isReferral
                      ? 'bg-indigo-50 text-indigo-600 border border-indigo-100'
                      : isSignup
                      ? 'bg-amber-50 text-amber-600 border border-amber-100'
                      : isCredit
                      ? 'bg-teal-50 text-teal-600 border border-teal-100'
                      : 'bg-rose-50 text-rose-600 border border-rose-100'
                  }`}>
                    {isRefund ? (
                      <FiRefreshCw className="text-lg" />
                    ) : isReferral ? (
                      <FiGift className="text-lg" />
                    ) : isSignup ? (
                      <LuSparkles className="text-lg" />
                    ) : isCredit ? (
                      <FiArrowDownLeft className="text-xl" />
                    ) : (
                      <FiArrowUpRight className="text-xl" />
                    )}
                  </div>
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                      <span className="text-xs sm:text-sm font-black text-slate-900">
                        {isRefund 
                          ? 'Return Refund Credit' 
                          : isReferral 
                          ? 'Referral Reward' 
                          : isSignup 
                          ? 'Welcome Bonus' 
                          : isCredit 
                          ? 'Wallet Credit' 
                          : 'Order Purchase Debit'}
                      </span>
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                        isCredit 
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80'
                          : 'bg-rose-50 text-rose-700 border border-rose-200/80'
                      }`}>
                        {isCredit ? 'Credit Added' : 'Debited'}
                      </span>
                      {tx.status && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold text-slate-500 bg-gray-100 border border-gray-200/60">
                          {tx.status}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-700 font-medium leading-relaxed">
                      {tx.description}
                    </p>
                    <div className="flex items-center gap-3 text-[11px] text-gray-400 font-medium pt-0.5 flex-wrap">
                      <span className="flex items-center gap-1">
                        <FiClock size={12} />
                        {new Date(tx.createdAt).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </span>
                      {tx.referenceId && (
                        <span className="font-mono text-gray-500 bg-gray-50 px-1.5 py-0.5 rounded border border-gray-200/60 text-[10px]">
                          Ref: #{tx.referenceId.toString().slice(-6).toUpperCase()}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className={`text-sm sm:text-lg font-black tracking-tight ${
                    isCredit ? 'text-emerald-600' : 'text-slate-900'
                  }`}>
                    {isCredit ? '+' : '-'}₹{Math.abs(tx.amount).toLocaleString('en-IN')}
                  </span>
                  <p className="text-[9px] sm:text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-0.5">
                    {isCredit ? 'Added to Balance' : 'Deducted'}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

const RecentOrdersTable = ({ orders = [] }) => {
  const statusColors = {
    Delivered: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    Processing: 'bg-blue-100 text-blue-800 border-blue-200',
    Pending: 'bg-amber-100 text-amber-800 border-amber-200',
    Shipped: 'bg-purple-100 text-purple-800 border-purple-200',
    Cancelled: 'bg-red-100 text-red-800 border-red-200'
  };

  return (
    <div className="border border-gray-200/80 rounded-xl overflow-hidden bg-white">
      <div className="hidden md:grid md:grid-cols-12 gap-3 px-4 py-2.5 bg-gray-50 border-b border-gray-200/80 text-[10px] font-black uppercase tracking-wider text-gray-500">
        <div className="col-span-5">Order / Product</div>
        <div className="col-span-2">Date</div>
        <div className="col-span-2">Status</div>
        <div className="col-span-1 text-right">Amount</div>
        <div className="col-span-2 text-right">Action</div>
      </div>
      <div className="divide-y divide-gray-100">
        {orders.map((order) => {
          const orderDate = new Date(order.createdAt).toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric'
          });
          const items = order.orderItems || [];
          const firstItem = items[0];
          const extraCount = items.length > 1 ? items.length - 1 : 0;
          const itemCount = items.reduce((sum, item) => sum + (item.quantity || 1), 0) || 0;
          const orderName = firstItem?.name || `Order #${order._id.slice(-8).toUpperCase()}`;
          const orderImage = firstItem?.image || firstItem?.product?.images?.[0];
          const statusClass = statusColors[order.status] || 'bg-gray-100 text-gray-800 border-gray-200';

          return (
            <div key={order._id} className="p-3.5 md:px-4 md:py-3 grid grid-cols-1 md:grid-cols-12 gap-3 items-center bg-white hover:bg-gray-50/70 transition-colors">
              <div className="md:col-span-5 flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 rounded-xl border border-gray-200/80 bg-white overflow-hidden shrink-0 flex items-center justify-center p-1">
                  {orderImage ? (
                    <ProductImage src={orderImage} alt={orderName} className="w-full h-full object-contain" />
                  ) : (
                    <FiPackage size={18} className="text-[#189D91]" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate">
                    {orderName}{extraCount > 0 ? ` (+${extraCount} more)` : ''}
                  </p>
                  <p className="text-[11px] text-gray-500 font-medium mt-0.5">
                    #{order.orderId || order.orderNumber || order._id.slice(-8).toUpperCase()} • {itemCount} {itemCount === 1 ? 'item' : 'items'}
                  </p>
                </div>
              </div>

              <div className="md:col-span-2 flex items-center justify-between md:block">
                <span className="md:hidden text-[10px] font-bold uppercase text-gray-400">Date</span>
                <span className="text-xs font-semibold text-slate-700">{orderDate}</span>
              </div>

              <div className="md:col-span-2 flex items-center justify-between md:block">
                <span className="md:hidden text-[10px] font-bold uppercase text-gray-400">Status</span>
                <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${statusClass}`}>
                  {order.status || 'Pending'}
                </span>
              </div>

              <div className="md:col-span-1 flex items-center justify-between md:justify-end">
                <span className="md:hidden text-[10px] font-bold uppercase text-gray-400">Amount</span>
                <p className="text-xs font-black text-slate-900">
                  ₹{Number(order.totalPrice || 0).toLocaleString('en-IN')}
                </p>
              </div>

              <div className="md:col-span-2 flex items-center justify-end">
                <Link
                  to={`/orders/${order._id}`}
                  className="px-3 py-1.5 rounded-lg bg-[#189D91] hover:bg-[#14847a] text-white text-[11px] font-black transition-colors inline-flex items-center gap-1 shadow-sm"
                >
                  Order Details <LuArrowRight size={10} />
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* ══════════════════════════════════════════════════════════════════
   MAIN COMPONENT
   ══════════════════════════════════════════════════════════════════ */
const Profile = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, setUser, logout, addresses } = useUser();
  const [copied, setCopied] = useState(false);
  const [isSubscriptionModalOpen, setIsSubscriptionModalOpen] = useState(false);
  const [isB2CModalOpen, setIsB2CModalOpen] = useState(false);
  const [walletBalance, setWalletBalance] = useState(null);
  const [walletTransactions, setWalletTransactions] = useState([]);
  const [walletWithdrawals, setWalletWithdrawals] = useState([]);
  const [walletLoading, setWalletLoading] = useState(false);

  const handleWalletUpdate = (walletData) => {
    if (!walletData) return;
    setWalletBalance(walletData.balance ?? 0);
    setWalletTransactions(walletData.transactions || []);
    if (Array.isArray(walletData.withdrawals)) {
      setWalletWithdrawals(walletData.withdrawals);
    }
  };
  
  // Active Sidebar Tab
  const [activeTab, setActiveTabState] = useState(() => searchParams.get('tab') || 'overview');

  useEffect(() => {
    const tabFromUrl = searchParams.get('tab') || 'overview';
    setActiveTabState(tabFromUrl);
  }, [searchParams]);

  const setActiveTab = (tabId) => {
    setActiveTabState(tabId);
    if (tabId && tabId !== 'overview') {
      setSearchParams({ tab: tabId }, { replace: true });
    } else {
      setSearchParams({}, { replace: true });
    }
  };
  
  // Business Edit Modal State
  const [isEditingBusiness, setIsEditingBusiness] = useState(false);
  const [businessForm, setBusinessForm] = useState({
    shopName: '',
    gstNumber: '',
    taxationCode: '',
    phone: '',
    fullName: ''
  });
  const [savingBusiness, setSavingBusiness] = useState(false);
  const [recentOrders, setRecentOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [myReturns, setMyReturns] = useState([]);
  const [returnsLoading, setReturnsLoading] = useState(false);
  const [featureVisibility, setFeatureVisibility] = useState(DEFAULT_FEATURE_VISIBILITY);

  useEffect(() => {
    api.get('/settings')
      .then(({ data }) => {
        if (data?.success && data?.data?.featureVisibility) {
          setFeatureVisibility(mergeFeatureVisibility(data.data.featureVisibility));
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    setWalletLoading(true);
    api.get('/wallets/user/me')
      .then(({ data }) => {
        setWalletBalance(data?.data?.balance ?? 0);
        setWalletTransactions(data?.data?.transactions || []);
        setWalletWithdrawals(data?.data?.withdrawals || []);
      })
      .catch(() => {
        setWalletBalance(0);
        setWalletTransactions([]);
        setWalletWithdrawals([]);
      })
      .finally(() => setWalletLoading(false));
  }, []);

  useEffect(() => {
    if (user) {
      setOrdersLoading(true);
      api.get('/orders/my-orders?limit=4')
        .then(({ data }) => {
          if (data?.success) {
            setRecentOrders(data.data || []);
          }
        })
        .catch((err) => console.error('Failed to load recent orders for profile:', err))
        .finally(() => setOrdersLoading(false));

      setReturnsLoading(true);
      api.get('/returns/my-returns?limit=50')
        .then(({ data }) => {
          if (data?.success) {
            setMyReturns(data.data || []);
          }
        })
        .catch((err) => console.error('Failed to load returns for profile:', err))
        .finally(() => setReturnsLoading(false));
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      setBusinessForm({
        shopName: user.businessDetails?.shopName || '',
        gstNumber: user.businessDetails?.gstNumber || '',
        taxationCode: user.businessDetails?.taxationCode || '',
        phone: user.phone || '',
        fullName: user.fullName || user.name || ''
      });
    }
  }, [user]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const copyReferralCode = () => {
    const code = user?.referralCode || 'RIDDHA-2026';
    navigator.clipboard.writeText(code);
    setCopied(true);
    toast.success('Referral code copied!');
    setTimeout(() => setCopied(false), 2000);
  };

  const shareReferralCode = async () => {
    const code = user?.referralCode;
    if (!code) {
      toast.error('Referral code is not available yet.');
      return;
    }
    const shareUrl = `${window.location.origin}/signup?ref=${encodeURIComponent(code)}`;
    const shareText = `Join Riddha Interio Mart using my referral code ${code} and get ₹50 off your first order!`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Join Riddha Interio Mart',
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard.writeText(`${shareText} ${shareUrl}`);
      toast.success('Invite link & referral code copied to share!');
    } catch {
      toast.error('Unable to share referral code right now.');
    }
  };

  const handleSaveBusinessDetails = async (e) => {
    if (e) e.preventDefault();
    setSavingBusiness(true);
    try {
      const payload = {
        fullName: businessForm.fullName,
        phone: businessForm.phone,
        businessDetails: {
          shopName: businessForm.shopName,
          gstNumber: businessForm.gstNumber,
          taxationCode: businessForm.taxationCode,
          isVerified: user.businessDetails?.isVerified || false
        }
      };

      const res = await api.put('/auth/user/profile', payload);
      if (res?.data?.success && res?.data?.data) {
        setUser({
          ...user,
          ...res.data.data
        });
        toast.success('Business details updated successfully!');
        setIsEditingBusiness(false);
      } else {
        toast.success('Business details saved!');
        setUser(prev => ({
          ...prev,
          fullName: businessForm.fullName,
          phone: businessForm.phone,
          businessDetails: {
            ...prev.businessDetails,
            shopName: businessForm.shopName,
            gstNumber: businessForm.gstNumber,
            taxationCode: businessForm.taxationCode
          }
        }));
        setIsEditingBusiness(false);
      }
    } catch (err) {
      console.error('Failed to update business details:', err);
      toast.error(err.response?.data?.error || 'Failed to update business details');
    } finally {
      setSavingBusiness(false);
    }
  };

  const storedSeller = React.useMemo(() => {
    try {
      const s = localStorage.getItem('riddha_seller');
      return s ? JSON.parse(s) : null;
    } catch {
      return null;
    }
  }, []);

  if (!user) {
    if (storedSeller?.role === 'seller') {
      return (
        <div className="min-h-[80vh] flex items-center justify-center bg-slate-50 px-4 py-12">
          <div className="max-w-md w-full bg-white rounded-3xl p-8 border border-slate-200/80 shadow-xl text-center space-y-6">
            <div className="w-16 h-16 rounded-2xl bg-teal-50 border border-teal-100 flex items-center justify-center mx-auto text-[#189D91]">
              <LuStore className="w-8 h-8" />
            </div>

            <div className="space-y-2">
              <span className="text-[10px] font-black uppercase tracking-widest text-[#189D91] bg-teal-50 border border-teal-200/60 px-3 py-1 rounded-full">
                Seller Account Active
              </span>
              <h2 className="text-xl font-black text-slate-900 mt-2">
                {storedSeller.shopName || storedSeller.fullName || 'Merchant Account'}
              </h2>
              <p className="text-xs text-slate-500 font-medium">
                {storedSeller.email}
              </p>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 p-4 rounded-2xl border border-slate-100">
              You are currently signed in as a <strong>Seller / Merchant</strong>. This profile view is designed for retail customers. Your product listings, orders, and store analytics are located in your Merchant Dashboard.
            </p>

            <div className="flex flex-col gap-3 pt-2">
              <button
                onClick={() => navigate('/seller/dashboard')}
                className="w-full py-3 bg-[#189D91] hover:bg-[#14847a] text-white font-bold rounded-xl transition-all text-xs shadow-md shadow-[#189D91]/20 flex items-center justify-center gap-2 cursor-pointer"
              >
                <LuStore className="w-4 h-4" /> Go to Seller Dashboard
              </button>
              <button
                onClick={() => navigate('/login')}
                className="w-full py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl transition-all text-xs flex items-center justify-center gap-2 cursor-pointer"
              >
                <FiUser className="w-4 h-4" /> Sign In with Customer Account
              </button>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="min-h-screen flex items-center justify-center bg-white p-4">
        <div className="text-center space-y-4">
          <FiUser className="h-10 w-10 text-gray-200 mx-auto" />
          <p className="text-sm font-semibold text-gray-400">Please sign in to view your profile</p>
          <button
            onClick={() => navigate('/login')}
            className="px-8 py-2.5 bg-[#189D91] hover:bg-[#14847a] text-white font-bold rounded-xl transition-all text-xs shadow-md"
          >
            Sign In
          </button>
        </div>
      </div>
    );
  }

  // Exact check for enterprise user type (matches 'enterpriser' or 'enterprise')
  const userTypeStr = String(user?.userType || '').toLowerCase().trim();
  const isEnterprise = userTypeStr === 'enterpriser' || userTypeStr === 'enterprise';

  const initials = (user.fullName || user.name || 'U').split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
  const memberSince = new Date(user.createdAt || Date.now()).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });

  const isProActive = isEnterprise && user?.subscription?.status === 'active' && user?.subscription?.endDate && new Date(user.subscription.endDate) > new Date();
  const daysRemaining = isProActive ? Math.max(0, Math.ceil((new Date(user.subscription.endDate) - new Date()) / (1000 * 60 * 60 * 24))) : 0;

  // B2C subscription state
  const isB2CActive = !isEnterprise && user?.b2cSubscription?.status === 'active' && user?.b2cSubscription?.endDate && new Date(user.b2cSubscription.endDate) > new Date();
  const b2cDaysRemaining = isB2CActive ? Math.max(0, Math.ceil((new Date(user.b2cSubscription.endDate) - new Date()) / (1000 * 60 * 60 * 24))) : 0;

  // Admin-configured role-based feature visibility (applied alongside existing subscription conditions)
  const visibleEnterpriseTools = enterpriseAITools.filter((tool) =>
    isFeatureEnabledForRole(featureVisibility, tool.id, 'enterpriser')
  );
  const visibleCustomerTools = enterpriseAITools.filter((tool) =>
    isFeatureEnabledForRole(featureVisibility, tool.id, 'customer')
  );

  /* ══════════════════════════════════════════════════════════════════
     ENTERPRISE B2B DASHBOARD VIEW — only shown when subscription is active
     ══════════════════════════════════════════════════════════════════ */
  if (isEnterprise && isProActive) {
    const sidebarNavGroups = [
      {
        groupTitle: 'ENTERPRISE CORE',
        items: [
          { id: 'overview',   label: 'Dashboard Overview', icon: LuLayoutDashboard, badge: null },
          { id: 'profile',    label: 'My Profile', icon: FiUser, badge: null },
          { id: 'business',   label: 'Business & GST Profile', icon: LuBuilding2, badge: user?.businessDetails?.isVerified ? 'VERIFIED' : null },
          { id: 'ai-tools',   label: 'AI Pro Design Studio', icon: LuSparkles, badge: `${visibleEnterpriseTools.length} TOOLS` },
        ]
      },
      {
        groupTitle: 'PROCUREMENT & ORDERS',
        items: [
          { id: 'orders',     label: 'My Orders', icon: FiPackage, badge: recentOrders?.length ? `${recentOrders.length}` : null },
          { id: 'returns',    label: 'Returns', icon: FiRotateCcw, badge: myReturns?.length ? `${myReturns.length}` : null },
          { id: 'wishlist',   label: 'Wishlist', icon: FiHeart, badge: null },
          { id: 'addresses',  label: 'Addresses', icon: FiMapPin, badge: addresses?.length ? `${addresses.length}` : null },
          { id: 'rfq',        label: 'Bulk RFQ & Custom Quotes', icon: FiFileText, badge: 'B2B' },
        ]
      },
      {
        groupTitle: 'FINANCES & REWARDS',
        items: [
          { id: 'wallet',     label: 'Riddha Enterprise Wallet', icon: FiCreditCard, badge: walletBalance !== null ? `₹${walletBalance}` : null },
          { id: 'referrals',  label: 'Partner Referral Programme', icon: FiGift, badge: '₹100' },
        ]
      },
      {
        groupTitle: 'ACCOUNT & COMPLIANCE',
        items: [
          { id: 'settings',   label: 'Settings & Legal Policies', icon: FiSettings, badge: null },
        ]
      }
    ];

    return (
      <div className="min-h-screen bg-[#F4F6F9] pb-[calc(6.5rem+env(safe-area-inset-bottom,0px))] md:pb-12 text-slate-800">
        
        {/* Enterprise Top Banner / Identity Header */}
        <div className="bg-gradient-to-r from-[#0d2824] via-[#09413b] to-[#125950] text-white border-b border-teal-900/40 px-4 py-5 sm:px-6 lg:px-8 md:py-6 shadow-md">
          <div className="w-full flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            
            {/* Business & User Identity */}
            <div className="flex items-start sm:items-center gap-3.5 w-full md:w-auto min-w-0">
              <div className="relative shrink-0">
                <div className="h-14 w-14 sm:h-16 sm:w-16 md:h-20 md:w-20 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center overflow-hidden shadow-inner">
                  {user.avatar ? (
                    <img src={user.avatar} alt="Avatar" className="h-full w-full object-cover" />
                  ) : (
                    <span className="text-xl sm:text-2xl font-black text-amber-300 tracking-wider">{initials}</span>
                  )}
                </div>
                <button 
                  onClick={() => navigate('/profile/edit')}
                  title="Edit Avatar & Info"
                  className="absolute -bottom-1 -right-1 bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-lg p-1.5 shadow-md transition-all active:scale-90"
                >
                  <FiSettings size={12} />
                </button>
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                  <span className="px-2 sm:px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-400/40 text-amber-300 text-[9px] sm:text-[10px] font-black uppercase tracking-wider flex items-center gap-1">
                    <LuBuilding2 size={11} /> B2B Enterprise Account
                  </span>
                  {user?.businessDetails?.isVerified ? (
                    <span className="px-2 sm:px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-[9px] sm:text-[10px] font-bold uppercase tracking-wider flex items-center gap-1">
                      <LuBadgeCheck size={11} /> Verified GST
                    </span>
                  ) : (
                    <span className="px-2 sm:px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/30 text-amber-200 text-[9px] sm:text-[10px] font-semibold uppercase tracking-wider">
                      Verification In Progress
                    </span>
                  )}
                </div>

                <h1 className="text-lg sm:text-xl md:text-2xl font-sans font-extrabold text-white mt-1.5 leading-snug truncate">
                  {user?.businessDetails?.shopName || user.fullName || user.name || 'Enterprise Client'}
                </h1>
                
                <div className="text-[11px] sm:text-xs text-teal-200/85 font-medium flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1">
                  <span className="truncate max-w-full">{user.email}</span>
                  <span className="hidden sm:inline text-teal-300/60">•</span>
                  <span className="whitespace-nowrap text-teal-100/80">Member Since {memberSince}</span>
                </div>
              </div>
            </div>

            {/* Quick Action Buttons & Status Badge */}
            <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5 w-full md:w-auto shrink-0">
              <button
                onClick={() => setIsSubscriptionModalOpen(true)}
                className="min-h-[42px] px-3 sm:px-4 py-2.5 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black text-[10.5px] sm:text-xs uppercase tracking-wider rounded-xl shadow-lg transition-all active:scale-95 flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <LuCrown className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-950 shrink-0" />
                <span className="truncate">{isProActive ? 'Extend Pro Plan' : 'Unlock AI Pro'}</span>
              </button>

              <Link
                to="/rfq/new"
                className="min-h-[42px] px-3 sm:px-4 py-2.5 bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-[10.5px] sm:text-xs uppercase tracking-wider rounded-xl transition-all flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <FiPlusCircle size={14} className="text-teal-300 shrink-0" />
                <span className="truncate">New Bulk RFQ</span>
              </Link>

              <button
                onClick={handleLogout}
                className="col-span-2 sm:col-span-1 min-h-[42px] px-3 sm:px-4 py-2.5 bg-red-500/15 hover:bg-red-500/25 border border-red-300/30 text-red-100 font-bold text-[10.5px] sm:text-xs uppercase tracking-wider rounded-xl transition-all flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <FiLogOut size={14} className="shrink-0" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>

        {/* ── Dashboard Main Layout: Left Sidebar + Right Selected Panel ── */}
        <div className="w-full px-4 sm:px-6 lg:px-8 mt-4 sm:mt-6 space-y-4">
          <ProfileBreadcrumb
            currentLabel={
              activeTab === 'overview'
                ? 'Profile'
                : (sidebarNavGroups.flatMap(g => g.items).find(i => i.id === activeTab)?.label || 'Profile')
            }
            defaultParent={activeTab === 'overview' ? null : { label: 'Profile', path: '/profile' }}
            onItemClick={(item) => { if (item.path === '/profile') setActiveTab('overview'); }}
          />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6">

            {/* ═══════════════════════════════════════
               LEFT SIDEBAR (Navigation Menu)
               ═══════════════════════════════════════ */}
            <aside className="lg:col-span-4 xl:col-span-3 space-y-4">
              
              {/* Mobile Horizontal Navigation Strip */}
              <div className="lg:hidden flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
                {sidebarNavGroups.flatMap(g => g.items).map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => setActiveTab(item.id)}
                      className={`shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold transition-all ${
                        isActive 
                          ? 'bg-[#189D91] text-white shadow-sm' 
                          : 'bg-white text-slate-600 border border-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      <Icon size={14} />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Desktop Sticky Vertical Navigation Card */}
              <div className="hidden lg:block bg-white rounded-2xl border border-gray-200/80 shadow-sm p-3.5 sticky top-20 space-y-5">
                
                {/* Enterprise Quick Header in Sidebar */}
                <div className="p-3 bg-gradient-to-br from-teal-50 to-emerald-50 rounded-xl border border-teal-100 flex items-center justify-between">
                  <div>
                    <p className="text-[10px] font-black text-[#189D91] uppercase tracking-widest">B2B Profile Dashboard</p>
                    <p className="text-xs font-bold text-slate-800 truncate max-w-[170px]">
                      {user.businessDetails?.shopName || user.fullName || 'Business Portal'}
                    </p>
                  </div>
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse ring-4 ring-emerald-100" />
                </div>

                {/* Navigation Groups */}
                <div className="space-y-4">
                  {sidebarNavGroups.map((group, gIdx) => (
                    <div key={gIdx} className="space-y-1">
                      <p className="px-3 text-[9.5px] font-black tracking-wider text-gray-400 uppercase">
                        {group.groupTitle}
                      </p>
                      <div className="space-y-1">
                        {group.items.map((item) => {
                          const Icon = item.icon;
                          const isActive = activeTab === item.id;
                          return (
                            <button
                              key={item.id}
                              onClick={() => setActiveTab(item.id)}
                              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition-all text-left group ${
                                isActive
                                  ? 'bg-[#189D91] text-white shadow-sm font-black'
                                  : 'text-slate-600 hover:bg-slate-50 hover:text-[#189D91]'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 truncate">
                                <Icon size={16} className={isActive ? 'text-white' : 'text-slate-400 group-hover:text-[#189D91] transition-colors'} />
                                <span className="truncate">{item.label}</span>
                              </div>
                              {item.badge && (
                                <span className={`text-[9px] px-1.5 py-0.5 rounded-md font-black uppercase tracking-wider ${
                                  isActive ? 'bg-white/20 text-white' : 'bg-teal-50 text-[#189D91] border border-teal-100'
                                }`}>
                                  {item.badge}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Sidebar Bottom Controls */}
                <div className="pt-3 border-t border-gray-100 space-y-2">
                  <button
                    onClick={() => setIsSubscriptionModalOpen(true)}
                    className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-bold transition-all"
                  >
                    <LuCrown className="text-amber-600" size={14} /> AI Membership Plans
                  </button>

                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl border border-red-100 text-red-600 hover:bg-red-50 text-xs font-bold transition-all"
                  >
                    <FiLogOut size={13} /> Sign Out
                  </button>
                </div>

              </div>
            </aside>

            {/* ═══════════════════════════════════════
               RIGHT CONTENT PANEL (Selected Details)
               ═══════════════════════════════════════ */}
            <main className="lg:col-span-8 xl:col-span-9 space-y-6">
              <AnimatePresence mode="wait">
                
                {/* TAB 1: DASHBOARD OVERVIEW */}
                {activeTab === 'overview' && (
                  <motion.div
                    key="overview"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.18 }}
                    className="space-y-6"
                  >
                    {/* Membership Pro Banner */}
                    {isProActive ? (
                      <div className="bg-gradient-to-r from-[#003d33] via-[#189D91] to-[#28a399] rounded-2xl p-4 sm:p-6 text-white shadow-lg relative overflow-hidden">
                        <div className="absolute -top-10 -right-10 w-44 h-44 bg-amber-400/20 rounded-full blur-2xl pointer-events-none" />
                        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3.5 sm:gap-4 relative z-10">
                          <div className="flex items-start sm:items-center gap-3">
                            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center font-black shadow-md shrink-0">
                              <LuCrown className="w-5 h-5 sm:w-6 sm:h-6" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-[11px] sm:text-xs font-black text-amber-300 uppercase tracking-widest">
                                  {user.subscription?.planName || 'RIDDHA AI PRO'}
                                </span>
                                <span className="px-2 py-0.5 rounded-full bg-emerald-400/20 text-emerald-300 border border-emerald-400/30 text-[9px] font-black uppercase tracking-wider">
                                  ACTIVE PLAN
                                </span>
                              </div>
                              <h3 className="text-base sm:text-lg font-sans font-extrabold text-white mt-0.5 leading-snug">Enterprise AI Pro Studio Unlocked</h3>
                              <p className="text-[11px] sm:text-xs text-teal-100 font-medium flex items-center gap-1.5 mt-1">
                                <FiClock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                                <span>Valid until {new Date(user.subscription.endDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })} ({daysRemaining} days remaining)</span>
                              </p>
                            </div>
                          </div>
                          <button
                            onClick={() => setIsSubscriptionModalOpen(true)}
                            className="w-full sm:w-auto px-4 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl shadow-md transition-all active:scale-95 flex items-center justify-center gap-1.5 shrink-0"
                          >
                            <FiZap className="w-4 h-4" /> Manage Plan
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-teal-950 rounded-2xl p-4 sm:p-6 text-white shadow-lg relative overflow-hidden border border-slate-700/50">
                        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                          <div className="flex items-start gap-3.5">
                            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-amber-400/20 border border-amber-400/40 text-amber-300 flex items-center justify-center font-black shrink-0 mt-0.5">
                              <LuCrown className="w-5 h-5 sm:w-6 sm:h-6" />
                            </div>
                            <div>
                              <span className="text-[10px] font-black text-amber-300 uppercase tracking-widest bg-amber-400/10 px-2.5 py-0.5 rounded-full border border-amber-400/20">
                                PRO MEMBERSHIP REQUIRED • AI FEATURES
                              </span>
                              <h3 className="text-base sm:text-lg font-sans font-extrabold text-white mt-1">Unlock All 10 Enterprise AI Tools</h3>
                              <p className="text-xs text-slate-300 font-medium max-w-lg mt-0.5 leading-relaxed">
                                Subscribe to Silver, Gold, Platinum or Diamond to unlock AI Design Blueprint, Cost Estimator, BOQ Generator, Quotations & Project Studio!
                              </p>
                            </div>
                          </div>
                          <button
                            onClick={() => setIsSubscriptionModalOpen(true)}
                            className="w-full sm:w-auto px-5 py-3 bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl shadow-lg transition-all active:scale-95 flex items-center justify-center gap-2 shrink-0"
                          >
                            <FiZap className="w-4 h-4" /> Upgrade Plan 👑
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Quick Metric Cards */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
                      <div className="bg-white rounded-2xl p-3.5 sm:p-4 border border-gray-200/80 shadow-sm flex flex-col justify-between gap-2">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider truncate">Enterprise Wallet</p>
                          <div className="w-7 h-7 rounded-lg bg-teal-50 text-[#189D91] flex items-center justify-center shrink-0">
                            <FiCreditCard size={14} />
                          </div>
                        </div>
                        <h4 className="text-lg sm:text-xl font-sans font-extrabold text-slate-900 tracking-tight">
                          {walletBalance === null ? '...' : `₹${walletBalance.toLocaleString('en-IN')}`}
                        </h4>
                        <button onClick={() => setActiveTab('wallet')} className="text-[11px] font-bold text-[#189D91] hover:underline flex items-center gap-1 w-fit">
                          View details <LuArrowRight size={11} />
                        </button>
                      </div>

                      <div className="bg-white rounded-2xl p-3.5 sm:p-4 border border-gray-200/80 shadow-sm flex flex-col justify-between gap-2">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider truncate">Business GST</p>
                          <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                            <LuBuilding2 size={14} />
                          </div>
                        </div>
                        <h4 className="text-[11.5px] sm:text-xs font-mono font-bold text-slate-900 truncate">
                          {user.businessDetails?.gstNumber || 'Not Linked'}
                        </h4>
                        <button onClick={() => setActiveTab('business')} className="text-[11px] font-bold text-blue-600 hover:underline flex items-center gap-1 w-fit">
                          Manage GST <LuArrowRight size={11} />
                        </button>
                      </div>

                      <div className="bg-white rounded-2xl p-3.5 sm:p-4 border border-gray-200/80 shadow-sm flex flex-col justify-between gap-2">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider truncate">Delivery Sites</p>
                          <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                            <FiMapPin size={14} />
                          </div>
                        </div>
                        <h4 className="text-lg sm:text-xl font-sans font-extrabold text-slate-900 tracking-tight">
                          {addresses?.length || 0} {(addresses?.length || 0) === 1 ? 'Location' : 'Locations'}
                        </h4>
                        <button onClick={() => setActiveTab('addresses')} className="text-[11px] font-bold text-amber-600 hover:underline flex items-center gap-1 w-fit">
                          Manage sites <LuArrowRight size={11} />
                        </button>
                      </div>

                      <div className="bg-white rounded-2xl p-3.5 sm:p-4 border border-gray-200/80 shadow-sm flex flex-col justify-between gap-2">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider truncate">AI Pro Tools</p>
                          <div className="w-7 h-7 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
                            <LuSparkles size={14} />
                          </div>
                        </div>
                        <h4 className="text-lg sm:text-xl font-sans font-extrabold text-slate-900 tracking-tight">{visibleEnterpriseTools.length} AI Tools</h4>
                        <button onClick={() => setActiveTab('ai-tools')} className="text-[11px] font-bold text-purple-600 hover:underline flex items-center gap-1 w-fit">
                          Launch Studio <LuArrowRight size={11} />
                        </button>
                      </div>
                    </div>

                    {/* ══════════════════════════════════════════════════════════════
                       ACTIVE SUBSCRIPTION PRIVILEGES & BENEFITS SHOWCASE
                       ══════════════════════════════════════════════════════════════ */}
                    {isProActive && (
                      <div className="bg-white rounded-2xl p-4 sm:p-6 border border-teal-200/90 shadow-sm space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-100 pb-3">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-black uppercase tracking-wider flex items-center gap-1">
                                <LuCrown size={12} className="text-amber-600" /> Active Plan: {user.subscription?.planName || 'ENTERPRISE PRO'}
                              </span>
                              <span className="text-[11px] sm:text-xs text-gray-500 font-medium">
                                Valid until {new Date(user.subscription.endDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })} ({daysRemaining} days left)
                              </span>
                            </div>
                            <h3 className="text-sm sm:text-base font-sans font-extrabold text-slate-900 flex items-center gap-2">
                              Your Unlocked Plan Privileges & Subscription Benefits
                            </h3>
                          </div>
                          <button
                            onClick={() => setIsSubscriptionModalOpen(true)}
                            className="text-xs font-bold text-[#189D91] hover:underline flex items-center gap-1 self-start sm:self-auto shrink-0"
                          >
                            Manage Plan <LuArrowRight size={12} />
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 pt-1">
                          <div className="p-3.5 rounded-xl bg-gradient-to-br from-amber-50 to-orange-50 border border-amber-200/70 flex items-start gap-3">
                            <div className="w-9 h-9 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0 shadow-sm font-black text-base">
                              🏷️
                            </div>
                            <div>
                              <h4 className="text-xs font-black text-slate-900">B2B Wholesale Price Tier</h4>
                              <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                                Discounted commercial volume pricing on hardware, furniture & materials across the catalog.
                              </p>
                            </div>
                          </div>

                          <div className="p-3.5 rounded-xl bg-gradient-to-br from-purple-50 to-indigo-50 border border-purple-200/70 flex items-start gap-3">
                            <div className="w-9 h-9 rounded-xl bg-purple-600 text-white flex items-center justify-center shrink-0 shadow-sm font-black">
                              <LuSparkles size={16} />
                            </div>
                            <div>
                              <h4 className="text-xs font-black text-slate-900">10 AI Studio Tools Included</h4>
                              <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                                Complete access to Cost Estimator, automated BOQ Generator, Quotations & 3D Staging.
                              </p>
                            </div>
                          </div>

                          <div className="p-3.5 rounded-xl bg-gradient-to-br from-teal-50 to-emerald-50 border border-teal-200/70 flex items-start gap-3">
                            <div className="w-9 h-9 rounded-xl bg-[#189D91] text-white flex items-center justify-center shrink-0 shadow-sm font-black">
                              <FiTruck size={16} />
                            </div>
                            <div>
                              <h4 className="text-xs font-black text-slate-900">Priority Express Dispatch</h4>
                              <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                                Jump the dispatch queue with live GPS driver tracking & secure OTP delivery verification.
                              </p>
                            </div>
                          </div>

                          <div className="p-3.5 rounded-xl bg-gradient-to-br from-blue-50 to-cyan-50 border border-blue-200/70 flex items-start gap-3">
                            <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-sm font-black">
                              <LuReceipt size={16} />
                            </div>
                            <div>
                              <h4 className="text-xs font-black text-slate-900">GST Input Tax Credit (ITC)</h4>
                              <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                                100% compliant business GST tax invoices downloadable instantly for business tax write-offs.
                              </p>
                            </div>
                          </div>

                          <div className="p-3.5 rounded-xl bg-gradient-to-br from-emerald-50 to-teal-50 border border-emerald-200/70 flex items-start gap-3">
                            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-sm font-black">
                              <FiCreditCard size={16} />
                            </div>
                            <div>
                              <h4 className="text-xs font-black text-slate-900">0% Interest Credit & EMI</h4>
                              <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                                Flexible payment schedules and zero-cost installment options on large project procurements.
                              </p>
                            </div>
                          </div>

                          <div className="p-3.5 rounded-xl bg-gradient-to-br from-rose-50 to-pink-50 border border-rose-200/70 flex items-start gap-3">
                            <div className="w-9 h-9 rounded-xl bg-rose-500 text-white flex items-center justify-center shrink-0 shadow-sm font-black">
                              <FiPhone size={16} />
                            </div>
                            <div>
                              <h4 className="text-xs font-black text-slate-900">Dedicated Account Support</h4>
                              <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                                Priority telephone, email and WhatsApp assistance for custom RFQs and project orders.
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* ══════════════════════════════════════════════════════════════
                       MY ACCOUNT & SHOPPING HUB (Classic Profile Options)
                       ══════════════════════════════════════════════════════════════ */}
                    <div className="bg-white rounded-2xl p-4 sm:p-6 border border-gray-200/80 shadow-sm space-y-4">
                      <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                        <div>
                          <h3 className="text-sm sm:text-base font-sans font-extrabold text-slate-900 flex items-center gap-2">
                            <FiUser className="text-[#189D91]" /> My Account & Shopping Hub
                          </h3>
                          <p className="text-[11px] sm:text-xs text-gray-500 font-medium mt-0.5">
                            Classic profile shortcuts to your orders, saved wishlist items, delivery locations, and account settings
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-3.5">
                        {/* My Orders */}
                        <Link
                          to="/orders"
                          className="p-4 rounded-xl border border-gray-100 hover:border-[#189D91]/60 hover:bg-teal-50/20 transition-all flex items-center justify-between group shadow-sm bg-white"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-teal-50 text-[#189D91] flex items-center justify-center group-hover:scale-105 transition-transform">
                              <FiPackage size={18} />
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <p className="text-xs font-black text-slate-800 group-hover:text-[#189D91] transition-colors">My Orders</p>
                                {recentOrders.length > 0 && (
                                  <span className="px-1.5 py-0.5 rounded bg-teal-100 text-[#189D91] text-[9px] font-black">
                                    {recentOrders.length} Recent
                                  </span>
                                )}
                              </div>
                              <p className="text-[10px] text-gray-400 mt-0.5">Track status, reorder & invoices</p>
                            </div>
                          </div>
                          <FiChevronRight size={14} className="text-gray-300 group-hover:text-[#189D91] transition-colors" />
                        </Link>

                        {/* My Wishlist */}
                        <button
                          onClick={() => setActiveTab('wishlist')}
                          className="p-4 rounded-xl border border-gray-100 hover:border-pink-300 hover:bg-pink-50/20 transition-all flex items-center justify-between group shadow-sm text-left bg-white"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-pink-50 text-pink-600 flex items-center justify-center group-hover:scale-105 transition-transform">
                              <FiHeart size={18} />
                            </div>
                            <div>
                              <p className="text-xs font-black text-slate-800 group-hover:text-pink-600 transition-colors">My Wishlist</p>
                              <p className="text-[10px] text-gray-400 mt-0.5">Saved materials & furniture</p>
                            </div>
                          </div>
                          <FiChevronRight size={14} className="text-gray-300 group-hover:text-pink-600 transition-colors" />
                        </button>

                        {/* Delivery Addresses */}
                        <button
                          onClick={() => setActiveTab('addresses')}
                          className="p-4 rounded-xl border border-gray-100 hover:border-amber-300 hover:bg-amber-50/20 transition-all flex items-center justify-between group shadow-sm text-left bg-white"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center group-hover:scale-105 transition-transform">
                              <FiMapPin size={18} />
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <p className="text-xs font-black text-slate-800 group-hover:text-amber-600 transition-colors">Delivery Addresses</p>
                                {addresses?.length > 0 && (
                                  <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-black">
                                    {addresses.length} Sites
                                  </span>
                                )}
                              </div>
                              <p className="text-[10px] text-gray-400 mt-0.5">Manage delivery sites & locations</p>
                            </div>
                          </div>
                          <FiChevronRight size={14} className="text-gray-300 group-hover:text-amber-600 transition-colors" />
                        </button>

                        {/* Riddha Wallet */}
                        <button
                          onClick={() => setActiveTab('wallet')}
                          className="p-4 rounded-xl border border-gray-100 hover:border-emerald-300 hover:bg-emerald-50/20 transition-all flex items-center justify-between group shadow-sm text-left bg-white"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:scale-105 transition-transform">
                              <FiCreditCard size={18} />
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <p className="text-xs font-black text-slate-800 group-hover:text-emerald-600 transition-colors">Riddha Wallet</p>
                                {walletBalance !== null && (
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[9px] font-black">
                                    ₹{walletBalance}
                                  </span>
                                )}
                              </div>
                              <p className="text-[10px] text-gray-400 mt-0.5">Cashback, refunds & credits</p>
                            </div>
                          </div>
                          <FiChevronRight size={14} className="text-gray-300 group-hover:text-emerald-600 transition-colors" />
                        </button>

                        {/* Referral & Rewards */}
                        <button
                          onClick={() => setActiveTab('referrals')}
                          className="p-4 rounded-xl border border-gray-100 hover:border-purple-300 hover:bg-purple-50/20 transition-all flex items-center justify-between group shadow-sm text-left bg-white"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center group-hover:scale-105 transition-transform">
                              <FiGift size={18} />
                            </div>
                            <div>
                              <p className="text-xs font-black text-slate-800 group-hover:text-purple-600 transition-colors">Referral & Rewards</p>
                              <p className="text-[10px] text-gray-400 mt-0.5">Share code & earn reward cash</p>
                            </div>
                          </div>
                          <FiChevronRight size={14} className="text-gray-300 group-hover:text-purple-600 transition-colors" />
                        </button>

                        {/* Account Settings / Edit Profile */}
                        <Link
                          to="/profile/edit"
                          className="p-4 rounded-xl border border-gray-100 hover:border-blue-300 hover:bg-blue-50/20 transition-all flex items-center justify-between group shadow-sm bg-white"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center group-hover:scale-105 transition-transform">
                              <FiSettings size={18} />
                            </div>
                            <div>
                              <p className="text-xs font-black text-slate-800 group-hover:text-blue-600 transition-colors">Account Settings</p>
                              <p className="text-[10px] text-gray-400 mt-0.5">Personal info, security & preferences</p>
                            </div>
                          </div>
                          <FiChevronRight size={14} className="text-gray-300 group-hover:text-blue-600 transition-colors" />
                        </Link>
                      </div>
                    </div>

                    {/* ══════════════════════════════════════════════════════════════
                       RECENT ORDERS PREVIEW (Live Order Status & Quick Reorder)
                       ══════════════════════════════════════════════════════════════ */}
                    <div className="bg-white rounded-2xl p-4 sm:p-6 border border-gray-200/80 shadow-sm space-y-4">
                      <div className="flex items-start sm:items-center justify-between gap-2 border-b border-gray-100 pb-3">
                        <div className="min-w-0">
                          <h3 className="text-sm sm:text-base font-sans font-extrabold text-slate-900 flex items-center gap-2">
                            <FiPackage className="text-[#189D91] shrink-0" /> Recent Orders & Status
                          </h3>
                          <p className="text-[11px] sm:text-xs text-gray-500 font-medium mt-0.5">Your placed orders, tracking numbers, and delivery milestones</p>
                        </div>
                        <Link
                          to="/orders"
                          className="text-xs font-bold text-[#189D91] hover:underline flex items-center gap-1 shrink-0 whitespace-nowrap"
                        >
                          View All <LuArrowRight size={12} />
                        </Link>
                      </div>

                      {ordersLoading ? (
                        <div className="py-8 text-center text-xs font-medium text-gray-400">Loading your orders...</div>
                      ) : recentOrders.length > 0 ? (
                        <RecentOrdersTable orders={recentOrders} />
                      ) : (
                        <div className="py-8 text-center space-y-2">
                          <FiShoppingBag className="w-8 h-8 text-gray-300 mx-auto" />
                          <p className="text-xs font-semibold text-gray-500">No orders placed yet</p>
                          <Link
                            to="/categories"
                            className="inline-block px-4 py-2 bg-[#189D91] text-white text-xs font-bold rounded-xl shadow-sm hover:bg-[#14847a] transition-all"
                          >
                            Explore Catalog
                          </Link>
                        </div>
                      )}
                    </div>

                    {/* Quick AI Studio Shortcuts Grid */}
                    <div className="bg-white rounded-2xl p-4 sm:p-5 border border-gray-200/80 shadow-sm space-y-4">
                      <div className="flex items-start sm:items-center justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-sm sm:text-base font-sans font-extrabold text-slate-900">Enterprise AI Studio Suite</h3>
                          <p className="text-[11px] sm:text-xs text-gray-500 font-medium mt-0.5">1-click access to all AI architecture, costing, and quotation tools</p>
                        </div>
                        <button 
                          onClick={() => setActiveTab('ai-tools')}
                          className="text-xs font-bold text-[#189D91] hover:underline flex items-center gap-1 shrink-0 whitespace-nowrap"
                        >
                          View All {visibleEnterpriseTools.length} <LuArrowRight size={12} />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                        {visibleEnterpriseTools.slice(0, 6).map((tool) => {
                          const Icon = tool.icon;
                          return (
                            <Link
                              key={tool.id}
                              to={tool.link}
                              className="p-3.5 rounded-xl border border-gray-100 hover:border-[#189D91]/40 hover:bg-teal-50/20 transition-all flex items-start gap-3 group"
                            >
                              <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${tool.accent} flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform`}>
                                <Icon size={16} />
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-bold text-slate-800 group-hover:text-[#189D91] truncate transition-colors">
                                  {tool.title}
                                </p>
                                <p className="text-[10px] text-gray-400 line-clamp-1 mt-0.5">{tool.subtitle}</p>
                              </div>
                            </Link>
                          );
                        })}
                      </div>
                    </div>

                    {/* Quick Enterprise Shortcuts */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <Link
                        to="/orders"
                        className="bg-white p-4 rounded-2xl border border-gray-200/80 shadow-sm hover:border-[#189D91]/50 transition-all flex items-center justify-between group"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-teal-50 text-[#189D91] flex items-center justify-center group-hover:scale-105 transition-transform">
                            <FiPackage size={18} />
                          </div>
                          <div>
                            <p className="text-xs font-black text-slate-800">Track & Reorder</p>
                            <p className="text-[10px] text-gray-400">All procurement orders</p>
                          </div>
                        </div>
                        <FiChevronRight size={14} className="text-gray-300 group-hover:text-[#189D91] transition-colors" />
                      </Link>

                      <Link
                        to="/rfq/new"
                        className="bg-white p-4 rounded-2xl border border-gray-200/80 shadow-sm hover:border-[#189D91]/50 transition-all flex items-center justify-between group"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center group-hover:scale-105 transition-transform">
                            <FiFileText size={18} />
                          </div>
                          <div>
                            <p className="text-xs font-black text-slate-800">Request Custom RFQ</p>
                            <p className="text-[10px] text-gray-400">Volume wholesale quotes</p>
                          </div>
                        </div>
                        <FiChevronRight size={14} className="text-gray-300 group-hover:text-blue-600 transition-colors" />
                      </Link>

                      <Link
                        to="/quotation-generator"
                        className="bg-white p-4 rounded-2xl border border-gray-200/80 shadow-sm hover:border-[#189D91]/50 transition-all flex items-center justify-between group"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center group-hover:scale-105 transition-transform">
                            <LuReceipt size={18} />
                          </div>
                          <div>
                            <p className="text-xs font-black text-slate-800">GST Quotations</p>
                            <p className="text-[10px] text-gray-400">Export client estimates</p>
                          </div>
                        </div>
                        <FiChevronRight size={14} className="text-gray-300 group-hover:text-amber-600 transition-colors" />
                      </Link>
                    </div>

                  </motion.div>
                )}

                {/* TAB: MY PROFILE */}
                {activeTab === 'profile' && (
                  <motion.div
                    key="profile"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.18 }}
                  >
                    <ProfileDetailsCard user={user} isEnterprise={isEnterprise} memberSince={memberSince} addresses={addresses} />
                  </motion.div>
                )}

                {/* TAB 2: BUSINESS & GST PROFILE */}
                {activeTab === 'business' && (
                  <motion.div
                    key="business"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.18 }}
                    className="space-y-6"
                  >
                    <div className="bg-white rounded-2xl p-4 sm:p-6 border border-gray-200/80 shadow-sm space-y-5 sm:space-y-6">
                      <div className="flex items-center justify-between flex-wrap gap-3 sm:gap-4 border-b border-gray-100 pb-4">
                        <div>
                          <h3 className="text-base sm:text-lg font-sans font-extrabold text-slate-900 flex items-center gap-2">
                            <LuBuilding2 className="text-[#189D91]" /> Enterprise Business Profile
                          </h3>
                          <p className="text-xs text-gray-500 font-medium">
                            Manage your legal entity name, GSTIN number, and taxation identifiers for wholesale orders.
                          </p>
                        </div>
                        <button
                          onClick={() => setIsEditingBusiness(!isEditingBusiness)}
                          className="px-4 py-2 rounded-xl bg-teal-50 text-[#189D91] hover:bg-teal-100 font-bold text-xs flex items-center gap-1.5 transition-colors"
                        >
                          <FiEdit3 size={13} /> {isEditingBusiness ? 'Cancel Editing' : 'Edit Business Info'}
                        </button>
                      </div>

                      {/* View or Edit Business Details */}
                      {isEditingBusiness ? (
                        <form onSubmit={handleSaveBusinessDetails} className="space-y-4 pt-2">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-1">
                              <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Company / Shop Legal Name *</label>
                              <input
                                type="text"
                                required
                                value={businessForm.shopName}
                                onChange={e => setBusinessForm({ ...businessForm, shopName: e.target.value })}
                                placeholder="e.g. Apex Interiors Pvt Ltd"
                                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm font-medium focus:outline-none focus:border-[#189D91] transition-colors"
                              />
                            </div>

                            <div className="space-y-1">
                              <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Authorized Representative Name</label>
                              <input
                                type="text"
                                value={businessForm.fullName}
                                onChange={e => setBusinessForm({ ...businessForm, fullName: e.target.value })}
                                placeholder="Contact person full name"
                                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm font-medium focus:outline-none focus:border-[#189D91] transition-colors"
                              />
                            </div>

                            <div className="space-y-1">
                              <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">GSTIN Number</label>
                              <input
                                type="text"
                                value={businessForm.gstNumber}
                                onChange={e => setBusinessForm({ ...businessForm, gstNumber: e.target.value.toUpperCase() })}
                                placeholder="e.g. 19ABCDE1234F1Z5"
                                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm font-medium uppercase focus:outline-none focus:border-[#189D91] transition-colors"
                              />
                            </div>

                            <div className="space-y-1">
                              <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Taxation Code / PAN</label>
                              <input
                                type="text"
                                value={businessForm.taxationCode}
                                onChange={e => setBusinessForm({ ...businessForm, taxationCode: e.target.value.toUpperCase() })}
                                placeholder="e.g. ABCDE1234F"
                                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm font-medium uppercase focus:outline-none focus:border-[#189D91] transition-colors"
                              />
                            </div>

                            <div className="space-y-1 md:col-span-2">
                              <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Registered Business Phone</label>
                              <input
                                type="tel"
                                value={businessForm.phone}
                                onChange={e => setBusinessForm({ ...businessForm, phone: e.target.value })}
                                placeholder="10-digit mobile number"
                                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm font-medium focus:outline-none focus:border-[#189D91] transition-colors"
                              />
                            </div>
                          </div>

                          <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100">
                            <button
                              type="button"
                              onClick={() => setIsEditingBusiness(false)}
                              className="px-4 py-2.5 rounded-xl border border-gray-200 text-xs font-bold text-gray-600 hover:bg-gray-50"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              disabled={savingBusiness}
                              className="px-6 py-2.5 rounded-xl bg-[#189D91] hover:bg-[#14847a] text-white text-xs font-black shadow-md transition-all active:scale-95 disabled:opacity-50"
                            >
                              {savingBusiness ? 'Saving Changes...' : 'Save Business Info'}
                            </button>
                          </div>
                        </form>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                          <div className="p-4 rounded-2xl bg-gray-50/70 border border-gray-100 space-y-1">
                            <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider">Company / Shop Name</p>
                            <p className="text-base font-black text-slate-800">
                              {user?.businessDetails?.shopName || 'Not Provided'}
                            </p>
                          </div>

                          <div className="p-4 rounded-2xl bg-gray-50/70 border border-gray-100 space-y-1">
                            <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider">GSTIN Number</p>
                            <div className="flex items-center gap-2">
                              <p className="text-base font-mono font-bold text-slate-800">
                                {user?.businessDetails?.gstNumber || 'Not Provided'}
                              </p>
                              {user?.businessDetails?.gstNumber && (
                                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[9px] font-black">VALID FORMAT</span>
                              )}
                            </div>
                          </div>

                          <div className="p-4 rounded-2xl bg-gray-50/70 border border-gray-100 space-y-1">
                            <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider">Taxation Identifier / PAN</p>
                            <p className="text-base font-mono font-bold text-slate-800">
                              {user?.businessDetails?.taxationCode || 'Not Provided'}
                            </p>
                          </div>

                          <div className="p-4 rounded-2xl bg-gray-50/70 border border-gray-100 space-y-1">
                            <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider">GST Verification Status</p>
                            <p className="text-sm font-bold text-slate-800 flex items-center gap-1.5 mt-0.5">
                              {user?.businessDetails?.isVerified ? (
                                <span className="text-emerald-600 flex items-center gap-1 font-black">
                                  <LuCircleCheck size={16} /> Verified B2B Merchant
                                </span>
                              ) : (
                                <span className="text-amber-600 flex items-center gap-1 font-semibold">
                                  <LuTriangleAlert size={16} /> Documents Under Review
                                </span>
                              )}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Enterprise Benefits Card */}
                    <div className="bg-gradient-to-br from-teal-900 to-slate-900 text-white rounded-2xl p-6 shadow-md space-y-3">
                      <h4 className="text-sm font-black uppercase tracking-wider text-amber-300 flex items-center gap-2">
                        <LuCrown className="w-4 h-4" /> B2B Enterprise Account Privileges
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-xs text-teal-100/90">
                        <div className="flex items-start gap-2">
                          <FiCheck className="text-amber-300 shrink-0 mt-0.5" />
                          <span>Exempt from standard B2C cart unit ordering caps</span>
                        </div>
                        <div className="flex items-start gap-2">
                          <FiCheck className="text-amber-300 shrink-0 mt-0.5" />
                          <span>Direct B2B wholesale pricing tier across entire catalog</span>
                        </div>
                        <div className="flex items-start gap-2">
                          <FiCheck className="text-amber-300 shrink-0 mt-0.5" />
                          <span>1-click GST invoice generation with input tax credit (ITC)</span>
                        </div>
                        <div className="flex items-start gap-2">
                          <FiCheck className="text-amber-300 shrink-0 mt-0.5" />
                          <span>Dedicated wholesale quotation & RFQ pricing workflow</span>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* TAB 3: AI PRO DESIGN STUDIO */}
                {activeTab === 'ai-tools' && (
                  <motion.div
                    key="ai-tools"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.18 }}
                    className="space-y-6"
                  >
                    <div className="bg-white rounded-2xl p-4 sm:p-6 border border-gray-200/80 shadow-sm space-y-5 sm:space-y-6">
                      <div className="flex items-center justify-between flex-wrap gap-3 sm:gap-4 border-b border-gray-100 pb-4">
                        <div>
                          <h3 className="text-base sm:text-lg font-sans font-extrabold text-slate-900 flex items-center gap-2">
                            <LuSparkles className="text-amber-500" /> Enterprise AI Studio Tools
                          </h3>
                          <p className="text-xs text-gray-500 font-medium">
                            Complete suite of {visibleEnterpriseTools.length} intelligent tools for costing, automated BOQ, live GPS delivery, and 3D visualizers.
                          </p>
                        </div>
                        {!isProActive && (
                          <button
                            onClick={() => setIsSubscriptionModalOpen(true)}
                            className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs uppercase tracking-wider shadow-sm transition-all"
                          >
                            👑 Upgrade to Unlock All
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {visibleEnterpriseTools.map((tool) => {
                          const Icon = tool.icon;
                          return (
                            <div
                              key={tool.id}
                              className="p-4 rounded-2xl border border-gray-200/80 hover:border-[#189D91]/40 hover:shadow-md transition-all flex flex-col justify-between space-y-3 group bg-white"
                            >
                              <div className="flex items-start gap-3.5">
                                <div className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${tool.accent} flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition-transform`}>
                                  <Icon size={20} />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <h4 className="text-sm font-black text-slate-900 group-hover:text-[#189D91] transition-colors">
                                      {tool.title}
                                    </h4>
                                    <span className="px-1.5 py-0.5 rounded text-[8.5px] font-black uppercase tracking-wider bg-gray-100 text-gray-700">
                                      {tool.badge}
                                    </span>
                                  </div>
                                  <p className="text-xs text-gray-500 font-medium mt-1 leading-relaxed">
                                    {tool.subtitle}
                                  </p>
                                </div>
                              </div>

                              <div className="pt-2 border-t border-gray-100 flex items-center justify-between">
                                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                                  {isProActive ? '✓ Available on your plan' : 'Requires AI Pro Plan'}
                                </span>
                                <Link
                                  to={tool.link}
                                  className="px-3.5 py-1.5 rounded-xl bg-[#189D91] hover:bg-[#14847a] text-white text-xs font-black transition-all flex items-center gap-1.5 shadow-sm active:scale-95"
                                >
                                  <span>Open Tool</span>
                                  <FiArrowUpRight size={13} />
                                </Link>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* TAB 4: B2B ORDERS & TRACKING */}
                {activeTab === 'orders' && (
                  <motion.div
                    key="orders"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.18 }}
                    className="space-y-6"
                  >
                    <div className="bg-white rounded-2xl p-4 sm:p-6 border border-gray-200/80 shadow-sm space-y-5 sm:space-y-6">
                      <div className="flex items-center justify-between flex-wrap gap-3 sm:gap-4 border-b border-gray-100 pb-4">
                        <div>
                          <h3 className="text-base sm:text-lg font-sans font-extrabold text-slate-900 flex items-center gap-2">
                            <FiPackage className="text-[#189D91]" /> B2B Orders & Procurement Hub
                          </h3>
                          <p className="text-xs text-gray-500 font-medium">
                            Review your enterprise supply orders, delivery dispatch logs, and download tax invoices.
                          </p>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
                          <Link
                            to="/orders/track"
                            className="flex-1 sm:flex-none justify-center px-3.5 sm:px-4 py-2 rounded-xl bg-blue-50 text-blue-600 hover:bg-blue-100 font-bold text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap"
                          >
                            <FiTruck size={13} /> Live GPS Tracking
                          </Link>
                          <Link
                            to="/orders"
                            className="flex-1 sm:flex-none justify-center px-3.5 sm:px-4 py-2 rounded-xl bg-[#189D91] text-white hover:bg-[#14847a] font-black text-xs flex items-center gap-1.5 transition-colors shadow-sm whitespace-nowrap"
                          >
                            View All Orders <LuArrowRight size={12} />
                          </Link>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="p-5 rounded-2xl bg-gradient-to-br from-teal-50 to-emerald-50 border border-teal-100 space-y-2">
                          <div className="w-10 h-10 rounded-xl bg-[#189D91] text-white flex items-center justify-center">
                            <FiPackage size={18} />
                          </div>
                          <h4 className="text-sm font-black text-slate-800">Order Management & Reorders</h4>
                          <p className="text-xs text-slate-600">Track shipments, verify delivery OTP proof, and re-order previous procurement materials in 1-click.</p>
                          <Link to="/orders" className="inline-block text-xs font-bold text-[#189D91] hover:underline pt-2">
                            Open Orders Center →
                          </Link>
                        </div>

                        <div className="p-5 rounded-2xl bg-gradient-to-br from-blue-50 to-cyan-50 border border-blue-100 space-y-2">
                          <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center">
                            <FiTruck size={18} />
                          </div>
                          <h4 className="text-sm font-black text-slate-800">Real-Time Driver GPS Tracking</h4>
                          <p className="text-xs text-slate-600">Track truck routes live on map with Gemini AI arrival predictions and site delivery contact info.</p>
                          <Link to="/orders/track" className="inline-block text-xs font-bold text-blue-600 hover:underline pt-2">
                            Launch GPS Tracking Map →
                          </Link>
                        </div>
                      </div>

                      {/* Orders Quick Table */}
                      <div className="pt-4 border-t border-gray-100 space-y-3">
                        <div className="flex items-center justify-between">
                          <h4 className="text-sm font-black text-slate-800 flex items-center gap-2">
                            <FiPackage className="text-[#189D91]" /> Your Placed Orders
                          </h4>
                          <Link to="/orders" className="text-xs font-bold text-[#189D91] hover:underline flex items-center gap-1">
                            Go to Orders Page <LuArrowRight size={11} />
                          </Link>
                        </div>

                        {ordersLoading ? (
                          <div className="py-6 text-center text-xs font-medium text-gray-400">Loading your orders...</div>
                        ) : recentOrders.length > 0 ? (
                          <RecentOrdersTable orders={recentOrders} />
                        ) : (
                          <div className="py-6 text-center space-y-2">
                            <FiShoppingBag className="w-8 h-8 text-gray-300 mx-auto" />
                            <p className="text-xs font-semibold text-gray-500">No orders placed yet</p>
                            <Link
                              to="/categories"
                              className="inline-block px-4 py-2 bg-[#189D91] text-white text-xs font-bold rounded-xl shadow-sm hover:bg-[#14847a] transition-all"
                            >
                              Browse Catalog
                            </Link>
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* TAB 5: BULK RFQ & CUSTOM QUOTES */}
                {activeTab === 'rfq' && (
                  <motion.div
                    key="rfq"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.18 }}
                    className="space-y-6"
                  >
                    <div className="bg-white rounded-2xl p-6 border border-gray-200/80 shadow-sm space-y-6">
                      <div className="flex items-center justify-between flex-wrap gap-4 border-b border-gray-100 pb-4">
                        <div>
                          <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                            <FiFileText className="text-[#189D91]" /> Bulk RFQ & Custom Wholesale Quotes
                          </h3>
                          <p className="text-xs text-gray-500 font-medium">
                            Submit large project material requirements and receive negotiated wholesale volume pricing directly from manufacturers.
                          </p>
                        </div>
                        <Link
                          to="/rfq/new"
                          className="px-4 py-2.5 rounded-xl bg-[#189D91] hover:bg-[#14847a] text-white font-black text-xs flex items-center gap-1.5 shadow-md transition-all active:scale-95"
                        >
                          <FiPlusCircle size={14} /> Create New RFQ
                        </Link>
                      </div>

                      <div className="p-6 rounded-2xl bg-gradient-to-r from-slate-900 to-teal-950 text-white space-y-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center font-black">
                            <LuSparkles size={20} />
                          </div>
                          <div>
                            <h4 className="text-sm font-black text-white">How Riddha Bulk RFQ Works</h4>
                            <p className="text-xs text-teal-200/90 font-medium">Save up to 35% on high-volume construction & interior orders</p>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                          <div className="p-3.5 rounded-xl bg-white/10 border border-white/10 space-y-1">
                            <span className="text-xs font-black text-amber-300">STEP 1</span>
                            <p className="text-xs font-bold text-white">Submit Specs or BOQ</p>
                            <p className="text-[11px] text-teal-100/80">Upload specifications, floor plans or item quantities.</p>
                          </div>
                          <div className="p-3.5 rounded-xl bg-white/10 border border-white/10 space-y-1">
                            <span className="text-xs font-black text-amber-300">STEP 2</span>
                            <p className="text-xs font-bold text-white">Direct Factory Quotes</p>
                            <p className="text-[11px] text-teal-100/80">Suppliers compete to provide best wholesale rates.</p>
                          </div>
                          <div className="p-3.5 rounded-xl bg-white/10 border border-white/10 space-y-1">
                            <span className="text-xs font-black text-amber-300">STEP 3</span>
                            <p className="text-xs font-bold text-white">1-Click Approval</p>
                            <p className="text-[11px] text-teal-100/80">Review terms, pay with escrow and schedule phased dispatch.</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* TAB 6: DELIVERY SITES & ADDRESSES */}
                {activeTab === 'addresses' && (
                  <motion.div
                    key="addresses"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.18 }}
                    className="space-y-6"
                  >
                    <div className="bg-white rounded-2xl p-6 border border-gray-200/80 shadow-sm space-y-6">
                      <div className="flex items-center justify-between flex-wrap gap-4 border-b border-gray-100 pb-4">
                        <div>
                          <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                            <FiMapPin className="text-[#189D91]" /> Delivery Sites & Warehouses
                          </h3>
                          <p className="text-xs text-gray-500 font-medium">
                            Manage multiple client job sites, warehouses, and material unloading coordinates.
                          </p>
                        </div>
                        <Link
                          to="/addresses"
                          className="px-4 py-2 rounded-xl bg-[#189D91] hover:bg-[#14847a] text-white font-black text-xs flex items-center gap-1.5 shadow-sm transition-all"
                        >
                          <FiPlusCircle size={14} /> Add / Manage Sites
                        </Link>
                      </div>

                      {addresses && addresses.length > 0 ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {addresses.map((addr, idx) => (
                            <div key={addr._id || idx} className="p-4 rounded-2xl border border-gray-200/80 space-y-2 relative bg-gray-50/50">
                              <div className="flex items-center justify-between gap-2">
                                <span className="px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-100 text-[#189D91] text-[10px] font-black uppercase">
                                  {addr.addressType || 'Site Location'}
                                </span>
                                <div className="flex items-center gap-2">
                                  {addr.isDefault && (
                                    <span className="text-[10px] font-black text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                                      PRIMARY SITE
                                    </span>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => navigate('/addresses', { state: { editId: addr._id } })}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-gray-200 hover:border-[#189D91] text-slate-700 hover:text-[#189D91] text-[11px] font-bold transition-colors cursor-pointer"
                                  >
                                    <FiEdit3 size={11} />
                                    <span>Edit</span>
                                  </button>
                                </div>
                              </div>
                              <h4 className="text-sm font-bold text-slate-800">{addr.fullName}</h4>
                              <p className="text-xs text-gray-600 leading-relaxed">{addr.fullAddress}</p>
                              <p className="text-xs font-semibold text-gray-500">
                                {addr.city}, {addr.pincode} • Phone: {addr.mobileNumber}
                              </p>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="text-center py-10 space-y-3 bg-gray-50/50 rounded-2xl border border-dashed border-gray-200">
                          <FiMapPin className="mx-auto text-gray-300" size={32} />
                          <p className="text-xs font-bold text-gray-500">No job sites or warehouse addresses saved yet</p>
                          <Link to="/addresses" className="inline-block px-4 py-2 bg-[#189D91] text-white text-xs font-bold rounded-xl shadow-sm">
                            Add First Site Location
                          </Link>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}

                {/* TAB 7: RIDDHA ENTERPRISE WALLET */}
                {activeTab === 'wallet' && (
                  <motion.div
                    key="wallet"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.18 }}
                    className="space-y-6"
                  >
                    <UserWalletSection
                      balance={walletBalance}
                      transactions={walletTransactions}
                      withdrawals={walletWithdrawals}
                      loading={walletLoading}
                      user={user}
                      onWalletUpdate={handleWalletUpdate}
                    />
                  </motion.div>
                )}

                {/* TAB 8: REFERRAL & PARTNER REWARDS */}
                {activeTab === 'referrals' && (
                  <motion.div
                    key="referrals"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.18 }}
                    className="space-y-6"
                  >
                    <div className="bg-white rounded-2xl p-4 sm:p-6 border border-gray-200/80 shadow-sm space-y-5 sm:space-y-6">
                      <div className="flex items-center justify-between flex-wrap gap-3 sm:gap-4 border-b border-gray-100 pb-4">
                        <div>
                          <h3 className="text-base sm:text-lg font-sans font-extrabold text-slate-900 flex items-center gap-2">
                            <FiGift className="text-[#189D91]" /> Enterprise Partner Referral Hub
                          </h3>
                          <p className="text-xs text-gray-500 font-medium">
                            Invite fellow contractors, architects, and designers to earn ₹100 credits per registration.
                          </p>
                        </div>
                      </div>

                      <div className="p-4 sm:p-6 rounded-2xl bg-gray-50 border border-gray-200/80 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                        <div className="space-y-1">
                          <p className="text-xs font-black text-slate-800">Your Enterprise Partner Code</p>
                          <p className="text-xs text-gray-500">Your invited associates get ₹50 off their first order.</p>
                          {(user.referralCount || 0) > 0 && (
                            <p className="text-xs font-bold text-[#189D91] pt-1">
                              🎉 {user.referralCount} business partner{user.referralCount === 1 ? '' : 's'} registered
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-2 w-full md:w-auto shrink-0">
                          <div className="flex-1 md:flex-none text-center px-4 sm:px-5 py-2.5 bg-white rounded-xl border border-dashed border-[#189D91]/40 font-mono font-black text-slate-900 tracking-widest text-sm sm:text-base shadow-sm">
                            {user.referralCode || 'RIDDHA-B2B'}
                          </div>
                          <button
                            type="button"
                            onClick={copyReferralCode}
                            title="Copy referral code"
                            className="h-11 w-11 bg-[#189D91] hover:bg-[#14847a] text-white rounded-xl flex items-center justify-center transition-all active:scale-90 shadow-sm cursor-pointer"
                          >
                            {copied ? <FiCheck size={18} /> : <FiCopy size={18} />}
                          </button>
                          <button
                            type="button"
                            onClick={shareReferralCode}
                            title="Share referral code"
                            className="h-11 px-4 bg-slate-900 hover:bg-slate-800 text-white rounded-xl flex items-center justify-center gap-1.5 text-xs font-bold transition-all active:scale-90 shadow-sm cursor-pointer"
                          >
                            <FiShare2 size={16} /> Share
                          </button>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* TAB: RETURNS & REFUNDS */}
                {activeTab === 'returns' && (
                  <motion.div
                    key="returns"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.18 }}
                    className="space-y-6"
                  >
                    <ProfileReturnsSection returns={myReturns} loading={returnsLoading} />
                  </motion.div>
                )}

                {/* TAB 9: SAVED MATERIALS & WISHLIST */}
                {activeTab === 'returns' && (
              <ProfileReturnsSection returns={myReturns} loading={returnsLoading} />
            )}

            {activeTab === 'wishlist' && (
                  <motion.div
                    key="wishlist"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.18 }}
                    className="space-y-6"
                  >
                    <div className="bg-white rounded-2xl p-6 border border-gray-200/80 shadow-sm space-y-6">
                      <div className="flex items-center justify-between flex-wrap gap-4 border-b border-gray-100 pb-4">
                        <div>
                          <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                            <FiHeart className="text-[#189D91]" /> Saved Materials & Specifications
                          </h3>
                          <p className="text-xs text-gray-500 font-medium">
                            Catalog products bookmarked for your ongoing client projects.
                          </p>
                        </div>
                        <Link to="/categories" className="text-xs font-bold text-[#189D91] hover:underline">
                          Browse Catalog →
                        </Link>
                      </div>

                      <WishlistSection isEmbedded={true} />
                    </div>
                  </motion.div>
                )}

                {/* TAB 10: SETTINGS & LEGAL POLICIES */}
                {activeTab === 'settings' && (
                  <motion.div
                    key="settings"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.18 }}
                    className="space-y-6"
                  >
                    <div className="bg-white rounded-2xl p-6 border border-gray-200/80 shadow-sm space-y-6">
                      <div className="flex items-center justify-between flex-wrap gap-4 border-b border-gray-100 pb-4">
                        <div>
                          <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                            <FiSettings className="text-[#189D91]" /> Account Settings & Compliance
                          </h3>
                          <p className="text-xs text-gray-500 font-medium">
                            Manage login credentials, security preferences, and view official B2B trade policies.
                          </p>
                        </div>
                      </div>

                      {/* Personal Settings Shortcut */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Link
                          to="/profile/edit"
                          className="p-4 rounded-2xl border border-gray-200/80 hover:border-[#189D91]/50 transition-all flex items-center justify-between group bg-gray-50/50"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-teal-50 text-[#189D91] flex items-center justify-center group-hover:scale-105 transition-transform">
                              <FiUser size={18} />
                            </div>
                            <div>
                              <p className="text-xs font-black text-slate-800">Edit Personal Profile</p>
                              <p className="text-[10px] text-gray-400">Name, avatar, contact phone</p>
                            </div>
                          </div>
                          <FiChevronRight size={14} className="text-gray-400 group-hover:text-[#189D91] transition-colors" />
                        </Link>

                        <button
                          onClick={() => setIsSubscriptionModalOpen(true)}
                          className="p-4 rounded-2xl border border-gray-200/80 hover:border-amber-400/50 transition-all flex items-center justify-between group bg-amber-50/30 text-left"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center group-hover:scale-105 transition-transform">
                              <LuCrown size={18} />
                            </div>
                            <div>
                              <p className="text-xs font-black text-slate-800">AI Membership Tier</p>
                              <p className="text-[10px] text-gray-400">Manage plan subscription</p>
                            </div>
                          </div>
                          <FiChevronRight size={14} className="text-gray-400 group-hover:text-amber-700 transition-colors" />
                        </button>
                      </div>

                      {/* Legal Policies Links */}
                      <div className="pt-4 border-t border-gray-100 space-y-2">
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider">Legal Terms & Support</p>
                        <div className="divide-y divide-gray-100 border border-gray-100 rounded-2xl overflow-hidden">
                          {supportLinks.map((item, i) => {
                            const Icon = item.icon;
                            return (
                              <Link
                                key={i}
                                to={item.link}
                                className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50/80 transition-colors group"
                              >
                                <Icon size={14} className="text-gray-400 group-hover:text-[#189D91] shrink-0" />
                                <span className="flex-1 text-xs font-semibold text-slate-700 group-hover:text-[#189D91] transition-colors">{item.title}</span>
                                <FiChevronRight size={13} className="text-gray-300 group-hover:text-[#189D91] transition-colors" />
                              </Link>
                            );
                          })}
                        </div>
                      </div>

                      {/* Sign Out Button */}
                      <div className="pt-2">
                        <button
                          onClick={handleLogout}
                          className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 text-xs font-black transition-all"
                        >
                          <FiLogOut size={14} /> Sign Out of Enterprise Account
                        </button>
                      </div>
                    </div>
                  </motion.div>
                )}

              </AnimatePresence>
            </main>

          </div>
        </div>

        {/* AI Pro Subscription Modal */}
        <SubscriptionModal
          isOpen={isSubscriptionModalOpen}
          onClose={() => setIsSubscriptionModalOpen(false)}
        />
      </div>
    );
  }

  /* ══════════════════════════════════════════════════════════════════
     B2C PRO DASHBOARD — only shown when B2C subscription is active
     ══════════════════════════════════════════════════════════════════ */
  if (!isEnterprise && isB2CActive) {
    const b2cSidebarGroups = [
      {
        groupTitle: 'MY MEMBERSHIP',
        items: [
          { id: 'overview',   label: 'Dashboard Overview',    icon: LuLayoutDashboard, badge: null },
          { id: 'profile',    label: 'My Profile',            icon: FiUser,            badge: null },
          { id: 'delivery',   label: 'Express Delivery Perks', icon: FiTruck,           badge: 'FASTEST' },
          { id: 'hire',       label: 'Hire Professionals',     icon: LuHammer,          badge: 'PRO' },
        ]
      },
      {
        groupTitle: 'SHOPPING & ORDERS',
        items: [
          { id: 'orders',     label: 'My Orders',              icon: FiPackage, badge: null },
          { id: 'returns',    label: 'Returns',                icon: FiRotateCcw, badge: myReturns?.length ? `${myReturns.length}` : null },
          { id: 'wishlist',   label: 'My Wishlist',            icon: FiHeart,   badge: null },
          { id: 'addresses',  label: 'My Addresses',           icon: FiMapPin,  badge: addresses?.length ? `${addresses.length}` : null },
        ]
      },
      {
        groupTitle: 'REWARDS & ACCOUNT',
        items: [
          { id: 'wallet',     label: 'Riddha Wallet',          icon: FiCreditCard, badge: walletBalance !== null ? `₹${walletBalance}` : null },
          { id: 'referrals',  label: 'Referral & Rewards',     icon: FiGift,       badge: '₹100' },
          { id: 'settings',   label: 'Account Settings',       icon: FiSettings,   badge: null },
        ]
      },
    ];

    const b2cPlanName = user.b2cSubscription?.planName || 'B2C PRO';
    const b2cEndDate  = new Date(user.b2cSubscription.endDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    const hireDesigner   = user?.b2cSubscription?.hireDesigner;
    const hireContractor = user?.b2cSubscription?.hireContractor;
    const hireArchitect  = user?.b2cSubscription?.hireArchitect;
    const emiMonths      = user?.b2cSubscription?.emiMonths || 3;

    const b2cBenefits = [
      { icon: FiTruck,       label: 'Fastest Express Delivery',           detail: '24–48 hour priority dispatch',                   color: 'bg-teal-50 text-[#189D91]' },
      { icon: FiCreditCard,  label: `0% EMI up to ${emiMonths} months`,   detail: 'Flexible installments at checkout',              color: 'bg-blue-50 text-blue-600' },
      { icon: FiPackage,     label: 'Priority Order Processing',          detail: 'Jump the queue on every order',                  color: 'bg-purple-50 text-purple-600' },
      { icon: FiShield,      label: 'Zero Delivery Fees',                 detail: 'Free delivery on all Pro orders',                color: 'bg-emerald-50 text-emerald-600' },
      ...(hireDesigner   ? [{ icon: LuPalette,  label: 'Hire Verified Designers',   detail: 'Connect with interior designers', color: 'bg-pink-50 text-pink-600' }] : []),
      ...(hireContractor ? [{ icon: LuHammer,   label: 'Hire Certified Contractors', detail: 'Renovation & civil work pros',   color: 'bg-orange-50 text-orange-600' }] : []),
      ...(hireArchitect  ? [{ icon: LuBuilding2,label: 'Hire Licensed Architects',   detail: 'Floor plans & design blueprints', color: 'bg-amber-50 text-amber-600' }] : []),
    ];

    return (
      <div className="min-h-screen bg-[#F4F6F9] pb-[calc(6.5rem+env(safe-area-inset-bottom,0px))] md:pb-12 text-slate-800">

        {/* B2C Pro Top Banner */}
        <div className="bg-gradient-to-r from-orange-600 via-amber-500 to-yellow-500 text-white border-b border-orange-700/30 px-4 py-5 sm:px-6 md:px-8 md:py-6 shadow-md">
          <div className="max-w-[1700px] mx-auto lg:px-4 2xl:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">

            <div className="flex items-start sm:items-center gap-3.5 w-full md:w-auto min-w-0">
              <div className="relative shrink-0">
                <div className="h-14 w-14 sm:h-16 sm:w-16 md:h-20 md:w-20 rounded-2xl bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center overflow-hidden shadow-inner">
                  {user.avatar ? (
                    <img src={user.avatar} alt="Avatar" className="h-full w-full object-cover" />
                  ) : (
                    <span className="text-xl sm:text-2xl font-black text-white tracking-wider">{initials}</span>
                  )}
                </div>
                <button
                  onClick={() => navigate('/profile/edit')}
                  title="Edit Profile"
                  className="absolute -bottom-1 -right-1 bg-white text-orange-500 rounded-lg p-1.5 shadow-md transition-all active:scale-90"
                >
                  <FiSettings size={12} />
                </button>
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                  <span className="px-2 sm:px-2.5 py-0.5 rounded-full bg-white/20 border border-white/30 text-white text-[9px] sm:text-[10px] font-black uppercase tracking-wider flex items-center gap-1">
                    <LuCrown size={11} /> B2C • {b2cPlanName}
                  </span>
                  <span className="px-2 sm:px-2.5 py-0.5 rounded-full bg-white/15 border border-white/25 text-white text-[9px] sm:text-[10px] font-bold uppercase tracking-wider">
                    B2C Customer Account
                  </span>
                  <span className="px-2 sm:px-2.5 py-0.5 rounded-full bg-emerald-400/30 border border-emerald-300/40 text-white text-[9px] sm:text-[10px] font-bold uppercase tracking-wider">
                    Active
                  </span>
                </div>
                <h1 className="text-lg sm:text-xl md:text-2xl font-sans font-extrabold text-white mt-1.5 leading-snug truncate">
                  {user.fullName || user.name || 'Customer'}
                </h1>
                <div className="text-[11px] sm:text-xs text-white/85 font-medium flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1">
                  <span className="truncate max-w-full">{user.email}</span>
                  <span className="hidden sm:inline">•</span>
                  <span className="whitespace-nowrap">Member Since {memberSince}</span>
                  <span className="hidden sm:inline">•</span>
                  <span className="inline-flex items-center gap-1 whitespace-nowrap">
                    <FiClock className="w-3 h-3" /> {b2cDaysRemaining} days left
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5 w-full md:w-auto shrink-0">
              <button
                onClick={() => setIsB2CModalOpen(true)}
                className="min-h-[42px] px-3 sm:px-4 py-2.5 bg-white hover:bg-orange-50 text-orange-600 font-black text-[10.5px] sm:text-xs uppercase tracking-wider rounded-xl shadow-lg transition-all active:scale-95 flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <FiZap className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" /> Manage Plan
              </button>
              <Link
                to="/plans"
                className="min-h-[42px] px-3 sm:px-4 py-2.5 bg-white/15 hover:bg-white/25 border border-white/25 text-white font-bold text-[10.5px] sm:text-xs uppercase tracking-wider rounded-xl transition-all flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <LuCrown size={14} className="text-yellow-200 shrink-0" /> Upgrade Plan
              </Link>
              <button
                onClick={handleLogout}
                className="col-span-2 sm:col-span-1 min-h-[42px] px-3 sm:px-4 py-2.5 bg-white/15 hover:bg-red-500/30 border border-white/25 text-white font-bold text-[10.5px] sm:text-xs uppercase tracking-wider rounded-xl transition-all flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <FiLogOut size={14} className="shrink-0" /> Sign Out
              </button>
            </div>
          </div>
        </div>

        {/* Dashboard Main Layout */}
        <div className="w-full px-4 sm:px-6 lg:px-8 mt-4 sm:mt-6 space-y-4">
          <ProfileBreadcrumb
            currentLabel={
              activeTab === 'overview'
                ? 'Profile'
                : (b2cSidebarGroups.flatMap(g => g.items).find(i => i.id === activeTab)?.label || 'Profile')
            }
            defaultParent={activeTab === 'overview' ? null : { label: 'Profile', path: '/profile' }}
            onItemClick={(item) => { if (item.path === '/profile') setActiveTab('overview'); }}
          />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6">

            {/* LEFT SIDEBAR */}
            <aside className="lg:col-span-4 xl:col-span-3 space-y-4">

              {/* Mobile Horizontal Strip */}
              <div className="lg:hidden flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
                {b2cSidebarGroups.flatMap(g => g.items).map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => setActiveTab(item.id)}
                      className={`shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold transition-all ${
                        isActive
                          ? 'bg-orange-500 text-white shadow-sm'
                          : 'bg-white text-slate-600 border border-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      <Icon size={14} />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Desktop Sticky Sidebar */}
              <div className="hidden lg:block bg-white rounded-2xl border border-gray-200/80 shadow-sm p-3.5 sticky top-20 space-y-5">

                <div className="p-3 bg-gradient-to-br from-orange-50 to-amber-50 rounded-xl border border-orange-100 flex items-center justify-between">
                  <div>
                    <p className="text-[10px] font-black text-orange-600 uppercase tracking-widest">B2C Pro Dashboard</p>
                    <p className="text-xs font-bold text-slate-800 truncate max-w-[170px]">
                      {user.fullName || user.name || 'My Account'}
                    </p>
                  </div>
                  <span className="h-2.5 w-2.5 rounded-full bg-orange-500 animate-pulse ring-4 ring-orange-100" />
                </div>

                <div className="space-y-4">
                  {b2cSidebarGroups.map((group, gIdx) => (
                    <div key={gIdx} className="space-y-1">
                      <p className="px-3 text-[9.5px] font-black tracking-wider text-gray-400 uppercase">
                        {group.groupTitle}
                      </p>
                      <div className="space-y-1">
                        {group.items.map((item) => {
                          const Icon = item.icon;
                          const isActive = activeTab === item.id;
                          return (
                            <button
                              key={item.id}
                              onClick={() => setActiveTab(item.id)}
                              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition-all text-left group ${
                                isActive
                                  ? 'bg-orange-500 text-white shadow-sm font-black'
                                  : 'text-slate-600 hover:bg-slate-50 hover:text-orange-600'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 truncate">
                                <Icon size={16} className={isActive ? 'text-white' : 'text-slate-400 group-hover:text-orange-500 transition-colors'} />
                                <span className="truncate">{item.label}</span>
                              </div>
                              {item.badge && (
                                <span className={`text-[9px] px-1.5 py-0.5 rounded-md font-black uppercase tracking-wider ${
                                  isActive ? 'bg-white/20 text-white' : 'bg-orange-50 text-orange-600 border border-orange-100'
                                }`}>
                                  {item.badge}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="pt-3 border-t border-gray-100 space-y-2">
                  <button
                    onClick={() => setIsB2CModalOpen(true)}
                    className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-orange-50 hover:bg-orange-100 border border-orange-200 text-orange-800 text-xs font-bold transition-all"
                  >
                    <LuCrown className="text-orange-500" size={14} /> Pro Membership Plans
                  </button>
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl border border-red-100 text-red-600 hover:bg-red-50 text-xs font-bold transition-all"
                  >
                    <FiLogOut size={13} /> Sign Out
                  </button>
                </div>
              </div>
            </aside>

            {/* RIGHT CONTENT PANEL */}
            <main className="lg:col-span-8 xl:col-span-9 space-y-6">
              <AnimatePresence mode="wait">

                {/* ── TAB: DASHBOARD OVERVIEW ── */}
                {activeTab === 'overview' && (
                  <motion.div
                    key="b2c-overview"
                    initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.18 }}
                    className="space-y-6"
                  >
                    {/* Active Plan Banner */}
                    <div className="bg-gradient-to-r from-orange-500 via-amber-500 to-yellow-400 rounded-2xl p-4 sm:p-6 text-white shadow-lg relative overflow-hidden">
                      <div className="absolute -top-10 -right-10 w-44 h-44 bg-white/10 rounded-full blur-2xl pointer-events-none" />
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3.5 sm:gap-4 relative z-10">
                        <div className="flex items-start sm:items-center gap-3">
                          <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-white text-orange-500 flex items-center justify-center font-black shadow-md shrink-0">
                            <LuCrown className="w-5 h-5 sm:w-6 sm:h-6" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-[11px] sm:text-xs font-black text-white/90 uppercase tracking-widest">{b2cPlanName}</span>
                              <span className="px-2 py-0.5 rounded-full bg-white/25 text-white border border-white/30 text-[9px] font-black uppercase">ACTIVE</span>
                            </div>
                            <h3 className="text-base sm:text-lg font-sans font-extrabold text-white mt-0.5 leading-snug">Your Pro Membership is Active</h3>
                            <p className="text-[11px] sm:text-xs text-white/85 font-medium flex items-center gap-1.5 mt-1">
                              <FiClock className="w-3.5 h-3.5 shrink-0" />
                              <span>Valid until {b2cEndDate} • {b2cDaysRemaining} days remaining</span>
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={() => setIsB2CModalOpen(true)}
                          className="w-full sm:w-auto px-4 py-2.5 bg-white hover:bg-orange-50 text-orange-600 font-black text-xs uppercase tracking-wider rounded-xl shadow-md transition-all active:scale-95 flex items-center justify-center gap-1.5 shrink-0"
                        >
                          <FiZap className="w-4 h-4" /> Manage Plan
                        </button>
                      </div>
                    </div>

                    {/* Metric Cards */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
                      <div className="bg-white rounded-2xl p-3.5 sm:p-4 border border-gray-200/80 shadow-sm flex flex-col justify-between gap-2">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider">Delivery</p>
                          <div className="w-7 h-7 rounded-lg bg-teal-50 text-[#189D91] flex items-center justify-center shrink-0"><FiTruck size={14} /></div>
                        </div>
                        <h4 className="text-base sm:text-lg font-sans font-extrabold text-slate-900">24–48 hrs</h4>
                        <button onClick={() => setActiveTab('delivery')} className="text-[11px] font-bold text-[#189D91] hover:underline flex items-center gap-1 w-fit">View perks <LuArrowRight size={11} /></button>
                      </div>

                      <div className="bg-white rounded-2xl p-3.5 sm:p-4 border border-gray-200/80 shadow-sm flex flex-col justify-between gap-2">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider">EMI</p>
                          <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0"><FiCreditCard size={14} /></div>
                        </div>
                        <h4 className="text-base sm:text-lg font-sans font-extrabold text-slate-900">{emiMonths} Months</h4>
                        <p className="text-[11px] font-bold text-blue-600">0% Interest</p>
                      </div>

                      <div className="bg-white rounded-2xl p-3.5 sm:p-4 border border-gray-200/80 shadow-sm flex flex-col justify-between gap-2">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider">Wallet</p>
                          <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0"><FiCreditCard size={14} /></div>
                        </div>
                        <h4 className="text-base sm:text-lg font-sans font-extrabold text-slate-900">{walletBalance === null ? '...' : `₹${walletBalance.toLocaleString('en-IN')}`}</h4>
                        <button onClick={() => setActiveTab('wallet')} className="text-[11px] font-bold text-amber-600 hover:underline flex items-center gap-1 w-fit">View balance <LuArrowRight size={11} /></button>
                      </div>

                      <div className="bg-white rounded-2xl p-3.5 sm:p-4 border border-gray-200/80 shadow-sm flex flex-col justify-between gap-2">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider">Hire</p>
                          <div className="w-7 h-7 rounded-lg bg-pink-50 text-pink-600 flex items-center justify-center shrink-0"><LuHammer size={14} /></div>
                        </div>
                        <h4 className="text-base sm:text-lg font-sans font-extrabold text-slate-900">{[hireDesigner, hireContractor, hireArchitect].filter(Boolean).length} Services</h4>
                        <button onClick={() => setActiveTab('hire')} className="text-[11px] font-bold text-pink-600 hover:underline flex items-center gap-1 w-fit">Hire now <LuArrowRight size={11} /></button>
                      </div>
                    </div>

                    {/* All Benefits Grid */}
                    <div className="bg-white rounded-2xl p-5 border border-gray-200/80 shadow-sm space-y-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="text-base font-black text-slate-900">Your Pro Membership Benefits</h3>
                          <p className="text-xs text-gray-500 font-medium">Everything unlocked with your {b2cPlanName} plan</p>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                        {b2cBenefits.map((b, i) => {
                          const Icon = b.icon;
                          return (
                            <div key={i} className="p-3.5 rounded-xl border border-gray-100 hover:border-orange-200 hover:bg-orange-50/20 transition-all flex items-start gap-3 group">
                              <div className={`w-9 h-9 rounded-xl ${b.color} bg-opacity-20 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform`}>
                                <Icon size={16} />
                              </div>
                              <div>
                                <p className="text-xs font-bold text-slate-800 group-hover:text-orange-600 transition-colors">{b.label}</p>
                                <p className="text-[10px] text-gray-400 mt-0.5">{b.detail}</p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Quick Shortcuts */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <Link to="/orders" className="bg-white p-4 rounded-2xl border border-gray-200/80 shadow-sm hover:border-orange-300/50 transition-all flex items-center justify-between group">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-teal-50 text-[#189D91] flex items-center justify-center group-hover:scale-105 transition-transform"><FiPackage size={18} /></div>
                          <div>
                            <p className="text-xs font-black text-slate-800">My Orders</p>
                            <p className="text-[10px] text-gray-400">Track & reorder</p>
                          </div>
                        </div>
                        <FiChevronRight size={14} className="text-gray-300 group-hover:text-[#189D91]" />
                      </Link>

                      <Link to="/categories" className="bg-white p-4 rounded-2xl border border-gray-200/80 shadow-sm hover:border-orange-300/50 transition-all flex items-center justify-between group">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center group-hover:scale-105 transition-transform"><LuStore size={18} /></div>
                          <div>
                            <p className="text-xs font-black text-slate-800">Browse Shop</p>
                            <p className="text-[10px] text-gray-400">Priority checkout</p>
                          </div>
                        </div>
                        <FiChevronRight size={14} className="text-gray-300 group-hover:text-purple-600" />
                      </Link>

                      <Link to="/referral-rewards" className="bg-white p-4 rounded-2xl border border-gray-200/80 shadow-sm hover:border-orange-300/50 transition-all flex items-center justify-between group">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center group-hover:scale-105 transition-transform"><FiGift size={18} /></div>
                          <div>
                            <p className="text-xs font-black text-slate-800">Refer & Earn</p>
                            <p className="text-[10px] text-gray-400">₹100 per referral</p>
                          </div>
                        </div>
                        <FiChevronRight size={14} className="text-gray-300 group-hover:text-amber-600" />
                      </Link>
                    </div>

                    {visibleCustomerTools.length > 0 && (
                      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-gray-200/80 shadow-sm space-y-4">
                        <div className="min-w-0">
                          <h3 className="text-sm sm:text-base font-sans font-extrabold text-slate-900">AI Studio Tools</h3>
                          <p className="text-[11px] sm:text-xs text-gray-500 font-medium mt-0.5">Enabled AI tools included with your B2C Pro membership</p>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                          {visibleCustomerTools.map((tool) => {
                            const Icon = tool.icon;
                            return (
                              <Link
                                key={tool.id}
                                to={tool.link}
                                className="p-3.5 rounded-xl border border-gray-100 hover:border-orange-300/60 hover:bg-orange-50/20 transition-all flex items-start gap-3 group"
                              >
                                <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${tool.accent} flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform`}>
                                  <Icon size={16} />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="text-xs font-bold text-slate-800 group-hover:text-orange-600 truncate transition-colors">
                                    {tool.title}
                                  </p>
                                  <p className="text-[10px] text-gray-400 line-clamp-1 mt-0.5">{tool.subtitle}</p>
                                </div>
                              </Link>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </motion.div>
                )}

                {/* ── TAB: MY PROFILE ── */}
                {activeTab === 'profile' && (
                  <motion.div
                    key="b2c-profile"
                    initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.18 }}
                  >
                    <ProfileDetailsCard user={user} isEnterprise={isEnterprise} memberSince={memberSince} addresses={addresses} />
                  </motion.div>
                )}

                {/* ── TAB: EXPRESS DELIVERY PERKS ── */}
                {activeTab === 'delivery' && (
                  <motion.div
                    key="b2c-delivery"
                    initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.18 }}
                    className="space-y-6"
                  >
                    <div className="bg-white rounded-2xl p-6 border border-gray-200/80 shadow-sm space-y-6">
                      <div className="border-b border-gray-100 pb-4">
                        <h3 className="text-lg font-black text-slate-900 flex items-center gap-2"><FiTruck className="text-[#189D91]" /> Express Delivery Perks</h3>
                        <p className="text-xs text-gray-500 font-medium mt-1">Priority dispatch and zero-fee delivery — exclusively for Pro members.</p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="p-5 rounded-2xl bg-gradient-to-br from-teal-50 to-emerald-50 border border-teal-100 space-y-2">
                          <div className="w-10 h-10 rounded-xl bg-[#189D91] text-white flex items-center justify-center"><FiTruck size={18} /></div>
                          <h4 className="text-sm font-black text-slate-800">Fastest Express Delivery</h4>
                          <p className="text-xs text-slate-600">Your orders are dispatched within 24–48 hours — while standard delivery takes 5–7 business days.</p>
                          <Link to="/orders" className="inline-block text-xs font-bold text-[#189D91] hover:underline pt-1">Track My Orders →</Link>
                        </div>

                        <div className="p-5 rounded-2xl bg-gradient-to-br from-blue-50 to-cyan-50 border border-blue-100 space-y-2">
                          <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center"><FiShield size={18} /></div>
                          <h4 className="text-sm font-black text-slate-800">Zero Delivery Fees</h4>
                          <p className="text-xs text-slate-600">All orders placed under your Pro membership ship free of charge — no minimums or conditions.</p>
                          <Link to="/categories" className="inline-block text-xs font-bold text-blue-600 hover:underline pt-1">Shop Now →</Link>
                        </div>

                        <div className="p-5 rounded-2xl bg-gradient-to-br from-purple-50 to-indigo-50 border border-purple-100 space-y-2">
                          <div className="w-10 h-10 rounded-xl bg-purple-600 text-white flex items-center justify-center"><FiPackage size={18} /></div>
                          <h4 className="text-sm font-black text-slate-800">Priority Order Processing</h4>
                          <p className="text-xs text-slate-600">Your orders go to the front of the fulfillment queue — faster packing and earlier pickup by couriers.</p>
                        </div>

                        <div className="p-5 rounded-2xl bg-gradient-to-br from-amber-50 to-yellow-50 border border-amber-100 space-y-2">
                          <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center"><FiCreditCard size={18} /></div>
                          <h4 className="text-sm font-black text-slate-800">0% EMI — {emiMonths} Months</h4>
                          <p className="text-xs text-slate-600">Pay in easy monthly installments at 0% interest. Select EMI at checkout on your next order.</p>
                          <Link to="/categories" className="inline-block text-xs font-bold text-amber-600 hover:underline pt-1">Shop with EMI →</Link>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* ── TAB: HIRE PROFESSIONALS ── */}
                {activeTab === 'hire' && (
                  <motion.div
                    key="b2c-hire"
                    initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.18 }}
                    className="space-y-6"
                  >
                    <div className="bg-white rounded-2xl p-6 border border-gray-200/80 shadow-sm space-y-6">
                      <div className="border-b border-gray-100 pb-4">
                        <h3 className="text-lg font-black text-slate-900 flex items-center gap-2"><LuHammer className="text-pink-500" /> Hire Verified Professionals</h3>
                        <p className="text-xs text-gray-500 font-medium mt-1">Your {b2cPlanName} plan unlocks access to pre-vetted interior professionals.</p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                        {hireDesigner && (
                          <div className="p-5 rounded-2xl bg-gradient-to-br from-pink-50 to-rose-50 border border-pink-100 space-y-3 flex flex-col">
                            <div className="w-11 h-11 rounded-2xl bg-pink-500 text-white flex items-center justify-center"><LuPalette size={20} /></div>
                            <div className="flex-1">
                              <h4 className="text-sm font-black text-slate-800">Hire Interior Designer</h4>
                              <p className="text-xs text-slate-500 mt-1">Connect with verified designers. Fill a brief — they'll reach out within 24 hours.</p>
                            </div>
                            <Link to="/hire/Designer" className="mt-2 block text-center px-4 py-2 bg-pink-500 hover:bg-pink-600 text-white text-xs font-black rounded-xl shadow-sm transition-all">Hire Designer →</Link>
                          </div>
                        )}
                        {hireContractor && (
                          <div className="p-5 rounded-2xl bg-gradient-to-br from-orange-50 to-red-50 border border-orange-100 space-y-3 flex flex-col">
                            <div className="w-11 h-11 rounded-2xl bg-orange-500 text-white flex items-center justify-center"><LuHammer size={20} /></div>
                            <div className="flex-1">
                              <h4 className="text-sm font-black text-slate-800">Hire Certified Contractor</h4>
                              <p className="text-xs text-slate-500 mt-1">Renovation, civil work, and fit-outs handled by certified contractors.</p>
                            </div>
                            <Link to="/hire/Contractor" className="mt-2 block text-center px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white text-xs font-black rounded-xl shadow-sm transition-all">Hire Contractor →</Link>
                          </div>
                        )}
                        {hireArchitect && (
                          <div className="p-5 rounded-2xl bg-gradient-to-br from-amber-50 to-yellow-50 border border-amber-100 space-y-3 flex flex-col">
                            <div className="w-11 h-11 rounded-2xl bg-amber-500 text-white flex items-center justify-center"><LuBuilding2 size={20} /></div>
                            <div className="flex-1">
                              <h4 className="text-sm font-black text-slate-800">Hire Licensed Architect</h4>
                              <p className="text-xs text-slate-500 mt-1">Floor plans, structural design, and project blueprints by licensed architects.</p>
                            </div>
                            <Link to="/hire/Architect" className="mt-2 block text-center px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white text-xs font-black rounded-xl shadow-sm transition-all">Hire Architect →</Link>
                          </div>
                        )}
                        {!hireDesigner && !hireContractor && !hireArchitect && (
                          <div className="sm:col-span-3 text-center py-10 space-y-3 bg-gray-50/50 rounded-2xl border border-dashed border-gray-200">
                            <LuHammer className="mx-auto text-gray-300" size={32} />
                            <p className="text-xs font-bold text-gray-500">Hire services not included in your current plan</p>
                            <button onClick={() => setIsB2CModalOpen(true)} className="px-4 py-2 bg-orange-500 text-white text-xs font-bold rounded-xl shadow-sm">Upgrade to Unlock →</button>
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* ── TAB: MY ORDERS ── */}
                {activeTab === 'orders' && (
                  <motion.div
                    key="b2c-orders"
                    initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.18 }}
                    className="space-y-6"
                  >
                    <div className="bg-white rounded-2xl p-6 border border-gray-200/80 shadow-sm space-y-6">
                      <div className="flex items-center justify-between flex-wrap gap-4 border-b border-gray-100 pb-4">
                        <div>
                          <h3 className="text-lg font-black text-slate-900 flex items-center gap-2"><FiPackage className="text-[#189D91]" /> My Orders</h3>
                          <p className="text-xs text-gray-500 font-medium">Track, manage and reorder your purchases.</p>
                        </div>
                        <Link to="/orders" className="px-4 py-2 rounded-xl bg-[#189D91] text-white hover:bg-[#14847a] font-black text-xs flex items-center gap-1.5 shadow-sm">View All Orders <LuArrowRight size={12} /></Link>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="p-5 rounded-2xl bg-gradient-to-br from-teal-50 to-emerald-50 border border-teal-100 space-y-2">
                          <div className="w-10 h-10 rounded-xl bg-[#189D91] text-white flex items-center justify-center"><FiPackage size={18} /></div>
                          <h4 className="text-sm font-black text-slate-800">Order History & Reorders</h4>
                          <p className="text-xs text-slate-600">Review past orders, download invoices, and reorder in 1-click.</p>
                          <Link to="/orders" className="inline-block text-xs font-bold text-[#189D91] hover:underline pt-2">Open Orders Center →</Link>
                        </div>
                        <div className="p-5 rounded-2xl bg-gradient-to-br from-blue-50 to-cyan-50 border border-blue-100 space-y-2">
                          <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center"><FiTruck size={18} /></div>
                          <h4 className="text-sm font-black text-slate-800">Live Order Tracking</h4>
                          <p className="text-xs text-slate-600">Track your express shipments in real-time with delivery updates.</p>
                          <Link to="/orders/track" className="inline-block text-xs font-bold text-blue-600 hover:underline pt-2">Track Shipment →</Link>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* ── TAB: RETURNS ── */}
                {activeTab === 'returns' && (
                  <motion.div
                    key="b2c-returns"
                    initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.18 }}
                    className="space-y-6"
                  >
                    <ProfileReturnsSection returns={myReturns} loading={returnsLoading} />
                  </motion.div>
                )}

                {/* ── TAB: WISHLIST ── */}
                {activeTab === 'returns' && (
              <ProfileReturnsSection returns={myReturns} loading={returnsLoading} />
            )}

            {activeTab === 'wishlist' && (
                  <motion.div
                    key="b2c-wishlist"
                    initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.18 }}
                    className="space-y-6"
                  >
                    <div className="bg-white rounded-2xl p-6 border border-gray-200/80 shadow-sm space-y-6">
                      <div className="flex items-center justify-between flex-wrap gap-4 border-b border-gray-100 pb-4">
                        <div>
                          <h3 className="text-lg font-black text-slate-900 flex items-center gap-2"><FiHeart className="text-[#189D91]" /> My Wishlist</h3>
                          <p className="text-xs text-gray-500 font-medium">Products you've saved for later.</p>
                        </div>
                        <Link to="/categories" className="text-xs font-bold text-[#189D91] hover:underline">Browse Catalog →</Link>
                      </div>
                      <WishlistSection isEmbedded={true} />
                    </div>
                  </motion.div>
                )}

                {/* ── TAB: MY ADDRESSES ── */}
                {activeTab === 'addresses' && (
                  <motion.div
                    key="b2c-addresses"
                    initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.18 }}
                    className="space-y-6"
                  >
                    <div className="bg-white rounded-2xl p-6 border border-gray-200/80 shadow-sm space-y-6">
                      <div className="flex items-center justify-between flex-wrap gap-4 border-b border-gray-100 pb-4">
                        <div>
                          <h3 className="text-lg font-black text-slate-900 flex items-center gap-2"><FiMapPin className="text-[#189D91]" /> Delivery Addresses</h3>
                          <p className="text-xs text-gray-500 font-medium">Manage your saved delivery locations.</p>
                        </div>
                        <Link to="/addresses" className="px-4 py-2 rounded-xl bg-[#189D91] text-white hover:bg-[#14847a] font-black text-xs flex items-center gap-1.5 shadow-sm"><FiPlusCircle size={14} /> Add Address</Link>
                      </div>
                      {addresses && addresses.length > 0 ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {addresses.map((addr, idx) => (
                            <div key={addr._id || idx} className="p-4 rounded-2xl border border-gray-200/80 space-y-2 bg-gray-50/50">
                              <div className="flex items-center justify-between">
                                <span className="px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-100 text-[#189D91] text-[10px] font-black uppercase">{addr.addressType || 'Home'}</span>
                                {addr.isDefault && <span className="text-[10px] font-black text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">DEFAULT</span>}
                              </div>
                              <h4 className="text-sm font-bold text-slate-800">{addr.fullName}</h4>
                              <p className="text-xs text-gray-600">{addr.fullAddress}</p>
                              <p className="text-xs font-semibold text-gray-500">{addr.city}, {addr.pincode} • {addr.mobileNumber}</p>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="text-center py-10 space-y-3 bg-gray-50/50 rounded-2xl border border-dashed border-gray-200">
                          <FiMapPin className="mx-auto text-gray-300" size={32} />
                          <p className="text-xs font-bold text-gray-500">No saved addresses yet</p>
                          <Link to="/addresses" className="inline-block px-4 py-2 bg-[#189D91] text-white text-xs font-bold rounded-xl shadow-sm">Add First Address</Link>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}

                {/* ── TAB: WALLET ── */}
                {activeTab === 'wallet' && (
                  <motion.div
                    key="b2c-wallet"
                    initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.18 }}
                    className="space-y-6"
                  >
                    <UserWalletSection
                      balance={walletBalance}
                      transactions={walletTransactions}
                      withdrawals={walletWithdrawals}
                      loading={walletLoading}
                      user={user}
                      onWalletUpdate={handleWalletUpdate}
                    />
                  </motion.div>
                )}

                {/* ── TAB: REFERRALS ── */}
                {activeTab === 'referrals' && (
                  <motion.div
                    key="b2c-referrals"
                    initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.18 }}
                    className="space-y-6"
                  >
                    <div className="bg-white rounded-2xl p-6 border border-gray-200/80 shadow-sm space-y-6">
                      <div className="border-b border-gray-100 pb-4">
                        <h3 className="text-lg font-black text-slate-900 flex items-center gap-2"><FiGift className="text-[#189D91]" /> Referral & Rewards</h3>
                        <p className="text-xs text-gray-500 font-medium">Invite friends and earn ₹100 wallet credits per successful referral.</p>
                      </div>
                      <div className="p-6 rounded-2xl bg-gray-50 border border-gray-200/80 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                        <div className="space-y-1">
                          <p className="text-xs font-black text-slate-800">Your Referral Code</p>
                          <p className="text-xs text-gray-500">Your friend gets ₹50 off their first order.</p>
                          {(user.referralCount || 0) > 0 && (
                            <p className="text-xs font-bold text-[#189D91] pt-1">🎉 {user.referralCount} friend{user.referralCount === 1 ? '' : 's'} referred</p>
                          )}
                        </div>
                        <div className="flex items-center gap-2 w-full md:w-auto shrink-0">
                          <div className="flex-1 md:flex-none text-center px-4 sm:px-5 py-2.5 bg-white rounded-xl border border-dashed border-[#189D91]/40 font-mono font-black text-slate-900 tracking-widest text-sm sm:text-base shadow-sm">
                            {user.referralCode || 'RIDDHA-PRO'}
                          </div>
                          <button type="button" onClick={copyReferralCode} title="Copy referral code" className="h-11 w-11 bg-[#189D91] hover:bg-[#14847a] text-white rounded-xl flex items-center justify-center transition-all active:scale-90 shadow-sm cursor-pointer">
                            {copied ? <FiCheck size={18} /> : <FiCopy size={18} />}
                          </button>
                          <button type="button" onClick={shareReferralCode} title="Share referral code" className="h-11 px-4 bg-slate-900 hover:bg-slate-800 text-white rounded-xl flex items-center justify-center gap-1.5 text-xs font-bold transition-all active:scale-90 shadow-sm cursor-pointer">
                            <FiShare2 size={16} /> Share
                          </button>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* ── TAB: SETTINGS ── */}
                {activeTab === 'settings' && (
                  <motion.div
                    key="b2c-settings"
                    initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.18 }}
                    className="space-y-6"
                  >
                    <div className="bg-white rounded-2xl p-6 border border-gray-200/80 shadow-sm space-y-6">
                      <div className="border-b border-gray-100 pb-4">
                        <h3 className="text-lg font-black text-slate-900 flex items-center gap-2"><FiSettings className="text-[#189D91]" /> Account Settings</h3>
                        <p className="text-xs text-gray-500 font-medium">Manage your profile, security and preferences.</p>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Link to="/profile/edit" className="p-4 rounded-2xl border border-gray-200/80 hover:border-[#189D91]/50 transition-all flex items-center justify-between group bg-gray-50/50">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-teal-50 text-[#189D91] flex items-center justify-center group-hover:scale-105 transition-transform"><FiUser size={18} /></div>
                            <div>
                              <p className="text-xs font-black text-slate-800">Edit Profile</p>
                              <p className="text-[10px] text-gray-400">Name, avatar, phone</p>
                            </div>
                          </div>
                          <FiChevronRight size={14} className="text-gray-400 group-hover:text-[#189D91]" />
                        </Link>
                        <button onClick={() => setIsB2CModalOpen(true)} className="p-4 rounded-2xl border border-gray-200/80 hover:border-orange-400/50 transition-all flex items-center justify-between group bg-orange-50/30 text-left">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center group-hover:scale-105 transition-transform"><LuCrown size={18} /></div>
                            <div>
                              <p className="text-xs font-black text-slate-800">Pro Membership</p>
                              <p className="text-[10px] text-gray-400">Manage plan & renewal</p>
                            </div>
                          </div>
                          <FiChevronRight size={14} className="text-gray-400 group-hover:text-orange-600" />
                        </button>
                      </div>
                      <div className="pt-4 border-t border-gray-100 space-y-2">
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider">Support & Legal</p>
                        <div className="divide-y divide-gray-100 border border-gray-100 rounded-2xl overflow-hidden">
                          {supportLinks.map((item, i) => {
                            const Icon = item.icon;
                            return (
                              <Link key={i} to={item.link} className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50/80 transition-colors group">
                                <Icon size={14} className="text-gray-400 group-hover:text-[#189D91] shrink-0" />
                                <span className="flex-1 text-xs font-semibold text-slate-700 group-hover:text-[#189D91]">{item.title}</span>
                                <FiChevronRight size={13} className="text-gray-300 group-hover:text-[#189D91]" />
                              </Link>
                            );
                          })}
                        </div>
                      </div>
                      <div className="pt-2">
                        <button onClick={handleLogout} className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 text-xs font-black transition-all">
                          <FiLogOut size={14} /> Sign Out
                        </button>
                      </div>
                    </div>
                  </motion.div>
                )}

              </AnimatePresence>
            </main>
          </div>
        </div>

        {/* B2C Subscription Modal */}
        <B2CSubscriptionModal
          isOpen={isB2CModalOpen}
          onClose={() => setIsB2CModalOpen(false)}
        />
      </div>
    );
  }

  /* ══════════════════════════════════════════════════════════════════
     STANDARD CONSUMER PROFILE VIEW (Customer UserType / No Active Plan)
     ══════════════════════════════════════════════════════════════════ */
  const visibleConsumerItems = [
    ...consumerMenuItems,
  ];

  const standardSidebarGroups = [
    {
      groupTitle: 'ACCOUNT',
      items: [
        { id: 'overview', label: 'Overview', icon: LuLayoutDashboard },
        { id: 'profile', label: 'My Profile', icon: FiUser },
        { id: 'design', label: 'My Design Profile', icon: FiCompass },
      ]
    },
    {
      groupTitle: 'SHOPPING & ORDERS',
      items: [
        { id: 'orders', label: 'Orders', icon: FiPackage, badge: recentOrders?.length ? `${recentOrders.length}` : null },
        { id: 'returns', label: 'Returns', icon: FiRotateCcw, badge: myReturns?.length ? `${myReturns.length}` : null },
        { id: 'wishlist', label: 'Wishlist', icon: FiHeart },
        { id: 'addresses', label: 'Addresses', icon: FiMapPin, badge: addresses?.length ? `${addresses.length}` : null },
      ]
    },
    {
      groupTitle: 'WALLET & REWARDS',
      items: [
        { id: 'wallet', label: 'Riddha Wallet', icon: FiCreditCard, badge: walletBalance !== null ? `₹${walletBalance}` : null },
        { id: 'referrals', label: 'Referral & Rewards', icon: FiGift, badge: '₹100' },
        { id: 'settings', label: 'Support & Legal', icon: FiSettings },
      ]
    }
  ];

  const standardNavItems = standardSidebarGroups.flatMap(g => g.items);

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="min-h-screen bg-[#F4F6F9] pb-[calc(6.5rem+env(safe-area-inset-bottom,0px))] md:pb-12 text-slate-800">

      {/* Full-Width Profile Header */}
      <div className="bg-white border-b border-gray-200/80 px-4 py-5 sm:px-6 lg:px-8 md:py-6 shadow-sm">
        <div className="w-full flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
            <div className="relative shrink-0">
              <div className="h-16 w-16 md:h-20 md:w-20 rounded-2xl bg-[#189D91]/10 flex items-center justify-center overflow-hidden border border-[#189D91]/20">
                {user.avatar ? (
                  <img src={user.avatar} alt="Avatar" className="h-full w-full object-cover" />
                ) : (
                  <span className="text-xl font-black text-[#189D91]">{initials}</span>
                )}
              </div>
              <Link to="/profile/edit" className="absolute -bottom-1 -right-1 bg-white border border-gray-200 rounded-lg p-1.5 shadow-sm">
                <FiSettings className="h-3 w-3 text-[#189D91]" />
              </Link>
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                {isEnterprise ? (
                  <span className="text-[9px] font-black uppercase tracking-widest bg-[#189D91]/10 text-[#189D91] px-2.5 py-1 rounded-full border border-[#189D91]/20">
                    B2B Enterprise Account
                  </span>
                ) : isB2CActive ? (
                  <span className="text-[9px] font-black uppercase tracking-widest bg-gradient-to-r from-[#189D91] to-[#4F5DAA] text-white px-2.5 py-1 rounded-full flex items-center gap-1 shadow-sm">
                    <LuCrown className="w-3 h-3 text-[#FFC93C]" /> {user.b2cSubscription?.planName || 'B2C PRO MEMBER'}
                  </span>
                ) : (
                  <span className="text-[9px] font-black uppercase tracking-widest bg-[#189D91]/10 text-[#189D91] px-2.5 py-1 rounded-full border border-[#189D91]/15">
                    B2C Standard Customer
                  </span>
                )}
                <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider whitespace-nowrap">
                  Since {memberSince}
                </span>
              </div>
              <h1 className="text-lg sm:text-xl md:text-2xl font-sans font-extrabold text-slate-900 truncate mt-1">
                {user.fullName || user.name || 'Account'}
              </h1>
              <p className="text-xs text-gray-500 font-medium truncate">{user.email}</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 w-full md:w-auto shrink-0">
            {isEnterprise ? (
              <button
                onClick={() => setIsSubscriptionModalOpen(true)}
                className="flex-1 md:flex-none px-4 py-2.5 bg-[#189D91] hover:bg-[#14847a] text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-sm transition-all flex items-center justify-center gap-1.5"
              >
                <LuCrown className="w-4 h-4 text-[#FFC93C]" /> Activate AI Pro
              </button>
            ) : (
              <button
                onClick={() => setIsB2CModalOpen(true)}
                className="flex-1 md:flex-none px-4 py-2.5 bg-gradient-to-r from-[#189D91] to-[#4F5DAA] hover:opacity-95 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-sm transition-all flex items-center justify-center gap-1.5"
              >
                <FiZap className="w-4 h-4" /> {isB2CActive ? 'Manage Pro Plan' : 'Upgrade to Pro'}
              </button>
            )}
            <Link
              to="/profile/edit"
              className="px-4 py-2.5 bg-white border border-gray-200 hover:border-[#189D91]/50 text-slate-700 font-bold text-xs rounded-xl transition-all flex items-center gap-1.5"
            >
              <FiEdit3 size={13} /> Edit
            </Link>
            <button
              onClick={handleLogout}
              className="px-3.5 py-2.5 bg-white border border-red-200 hover:bg-red-50 text-red-600 font-bold text-xs rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <FiLogOut size={13} /> Sign Out
            </button>
          </div>
        </div>
      </div>

      {/* Full-Width Sidebar + Right Details Layout */}
      <div className="w-full px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 space-y-4">
        <ProfileBreadcrumb
          currentLabel={
            activeTab === 'overview'
              ? 'Profile'
              : (standardNavItems.find(i => i.id === activeTab)?.label || 'Profile')
          }
          defaultParent={activeTab === 'overview' ? null : { label: 'Profile', path: '/profile' }}
          onItemClick={(item) => { if (item.path === '/profile') setActiveTab('overview'); }}
        />
        <div className="flex flex-col lg:flex-row gap-6 items-start">

          {/* Left Sidebar (Desktop) & Horizontal Pills (Mobile) */}
          <aside className="w-full lg:w-72 shrink-0">
            {/* Mobile Horizontal Tabs */}
            <div className="flex lg:hidden items-center gap-2 overflow-x-auto no-scrollbar pb-2">
              {standardNavItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap border transition-all ${
                      active
                        ? 'bg-[#189D91] text-white border-[#189D91] shadow-sm'
                        : 'bg-white text-slate-600 border-gray-200 hover:border-[#189D91]/40'
                    }`}
                  >
                    <Icon size={14} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Desktop Sticky Sidebar */}
            <div className="hidden lg:block bg-white rounded-2xl border border-gray-200/80 shadow-sm p-3.5 sticky top-20 space-y-5">
              <div className="p-3 bg-[#189D91]/5 rounded-xl border border-[#189D91]/15 flex items-center justify-between">
                <div className="min-w-0">
                  <p className="text-[10px] font-black text-[#189D91] uppercase tracking-widest">
                    {isEnterprise ? 'B2B Enterprise Account' : 'B2C Customer Account'}
                  </p>
                  <p className="text-xs font-bold text-slate-800 truncate">{user.fullName || user.name || 'My Account'}</p>
                </div>
                <span className="h-2.5 w-2.5 rounded-full bg-[#189D91] shrink-0" />
              </div>

              <div className="space-y-4">
                {standardSidebarGroups.map((group, gIdx) => (
                  <div key={gIdx} className="space-y-1">
                    <p className="px-3 text-[9.5px] font-black tracking-wider text-gray-400 uppercase">{group.groupTitle}</p>
                    <div className="space-y-1">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        const active = activeTab === item.id;
                        return (
                          <button
                            key={item.id}
                            onClick={() => setActiveTab(item.id)}
                            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition-all text-left group ${
                              active
                                ? 'bg-[#189D91] text-white shadow-sm font-black'
                                : 'text-slate-600 hover:bg-slate-50 hover:text-[#189D91]'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 truncate">
                              <Icon size={16} className={active ? 'text-white' : 'text-slate-400 group-hover:text-[#189D91] transition-colors'} />
                              <span className="truncate">{item.label}</span>
                            </div>
                            {item.badge && (
                              <span className={`text-[9px] px-1.5 py-0.5 rounded-md font-black uppercase tracking-wider ${
                                active ? 'bg-white/20 text-white' : 'bg-[#189D91]/10 text-[#189D91]'
                              }`}>
                                {item.badge}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-gray-100">
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-red-100 bg-white text-red-500 hover:bg-red-50 transition-all text-xs font-bold"
                >
                  <FiLogOut size={14} />
                  Sign Out
                </button>
              </div>
            </div>
          </aside>

          {/* Right Details Panel */}
          <main className="flex-1 min-w-0 w-full space-y-5">
            {activeTab === 'overview' && (
              <div className="space-y-5">
                {/* Quick Metric Cards */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
                  <div className="bg-white rounded-2xl p-4 border border-gray-200/80 shadow-sm flex flex-col justify-between gap-2">
                    <div className="flex items-center justify-between">
                      <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider">Riddha Wallet</p>
                      <div className="w-7 h-7 rounded-lg bg-teal-50 text-[#189D91] flex items-center justify-center"><FiCreditCard size={14} /></div>
                    </div>
                    <h4 className="text-xl font-sans font-extrabold text-slate-900">
                      {walletBalance === null ? '...' : `₹${walletBalance.toLocaleString('en-IN')}`}
                    </h4>
                    <button onClick={() => setActiveTab('wallet')} className="text-[11px] font-bold text-[#189D91] hover:underline flex items-center gap-1 w-fit">
                      View ledger <LuArrowRight size={11} />
                    </button>
                  </div>

                  <div className="bg-white rounded-2xl p-4 border border-gray-200/80 shadow-sm flex flex-col justify-between gap-2">
                    <div className="flex items-center justify-between">
                      <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider">Recent Orders</p>
                      <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center"><FiPackage size={14} /></div>
                    </div>
                    <h4 className="text-xl font-sans font-extrabold text-slate-900">{recentOrders?.length || 0}</h4>
                    <button onClick={() => setActiveTab('orders')} className="text-[11px] font-bold text-blue-600 hover:underline flex items-center gap-1 w-fit">
                      View orders <LuArrowRight size={11} />
                    </button>
                  </div>

                  <div className="bg-white rounded-2xl p-4 border border-gray-200/80 shadow-sm flex flex-col justify-between gap-2">
                    <div className="flex items-center justify-between">
                      <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider">Saved Addresses</p>
                      <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center"><FiMapPin size={14} /></div>
                    </div>
                    <h4 className="text-xl font-sans font-extrabold text-slate-900">{addresses?.length || 0}</h4>
                    <button onClick={() => setActiveTab('addresses')} className="text-[11px] font-bold text-amber-600 hover:underline flex items-center gap-1 w-fit">
                      Manage addresses <LuArrowRight size={11} />
                    </button>
                  </div>

                  <div className="bg-white rounded-2xl p-4 border border-gray-200/80 shadow-sm flex flex-col justify-between gap-2">
                    <div className="flex items-center justify-between">
                      <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider">Referrals</p>
                      <div className="w-7 h-7 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center"><FiGift size={14} /></div>
                    </div>
                    <h4 className="text-xl font-sans font-extrabold text-slate-900">{user.referralCount || 0}</h4>
                    <button onClick={() => setActiveTab('referrals')} className="text-[11px] font-bold text-purple-600 hover:underline flex items-center gap-1 w-fit">
                      Invite &amp; earn <LuArrowRight size={11} />
                    </button>
                  </div>
                </div>

                {/* Upgrade Banner */}
                {!isEnterprise && (
                  <div className="bg-gradient-to-r from-[#189D91] via-[#2F7FA0] to-[#4F5DAA] rounded-2xl p-5 sm:p-6 text-white shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-start gap-3.5">
                      <div className="w-11 h-11 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                        <LuCrown className="w-6 h-6 text-[#FFC93C]" />
                      </div>
                      <div>
                        <span className="text-[10px] font-black uppercase tracking-widest bg-white/20 px-2.5 py-0.5 rounded-full">
                          B2C UPGRADE TO PRO PLAN
                        </span>
                        <h3 className="text-lg font-sans font-extrabold text-white mt-1.5">Unlock Fastest Delivery &amp; Hire Services</h3>
                        <p className="text-xs text-white/85 font-medium mt-0.5">
                          Get Fastest Delivery, EMI options, and access to Hire Designer, Contractor &amp; Architect.
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-col sm:flex-row items-center gap-2.5 shrink-0">
                      <button
                        onClick={() => setIsB2CModalOpen(true)}
                        className="w-full sm:w-auto px-5 py-2.5 bg-white text-[#189D91] hover:bg-teal-50 font-black text-xs uppercase tracking-wider rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5 whitespace-nowrap"
                      >
                        <FiZap className="w-4 h-4" /> Upgrade to Pro Plan
                      </button>
                      <Link to="/plans" className="text-xs font-bold text-white/90 hover:text-white hover:underline whitespace-nowrap">
                        View All Plans →
                      </Link>
                    </div>
                  </div>
                )}

                {isEnterprise && !isProActive && (
                  <div className="bg-gradient-to-r from-[#0d2824] via-[#09413b] to-[#125950] rounded-2xl p-5 sm:p-6 text-white shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-widest bg-amber-400/20 text-amber-300 px-2.5 py-0.5 rounded-full border border-amber-400/30">
                        ENTERPRISE AI PRO
                      </span>
                      <h3 className="text-lg font-sans font-extrabold text-white mt-1.5">Activate Your Enterprise AI Pro Plan</h3>
                      <p className="text-xs text-white/80 font-medium mt-0.5">
                        Unlock BOQ Generator, B2B Quotation Generator, Cost Estimator, Projects Studio &amp; Bulk RFQ tools.
                      </p>
                    </div>
                    <button
                      onClick={() => setIsSubscriptionModalOpen(true)}
                      className="px-5 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl shadow-md transition-all shrink-0"
                    >
                      Activate Enterprise Plan
                    </button>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'profile' && (
              <ProfileDetailsCard user={user} isEnterprise={isEnterprise} memberSince={memberSince} addresses={addresses} />
            )}

            {activeTab === 'design' && (
              <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-base sm:text-lg font-sans font-extrabold text-slate-900">My Design Profile</h3>
                  <p className="text-xs text-gray-500 mt-1">View your AI style blueprint, room preferences, and matched catalog suggestions.</p>
                </div>
                <Link to="/designer-quiz/results" className="px-5 py-2.5 rounded-xl bg-[#189D91] hover:bg-[#14847a] text-white text-xs font-black flex items-center gap-1.5 shrink-0">
                  Open Design Blueprint <FiArrowUpRight size={14} />
                </Link>
              </div>
            )}

            {activeTab === 'orders' && (
              <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between gap-3 border-b border-gray-100 pb-4">
                  <div>
                    <h3 className="text-base sm:text-lg font-sans font-extrabold text-slate-900">Recent Orders</h3>
                    <p className="text-xs text-gray-500">Track, manage, and reorder your purchases</p>
                  </div>
                  <Link to="/orders" className="px-4 py-2 rounded-xl bg-[#189D91] hover:bg-[#14847a] text-white text-xs font-bold flex items-center gap-1.5">
                    All Orders <FiArrowUpRight size={13} />
                  </Link>
                </div>
                {ordersLoading ? (
                  <p className="text-xs text-gray-400 py-8 text-center">Loading orders...</p>
                ) : recentOrders.length === 0 ? (
                  <div className="py-10 text-center space-y-2">
                    <p className="text-sm font-bold text-slate-700">No orders yet</p>
                    <Link to="/categories" className="inline-block text-xs font-bold text-[#189D91] hover:underline">Explore Catalog</Link>
                  </div>
                ) : (
                  <div className="divide-y divide-gray-100">
                    {recentOrders.map((ord) => {
                      const firstItem = ord.orderItems?.[0];
                      const firstProductId = firstItem?.product?._id || firstItem?.product;
                      const itemImage =
                        firstItem?.image ||
                        firstItem?.product?.images?.[0] ||
                        'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=120';
                      const extraCount = (ord.orderItems?.length || 0) - 1;
                      return (
                        <Link
                          key={ord._id}
                          to={`/orders/${ord._id}`}
                          className="py-3.5 flex items-center justify-between gap-4 hover:bg-gray-50/70 px-2.5 rounded-xl transition-colors"
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <img
                              src={itemImage}
                              alt={firstItem?.name || 'Order Item'}
                              onClick={(e) => {
                                if (firstProductId) {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  navigate(`/product/${firstProductId}`);
                                }
                              }}
                              title="View product details"
                              className="w-12 h-12 rounded-xl object-cover border border-gray-200 bg-gray-50 shrink-0 hover:border-[#189D91] transition-colors cursor-pointer"
                            />
                            <div className="min-w-0">
                              <p
                                onClick={(e) => {
                                  if (firstProductId) {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    navigate(`/product/${firstProductId}`);
                                  }
                                }}
                                title="View product details"
                                className="text-xs sm:text-sm font-extrabold text-slate-900 hover:text-[#189D91] hover:underline truncate w-fit cursor-pointer"
                              >
                                {firstItem?.name || 'Interior Order'}
                                {extraCount > 0 && (
                                  <span className="text-[11px] font-semibold text-gray-500 ml-1.5">
                                    +{extraCount} more
                                  </span>
                                )}
                              </p>
                              <div className="flex flex-wrap items-center gap-2 text-[11px] text-gray-500 mt-0.5">
                                <span className="font-mono font-bold text-slate-600">
                                  #{String(ord._id).slice(-8).toUpperCase()}
                                </span>
                                <span>&bull;</span>
                                <span>
                                  {new Date(ord.createdAt).toLocaleDateString('en-IN', {
                                    day: '2-digit',
                                    month: 'short',
                                    year: 'numeric',
                                  })}
                                </span>
                                {ord.paymentMethod && (
                                  <>
                                    <span>&bull;</span>
                                    <span className="uppercase font-semibold">{ord.paymentMethod}</span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="text-xs sm:text-sm font-black text-slate-900">
                              ₹{(ord.totalPrice || 0).toLocaleString('en-IN')}
                            </p>
                            <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full bg-teal-50 text-[#189D91] border border-teal-100 text-[10px] font-bold uppercase">
                              {ord.status || 'Processing'}
                            </span>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'returns' && (
              <ProfileReturnsSection returns={myReturns} loading={returnsLoading} />
            )}

            {activeTab === 'wishlist' && (
              <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm p-5 sm:p-6">
                <WishlistSection isEmbedded={true} />
              </div>
            )}

            {activeTab === 'addresses' && (
              <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between gap-3 border-b border-gray-100 pb-4">
                  <div>
                    <h3 className="text-base sm:text-lg font-sans font-extrabold text-slate-900">Saved Addresses</h3>
                    <p className="text-xs text-gray-500">Manage delivery addresses for faster checkout</p>
                  </div>
                  <Link to="/addresses" className="px-4 py-2 rounded-xl bg-[#189D91] hover:bg-[#14847a] text-white text-xs font-bold flex items-center gap-1.5">
                    Manage Addresses <FiArrowUpRight size={13} />
                  </Link>
                </div>
                {(!addresses || addresses.length === 0) ? (
                  <div className="py-10 text-center space-y-2">
                    <p className="text-sm font-bold text-slate-700">No saved addresses</p>
                    <Link to="/addresses" className="inline-block text-xs font-bold text-[#189D91] hover:underline">Add Delivery Address</Link>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {addresses.map((addr) => (
                      <div key={addr._id} className="p-4 rounded-xl border border-gray-200/80 bg-gray-50/40 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#189D91]/10 text-[#189D91]">{addr.addressType || 'Home'}</span>
                          <div className="flex items-center gap-2">
                            {addr.isDefault && <span className="text-[10px] font-bold text-emerald-600">Default</span>}
                            <button
                              type="button"
                              onClick={() => navigate('/addresses', { state: { editId: addr._id } })}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-gray-200 hover:border-[#189D91] text-slate-700 hover:text-[#189D91] text-[11px] font-bold transition-colors cursor-pointer"
                            >
                              <FiEdit3 size={11} />
                              <span>Edit</span>
                            </button>
                          </div>
                        </div>
                        <p className="text-xs font-bold text-slate-800 pt-1">{addr.fullName}</p>
                        <p className="text-xs text-gray-600 leading-relaxed">
                          {[addr.fullAddress, addr.landmark, addr.city, addr.state].filter(Boolean).join(', ')}
                          {addr.pincode ? ` – ${addr.pincode}` : ''}
                        </p>
                        {addr.mobileNumber && (
                          <p className="text-[11px] text-gray-500 font-medium">Phone: +91 {addr.mobileNumber}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'wallet' && (
              <UserWalletSection
                balance={walletBalance}
                transactions={walletTransactions}
                withdrawals={walletWithdrawals}
                loading={walletLoading}
                user={user}
                onWalletUpdate={handleWalletUpdate}
              />
            )}

            {activeTab === 'referrals' && (
              <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-[10px] font-black text-[#189D91] uppercase tracking-widest">Referral Programme</p>
                  <h3 className="text-lg font-sans font-extrabold text-slate-900">Refer a friend, earn ₹100</h3>
                  <p className="text-xs text-gray-500">Your friend gets ₹50 off their first order</p>
                  {(user.referralCount || 0) > 0 && (
                    <p className="text-xs font-bold text-[#189D91] pt-1">
                      {user.referralCount} {user.referralCount === 1 ? 'friend' : 'friends'} referred
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <div className="px-4 py-2.5 bg-gray-50 rounded-xl border border-dashed border-[#189D91]/40 font-black text-slate-800 tracking-widest text-sm">
                    {user.referralCode || 'PENDING'}
                  </div>
                  <button
                    type="button"
                    onClick={copyReferralCode}
                    title="Copy referral code"
                    className="h-10 w-10 bg-[#189D91] hover:bg-[#14847a] text-white rounded-xl flex items-center justify-center transition-all active:scale-90 shadow-sm cursor-pointer"
                  >
                    {copied ? <FiCheck size={15} /> : <FiCopy size={15} />}
                  </button>
                  <button
                    type="button"
                    onClick={shareReferralCode}
                    title="Share referral code"
                    className="h-10 px-3.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl flex items-center justify-center gap-1.5 text-xs font-bold transition-all active:scale-90 shadow-sm cursor-pointer"
                  >
                    <FiShare2 size={14} /> Share
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'settings' && (
              <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm overflow-hidden divide-y divide-gray-100">
                <p className="px-5 py-3 text-[10px] font-black text-gray-400 uppercase tracking-widest bg-gray-50/70">Support &amp; Legal</p>
                {supportLinks.map((item, i) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={i}
                      to={item.link}
                      className="flex items-center gap-3 px-5 py-3.5 hover:bg-gray-50/60 transition-colors group"
                    >
                      <Icon size={15} className="text-gray-400 shrink-0" />
                      <span className="flex-1 text-xs font-semibold text-slate-700 group-hover:text-[#189D91] transition-colors">{item.title}</span>
                      <FiChevronRight size={14} className="text-gray-300 group-hover:text-[#189D91] transition-colors" />
                    </Link>
                  );
                })}
              </div>
            )}
          </main>
        </div>
      </div>

      {/* Subscription Modals */}
      <SubscriptionModal
        isOpen={isSubscriptionModalOpen}
        onClose={() => setIsSubscriptionModalOpen(false)}
      />
      <B2CSubscriptionModal
        isOpen={isB2CModalOpen}
        onClose={() => setIsB2CModalOpen(false)}
      />
    </motion.div>
  );
};

const WishlistSection = ({ isEmbedded = false }) => {
  const { wishlistItems } = useWishlist();

  return (
    <div id="wishlist-section" className={isEmbedded ? "space-y-4" : "max-w-3xl mx-auto px-4 md:px-8 mt-4 scroll-mt-20"}>
      <div className="flex items-center justify-between mb-3">
        <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest">Saved Materials & Items</p>
        <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">{wishlistItems.length} items</span>
      </div>

      {wishlistItems.length > 0 ? (
        <div className={`grid grid-cols-2 ${isEmbedded ? 'md:grid-cols-3' : 'md:grid-cols-3 lg:grid-cols-4'} gap-3 md:gap-4`}>
          {wishlistItems.map((product, index) => (
            <ProductCard key={product._id || product.id} product={product} index={index} />
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-dashed border-gray-200 py-12 text-center space-y-3">
          <div className="h-12 w-12 bg-gray-50 rounded-2xl flex items-center justify-center mx-auto">
            <FiHeart className="text-gray-300" size={20} />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-700">No saved items yet</p>
            <p className="text-[10px] font-medium text-gray-400 mt-0.5">Browse products and tap the heart icon to bookmark</p>
          </div>
          <Link to="/categories" className="inline-block text-xs font-bold text-[#189D91] hover:underline">
            Explore Catalog
          </Link>
        </div>
      )}
    </div>
  );
};

export default Profile;
