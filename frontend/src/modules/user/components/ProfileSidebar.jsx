import React from 'react';
import {
  FiUser, FiPackage, FiMapPin, FiSettings, FiLogOut,
  FiCreditCard, FiGift, FiHeart, FiCompass, FiFileText, FiTruck
} from 'react-icons/fi';
import {
  LuCrown, LuLayoutDashboard, LuBuilding2, LuSparkles, LuHammer
} from 'react-icons/lu';

export const getProfileSidebarGroups = ({
  user,
  isEnterprise,
  isProActive,
  isB2CActive,
  addressesCount = 0,
  ordersCount = 0,
  walletBalance = null,
  enterpriseToolsCount = 0,
}) => {
  if (isEnterprise && isProActive) {
    return [
      {
        groupTitle: 'ENTERPRISE CORE',
        items: [
          { id: 'overview', label: 'Dashboard Overview', icon: LuLayoutDashboard, badge: null },
          { id: 'profile', label: 'My Profile', icon: FiUser, badge: null },
          { id: 'business', label: 'Business & GST Profile', icon: LuBuilding2, badge: user?.businessDetails?.isVerified ? 'VERIFIED' : null },
          { id: 'ai-tools', label: 'AI Pro Design Studio', icon: LuSparkles, badge: `${enterpriseToolsCount} TOOLS` },
        ],
      },
      {
        groupTitle: 'PROCUREMENT & ORDERS',
        items: [
          { id: 'orders', label: 'My Orders', icon: FiPackage, badge: ordersCount ? `${ordersCount}` : null },
          { id: 'wishlist', label: 'Wishlist', icon: FiHeart, badge: null },
          { id: 'addresses', label: 'Addresses', icon: FiMapPin, badge: addressesCount ? `${addressesCount}` : null },
          { id: 'rfq', label: 'Bulk RFQ & Custom Quotes', icon: FiFileText, badge: 'B2B' },
        ],
      },
      {
        groupTitle: 'FINANCES & REWARDS',
        items: [
          { id: 'wallet', label: 'Riddha Enterprise Wallet', icon: FiCreditCard, badge: walletBalance !== null ? `₹${walletBalance}` : null },
          { id: 'referrals', label: 'Partner Referral Programme', icon: FiGift, badge: '₹100' },
        ],
      },
      {
        groupTitle: 'ACCOUNT & COMPLIANCE',
        items: [
          { id: 'settings', label: 'Settings & Legal Policies', icon: FiSettings, badge: null },
        ],
      },
    ];
  }

  if (!isEnterprise && isB2CActive) {
    return [
      {
        groupTitle: 'MY MEMBERSHIP',
        items: [
          { id: 'overview', label: 'Dashboard Overview', icon: LuLayoutDashboard, badge: null },
          { id: 'profile', label: 'My Profile', icon: FiUser, badge: null },
          { id: 'delivery', label: 'Express Delivery Perks', icon: FiTruck, badge: 'FASTEST' },
          { id: 'hire', label: 'Hire Professionals', icon: LuHammer, badge: 'PRO' },
        ],
      },
      {
        groupTitle: 'SHOPPING & ORDERS',
        items: [
          { id: 'orders', label: 'My Orders', icon: FiPackage, badge: ordersCount ? `${ordersCount}` : null },
          { id: 'wishlist', label: 'My Wishlist', icon: FiHeart, badge: null },
          { id: 'addresses', label: 'My Addresses', icon: FiMapPin, badge: addressesCount ? `${addressesCount}` : null },
        ],
      },
      {
        groupTitle: 'REWARDS & ACCOUNT',
        items: [
          { id: 'wallet', label: 'Riddha Wallet', icon: FiCreditCard, badge: walletBalance !== null ? `₹${walletBalance}` : null },
          { id: 'referrals', label: 'Referral & Rewards', icon: FiGift, badge: '₹100' },
          { id: 'settings', label: 'Account Settings', icon: FiSettings, badge: null },
        ],
      },
    ];
  }

  return [
    {
      groupTitle: 'ACCOUNT',
      items: [
        { id: 'overview', label: 'Overview', icon: LuLayoutDashboard },
        { id: 'profile', label: 'My Profile', icon: FiUser },
        { id: 'design', label: 'My Design Profile', icon: FiCompass },
      ],
    },
    {
      groupTitle: 'SHOPPING & ORDERS',
      items: [
        { id: 'orders', label: 'Orders', icon: FiPackage, badge: ordersCount ? `${ordersCount}` : null },
        { id: 'wishlist', label: 'Wishlist', icon: FiHeart },
        { id: 'addresses', label: 'Addresses', icon: FiMapPin, badge: addressesCount ? `${addressesCount}` : null },
      ],
    },
    {
      groupTitle: 'WALLET & REWARDS',
      items: [
        { id: 'wallet', label: 'Riddha Wallet', icon: FiCreditCard, badge: walletBalance !== null ? `₹${walletBalance}` : null },
        { id: 'referrals', label: 'Referral & Rewards', icon: FiGift, badge: '₹100' },
        { id: 'settings', label: 'Support & Legal', icon: FiSettings },
      ],
    },
  ];
};

const ProfileSidebar = ({
  user,
  isEnterprise,
  isProActive,
  isB2CActive,
  activeTab,
  onSelectTab,
  onOpenSubscription,
  onLogout,
  addressesCount = 0,
  ordersCount = 0,
  walletBalance = null,
  enterpriseToolsCount = 0,
}) => {
  const groups = getProfileSidebarGroups({
    user,
    isEnterprise,
    isProActive,
    isB2CActive,
    addressesCount,
    ordersCount,
    walletBalance,
    enterpriseToolsCount,
  });

  const flatItems = groups.flatMap((g) => g.items);

  return (
    <>
      {/* Mobile Horizontal Navigation Strip */}
      <div className="lg:hidden flex items-center gap-2 overflow-x-auto no-scrollbar pb-2">
        {flatItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap border transition-all ${
                isActive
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
        {isEnterprise && isProActive ? (
          <div className="p-3 bg-gradient-to-br from-teal-50 to-emerald-50 rounded-xl border border-teal-100 flex items-center justify-between">
            <div className="min-w-0">
              <p className="text-[10px] font-black text-[#189D91] uppercase tracking-widest">B2B Profile Dashboard</p>
              <p className="text-xs font-bold text-slate-800 truncate max-w-[170px]">
                {user?.businessDetails?.shopName || user?.fullName || 'Business Portal'}
              </p>
            </div>
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse ring-4 ring-emerald-100 shrink-0" />
          </div>
        ) : !isEnterprise && isB2CActive ? (
          <div className="p-3 bg-gradient-to-br from-teal-50 to-emerald-50 rounded-xl border border-teal-100 flex items-center justify-between">
            <div className="min-w-0">
              <p className="text-[10px] font-black text-[#189D91] uppercase tracking-widest">B2C Pro Account</p>
              <p className="text-xs font-bold text-slate-800 truncate max-w-[170px]">
                {user?.fullName || user?.name || 'Pro Member'}
              </p>
            </div>
            <span className="h-2.5 w-2.5 rounded-full bg-[#189D91] shrink-0" />
          </div>
        ) : (
          <div className="p-3 bg-[#189D91]/5 rounded-xl border border-[#189D91]/15 flex items-center justify-between">
            <div className="min-w-0">
              <p className="text-[10px] font-black text-[#189D91] uppercase tracking-widest">
                {isEnterprise ? 'Enterprise Account' : 'Customer Account'}
              </p>
              <p className="text-xs font-bold text-slate-800 truncate">{user?.fullName || user?.name || 'My Account'}</p>
            </div>
            <span className="h-2.5 w-2.5 rounded-full bg-[#189D91] shrink-0" />
          </div>
        )}

        <div className="space-y-4">
          {groups.map((group, gIdx) => (
            <div key={gIdx} className="space-y-1">
              <p className="px-3 text-[9.5px] font-black tracking-wider text-gray-400 uppercase">{group.groupTitle}</p>
              <div className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectTab(item.id)}
                      className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition-all text-left group cursor-pointer ${
                        isActive
                          ? 'bg-[#189D91] text-white shadow-sm font-black'
                          : 'text-slate-600 hover:bg-slate-50 hover:text-[#189D91]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 truncate">
                        <Icon
                          size={16}
                          className={isActive ? 'text-white' : 'text-slate-400 group-hover:text-[#189D91] transition-colors'}
                        />
                        <span className="truncate">{item.label}</span>
                      </div>
                      {item.badge && (
                        <span
                          className={`text-[9px] px-1.5 py-0.5 rounded-md font-black uppercase tracking-wider ${
                            isActive ? 'bg-white/20 text-white' : 'bg-[#189D91]/10 text-[#189D91]'
                          }`}
                        >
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
          {onOpenSubscription && (isProActive || isB2CActive) && (
            <button
              type="button"
              onClick={onOpenSubscription}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-bold transition-all cursor-pointer"
            >
              <LuCrown className="text-amber-600" size={14} />
              {isProActive ? 'AI Membership Plans' : 'Manage Pro Plan'}
            </button>
          )}

          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-red-100 bg-white text-red-500 hover:bg-red-50 transition-all text-xs font-bold cursor-pointer"
          >
            <FiLogOut size={14} />
            Sign Out
          </button>
        </div>
      </div>
    </>
  );
};

export default ProfileSidebar;
