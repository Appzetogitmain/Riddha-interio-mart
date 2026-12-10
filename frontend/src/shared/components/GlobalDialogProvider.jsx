import React, { useEffect, useState } from 'react';
import { FiAlertCircle, FiCheckCircle, FiInfo, FiX } from 'react-icons/fi';

let dialogListener = null;

export const showAlertModal = (message, options = {}) => {
  return new Promise((resolve) => {
    if (dialogListener) {
      dialogListener({
        type: 'alert',
        title: options.title || '',
        message: String(message ?? ''),
        confirmText: options.confirmText || 'OK',
        variant: options.variant || 'auto',
        resolve: () => resolve(true)
      });
    } else {
      resolve(true);
    }
  });
};

export const showConfirmModal = (message, options = {}) => {
  return new Promise((resolve) => {
    if (dialogListener) {
      dialogListener({
        type: 'confirm',
        title: options.title || 'Please Confirm',
        message: String(message ?? ''),
        confirmText: options.confirmText || 'Confirm',
        cancelText: options.cancelText || 'Cancel',
        variant: options.variant || 'danger',
        resolve
      });
    } else {
      resolve(false);
    }
  });
};

const inferVariant = (message, explicitVariant) => {
  if (explicitVariant && explicitVariant !== 'auto') return explicitVariant;
  const lower = String(message || '').toLowerCase();
  if (
    lower.includes('success') ||
    lower.includes('updated') ||
    lower.includes('approved') ||
    lower.includes('added') ||
    lower.includes('sent') ||
    lower.includes('accepted') ||
    lower.includes('recorded') ||
    lower.includes('reset!')
  ) {
    return 'success';
  }
  if (
    lower.includes('fail') ||
    lower.includes('error') ||
    lower.includes('invalid') ||
    lower.includes('cannot') ||
    lower.includes('unable') ||
    lower.includes('not supported') ||
    lower.includes('too large') ||
    lower.includes('please ') ||
    lower.includes('mandatory')
  ) {
    return 'error';
  }
  return 'info';
};

const GlobalDialogProvider = () => {
  const [queue, setQueue] = useState([]);

  useEffect(() => {
    dialogListener = (item) => {
      setQueue((prev) => [...prev, item]);
    };

    const originalAlert = window.alert;
    window.alert = (msg) => {
      showAlertModal(msg);
    };

    return () => {
      dialogListener = null;
      window.alert = originalAlert;
    };
  }, []);

  const current = queue[0] || null;
  if (!current) return null;

  const variant = inferVariant(current.message, current.variant);
  const isConfirm = current.type === 'confirm';

  const closeCurrent = (result) => {
    setQueue((prev) => prev.slice(1));
    current.resolve(result);
  };

  const iconConfig = {
    success: {
      Icon: FiCheckCircle,
      bg: 'bg-emerald-50 text-emerald-600 border-emerald-200',
      btn: 'bg-[#189D91] hover:bg-[#14847a] text-white'
    },
    error: {
      Icon: FiAlertCircle,
      bg: 'bg-rose-50 text-rose-600 border-rose-200',
      btn: 'bg-rose-600 hover:bg-rose-700 text-white'
    },
    danger: {
      Icon: FiAlertCircle,
      bg: 'bg-rose-50 text-rose-600 border-rose-200',
      btn: 'bg-rose-600 hover:bg-rose-700 text-white'
    },
    info: {
      Icon: FiInfo,
      bg: 'bg-teal-50 text-[#189D91] border-teal-200',
      btn: 'bg-[#189D91] hover:bg-[#14847a] text-white'
    }
  }[variant] || {
    Icon: FiInfo,
    bg: 'bg-teal-50 text-[#189D91] border-teal-200',
    btn: 'bg-[#189D91] hover:bg-[#14847a] text-white'
  };

  const defaultTitle = isConfirm
    ? 'Please Confirm'
    : variant === 'success'
      ? 'Success'
      : variant === 'error'
        ? 'Attention'
        : 'Notice';

  const { Icon } = iconConfig;

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs"
      onClick={() => closeCurrent(false)}
    >
      <div
        className="w-full max-w-md bg-white text-slate-900 rounded-2xl border border-slate-200 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${iconConfig.bg}`}>
              <Icon size={20} />
            </div>
            <p className="text-base font-bold text-slate-900">
              {current.title || defaultTitle}
            </p>
          </div>
          <button
            type="button"
            onClick={() => closeCurrent(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Close"
          >
            <FiX size={18} />
          </button>
        </div>

        <div className="px-5 pb-5">
          <p className="text-sm text-slate-600 whitespace-pre-line leading-relaxed">
            {current.message}
          </p>
        </div>

        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2.5">
          {isConfirm && (
            <button
              type="button"
              onClick={() => closeCurrent(false)}
              className="px-4 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
            >
              {current.cancelText || 'Cancel'}
            </button>
          )}
          <button
            type="button"
            onClick={() => closeCurrent(true)}
            className={`px-5 py-2 rounded-xl text-xs font-bold transition-colors shadow-xs cursor-pointer ${iconConfig.btn}`}
          >
            {current.confirmText || (isConfirm ? 'Confirm' : 'OK')}
          </button>
        </div>
      </div>
    </div>
  );
};

export default GlobalDialogProvider;
