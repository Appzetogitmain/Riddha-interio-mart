import React, { useState, useEffect, Suspense } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import ErrorBoundary from './shared/components/ErrorBoundary';
import GlobalLoader from './shared/components/GlobalLoader';
import OfflineDetector from './shared/components/OfflineDetector';
import Navbar from './modules/user/components/Navbar';
import Footer from './modules/user/components/Footer';
import BottomNavbar from './modules/user/components/BottomNavbar';
const UserRoutes = React.lazy(() => import('./modules/user/routes'));
const AdminRoutes = React.lazy(() => import('./modules/admin/routes'));
const SellerRoutes = React.lazy(() => import('./modules/seller/routes'));
const DeliveryRoutes = React.lazy(() => import('./modules/delivery/routes'));
import { Toaster } from 'react-hot-toast';
import GlobalDialogProvider from './shared/components/GlobalDialogProvider';
import PincodeModal from './modules/user/components/PincodeModal';
import DeliveryBar from './modules/user/components/DeliveryBar';
import AiAssistantWidget from './modules/user/components/AiAssistantWidget';
import WhatsAppFloat from './modules/user/components/WhatsAppFloat';
import UserNotifications from './modules/user/components/UserNotifications';
import AdminNotifications from './modules/admin/components/AdminNotifications';
import SellerNotifications from './modules/seller/components/SellerNotifications';
import BroadcastNotificationModal from './modules/user/components/BroadcastNotificationModal';
import { useUser } from './modules/user/data/UserContext';
import { useJourneyPageTracking } from './modules/user/data/useJourney';
import useModalScrollLock from './shared/hooks/useModalScrollLock';

function App() {
  const { user } = useUser();
  const [showPincodeModal, setShowPincodeModal] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  const location = useLocation();

  // Record every route change against the user's journey (Requirement #17).
  // Fire-and-forget: never blocks or breaks the page being tracked.
  useJourneyPageTracking();

  // Freeze background scroll while any modal is open
  useModalScrollLock();

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const isAdminPath = location.pathname.startsWith('/admin');
  const isSellerPath = location.pathname.startsWith('/seller');
  const isDeliveryPath = location.pathname.startsWith('/delivery');
  const isInitPath = location.pathname.includes('/splash') || location.pathname.includes('/onboarding');
  const isAuthPath = location.pathname === '/login' || location.pathname === '/signup' ||
    location.pathname === '/forgot-password' ||
    location.pathname.endsWith('/login') || location.pathname.endsWith('/signup') ||
    location.pathname.endsWith('/forgot-password');
  const isDashboardLayout = isAdminPath || isSellerPath || isDeliveryPath || isAuthPath || isInitPath;
  const isProductPage = location.pathname.startsWith('/product/') || location.pathname.startsWith('/products/');
  const checkoutPaths = ['/address', '/payment'];
  const userSpecialPaths = ['/order-success', '/orders', '/profile', '/profile/edit'];
  const isTrackOrderPath = location.pathname.startsWith('/track-order/');
  const isCheckoutPath = checkoutPaths.includes(location.pathname);
  const shouldHideHeader = isDashboardLayout || isCheckoutPath || (userSpecialPaths.includes(location.pathname) && isMobile) || isTrackOrderPath;

  // Auto-open location popup temporarily disabled
  // useEffect(() => {
  //   // Show location popup on every fresh app open/session on user-facing pages
  //   const popupShownThisSession = sessionStorage.getItem('locationPopupShown') === 'true';
  //   if (!popupShownThisSession && !isDashboardLayout) {
  //     setShowPincodeModal(true);
  //   }
  // }, [isDashboardLayout]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  const handlePincodeComplete = () => {
    sessionStorage.setItem('locationPopupShown', 'true');
    setShowPincodeModal(false);
  };

  return (
    <div className={`min-h-screen flex flex-col user-theme ${(isAdminPath || isSellerPath || isDeliveryPath) ? 'portal-layout' : ''} bg-[#F5F7F8] border-deep-espresso/5 ${(!shouldHideHeader && !isProductPage) ? 'pb-[calc(6rem+env(safe-area-inset-bottom,0px))] md:pb-0' : ''}`}>
      <Toaster
        position="top-center"
        reverseOrder={false}
        toastOptions={{
          duration: 3000,
          style: {
            background: '#ffffff',
            color: '#0f172a',
            border: '1px solid #e2e8f0',
            borderRadius: '12px',
            boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.12)',
            fontSize: '13px',
            fontWeight: 600
          }
        }}
      />
      <GlobalDialogProvider />
      <OfflineDetector />
      {showPincodeModal && <PincodeModal onComplete={handlePincodeComplete} />}

      {/* Global Notifications */}
      {isSellerPath ? null : user?.role === 'admin' ? (
        <AdminNotifications token={user.token || 'cookie'} />
      ) : user?.role === 'seller' ? (
        <SellerNotifications token={user.token || 'cookie'} />
      ) : (
        !isAdminPath && user && <UserNotifications token={user.token || 'cookie'} />
      )}

      {/* Global Professional Broadcast Notification Modal */}
      {user?.professionalProfile?.isProfessional && (
        <BroadcastNotificationModal user={user} />
      )}

      {!shouldHideHeader && (
        <>
          {isProductPage ? (
            <div className="sticky top-0 z-50 shadow-sm print:hidden">
              <Navbar />
            </div>
          ) : (
            <div className="sticky top-0 z-50 shadow-sm print:hidden">
              <Navbar />
              <DeliveryBar />
            </div>
          )}
        </>
      )}

      <main className="flex-grow">
        <ErrorBoundary>
          <Suspense fallback={<GlobalLoader />}>
            <Routes>
              <Route path="/admin/*" element={<AdminRoutes />} />
              <Route path="/seller/*" element={<SellerRoutes />} />
              <Route path="/delivery/*" element={<DeliveryRoutes />} />
              <Route path="/*" element={<UserRoutes />} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </main>
      {!isDashboardLayout && <div className="print:hidden"><Footer /></div>}
      {!isDashboardLayout && !isProductPage && <div className="print:hidden"><BottomNavbar /></div>}
      {!isDashboardLayout && <AiAssistantWidget />}
      {!isDashboardLayout && <WhatsAppFloat />}
    </div>
  );
}

export default App;
