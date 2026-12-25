import React, { useState, useEffect, useMemo } from "react";
import { NavLink, useLocation, useNavigate, Link } from "react-router-dom";
import { motion as Motion, AnimatePresence } from "framer-motion";
import { useUser } from "../../user/data/UserContext";
import api from "../../../shared/utils/api";
import { useRBAC } from "../data/RBACContext";
import useAdminRequestFeed from "../hooks/useAdminRequestFeed";
import { formatDistanceToNow } from "date-fns";
import { permissionsMap } from "../data/permissionsMap";
import { OFFER_TYPES } from "../../../shared/constants/offerTypes";
import {
  FiLayout,
  FiBox,
  FiTag,
  FiSettings,
  FiX,
  FiChevronRight,
  FiGrid,
  FiStar,
  FiImage,
  FiPercent,
  FiTrendingUp,
  FiBarChart2,
  FiPlus,
  FiLogOut,
  FiUsers,
  FiClipboard,
  FiClock,
  FiPackage,
  FiTruck,
  FiMapPin,
  FiGift,
  FiShield,
  FiDollarSign,
  FiZap,
  FiActivity,
  FiLayers,
  FiMessageSquare,
  FiHelpCircle,
  FiBell,
  FiSearch,
  FiSliders,
  FiFileText,
  FiRotateCcw
} from "react-icons/fi";
import { LuCrown, LuIndianRupee } from "react-icons/lu";
import logoImage from "../../../assets/transparent_logo.png";

const menuGroups = [
  {
    title: "Core Control",
    items: [
      { path: "/admin", icon: FiLayout, label: "Dashboard" },
      { path: "/admin/analytics", icon: FiTrendingUp, label: "Analytics" },
      { path: "/admin/recommendation-analytics", icon: FiZap, label: "AI Recommendations" },
      { path: "/admin/journey-analytics", icon: FiTrendingUp, label: "User Journeys" },
      { path: "/admin/activity", icon: FiActivity, label: "System Logs" },
    ],
  },
  {
    title: "Operations",
    items: [
      { path: "/admin/notifications/campaigns", icon: FiBell, label: "Notification Campaigns" },
      { path: "/admin/boq-sourcing", icon: FiPackage, label: "BOQ Sourcing Requests" },
      {
        label: "Inventory",
        icon: FiBox,
        path: "/admin/inventory",
        showBadge: true,
        badgeType: "product",
        children: [
          { path: "/admin/inventory", icon: FiGrid, label: "All Products" },
          {
            path: "/admin/inventory/pending",
            icon: FiClock,
            label: "Pending Approval",
            showBadge: true,
            badgeType: "product",
          },
        ],
      },
      {
        path: "/admin/orders/tracking",
        icon: FiMapPin,
        label: "Order Tracking",
      },
      {
        label: "Create Listing",
        icon: FiPlus,
        path: "/admin/inventory/add-flow",
        children: [
          { path: "/admin/inventory/add", icon: FiPlus, label: "Create Order" },
          {
            path: "/admin/catalog",
            icon: FiPackage,
            label: "Select from Catalog",
          },
        ],
      },
      {
        path: "/admin/stock-management",
        icon: FiTrendingUp,
        label: "Stock Management",
      },
      {
        label: "Order Management",
        icon: FiClipboard,
        path: "/admin/orders/all",
        showBadge: true,
        badgeType: "orderManagement",
        children: [
          { path: "/admin/orders/all", icon: FiGrid, label: "All Orders" },
          {
            path: "/admin/orders/pending",
            icon: FiClock,
            label: "Pending Orders",
          },
          { path: "/admin/bulk-orders", icon: FiLayers, label: "Bulk Orders", showBadge: true, badgeType: "bulk" },
          { path: "/admin/quotation-requests", icon: FiFileText, label: "Quotation Requests" },
        ],
      },
      {
        label: "Returns & Refunds",
        icon: FiRotateCcw,
        path: "/admin/returns",
        showBadge: true,
        badgeType: "return",
        children: [
          { path: "/admin/returns", icon: FiPackage, label: "Return Requests", showBadge: true, badgeType: "return", end: true },
          { path: "/admin/returns/approved", icon: FiGrid, label: "Approved Returns" },
          { path: "/admin/returns/in-transit", icon: FiTruck, label: "Return In Transit" },
          { path: "/admin/returns/returned", icon: FiBox, label: "Returned Products" },
          { path: "/admin/returns/inspection", icon: FiSearch, label: "Inspection" },
          { path: "/admin/returns/charges", icon: FiDollarSign, label: "Return Charges" },
          { path: "/admin/returns/refund-history", icon: FiClock, label: "Refund History" },
          { path: "/admin/returns/replacement", icon: FiLayers, label: "Replacement" },
          { path: "/admin/returns/disputes", icon: FiShield, label: "Disputes" },
        ],
      },
      {
        label: "Product Catalog",
        icon: FiBox,
        path: "/admin/catalog",
        children: [
          { path: "/admin/catalog", icon: FiGrid, label: "Master Catalog" },
          {
            path: "/admin/catalog/add",
            icon: FiPlus,
            label: "New Master Item",
          },
          { path: "/admin/bulk-upload", icon: FiPlus, label: "Bulk Upload" },
        ],
      },
      {
        label: "Manage Categories",
        icon: FiGrid,
        path: "/admin/manage-categories",
        children: [
          {
            path: "/admin/manage-categories",
            icon: FiGrid,
            label: "All Categories",
          },
          {
            path: "/admin/manage-categories/add",
            icon: FiPlus,
            label: "Add Category",
          },
        ],
      },
      {
        label: "Top Brands",
        icon: FiTag,
        path: "/admin/manage-brands",
        children: [
          { path: "/admin/manage-brands", icon: FiGrid, label: "All Brands" },
          {
            path: "/admin/manage-brands/add",
            icon: FiPlus,
            label: "Add Brand",
          },
        ],
      },
    ],
  },
  {
    title: "Delivery",
    items: [
      {
        label: "Delivery Management",
        icon: FiTruck,
        path: "/admin/delivery",
        showBadge: true,
        badgeType: "delivery",
        children: [
          {
            path: "/admin/delivery/pending",
            icon: FiClock,
            label: "Pending Deliveries",
            showBadge: true,
            badgeType: "delivery",
          },
          { path: "/admin/delivery", icon: FiGrid, label: "Manage Delivery" },
          {
            path: "/admin/delivery?add=1",
            icon: FiPlus,
            label: "Add Delivery Boy",
          },
          {
            path: "/admin/delivery/assign",
            icon: FiTruck,
            label: "Assign Delivery",
          },
          {
            path: "/admin/delivery/logistics",
            icon: FiSliders,
            label: "Logistics & Pricing",
          },
        ],
      },
      {
        path: "/admin/payments/delivery",
        icon: LuIndianRupee,
        label: "Delivery Payments",
      },
    ],
  },
  {
    title: "Partners & Clients",
    items: [
      {
        path: "/admin/directory",
        icon: FiUsers,
        label: "Unified Registry",
      },
      {
        label: "Seller Management",
        icon: FiUsers,
        path: "/admin/sellers",
        showBadge: true,
        badgeType: "seller",
        children: [
          {
            path: "/admin/sellers/pending",
            icon: FiGrid,
            label: "Pending Sellers",
            showBadge: true,
            badgeType: "seller",
          },
          {
            path: "/admin/sellers/active",
            icon: FiGrid,
            label: "Active Sellers",
          },
          {
            path: "/admin/sellers/business-overview",
            icon: FiBarChart2,
            label: "Business Overview",
          },
        ],
      },
      {
        label: "Customer Management",
        icon: FiUsers,
        path: "/admin/customers",
        children: [
          {
            path: "/admin/customers/individual",
            icon: FiGrid,
            label: "Individual Customers",
          },
          {
            path: "/admin/customers/enterpriser",
            icon: FiGrid,
            label: "Enterprisers",
          },
        ],
      },
    ],
  },
  {
    title: "Marketing & Content",
    items: [
      { path: "/admin/manage-hero", icon: FiImage, label: "Home Banner" },
      { path: "/admin/manage-promo", icon: FiPercent, label: "Promo Banner" },
      { path: "/admin/manage-promo-cards", icon: FiImage, label: "Promo Cards" },
      { path: "/admin/manage-recommendations", icon: FiGrid, label: "Picks For You" },
      {
        label: "Home Page Sections",
        icon: FiGrid,
        path: "/admin/manage-section",
        children: [
          { path: "/admin/manage-section", icon: FiGrid, label: "All Section" },
          {
            path: "/admin/manage-section/create",
            icon: FiPlus,
            label: "Create Section",
          },
        ],
      },
      {
        label: "Favourite Section",
        icon: FiStar,
        path: "/admin/manage-favourites",
        children: [
          {
            path: "/admin/manage-favourites",
            icon: FiGrid,
            label: "All Favourite Sections",
          },
          {
            path: "/admin/manage-favourites/create",
            icon: FiPlus,
            label: "Create Favourite Section",
          },
        ],
      },
      { path: "/admin/manage-advertisements", icon: FiStar, label: "Advertisement Plans" },
      { path: "/admin/manage-category-banners", icon: FiImage, label: "Category Banner Ads" },
      { path: "/admin/pro-plans", icon: LuCrown, label: "B2B Subscription Plans" },
      { path: "/admin/b2c-plans", icon: LuCrown, label: "B2C Subscription Plans" },
      { path: "/admin/manage-bundles", icon: FiZap, label: "Smart Bundles" },
      {
        label: "Featured Highlights",
        icon: FiStar,
        path: "/admin/manage-featured",
        children: [
          {
            path: "/admin/manage-featured",
            icon: FiGrid,
            label: "All Featured",
          },
          {
            path: "/admin/manage-featured/add",
            icon: FiPlus,
            label: "Add Featured Product",
          },
        ],
      },
      { path: "/admin/terms", icon: FiClipboard, label: "Manage T&C" },
      { path: "/admin/rfq-instructions", icon: FiClipboard, label: "Bulk Quote Instructions" },
    ],
  },
  {
    title: "Deals & Discounts",
    items: [
      {
        label: "Offers & Deals",
        icon: FiPercent,
        path: "/admin/offers",
        children: [
          { path: "/admin/offers", icon: FiGrid, label: "All Offers" },
          ...OFFER_TYPES.map(t => ({ path: `/admin/offers/type/${t.slug}`, icon: FiTag, label: t.label }))
        ]
      }
    ],
  },
  {
    title: "Financial & Core System",
    items: [
      { path: "/admin/product-batches", icon: FiLayers, label: "Product Batches", showBadge: true, badgeType: "batch" },
      {
        label: "Payments",
        icon: LuIndianRupee,
        path: "/admin/payments",
        children: [
          {
            path: "/admin/payments/earnings",
            icon: FiTrendingUp,
            label: "Admin Earnings",
          },
          {
            path: "/admin/payments/users",
            icon: FiGrid,
            label: "User Payments",
          },
          {
            path: "/admin/payments/sellers",
            icon: FiGrid,
            label: "Seller Payments",
          },
          {
            path: "/admin/payments/seller-payouts",
            icon: LuIndianRupee,
            label: "Seller Payouts",
          },
          {
            path: "/admin/payments/user-payouts",
            icon: LuIndianRupee,
            label: "User Payouts",
          },
        ],
      },
      { path: "/admin/settings", icon: FiSettings, label: "Settings" },
      { path: "/admin/feature-visibility", icon: FiSliders, label: "Feature Visibility" },
      { path: "/admin/feedback", icon: FiMessageSquare, label: "Product Reviews" },
      { path: "/admin/rating-settings", icon: FiStar, label: "Ratings & Bestsellers" },
      { path: "/admin/tejas-chats", icon: FiMessageSquare, label: "Tejas Chat History" },
      { path: "/admin/support-tickets", icon: FiHelpCircle, label: "Support Tickets" },
      {
        path: "/admin/seller-recommendations",
        icon: FiZap,
        label: "Seller Requests",
      },
      { path: "/admin/referrals", icon: FiGift, label: "Referral System" },
      { path: "/admin/team", icon: FiShield, label: "Team Management" },
    ],
  },
];

const NavItem = ({
  item,
  onClose,
  expanded,
  onToggle,
  sellersCount,
  deliveryCount,
  productCount,
  batchCount,
  returnCount,
  bulkCount,
}) => {
  const { hasPermission, role } = useRBAC();
  const location = useLocation();
  const permissionKey = permissionsMap.menuMapping[item.label];

  if (permissionKey && !hasPermission(permissionKey)) {
    return null;
  }

  const hasChildren = item.children && item.children.length > 0;
  const isSelfActive = location.pathname === item.path || (item.label === "Order Management" && location.pathname.startsWith("/admin/orders")) || (item.label === "Returns & Refunds" && location.pathname.startsWith("/admin/returns"));
  const isChildActive =
    hasChildren &&
    item.children.some((child) => location.pathname === child.path || (item.label === "Order Management" && location.pathname.startsWith("/admin/orders")));
  const isActive = isSelfActive || isChildActive;

  const itemBadgeCount = item.showBadge
    ? (item.badgeType === 'batch' ? batchCount
      : item.badgeType === 'delivery' ? deliveryCount
      : item.badgeType === 'product' ? productCount
      : item.badgeType === 'return' ? returnCount
      : item.badgeType === 'bulk' ? bulkCount
      : item.badgeType === 'orderManagement' ? (bulkCount + returnCount)
      : sellersCount)
    : 0;

  const headerContent = (
    <div className="flex items-center gap-3 w-full text-left">
      <item.icon
        size={17}
        className={`transition-all duration-300 ${isActive ? "scale-110 text-[var(--color-primary)]" : "text-slate-400 group-hover:scale-110 group-hover:text-slate-700"}`}
      />
      <span
        className={`text-[12px] font-semibold tracking-wide transition-colors flex-1 ${isActive ? "text-slate-900 font-bold" : "text-slate-600 group-hover:text-slate-900"}`}
      >
        {item.label}
      </span>
      {itemBadgeCount > 0 && (
        <span className="px-1.5 py-0.5 bg-violet-600 text-white text-[9px] font-bold rounded-full animate-pulse">
          {itemBadgeCount}
        </span>
      )}
    </div>
  );

  return (
    <div className="mb-1">
      <div
        className={`
          flex items-center justify-between px-4 py-2.5 rounded-lg transition-all duration-200 group border-l-4 cursor-pointer
          ${
            isActive
              ? "bg-slate-50/80 border-[var(--color-primary)] text-slate-900 shadow-sm"
              : "border-transparent hover:bg-slate-50/40 text-slate-600 hover:text-slate-900"
          }
        `}
      >
        <div
          className="flex-1"
          onClick={() => {
            if (hasChildren) {
              onToggle(item.label);
            } else if (window.innerWidth < 1024) {
              onClose();
            }
          }}
        >
          {hasChildren ? (
            <div className="w-full">{headerContent}</div>
          ) : item.path ? (
            <NavLink
              to={item.path}
              end={item.path === "/admin"}
              className="w-full block"
            >
              {headerContent}
            </NavLink>
          ) : (
            <div className="w-full">{headerContent}</div>
          )}
        </div>

        {hasChildren && (
          <Motion.div
            className="p-1 hover:bg-slate-100 rounded transition-colors cursor-pointer"
            animate={{ rotate: expanded ? 90 : 0 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => {
              e.stopPropagation();
              onToggle(item.label);
            }}
          >
            <FiChevronRight
              size={13}
              className={`transition-colors ${isActive ? "text-slate-800" : "text-slate-400"}`}
            />
          </Motion.div>
        )}
      </div>

      <AnimatePresence>
        {hasChildren && expanded && (
          <Motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeInOut" }}
            className="overflow-hidden bg-slate-50/40 rounded-lg mt-0.5"
          >
            <div className="ml-5 pl-2 border-l border-slate-200 mt-1 space-y-0.5 py-1">
              {item.children.map((child) => {
                let count = 0;
                if (child.badgeType === "batch") count = batchCount;
                else if (child.badgeType === "delivery") count = deliveryCount;
                else if (child.badgeType === "product") count = productCount;
                else if (child.badgeType === "seller") count = sellersCount;
                else if (child.badgeType === "return") count = returnCount;
                else if (child.badgeType === "bulk") count = bulkCount;

                const isChildActive = location.pathname === child.path;

                return (
                  <NavLink
                    key={child.path + child.label}
                    to={child.path}
                    onClick={() => {
                      if (window.innerWidth < 1024) onClose();
                    }}
                    className={`
                      flex items-center gap-3 px-3 py-2 rounded-md text-[11px] tracking-wide transition-all duration-200 group
                      ${
                        isChildActive
                          ? "text-[var(--color-accent-pink)] font-bold bg-slate-100/60"
                          : "text-slate-500 hover:text-slate-900 hover:bg-slate-50/45"
                      }
                    `}
                  >
                    <child.icon
                      size={12}
                      className={`transition-transform duration-200 group-hover:scale-110 ${isChildActive ? "text-[var(--color-accent-pink)]" : "text-slate-400"}`}
                    />
                    <span>{child.label}</span>
                    {child.showBadge && count > 0 && (
                      <span className="ml-auto px-2 py-0.5 bg-[var(--color-accent-pink)] text-white text-[9px] font-bold rounded-full flex items-center justify-center animate-pulse">
                        {count}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </div>
          </Motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const Sidebar = ({ isOpen, onClose }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { logout, user } = useUser();
  const { role } = useRBAC();
  const feed = useAdminRequestFeed(user?.token, { limit: 20 });
  const unreadRequests = feed.notifications.filter((n) => !n.read).slice(0, 4);
  const [expandedItems, setExpandedItems] = useState(() => {
    const initial = {};
    menuGroups.forEach((group) => {
      group.items.forEach((item) => {
        const hasMatchingChild = item.children?.some((child) => {
          if (item.label === "Order Management" && location.pathname.startsWith("/admin/orders")) {
            return true;
          }
          return location.pathname === child.path;
        });
        if (hasMatchingChild || (item.label === "Returns & Refunds" && location.pathname.startsWith("/admin/returns"))) {
          initial[item.label] = true;
        }
      });
    });
    return initial;
  });

  const [menuQuery, setMenuQuery] = useState("");
  const searching = menuQuery.trim().length > 0;

  // While searching: keep items whose name matches (all their sub-items), or only the matching sub-items
  const visibleGroups = useMemo(() => {
    const q = menuQuery.trim().toLowerCase();
    if (!q) return menuGroups;
    return menuGroups
      .map((group) => {
        const items = group.items
          .map((item) => {
            if (item.label.toLowerCase().includes(q) || group.title.toLowerCase().includes(q)) return item;
            const kids = (item.children || []).filter((c) => c.label.toLowerCase().includes(q));
            return kids.length ? { ...item, children: kids } : null;
          })
          .filter(Boolean);
        return items.length ? { ...group, items } : null;
      })
      .filter(Boolean);
  }, [menuQuery]);

  const openFirstMatch = () => {
    const first = visibleGroups[0]?.items[0];
    if (!first) return;
    const path = first.children?.length && !first.path ? first.children[0].path : first.path || first.children?.[0]?.path;
    if (!path) return;
    navigate(path);
    setMenuQuery("");
    if (window.innerWidth < 1024) onClose?.();
  };

  const [sellersCount, setSellersCount] = useState(0);
  const [deliveryCount, setDeliveryCount] = useState(0);
  const [productCount, setProductCount] = useState(0);
  const [batchCount, setBatchCount] = useState(0);
  const [returnCount, setReturnCount] = useState(0);
  const [bulkCount, setBulkCount] = useState(0);

  useEffect(() => {
    const fetchPendingCounts = async () => {
      try {
        const [sellersRes, deliveryRes, productRes, batchRes, returnsRes, bulkRes] = await Promise.all([
          api.get("/auth/admin/sellers/pending"),
          api.get("/delivery"),
          api.get("/products", {
            params: { approvalStatus: "pending", isActive: "all" },
          }),
          api.get("/product-batches", { params: { status: "pending_review" } }),
          api.get("/returns"),
          api.get("/bulk-orders"),
        ]);
        setSellersCount(sellersRes.data.data.length);
        const pendingPartners = deliveryRes.data.data.filter(
          (p) => p.approvalStatus === "Pending",
        );
        setDeliveryCount(pendingPartners.length);
        const pendingProducts = (productRes.data?.data || []).filter(
          (p) => p.approvalStatus === "pending" || p.approvalStatus === "Pending"
        );
        setProductCount(pendingProducts.length);
        setBatchCount(batchRes.data.data.length);
        const pendingReturns = returnsRes.data.data.filter(r => r.status === "Pending");
        setReturnCount(pendingReturns.length);
        const pendingBulkOrders = bulkRes.data.data.filter(b => b.status === "Pending");
        setBulkCount(pendingBulkOrders.length);
      } catch (err) {
        console.error("Failed to fetch counts for sidebar:", err);
      }
    };
    fetchPendingCounts();
    const interval = setInterval(fetchPendingCounts, 30000);
    return () => clearInterval(interval);
  }, [feed.unreadCount, location.pathname]);

  const toggleExpand = (label) => {
    setExpandedItems((prev) => ({
      ...prev,
      [label]: !prev[label],
    }));
  };

  const handleLogout = async () => {
    try {
      const saved = JSON.parse(localStorage.getItem("riddha_admin") || "null");
      await api.post("/auth/logout", { role: "admin", refreshToken: saved?.refreshToken });
    } catch (err) {
      console.warn("[Sidebar] Admin logout error:", err.message);
    } finally {
      localStorage.removeItem("riddha_admin");
      navigate("/admin/login");
    }
  };

  return (
    <>
      {/* Mobile Backdrop */}
      <AnimatePresence>
        {isOpen && (
          <Motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden"
          />
        )}
      </AnimatePresence>

      {/* Sidebar Content */}
      <aside
        className={`
          fixed lg:static top-0 left-0 h-screen w-[290px] lg:shrink-0 bg-white text-slate-800 z-50 flex flex-col shadow-2xl lg:shadow-none overflow-hidden border-r border-slate-200/60
          transition-transform duration-300 ease-in-out
          ${isOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}
        `}
      >
        {/* Header / Workspace Branding with Real Brand Logo */}
        <div className="relative z-10 h-20 px-6 flex items-center justify-between border-b border-slate-100 bg-white">
          <Link to="/admin" className="flex items-center w-full">
            <img
              src={logoImage}
              alt="Riddha Interior Mart"
              className="h-16 w-auto object-contain max-w-[220px]"
            />
          </Link>
          <button
            onClick={onClose}
            className="lg:hidden text-slate-400 hover:text-slate-600 transition-colors"
          >
            <FiX size={20} />
          </button>
        </div>

        {/* Menu search */}
        <div className="relative z-10 px-4 pt-3 pb-1 bg-white">
          <div className="relative">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
            <input
              type="text"
              value={menuQuery}
              onChange={(e) => setMenuQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") openFirstMatch();
                if (e.key === "Escape") setMenuQuery("");
              }}
              placeholder="Search menu..."
              aria-label="Search admin menu"
              className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-9 pr-8 py-2 text-xs text-slate-700 placeholder:text-slate-400 outline-none focus:border-[var(--color-primary)] focus:bg-white transition-colors"
            />
            {searching && (
              <button
                type="button"
                onClick={() => setMenuQuery("")}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                <FiX size={14} />
              </button>
            )}
          </div>
        </div>

        {/* Navigation Categories */}
        <nav className="relative z-10 flex-1 p-4 overflow-y-auto custom-scrollbar space-y-5 bg-white">
          {searching && visibleGroups.length === 0 && (
            <p className="px-4 py-6 text-xs text-slate-400 text-center">No menu items match "{menuQuery.trim()}".</p>
          )}
          {visibleGroups.map((group) => (
            <div key={group.title} className="space-y-0.5">
              <h3 className="flex items-center gap-2 px-4 mb-2 mt-1 font-display text-xs font-bold !text-[#0F766E] uppercase tracking-[0.16em]">
                <span className="shrink-0">{group.title}</span>
                <span className="h-px flex-1 bg-[#0F766E]/20" />
              </h3>
              <div className="space-y-0.5">
                {group.items.map((item) => (
                  <NavItem
                    key={item.label}
                    item={item}
                    onClose={onClose}
                    expanded={searching ? true : expandedItems[item.label]}
                    onToggle={toggleExpand}
                    sellersCount={sellersCount}
                    deliveryCount={deliveryCount}
                    productCount={productCount}
                    batchCount={batchCount}
                    returnCount={returnCount}
                    bulkCount={bulkCount}
                  />
                ))}
              </div>
            </div>
          ))}
        </nav>

        {/* Requests submitted to admin (with a link to the page that handles each one) */}
        <div className="relative z-10 mx-4 mb-3 rounded-xl border border-slate-200/60 bg-white overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2.5 bg-slate-50 border-b border-slate-100">
            <Link
              to="/admin/notifications"
              onClick={onClose}
              className="flex items-center gap-2 text-[10px] font-bold text-slate-600 uppercase tracking-wider hover:text-slate-900"
            >
              <FiBell size={12} /> Requests
              {feed.unreadCount > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">
                  {feed.unreadCount > 99 ? "99+" : feed.unreadCount}
                </span>
              )}
            </Link>
            {feed.unreadCount > 0 && (
              <button
                type="button"
                onClick={feed.markAllAsRead}
                className="text-[10px] font-semibold text-[#189D91] hover:underline cursor-pointer"
              >
                Mark all read
              </button>
            )}
          </div>
          {unreadRequests.length === 0 ? (
            <p className="px-4 py-3 text-[11px] text-slate-400">No new requests</p>
          ) : (
            <ul className="divide-y divide-slate-100 max-h-48 overflow-y-auto custom-scrollbar">
              {unreadRequests.map((n) => (
                <li key={n._id}>
                  <button
                    type="button"
                    onClick={() => {
                      feed.markAsRead(n._id);
                      navigate(n.link || "/admin/notifications");
                      onClose?.();
                    }}
                    className="w-full text-left px-4 py-2.5 hover:bg-slate-50 cursor-pointer"
                  >
                    <p className="text-xs font-bold text-slate-800 truncate">{n.title}</p>
                    <p className="text-[11px] text-slate-500 line-clamp-2 leading-snug">{n.message}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      {n.createdAt ? formatDistanceToNow(new Date(n.createdAt), { addSuffix: true }) : "Just now"}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Live System Status Card */}
        <div className="relative z-10 px-5 py-3.5 mx-4 mb-3 rounded-xl bg-slate-50 border border-slate-200/60">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider">
              System Monitor
            </span>
          </div>
          <div className="flex items-center justify-between mt-2.5">
            <div className="text-left">
              <p className="text-[9px] text-slate-400">Database</p>
              <p className="text-xs font-bold text-emerald-600">99.98%</p>
            </div>
            <div className="text-left">
              <p className="text-[9px] text-slate-400">API Latency</p>
              <p className="text-xs font-bold text-slate-600">12ms</p>
            </div>
          </div>
        </div>

        {/* Bottom Profile Card & Logout */}
        <div className="relative z-10 p-4 border-t border-slate-100 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-[var(--color-primary)] to-[var(--color-accent-pink)] flex items-center justify-center text-white text-xs font-bold shadow-sm">
              {user?.fullName?.charAt(0) || "A"}
            </div>
            <div className="flex flex-col">
              <p className="text-xs font-bold text-slate-800 truncate max-w-[130px]">
                {user?.fullName || "Super Admin"}
              </p>
              <p className="text-[8px] text-[var(--color-accent-pink)] font-extrabold uppercase tracking-wider">
                Master Acc
              </p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-400 hover:text-rose-600 hover:bg-rose-50 hover:border-rose-100 transition-all cursor-pointer"
            title="Sign Out"
          >
            <FiLogOut size={14} />
          </button>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
