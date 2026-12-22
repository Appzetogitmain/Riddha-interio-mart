import React from 'react';
import { Link } from 'react-router-dom';
import {
  FiRotateCcw,
  FiPackage,
  FiCalendar,
  FiUser,
  FiTruck,
  FiArrowUpRight,
  FiRefreshCw,
} from 'react-icons/fi';

const getStatusBadgeClass = (status) => {
  if (status === 'Completed' || status === 'Approved') {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }
  if (status === 'Rejected') {
    return 'bg-rose-50 text-rose-700 border-rose-200';
  }
  if (status === 'Under Inspection') {
    return 'bg-amber-50 text-amber-700 border-amber-200';
  }
  if (status === 'Received') {
    return 'bg-indigo-50 text-indigo-700 border-indigo-200';
  }
  return 'bg-slate-100 text-slate-700 border-slate-200';
};

const formatOrderTag = (order) => {
  if (order?.orderNumber) return order.orderNumber;
  const raw = order?._id ? String(order._id) : String(order || '');
  return raw ? `#${raw.slice(-8).toUpperCase()}` : 'N/A';
};

const ProfileReturnsSection = ({ returns = [], loading = false }) => {
  return (
    <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-4">
        <div>
          <h3 className="text-base sm:text-lg font-sans font-extrabold text-slate-900 flex items-center gap-2">
            <FiRotateCcw className="text-[#189D91]" /> Returns &amp; Refunds
          </h3>
          <p className="text-xs text-gray-500 mt-0.5">
            Track all your returned products, inspection schedules, refunds, and replacements
          </p>
        </div>
        <Link
          to="/orders"
          className="text-xs font-bold text-[#189D91] hover:underline flex items-center gap-1"
        >
          View All Orders <FiArrowUpRight size={14} />
        </Link>
      </div>

      {loading ? (
        <div className="py-12 flex flex-col items-center justify-center gap-2 text-xs text-slate-400">
          <FiRefreshCw className="animate-spin text-[#189D91]" size={20} />
          <span>Loading your return requests...</span>
        </div>
      ) : returns.length === 0 ? (
        <div className="py-12 text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-center mx-auto text-slate-300">
            <FiRotateCcw size={24} />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-800">No returned products yet</p>
            <p className="text-xs text-slate-500 mt-1">
              You can request a return or replacement from any delivered order.
            </p>
          </div>
          <Link
            to="/orders"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#189D91] hover:bg-[#14847a] text-white text-xs font-bold transition-colors"
          >
            <FiPackage size={13} /> Go to My Orders
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {returns.map((ret) => {
            const orderId = ret.order?._id || ret.order;
            const retId = ret.returnNumber || `RET-${String(ret._id).slice(-4).toUpperCase()}`;
            const hasInspection =
              ret.inspection?.status && ret.inspection.status !== 'None';
            const hasReplacement =
              ret.replacement?.status && ret.replacement.status !== 'None';
            const refundStatusText = ret.refundStatus || 'Pending';
            const isRefundDone = ['Processed', 'Refunded', 'Completed', 'Refunded to Wallet'].includes(
              refundStatusText
            );
            const refundAmountFormatted = Number(ret.refundAmount || 0).toLocaleString('en-IN');

            return (
              <div
                key={ret._id}
                className="rounded-2xl border border-slate-200/80 p-4 sm:p-5 space-y-3.5 hover:border-[#189D91]/40 transition-colors"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    <img
                      src={
                        ret.product?.images?.[0] ||
                        'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=160'
                      }
                      alt={ret.product?.name || 'Returned Product'}
                      className="w-16 h-16 rounded-xl object-cover border border-slate-200 bg-slate-50 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-mono font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                          {retId}
                        </span>
                        <span className="text-[11px] font-mono text-slate-500">
                          Order {formatOrderTag(ret.order)}
                        </span>
                      </div>
                      <h4 className="text-sm font-extrabold text-slate-900 mt-1 truncate">
                        {ret.product?.name || 'Returned Product'}
                      </h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Reason: <span className="font-semibold text-slate-700">{ret.reason}</span>
                      </p>
                      {ret.description && (
                        <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">
                          {ret.description}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-2 shrink-0">
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      <span
                        className={`px-3 py-1 rounded-full text-[11px] font-bold border ${getStatusBadgeClass(
                          ret.status
                        )}`}
                      >
                        {ret.status}
                      </span>
                      {isRefundDone && (
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold border bg-emerald-50 text-emerald-700 border-emerald-200">
                          Refund Done • ₹{refundAmountFormatted}
                        </span>
                      )}
                    </div>
                    {orderId && (
                      <Link
                        to={`/orders/${orderId}`}
                        className="text-[11px] font-bold text-[#189D91] hover:underline inline-flex items-center gap-1"
                      >
                        Order Details <FiArrowUpRight size={12} />
                      </Link>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 rounded-xl p-3 border border-slate-100 text-xs">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                      Refund
                    </span>
                    <span className="font-bold text-slate-900">
                      ₹{refundAmountFormatted}
                    </span>
                    <span
                      className={`mt-1 inline-block px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                        isRefundDone
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : refundStatusText === 'Failed'
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : 'bg-amber-50 text-amber-700 border-amber-200'
                      }`}
                    >
                      {isRefundDone ? `Refund Done (${refundStatusText})` : refundStatusText}
                    </span>
                  </div>

                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                      Pickup / Transit
                    </span>
                    <span className="font-bold text-slate-800 inline-flex items-center gap-1">
                      <FiTruck size={11} className="text-slate-400" />
                      {ret.deliveryStatus || 'Pending'}
                    </span>
                    {ret.trackingNumber && (
                      <span className="block text-[10px] font-mono text-slate-500 mt-0.5">
                        {ret.trackingNumber}
                      </span>
                    )}
                  </div>

                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                      Inspection
                    </span>
                    <span className="font-bold text-slate-800">
                      {hasInspection ? ret.inspection.status : 'None'}
                    </span>
                    {ret.inspection?.assignedTo && (
                      <span className="block text-[11px] text-slate-600 mt-0.5 inline-flex items-center gap-1">
                        <FiUser size={10} /> {ret.inspection.assignedTo}
                      </span>
                    )}
                    {(ret.inspection?.mode || ret.inspection?.scheduledDate) && (
                      <span className="block text-[10px] text-teal-700 font-medium mt-0.5 inline-flex items-center gap-1">
                        <FiCalendar size={10} />
                        {ret.inspection?.mode || 'Inspection'}
                        {ret.inspection?.scheduledDate ? ` • ${ret.inspection.scheduledDate}` : ''}
                        {ret.inspection?.scheduledTime ? ` ${ret.inspection.scheduledTime}` : ''}
                      </span>
                    )}
                  </div>

                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                      Replacement
                    </span>
                    {hasReplacement ? (
                      <>
                        <span className="font-bold text-slate-800">
                          {ret.replacement.replacementId || 'Replacement'} ({ret.replacement.status})
                        </span>
                        {ret.replacement.product?.name && (
                          <span className="block text-[11px] text-slate-600 truncate">
                            {ret.replacement.product.name}
                          </span>
                        )}
                        {ret.replacement.trackingNumber && (
                          <span className="block text-[10px] font-mono text-slate-500">
                            {ret.replacement.courierName ? `${ret.replacement.courierName} • ` : ''}
                            {ret.replacement.trackingNumber}
                          </span>
                        )}
                      </>
                    ) : (
                      <span className="font-semibold text-slate-500">—</span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ProfileReturnsSection;
