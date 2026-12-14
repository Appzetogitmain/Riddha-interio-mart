import React, { useState, useEffect } from 'react';
import { FiWifiOff, FiRefreshCw, FiAlertCircle } from 'react-icons/fi';
import api from '../utils/api';

const OfflineDetector = () => {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isChecking, setIsChecking] = useState(false);
  const [showWarning, setShowWarning] = useState(false);

  useEffect(() => {
    const handleOnline = () => {
      // Validate with server ping before declaring online
      checkConnectionQuality();
    };

    const handleOffline = () => {
      setIsOnline(false);
      setShowWarning(true);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Initial check
    if (!navigator.onLine) {
      setShowWarning(true);
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const checkConnectionQuality = async () => {
    setIsChecking(true);
    try {
      // Perform a lightweight ping to the backend
      await api.get('/products?limit=1');
      setIsOnline(true);
      setShowWarning(false);
    } catch (err) {
      // Even if navigator.onLine is true, backend might be unreachable
      setIsOnline(false);
      setShowWarning(true);
    } finally {
      setIsChecking(false);
    }
  };

  if (!showWarning) return null;

  return (
    <div className="fixed inset-0 z-[999999] bg-white flex items-center justify-center p-6">
      <div className="max-w-sm w-full text-center space-y-5">
        <div className="w-16 h-16 mx-auto bg-amber-50 rounded-2xl flex items-center justify-center text-amber-500 border border-amber-200">
          <FiWifiOff size={30} />
        </div>

        <div className="space-y-2">
          <h2 className="text-xl font-black text-slate-900 tracking-tight">
            No Internet Connection
          </h2>
          <p className="text-xs text-slate-500 font-medium leading-relaxed">
            Your device is currently offline or cannot reach Riddha Interio Mart. Please check your Wi-Fi or mobile data and try again.
          </p>
        </div>

        <button
          type="button"
          onClick={checkConnectionQuality}
          disabled={isChecking}
          className="w-full py-3 px-5 rounded-xl bg-[#189D91] hover:bg-[#14847a] text-white text-xs font-black uppercase tracking-wider inline-flex items-center justify-center gap-2 transition-all disabled:opacity-60 cursor-pointer shadow-md"
        >
          <FiRefreshCw size={14} className={isChecking ? 'animate-spin' : ''} />
          {isChecking ? 'Checking Connection...' : 'Retry Connection'}
        </button>
      </div>
    </div>
  );
};

export default OfflineDetector;
