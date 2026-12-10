import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FiUser, FiShoppingBag, FiLogOut, FiLogIn } from 'react-icons/fi';
import { LuCrown } from 'react-icons/lu';
import { useLocation, useNavigate } from 'react-router-dom';

const ProfileDropdown = ({
  user,
  logout,
  isB2CProActive = false,
  isAIProActive = false,
  onOpenSubscription,
  isMobile = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    setIsOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleNavigate = (path) => {
    setIsOpen(false);
    navigate(path);
  };

  const handleSubscriptionClick = () => {
    setIsOpen(false);
    if (onOpenSubscription) {
      onOpenSubscription();
    } else {
      navigate('/plans');
    }
  };

  const handleSignOut = async () => {
    setIsOpen(false);
    await logout?.();
    navigate('/');
  };

  const isProActive = isB2CProActive || isAIProActive;
  const displayName = user?.fullName || user?.name || 'My Account';
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        title={user ? (user.fullName?.split(' ')[0] || 'Profile') : 'Account'}
        className={
          isMobile
            ? 'p-1.5 text-[#189D91] flex items-center justify-center relative cursor-pointer'
            : 'flex items-center group relative p-1 rounded-lg hover:bg-gray-100/80 transition-colors cursor-pointer'
        }
      >
        <FiUser
          className={
            isMobile
              ? 'h-[22px] w-[22px]'
              : `w-5 h-5 transition-colors ${isOpen ? 'text-[#189D91]' : 'text-gray-500 group-hover:text-[#189D91]'}`
          }
        />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            transition={{ duration: 0.16 }}
            role="menu"
            className={
              isMobile
                ? 'fixed right-3 top-14 w-64 max-w-[calc(100vw-24px)] bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden z-50'
                : 'absolute right-0 mt-3 w-64 bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden z-50'
            }
          >
            {user ? (
              <>
                <div className="px-4 py-3.5 bg-gradient-to-br from-gray-50 to-teal-50/40 border-b border-gray-100 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-[#189D91]/10 border border-[#189D91]/20 flex items-center justify-center text-[#189D91] font-bold text-sm shrink-0 overflow-hidden">
                    {user.avatar ? (
                      <img src={user.avatar} alt={displayName} className="w-full h-full object-cover" />
                    ) : (
                      initial
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-extrabold text-gray-900 truncate">{displayName}</p>
                    {user.email && (
                      <p className="text-[11px] text-gray-500 truncate mt-0.5">{user.email}</p>
                    )}
                    {isProActive && (
                      <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[9px] font-black uppercase tracking-wider">
                        <LuCrown className="w-2.5 h-2.5 shrink-0" />
                        {(isB2CProActive ? (user?.b2cSubscription?.planName || 'B2C Pro') : (user?.subscription?.planName || 'AI Pro')).replace(/^[^\p{L}\p{N}]+/u, '').trim()}
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-1.5 space-y-0.5">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleNavigate('/profile?tab=profile')}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold text-gray-700 hover:bg-[#189D91]/10 hover:text-[#189D91] transition-colors text-left cursor-pointer"
                  >
                    <FiUser className="w-4 h-4 shrink-0" />
                    <span>Profile</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleNavigate('/orders')}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold text-gray-700 hover:bg-[#189D91]/10 hover:text-[#189D91] transition-colors text-left cursor-pointer"
                  >
                    <FiShoppingBag className="w-4 h-4 shrink-0" />
                    <span>My Orders</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleSubscriptionClick}
                    className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold text-gray-700 hover:bg-amber-50 hover:text-amber-700 transition-colors text-left cursor-pointer"
                  >
                    <span className="flex items-center gap-3">
                      <LuCrown className="w-4 h-4 text-amber-500 shrink-0" />
                      <span>Subscription</span>
                    </span>
                    <span className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded-full ${isProActive ? 'bg-amber-100 text-amber-700' : 'bg-amber-500 text-white'}`}>
                      {isProActive ? 'Active' : 'Pro'}
                    </span>
                  </button>
                </div>

                <div className="p-1.5 border-t border-gray-100">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleSignOut}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold text-red-600 hover:bg-red-50 transition-colors text-left cursor-pointer"
                  >
                    <FiLogOut className="w-4 h-4 shrink-0" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="px-4 py-3 bg-gray-50/70 border-b border-gray-100">
                  <p className="text-xs font-extrabold text-gray-900">Welcome</p>
                  <p className="text-[11px] text-gray-500 mt-0.5">Sign in to access your account</p>
                </div>

                <div className="p-1.5 space-y-0.5">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleNavigate('/login')}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold text-gray-700 hover:bg-[#189D91]/10 hover:text-[#189D91] transition-colors text-left cursor-pointer"
                  >
                    <FiLogIn className="w-4 h-4 shrink-0" />
                    <span>Login / Sign Up</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleNavigate('/orders')}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold text-gray-700 hover:bg-[#189D91]/10 hover:text-[#189D91] transition-colors text-left cursor-pointer"
                  >
                    <FiShoppingBag className="w-4 h-4 shrink-0" />
                    <span>My Orders</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleSubscriptionClick}
                    className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold text-gray-700 hover:bg-amber-50 hover:text-amber-700 transition-colors text-left cursor-pointer"
                  >
                    <span className="flex items-center gap-3">
                      <LuCrown className="w-4 h-4 text-amber-500 shrink-0" />
                      <span>Subscription</span>
                    </span>
                    <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded-full bg-amber-500 text-white">
                      Pro
                    </span>
                  </button>
                </div>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ProfileDropdown;
