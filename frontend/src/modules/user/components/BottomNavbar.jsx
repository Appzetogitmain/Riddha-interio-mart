import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { FiHome, FiGrid, FiShoppingCart, FiUser, FiShoppingBag, FiBriefcase } from 'react-icons/fi';
import { motion, AnimatePresence } from 'framer-motion';
import { useCart } from '../data/CartContext';
import { useUser } from '../data/UserContext';

const BottomNavbar = () => {
  const { cartCount } = useCart();
  const { user } = useUser();
  const isProActive = user?.userType === 'enterpriser' && user?.subscription?.status === 'active' && user?.subscription?.endDate && new Date(user.subscription.endDate) > new Date();

  const location = useLocation();
  const hideOnRoutes = ['/search', '/checkout', '/address', '/payment', '/splash', '/onboarding'];
  const shouldHide = hideOnRoutes.some(route => location.pathname.toLowerCase().includes(route));

  const [isKeyboardVisible, setIsKeyboardVisible] = React.useState(false);

  React.useEffect(() => {
    const checkActiveInput = () => {
      const activeEl = document.activeElement;
      const isInputFocused = Boolean(
        activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.isContentEditable)
      );
      const isViewportShrunk = Boolean(
        window.visualViewport && window.visualViewport.height < window.innerHeight * 0.78
      );
      setIsKeyboardVisible(isInputFocused || isViewportShrunk);
    };

    checkActiveInput();

    const handleFocusIn = () => {
      setTimeout(checkActiveInput, 50);
    };

    const handleFocusOut = () => {
      setTimeout(checkActiveInput, 80);
    };

    document.addEventListener('focusin', handleFocusIn);
    document.addEventListener('focusout', handleFocusOut);
    window.visualViewport?.addEventListener('resize', checkActiveInput);
    return () => {
      document.removeEventListener('focusin', handleFocusIn);
      document.removeEventListener('focusout', handleFocusOut);
      window.visualViewport?.removeEventListener('resize', checkActiveInput);
    };
  }, []);

  if (shouldHide || isKeyboardVisible) return null;

  const navItems = [
    { name: 'Home', path: '/', icon: FiHome },
    { name: isProActive ? 'Projects' : 'Shop', path: isProActive ? '/projects' : '/products', icon: isProActive ? FiBriefcase : FiShoppingBag },
    { name: 'Categories', path: '/categories', icon: FiGrid },
    { name: 'Cart', path: '/cart', icon: FiShoppingCart, badge: cartCount },
    { name: 'Profile', path: '/profile', icon: FiUser },
  ];

  return (
    <nav
      className="md:hidden fixed left-3 right-3 z-40 pointer-events-none"
      style={{ bottom: 'calc(14px + env(safe-area-inset-bottom, 0px))' }}
    >
      <div className="pointer-events-auto mx-auto max-w-md bg-white/95 backdrop-blur-2xl border border-slate-200/90 shadow-[0_10px_32px_rgba(15,23,42,0.14)] rounded-full px-2 py-1.5 flex items-center justify-between gap-1 transition-all duration-300">
        {navItems.map((item) => (
          <NavLink
            key={item.name}
            to={item.path}
            end={item.path === '/'}
            className={({ isActive }) =>
              `relative flex-1 min-w-0 flex flex-col items-center justify-center py-1.5 px-1 rounded-full transition-colors duration-200 ${
                isActive ? 'text-[#189D91]' : 'text-slate-600 hover:text-slate-900'
              }`
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.div
                    layoutId="active-nav-pill"
                    className="absolute inset-0 bg-[#E6F6F5] border border-[#189D91]/15 rounded-full z-0"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  />
                )}

                <div className="relative z-10">
                  <motion.div
                    animate={isActive ? { scale: 1.08, y: -1 } : { scale: 1, y: 0 }}
                    whileTap={{ scale: 0.9 }}
                    transition={{ type: 'spring', stiffness: 400, damping: 25 }}
                  >
                    <item.icon className="h-[20px] w-[20px] transition-colors duration-200" />
                  </motion.div>
                  
                  <AnimatePresence>
                    {item.badge > 0 && (
                      <motion.span 
                        initial={{ scale: 0, opacity: 0, y: 4 }}
                        animate={{ scale: 1, opacity: 1, y: 0 }}
                        exit={{ scale: 0, opacity: 0, y: 4 }}
                        className="absolute -top-1.5 -right-2.5 bg-[#E11D48] text-white text-[9px] font-black min-w-[16px] h-4 px-1 flex items-center justify-center rounded-full shadow-sm border-[1.5px] border-white leading-none"
                      >
                        {item.badge > 99 ? '99+' : item.badge}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </div>
                
                <span className={`relative z-10 text-[10px] tracking-tight leading-none mt-1 truncate max-w-full ${
                  isActive ? 'font-bold text-[#189D91]' : 'font-semibold text-slate-600'
                }`}>
                  {item.name}
                </span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
};

export default BottomNavbar;
