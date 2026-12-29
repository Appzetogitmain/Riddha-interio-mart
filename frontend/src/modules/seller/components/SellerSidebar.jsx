import React from "react";
import { NavLink, useLocation, useNavigate, Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  Boxes,
  Users,
  BarChart3,
  Wallet,
  Star,
  Megaphone,
  Bell,
  Settings,
  HelpCircle,
  ChevronRight,
  LogOut,
  X,
  Menu,
  PlusCircle,
  Search,
  Truck,
  ShoppingBag,
  Sparkles,
  Percent,
  RotateCcw,
  Store,
  Landmark,
  TrendingUp,
  FileText
} from "lucide-react";
import { useSeller } from "../data/SellerContext";
import api from "../../../shared/utils/api";
import { connectSocket } from "../../../shared/utils/socket";
import logo from "../../../assets/transparent_logo.png";
import { OFFER_TYPES } from "../../../shared/constants/offerTypes";
import {
  DEFAULT_FEATURE_VISIBILITY,
  mergeFeatureVisibility,
  isFeatureEnabledForRole,
} from "../../../shared/constants/featureVisibility";

const menuItems = [
  {
    label: "Dashboard",
    icon: LayoutDashboard,
    path: "/seller/dashboard",
    children: [
      { path: "/seller/dashboard", label: "Overview", end: true },
      { path: "/seller/dashboard/sales-analytics", label: "Sales Analytics" },
      { path: "/seller/dashboard/business-performance", label: "Business Performance" },
      { path: "/seller/dashboard/upcoming-settlements", label: "Upcoming Settlements" },
      { path: "/seller/dashboard/recent-activity", label: "Recent Activity" },
    ],
  },
  {
    label: "Products",
    icon: Package,
    path: "/seller/my-products",
    children: [
      { path: "/seller/my-products", label: "All Products", end: true },
      { path: "/seller/add-product", label: "Add Product" },
      { path: "/seller/products/pending", label: "Pending Approval" },
      { path: "/seller/products/approved", label: "Approved Products" },
      { path: "/seller/products/rejected", label: "Rejected Products" },
      { path: "/seller/stock-management", label: "Inventory" },
      { path: "/seller/products/stock-alerts", label: "Stock Alerts" },
    ],
  },
  {
    label: "Orders",
    icon: ShoppingCart,
    path: "/seller/orders",
    children: [
      { path: "/seller/orders", label: "All Orders", end: true },
      { path: "/seller/orders/new", label: "New Orders" },
      { path: "/seller/orders/processing", label: "Processing" },
      { path: "/seller/orders/ready-for-dispatch", label: "Ready for Dispatch" },
      { path: "/seller/orders/shipped", label: "Shipped" },
      { path: "/seller/orders/delivered", label: "Delivered" },
      { path: "/seller/orders/cancelled", label: "Cancelled" },
      { path: "/seller/orders/details", label: "Order Details" },
    ]
  },
  {
    label: "Delivery & Shipping",
    icon: Truck,
    path: "/seller/delivery/pending-dispatch",
    children: [
      { path: "/seller/delivery/pending-dispatch", label: "Pending Dispatch" },
      { path: "/seller/delivery/shipping-details", label: "Shipping Details" },
      { path: "/seller/orders/track", label: "Tracking" },
      { path: "/seller/delivery/history", label: "Delivery History" },
      { path: "/seller/delivery/failed", label: "Failed Delivery" },
      { path: "/seller/delivery/proof-of-delivery", label: "Proof of Delivery" },
      { path: "/seller/delivery-staff", label: "Self-Managed Staff" },
      { path: "/seller/vehicles", label: "My Vehicles (Add Own)" },
    ],
  },
  {
    label: "Returns & Refunds",
    icon: RotateCcw,
    path: "/seller/return",
    children: [
      { path: "/seller/return", label: "Return Requests", end: true },
      { path: "/seller/returns/approved", label: "Approved Returns" },
      { path: "/seller/returns/in-transit", label: "Return In Transit" },
      { path: "/seller/returns/returned", label: "Returned Products" },
      { path: "/seller/returns/inspection", label: "Inspection" },
      { path: "/seller/returns/charges", label: "Return Charges" },
      { path: "/seller/returns/refund-history", label: "Refund History" },
      { path: "/seller/returns/replacement", label: "Replacement" },
      { path: "/seller/returns/disputes", label: "Disputes" },
    ],
  },
  {
    label: "My Earnings & Payments",
    icon: Wallet,
    path: "/seller/earnings/overview",
    children: [
      { path: "/seller/earnings/overview", label: "Earnings Overview" },
      { path: "/seller/earnings/orders", label: "Order-wise Earnings" },
      { path: "/seller/earnings/pending", label: "Pending Earnings" },
      { path: "/seller/earnings/eligible", label: "Eligible Earnings" },
      { path: "/seller/earnings/on-hold", label: "On Hold" },
      { path: "/seller/earnings/commission", label: "Commission & Fees" },
      { path: "/seller/earnings/return-deductions", label: "Return Deductions" },
      { path: "/seller/earnings/loss-recovery", label: "Loss Recovery" },
      { path: "/seller/earnings/adjustments", label: "Adjustments" },
      { path: "/seller/earnings/payment-history", label: "Payment History" },
    ],
  },
  {
    label: "Settlement & Payouts",
    icon: Landmark,
    path: "/seller/settlements/overview",
    children: [
      { path: "/seller/settlements/overview", label: "Settlement Overview" },
      { path: "/seller/settlements/upcoming", label: "Upcoming Settlements" },
      { path: "/seller/settlements/history", label: "Settlement History" },
      { path: "/seller/settlements/details", label: "Settlement Details" },
      { path: "/seller/settlements/payout-history", label: "Payout History" },
      { path: "/seller/settlements/receipts", label: "Receipts" },
      { path: "/seller/settlements/failed", label: "Failed Payments" },
      { path: "/seller/settlements/bank-details", label: "Bank Details" },
    ],
  },
  {
    label: "Profit & Loss",
    icon: TrendingUp,
    path: "/seller/pnl/gross-sales",
    children: [
      { path: "/seller/pnl/gross-sales", label: "Gross Sales" },
      { path: "/seller/pnl/net-sales", label: "Net Sales" },
      { path: "/seller/pnl/commission", label: "Commission" },
      { path: "/seller/pnl/returns-losses", label: "Returns & Losses" },
      { path: "/seller/pnl/product-cost", label: "Product Cost" },
      { path: "/seller/pnl/expenses", label: "Expenses" },
      { path: "/seller/pnl/net-profit", label: "Net Profit" },
      { path: "/seller/pnl/monthly", label: "Monthly P&L" },
    ],
  },
  {
    label: "Reports & Documents",
    icon: FileText,
    path: "/seller/reports/sales",
    children: [
      { path: "/seller/reports/sales", label: "Sales Reports" },
      { path: "/seller/reports/earnings", label: "Earnings Reports" },
      { path: "/seller/reports/settlements", label: "Settlement Reports" },
      { path: "/seller/reports/deductions", label: "Deduction Reports" },
      { path: "/seller/reports/returns", label: "Return Reports" },
      { path: "/seller/reports/tax", label: "Tax Reports" },
      { path: "/seller/reports/invoices", label: "Invoices" },
      { path: "/seller/reports/statements", label: "Download Statements" },
    ],
  },
  { path: "/seller/customers", icon: Users, label: "Customers" },
  { path: "/seller/reports/sales", icon: BarChart3, label: "Analytics" },
  { path: "/seller/wallet", icon: Wallet, label: "Wallet & Transactions" },
  { path: "/seller/account", icon: BarChart3, label: "My Account & P&L" },
  {
    label: "Marketing",
    icon: Megaphone,
    path: "/seller/marketing",
    children: [
      { path: "/seller/marketing", label: "Marketing Overview" },
      { path: "/seller/content-generator", label: "AI Copywriting Studio", featureId: "content-generator" },
      { path: "/seller/advertisement-plans", label: "Advertisement Plans" },
      { path: "/seller/my-advertisements", label: "My Advertisements" },
      { path: "/seller/category-banner-ads", label: "Category Banner Ads" },
    ]
  },
  {
    label: "Deals & Discounts",
    icon: Percent,
    path: "/seller/offers",
    children: [
      { path: "/seller/offers", label: "All Offers" },
      ...OFFER_TYPES.map(t => ({ path: `/seller/offers/type/${t.slug}`, label: t.label }))
    ]
  },
  {
    label: "Store Management",
    icon: Store,
    path: "/seller/profile",
    children: [
      { path: "/seller/profile", label: "Store Profile", end: true },
      { path: "/seller/store/business-info", label: "Business Information" },
      { path: "/seller/store/kyc", label: "KYC" },
      { path: "/seller/store/gst-pan", label: "GST & PAN" },
      { path: "/seller/store/policies", label: "Store Policies" },
      { path: "/seller/reviews", label: "Reviews" },
      { path: "/seller/notifications", label: "Notifications" },
    ],
  },
  {
    label: "Support & Settings",
    icon: HelpCircle,
    path: "/seller/help",
    children: [
      { path: "/seller/support/raise-ticket", label: "Raise Ticket" },
      { path: "/seller/support/payment-complaints", label: "Payment Complaints" },
      { path: "/seller/support/return-complaints", label: "Return Complaints" },
      { path: "/seller/support/financial-disputes", label: "Financial Disputes" },
      { path: "/seller/help", label: "Help Center", end: true },
      { path: "/seller/support/account-security", label: "Account Security" },
      { path: "#logout", label: "Logout", isLogout: true },
    ],
  },
];

const SellerSidebar = ({ isOpen, onClose }) => {
  const { seller, sellerLogout } = useSeller();
  const navigate = useNavigate();
  const location = useLocation();
  const [openMenus, setOpenMenus] = React.useState({});
  const [pendingOrdersCount, setPendingOrdersCount] = React.useState(0);
  const [returnCounts, setReturnCounts] = React.useState({
    pending: 0,
    inspection: 0,
    disputes: 0,
  });
  const [unreadNotificationsCount, setUnreadNotificationsCount] = React.useState(0);
  const [featureVisibility, setFeatureVisibility] = React.useState(DEFAULT_FEATURE_VISIBILITY);

  React.useEffect(() => {
    api.get("/settings")
      .then(({ data }) => {
        if (data?.success && data?.data?.featureVisibility) {
          setFeatureVisibility(mergeFeatureVisibility(data.data.featureVisibility));
        }
      })
      .catch(() => {});
  }, []);

  const visibleMenuItems = React.useMemo(() => {
    return menuItems
      .filter((item) => !item.featureId || isFeatureEnabledForRole(featureVisibility, item.featureId, "seller"))
      .map((item) =>
        item.children
          ? {
              ...item,
              children: item.children.filter(
                (child) => !child.featureId || isFeatureEnabledForRole(featureVisibility, child.featureId, "seller")
              ),
            }
          : item
      );
  }, [featureVisibility]);

  React.useEffect(() => {
    const activeMenu = menuItems.find((item) =>
      item.children?.some((child) =>
        child.end
          ? location.pathname === child.path || (child.path === "/seller/dashboard" && location.pathname === "/seller")
          : location.pathname.startsWith(child.path)
      ),
    );
    if (activeMenu) {
      setOpenMenus((prev) => ({ ...prev, [activeMenu.label]: true }));
    }

    // Fetch dynamic orders, returns, and unread notifications counts
    const fetchSidebarCounts = async () => {
      try {
        const [analyticsRes, returnsRes, notifRes] = await Promise.allSettled([
          api.get("/seller/analytics?timeRange=monthly"),
          api.get("/returns/seller"),
          api.get("/notifications?limit=1"),
        ]);

        if (analyticsRes.status === "fulfilled" && analyticsRes.value?.data?.success && analyticsRes.value.data.data?.stats) {
          setPendingOrdersCount(analyticsRes.value.data.data.stats.pendingOrders || 0);
        }

        if (returnsRes.status === "fulfilled" && returnsRes.value?.data?.success) {
          const list = Array.isArray(returnsRes.value.data.data) ? returnsRes.value.data.data : [];
          setReturnCounts({
            pending: list.filter((r) => r.status === "Pending").length,
            inspection: list.filter((r) => r.status === "Under Inspection").length,
            disputes: list.filter((r) =>
              ["Open", "Under Review", "Resolution Pending"].includes(r.dispute?.status)
            ).length,
          });
        }

        if (notifRes.status === "fulfilled" && notifRes.value?.data?.success) {
          setUnreadNotificationsCount(notifRes.value.data.unreadCount || 0);
        }
      } catch (err) {
        console.error("Failed to fetch sidebar counts:", err);
      }
    };
    fetchSidebarCounts();

    const storedSeller = (() => {
      try {
        return JSON.parse(localStorage.getItem("riddha_seller") || "null");
      } catch {
        return null;
      }
    })();
    const token = seller?.token || storedSeller?.token;
    let socket;
    if (token) {
      socket = connectSocket({ token });
      socket.on("return:new", fetchSidebarCounts);
      socket.on("notification:new", fetchSidebarCounts);
      socket.on("order:new", fetchSidebarCounts);
    }

    return () => {
      if (socket) {
        socket.off("return:new", fetchSidebarCounts);
        socket.off("notification:new", fetchSidebarCounts);
        socket.off("order:new", fetchSidebarCounts);
      }
    };
  }, [location.pathname, seller?.token]);

  const toggleMenu = (label) => {
    setOpenMenus((prev) => ({ ...prev, [label]: !prev[label] }));
  };

  const handleLogout = () => {
    sellerLogout();
    navigate("/seller/login");
  };

  return (
    <>
      {/* Mobile Backdrop */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-[60] lg:hidden"
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <aside
        className={`
          fixed lg:static top-0 left-0 h-screen w-[280px] lg:shrink-0 bg-white border-r border-slate-200 z-[70] flex flex-col shadow-xl lg:shadow-none transition-transform duration-300 ease-in-out
          ${isOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}
        `}
      >
        {/* Logo Area */}
        <div className="pt-2 px-6 pb-2 flex items-center justify-between">
          <Link
            to="/seller/dashboard"
            className="flex items-center group mx-auto lg:mx-0"
          >
            <div className="h-24 md:h-28 overflow-hidden transition-transform duration-300 group-hover:scale-105">
              <img
                src={logo}
                alt="Riddha Interior Mart"
                className="h-full w-auto object-contain"
              />
            </div>
          </Link>
          <button
            onClick={onClose}
            className="lg:hidden p-2 text-slate-400 hover:text-slate-600 transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {/* Seller profile mini-card */}
        <div className="px-3 py-3 border-b border-slate-100 shrink-0">
          <Link to="/seller/profile" className="flex items-center gap-2.5 p-2 rounded-xl hover:bg-slate-50 transition-colors group">
            <div className="w-8 h-8 rounded-xl bg-seller-primary/10 text-seller-primary flex items-center justify-center font-black text-xs shrink-0 overflow-hidden">
              {seller?.avatar
                ? <img src={seller.avatar} alt="" className="w-full h-full object-cover" />
                : (seller?.shopName?.[0] || seller?.fullName?.[0] || seller?.name?.[0] || 'S')
              }
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-slate-800 leading-none truncate">{seller?.shopName || seller?.fullName || seller?.name || 'Seller'}</p>
              <p className="text-[10px] text-slate-400 font-medium mt-0.5 leading-none truncate">{seller?.email || 'seller@store.com'}</p>
            </div>
            <ChevronRight size={13} className="text-slate-300 group-hover:text-slate-500 transition-colors shrink-0" />
          </Link>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-2 space-y-0.5 overflow-y-auto custom-scrollbar">
          {visibleMenuItems.map((item) => {
            const hasChildren = !!item.children;
            const isMenuOpen = openMenus[item.label];
            const isActive =
              location.pathname === item.path ||
              (item.path === "/seller/dashboard" && location.pathname === "/seller") ||
              item.children?.some((c) => location.pathname === c.path);

            if (hasChildren) {
              return (
                <div key={item.label}>
                  <button
                    onClick={() => toggleMenu(item.label)}
                    className={`
                      w-full flex items-center justify-between p-2 rounded-xl transition-all group
                      ${isActive ? "bg-seller-light/50 text-seller-primary" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"}
                    `}
                  >
                    <div className="flex items-center gap-3">
                      <item.icon
                        size={20}
                        className={`${isActive ? "text-seller-primary" : "text-slate-400 group-hover:text-slate-600"}`}
                      />
                      <span className="font-semibold text-sm">
                        {item.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {item.label === "Orders" && pendingOrdersCount > 0 && (
                        <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-seller-primary text-white flex items-center justify-center text-[10px] font-semibold">
                          {pendingOrdersCount}
                        </span>
                      )}
                      {item.label === "Returns & Refunds" &&
                        (returnCounts.pending + returnCounts.inspection + returnCounts.disputes) > 0 && (
                          <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-rose-600 text-white flex items-center justify-center text-[10px] font-semibold animate-pulse">
                            {returnCounts.pending + returnCounts.inspection + returnCounts.disputes}
                          </span>
                        )}
                      {item.label === "Store Management" && unreadNotificationsCount > 0 && (
                        <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-seller-primary text-white flex items-center justify-center text-[10px] font-semibold">
                          {unreadNotificationsCount}
                        </span>
                      )}
                      <ChevronRight
                        size={16}
                        className={`transition-transform duration-300 ${isMenuOpen ? "rotate-90" : ""} text-slate-400`}
                      />
                    </div>
                  </button>

                  <AnimatePresence>
                    {isMenuOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden ml-4 border-l border-slate-100 pl-2 mt-0.5 space-y-0.5"
                      >
                        {item.children.map((child) => (
                          child.isLogout ? (
                            <button
                              key={child.label}
                              type="button"
                              onClick={() => {
                                if (window.innerWidth < 1024) onClose();
                                handleLogout();
                              }}
                              className="w-full text-left flex items-center gap-3 p-2 rounded-lg text-sm font-medium text-rose-600 hover:bg-rose-50 transition-all cursor-pointer"
                            >
                              {child.label}
                            </button>
                          ) : (
                          <NavLink
                            key={child.path}
                            to={child.path}
                            end={Boolean(child.end)}
                            onClick={() => {
                              if (window.innerWidth < 1024) onClose();
                            }}
                            className={({ isActive }) => `
                              flex items-center justify-between gap-2 p-2 rounded-lg text-sm font-medium transition-all
                              ${isActive ? "text-seller-primary bg-seller-light/30" : "text-slate-500 hover:text-slate-900 hover:bg-slate-50"}
                            `}
                          >
                            <span>{child.label}</span>
                            {child.path === "/seller/return" && returnCounts.pending > 0 && (
                              <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white flex items-center justify-center text-[10px] font-bold">
                                {returnCounts.pending}
                              </span>
                            )}
                            {child.path === "/seller/returns/inspection" && returnCounts.inspection > 0 && (
                              <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-amber-500 text-white flex items-center justify-center text-[10px] font-bold">
                                {returnCounts.inspection}
                              </span>
                            )}
                            {child.path === "/seller/returns/disputes" && returnCounts.disputes > 0 && (
                              <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-purple-600 text-white flex items-center justify-center text-[10px] font-bold">
                                {returnCounts.disputes}
                              </span>
                            )}
                            {child.path === "/seller/notifications" && unreadNotificationsCount > 0 && (
                              <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-seller-primary text-white flex items-center justify-center text-[10px] font-bold">
                                {unreadNotificationsCount}
                              </span>
                            )}
                          </NavLink>
                          )
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            }

            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === "/seller"}
                onClick={() => {
                  if (window.innerWidth < 1024) onClose();
                }}
                className={({ isActive }) => `
                  flex items-center gap-3 p-2 rounded-xl transition-all group
                  ${
                    isActive
                      ? "bg-seller-primary text-white shadow-lg shadow-seller-primary/20"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  }
                `}
              >
                <item.icon
                  size={20}
                  className={`${isActive ? "text-white" : "text-slate-400 group-hover:text-slate-600"}`}
                />
                <span className="font-semibold text-sm">{item.label}</span>
                {item.label === "Orders" && pendingOrdersCount > 0 && (
                  <span
                    className={`ml-auto w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-semibold ${isActive ? "bg-white text-seller-primary" : "bg-seller-primary text-white"}`}
                  >
                    {pendingOrdersCount}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Footer: Sign out */}
        <div className="px-3 py-3 border-t border-slate-100 shrink-0">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-semibold text-slate-500 hover:bg-red-50 hover:text-red-600 transition-all group"
          >
            <LogOut
              size={18}
              className="group-hover:-translate-x-1 transition-transform"
            />
            Sign Out
          </button>
        </div>
      </aside>
    </>
  );
};

export default SellerSidebar;
