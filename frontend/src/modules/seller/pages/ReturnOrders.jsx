import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { FiRefreshCcw, FiCheck, FiX, FiImage, FiAlertCircle, FiEye } from 'react-icons/fi';
import toast from 'react-hot-toast';
import api from '../../../shared/utils/api';
import TableSkeleton from '../../../shared/components/skeletons/TableSkeleton';
import PageWrapper from '../components/PageWrapper';
import ReturnInspectionModal from '../components/ReturnInspectionModal';
import Pagination, { usePagination } from '../../../shared/components/Pagination';

const RETURN_MODE_META = {
  requests: {
    title: 'Return Requests',
    subtitle: 'Review incoming customer return requests — approve or reject',
  },
  approved: {
    title: 'Approved Returns',
    subtitle: 'Approved return requests awaiting delivery partner pickup or dropoff',
  },
  'in-transit': {
    title: 'Return In Transit',
    subtitle: 'Approved returns currently assigned to or moving with delivery partners',
  },
  returned: {
    title: 'Returned Products',
    subtitle: 'Items physically returned to your store and restocked',
  },
  inspection: {
    title: 'Return Inspection',
    subtitle: 'Inspect returned items, upload dropoff proof & finalize restock/refund',
  },
  charges: {
    title: 'Return Charges',
    subtitle: 'Refund amounts, reverse-logistics status & order charge breakdown',
  },
  'refund-history': {
    title: 'Refund History',
    subtitle: 'Track processed, pending, and failed customer refunds across returns',
  },
  replacement: {
    title: 'Replacement Requests',
    subtitle: 'Damaged, defective, wrong-item, or missing-parts return claims',
  },
  disputes: {
    title: 'Return Disputes',
    subtitle: 'Rejected returns, delivery partner rejections, and failed refund cases',
  },
  all: {
    title: 'Manage Returns',
    subtitle: 'Review and process all customer return requests',
  },
};

const REPLACEMENT_REASONS = [
  'Defective or Damaged',
  'Wrong Item Delivered',
  'Missing Parts or Accessories',
];

const ReturnOrders = ({ mode = 'requests' }) => {
  const [returns, setReturns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [processingId, setProcessingId] = useState(null);
  const [isInspectionModalOpen, setIsInspectionModalOpen] = useState(false);
  const [selectedReturn, setSelectedReturn] = useState(null);
  const [viewReturn, setViewReturn] = useState(null);

  const meta = RETURN_MODE_META[mode] || RETURN_MODE_META.all;

  const fetchReturns = async () => {
    try {
      const res = await api.get('/returns/seller');
      if (res.data.success) {
        setReturns(res.data.data);
      }
    } catch (err) {
      toast.error('Failed to fetch returns');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReturns();
  }, []);

  const handleUpdateStatus = async (id, status) => {
    setProcessingId(id);
    try {
      const res = await api.put(`/returns/${id}/status`, { status });
      if (res.data.success) {
        toast.success(`Return marked as ${status}`);
        fetchReturns();
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update status');
    } finally {
      setProcessingId(null);
    }
  };

  const handleOpenReceiveModal = (ret) => {
    setSelectedReturn(ret);
    setIsInspectionModalOpen(true);
  };

  const handleConfirmReceived = async ({ comment, images }) => {
    if (!selectedReturn) return;
    setProcessingId(selectedReturn._id);
    try {
      const payload = { 
        status: 'Completed',
        comment: comment || 'Return received and inspected by seller',
        dropoffProofImages: images || []
      };
      
      const res = await api.put(`/returns/${selectedReturn._id}/status`, payload);
      
      if (res.data.success) {
        toast.success('Return received! Product restocked to your inventory.');
        setIsInspectionModalOpen(false);
        setSelectedReturn(null);
        fetchReturns();
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to complete return');
    } finally {
      setProcessingId(null);
    }
  };

  const filteredReturns = React.useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return returns
      .filter((ret) => {
        if (mode === 'requests') return ret.status === 'Pending';
        if (mode === 'approved') return ret.status === 'Approved';
        if (mode === 'in-transit') {
          return (
            ret.status === 'Approved' &&
            ['Pending', 'Accepted', 'Picked', 'Out for Return Delivery'].includes(ret.deliveryStatus)
          );
        }
        if (mode === 'returned') {
          return ret.status === 'Received' || ret.status === 'Completed' || ret.deliveryStatus === 'Returned';
        }
        if (mode === 'inspection') {
          return (
            (ret.status === 'Approved' && ret.deliveryStatus === 'Returned') ||
            ret.status === 'Received' ||
            ret.status === 'Completed'
          );
        }
        if (mode === 'replacement') {
          return REPLACEMENT_REASONS.includes(ret.reason);
        }
        if (mode === 'disputes') {
          return (
            ret.status === 'Rejected' ||
            ret.refundStatus === 'Failed' ||
            ret.deliveryStatus === 'Rejected'
          );
        }
        return true; // charges, refund-history, all
      })
      .filter((ret) => {
        if (!q) return true;
        const orderId = String(ret.order?._id || ret.order || '').toLowerCase();
        const productName = String(ret.product?.name || '').toLowerCase();
        const customerName = String(ret.user?.fullName || '').toLowerCase();
        const reason = String(ret.reason || '').toLowerCase();
        return orderId.includes(q) || productName.includes(q) || customerName.includes(q) || reason.includes(q);
      });
  }, [returns, mode, searchTerm]);

  const refundStats = React.useMemo(() => {
    const processed = returns.filter((r) => r.refundStatus === 'Processed');
    const pending = returns.filter((r) => !r.refundStatus || r.refundStatus === 'Pending');
    const failed = returns.filter((r) => r.refundStatus === 'Failed');
    return {
      totalRefunded: processed.reduce((s, r) => s + Number(r.refundAmount || 0), 0),
      pendingAmount: pending.reduce((s, r) => s + Number(r.refundAmount || 0), 0),
      failedCount: failed.length,
      processedCount: processed.length,
    };
  }, [returns]);

  const { pageItems: pagedReturns, paginationProps: pagerReturns } = usePagination(
    filteredReturns,
    10,
    `${mode}-${searchTerm}`
  );
  return (
    <PageWrapper>
      <div className="w-full font-sans space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-seller-primary">
              Returns &amp; Refunds • {meta.title}
            </p>
            <h1 className="text-xl md:text-2xl font-bold text-gray-900 mt-1">{meta.title}</h1>
            <p className="text-gray-500 text-sm mt-0.5">{meta.subtitle}</p>
          </div>
          <div className="flex items-center gap-2.5">
            <input
              type="text"
              placeholder="Search order, product, customer..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium text-slate-700 outline-none focus:border-seller-primary w-56"
            />
            <button
              type="button"
              onClick={fetchReturns}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <FiRefreshCcw size={13} /> Refresh
            </button>
          </div>
        </div>

        {(mode === 'refund-history' || mode === 'charges') && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Refunds Processed</p>
              <p className="text-xl font-bold text-emerald-600 mt-1">
                ₹{refundStats.totalRefunded.toLocaleString('en-IN')}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">{refundStats.processedCount} completed refunds</p>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Pending Refunds</p>
              <p className="text-xl font-bold text-amber-600 mt-1">
                ₹{refundStats.pendingAmount.toLocaleString('en-IN')}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">Awaiting inspection / completion</p>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Failed / Disputed Refunds</p>
              <p className="text-xl font-bold text-rose-600 mt-1">{refundStats.failedCount}</p>
              <p className="text-xs text-slate-500 mt-0.5">Requires attention</p>
            </div>
          </div>
        )}

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="overflow-x-auto">
            {loading ? (
              <div className="p-4"><TableSkeleton /></div>
            ) : filteredReturns.length === 0 ? (
              <div className="p-12 text-center text-gray-500 font-medium">No records found for {meta.title}.</div>
            ) : (
              <table className="w-full text-left text-sm whitespace-nowrap">
                <thead className="bg-gray-50 border-b border-gray-100 text-xs uppercase tracking-wider font-bold text-gray-500">
                  <tr>
                    <th className="px-6 py-4">Product</th>
                    <th className="px-6 py-4">Customer</th>
                    <th className="px-6 py-4">Reason</th>
                    <th className="px-6 py-4">Refund</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {pagedReturns.map((ret) => {
                    const orderId = ret.order?._id ? String(ret.order._id) : (typeof ret.order === 'string' ? ret.order : '');
                    return (
                    <tr key={ret._id} className="hover:bg-gray-50/50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <img 
                            src={ret.product?.images?.[0] || 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=200'} 
                            alt="" 
                            className="w-12 h-12 rounded-xl object-cover bg-gray-100 border border-gray-100 shrink-0" 
                          />
                          <div className="min-w-0">
                            <p className="font-bold text-gray-900 max-w-[220px] truncate">{ret.product?.name || 'Product'}</p>
                            <p className="text-[11px] text-gray-400 font-medium">Order: #{orderId ? orderId.slice(-8).toUpperCase() : 'N/A'}</p>
                            {ret.deliveryBoy && (
                              <p className="text-[10px] text-emerald-600 font-semibold mt-0.5 flex items-center gap-1">
                                <span>🚚</span> {ret.deliveryBoy.fullName} ({ret.deliveryStatus || 'Assigned'})
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <p className="font-bold text-gray-900">{ret.user?.fullName || 'Customer'}</p>
                        <p className="text-xs text-gray-500">{ret.user?.email || ret.user?.phone || 'No contact'}</p>
                      </td>
                      <td className="px-6 py-4">
                        <p className="font-bold text-gray-800">{ret.reason}</p>
                        {ret.description && (
                          <p className="text-xs text-gray-500 max-w-[200px] truncate mt-0.5">{ret.description}</p>
                        )}
                        <div className="flex gap-1 mt-1">
                          {ret.images?.length > 0 && (
                            <span className="flex items-center gap-1 text-[10px] text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full font-bold">
                              <FiImage /> {ret.images.length} photos
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <p className="font-bold text-gray-900">₹{Number(ret.refundAmount || 0).toLocaleString('en-IN')}</p>
                        <span className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          ret.refundStatus === 'Processed'
                            ? 'bg-emerald-50 text-emerald-700'
                            : ret.refundStatus === 'Failed'
                            ? 'bg-rose-50 text-rose-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}>
                          {ret.refundStatus || 'Pending'}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${
                          ret.status === 'Pending' ? 'bg-orange-50 text-orange-600 border border-orange-200' :
                          ret.status === 'Approved' ? 'bg-blue-50 text-blue-600 border border-blue-200' :
                          ret.status === 'Received' ? 'bg-teal-50 text-teal-700 border border-teal-200' :
                          ret.status === 'Completed' ? 'bg-green-50 text-green-600 border border-green-200' :
                          'bg-red-50 text-red-600 border border-red-200'
                        }`}>
                          {ret.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setViewReturn(ret)}
                            className="px-3 py-1.5 bg-slate-100 text-slate-700 hover:bg-slate-200 rounded-lg font-bold text-xs transition-colors inline-flex items-center gap-1 cursor-pointer"
                            title="View Full Return Details"
                          >
                            <FiEye size={14} /> View
                          </button>
                          {ret.status === 'Pending' && (
                            <>
                              <button
                                onClick={() => handleUpdateStatus(ret._id, 'Approved')}
                                disabled={processingId === ret._id}
                                className="px-3 py-1.5 bg-green-50 text-green-700 hover:bg-green-100 rounded-lg font-bold text-xs transition-colors flex items-center gap-1"
                                title="Approve Return"
                              >
                                <FiCheck size={14} /> Accept
                              </button>
                              <button
                                onClick={() => handleUpdateStatus(ret._id, 'Rejected')}
                                disabled={processingId === ret._id}
                                className="px-3 py-1.5 bg-red-50 text-red-700 hover:bg-red-100 rounded-lg font-bold text-xs transition-colors flex items-center gap-1"
                                title="Reject Return"
                              >
                                <FiX size={14} /> Reject
                              </button>
                            </>
                          )}
                          {ret.status === 'Approved' && ret.deliveryStatus !== 'Returned' && (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 text-amber-700 border border-amber-200 text-xs font-bold">
                              {['Accepted', 'Picked', 'Out for Return Delivery'].includes(ret.deliveryStatus)
                                ? `In Transit (${ret.deliveryStatus})`
                                : 'Awaiting Delivery Partner Pickup'}
                            </span>
                          )}
                          {((ret.status === 'Approved' && ret.deliveryStatus === 'Returned') || ret.status === 'Received') && (
                            <button
                              onClick={() => handleOpenReceiveModal(ret)}
                              disabled={processingId === ret._id}
                              className="px-4 py-2 bg-[#189D91] hover:bg-[#14847a] text-white text-xs font-bold rounded-xl shadow-sm transition-all flex items-center gap-1.5"
                            >
                              <FiCheck size={14} /> Mark Completed &amp; Restock
                            </button>
                          )}
                          {ret.status === 'Completed' && (
                            <span className="text-xs font-bold text-emerald-600 inline-flex items-center gap-1">
                              <FiCheck size={14} /> Completed &amp; Restocked
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
          <Pagination {...pagerReturns} />
        </div>
      </div>

      <ReturnInspectionModal
        isOpen={isInspectionModalOpen}
        onClose={() => {
          setIsInspectionModalOpen(false);
          setSelectedReturn(null);
        }}
        returnItem={selectedReturn}
        onConfirm={handleConfirmReceived}
        isSubmitting={processingId === selectedReturn?._id}
      />

      {viewReturn && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden border border-slate-100 font-sans">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">Return Request Details</h3>
                <p className="text-xs text-slate-500">
                  Order #{String(viewReturn.order?._id || viewReturn.order || '').slice(-8).toUpperCase() || 'N/A'} • Status: {viewReturn.status}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewReturn(null)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors cursor-pointer"
              >
                <FiX size={18} />
              </button>
            </div>

            <div className="p-6 space-y-5 overflow-y-auto custom-scrollbar flex-1 text-sm">
              <div className="flex items-center gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-200/70">
                <img
                  src={viewReturn.product?.images?.[0] || 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=200'}
                  alt={viewReturn.product?.name || 'Product'}
                  className="w-16 h-16 rounded-xl object-cover border border-slate-200 bg-white shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-slate-900 truncate">{viewReturn.product?.name || 'Product'}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Refund Amount: <span className="font-bold text-slate-800">₹{(viewReturn.refundAmount || 0).toLocaleString()}</span>
                  </p>
                  <p className="text-xs text-slate-500">
                    Requested On: {new Date(viewReturn.createdAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl border border-slate-200/70 space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Customer</p>
                  <p className="font-bold text-slate-900">{viewReturn.user?.fullName || 'Customer'}</p>
                  <p className="text-xs text-slate-600">{viewReturn.user?.email || 'No email'}</p>
                  <p className="text-xs text-slate-600">{viewReturn.user?.phone || viewReturn.order?.shippingAddress?.mobileNumber || 'No phone'}</p>
                  {viewReturn.order?.shippingAddress?.fullAddress && (
                    <p className="text-xs text-slate-500 pt-1">
                      {viewReturn.order.shippingAddress.fullAddress}, {viewReturn.order.shippingAddress.city}
                    </p>
                  )}
                </div>

                <div className="p-4 rounded-2xl border border-slate-200/70 space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Logistics &amp; Refund</p>
                  <p className="text-xs text-slate-700"><span className="font-bold">Refund Status:</span> {viewReturn.refundStatus || 'Pending'}</p>
                  <p className="text-xs text-slate-700"><span className="font-bold">Delivery Status:</span> {viewReturn.deliveryStatus || 'None'}</p>
                  {viewReturn.deliveryBoy && (
                    <p className="text-xs text-slate-700">
                      <span className="font-bold">Partner:</span> {viewReturn.deliveryBoy.fullName} ({viewReturn.deliveryBoy.phone})
                    </p>
                  )}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-amber-50/50 border border-amber-200/70 space-y-2.5">
                <p className="text-xs font-bold text-rose-700">Reason: {viewReturn.reason}</p>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Customer Description</p>
                  <p className="text-xs text-slate-700 bg-white p-3 rounded-xl border border-amber-100 leading-relaxed">
                    {viewReturn.description || 'No additional description provided.'}
                  </p>
                </div>
                {viewReturn.images?.length > 0 && (
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">Customer Return Photos ({viewReturn.images.length})</p>
                    <div className="flex flex-wrap gap-2.5">
                      {viewReturn.images.map((imgUrl, idx) => (
                        <a
                          key={idx}
                          href={imgUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-20 h-20 rounded-xl overflow-hidden border border-amber-200 bg-white block hover:ring-2 hover:ring-[#189D91]"
                        >
                          <img src={imgUrl} alt={`Return ${idx + 1}`} className="w-full h-full object-cover" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {viewReturn.pickupProofImages?.length > 0 && (
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Delivery Pickup Proof Photos</p>
                  <div className="flex flex-wrap gap-2.5">
                    {viewReturn.pickupProofImages.map((imgUrl, idx) => (
                      <a key={idx} href={imgUrl} target="_blank" rel="noopener noreferrer" className="w-20 h-20 rounded-xl overflow-hidden border border-slate-200 bg-white block">
                        <img src={imgUrl} alt={`Pickup proof ${idx + 1}`} className="w-full h-full object-cover" />
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {viewReturn.dropoffProofImages?.length > 0 && (
                <div className="p-4 rounded-2xl bg-emerald-50/50 border border-emerald-200/70 space-y-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Seller Inspection / Dropoff Proof</p>
                  <div className="flex flex-wrap gap-2.5">
                    {viewReturn.dropoffProofImages.map((imgUrl, idx) => (
                      <a key={idx} href={imgUrl} target="_blank" rel="noopener noreferrer" className="w-20 h-20 rounded-xl overflow-hidden border border-emerald-200 bg-white block">
                        <img src={imgUrl} alt={`Dropoff proof ${idx + 1}`} className="w-full h-full object-cover" />
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {viewReturn.sellerComment && (
                <div className="p-4 rounded-2xl bg-teal-50/50 border border-teal-200/70 space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-teal-700">Seller Inspection Notes</p>
                  <p className="text-xs text-slate-700">{viewReturn.sellerComment}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </PageWrapper>
  );
};

export default ReturnOrders;
