import React, { useState, useEffect, useMemo } from 'react';
import PageWrapper from '../components/PageWrapper';
import {
  FiFileText, FiSearch, FiRefreshCw, FiEye, FiSend, FiX, FiCheck,
  FiUser, FiMapPin, FiCalendar, FiPaperclip, FiAlertCircle
} from 'react-icons/fi';
import api from '../../../shared/utils/api';
import toast from 'react-hot-toast';

const STATUS_BADGE = {
  submitted: 'bg-blue-50 text-blue-700 border-blue-200',
  under_review: 'bg-amber-50 text-amber-700 border-amber-200',
  quoted: 'bg-teal-50 text-teal-700 border-teal-200',
  negotiation: 'bg-purple-50 text-purple-700 border-purple-200',
  accepted: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  converted_to_order: 'bg-green-50 text-green-700 border-green-200',
  rejected: 'bg-rose-50 text-rose-700 border-rose-200',
  expired: 'bg-slate-100 text-slate-500 border-slate-200',
};

const STATUS_TABS = [
  { key: 'all', label: 'All Requests' },
  { key: 'submitted', label: 'Submitted' },
  { key: 'under_review', label: 'Under Review' },
  { key: 'quoted', label: 'Quoted' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'rejected', label: 'Rejected' },
];

const formatDeliveryLocation = (loc) => {
  if (!loc) return '';
  if (typeof loc === 'string') return loc;
  return [loc.address, loc.city, loc.state, loc.pincode].filter(Boolean).join(', ');
};

const QuotationRequestsPage = () => {
  const [rfqs, setRfqs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Detail modal
  const [selectedRfq, setSelectedRfq] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Seller routing
  const [sellers, setSellers] = useState([]);
  const [selectedSellerIds, setSelectedSellerIds] = useState([]);
  const [routingSubmitting, setRoutingSubmitting] = useState(false);

  // Admin direct quote form
  const [quoteMode, setQuoteMode] = useState(false);
  const [quoteLines, setQuoteLines] = useState([]);
  const [quoteNotes, setQuoteNotes] = useState('');
  const [quoteDelivery, setQuoteDelivery] = useState(0);
  const [quoteSubmitting, setQuoteSubmitting] = useState(false);

  const fetchRfqs = async () => {
    try {
      setLoading(true);
      const res = await api.get('/rfq', { params: { limit: 100 } });
      setRfqs(res.data?.data || []);
    } catch (err) {
      console.error('Failed to fetch quotation requests:', err);
      toast.error('Failed to load quotation requests.');
    } finally {
      setLoading(false);
    }
  };

  const fetchSellers = async () => {
    try {
      const res = await api.get('/admin/sellers', { params: { status: 'approved', limit: 200 } });
      setSellers(res.data?.data || []);
    } catch (err) {
      console.error('Failed to fetch approved sellers:', err);
    }
  };

  useEffect(() => {
    fetchRfqs();
    fetchSellers();
  }, []);

  const openDetail = async (rfqId) => {
    setLoadingDetail(true);
    setQuoteMode(false);
    try {
      const res = await api.get(`/rfq/${rfqId}`);
      const detail = res.data?.data;
      setSelectedRfq(detail);
      setSelectedSellerIds((detail?.routedTo || []).map((r) => String(r.sellerId?._id || r.sellerId)));
      setQuoteLines(
        (detail?.lineItems || []).map((li) => ({
          description: li.productDescription,
          quantity: li.quantity,
          unit: li.unit || 'Pieces',
          unitRate: 0,
          taxRate: 18,
          productId: li.productId || undefined,
        }))
      );
      setQuoteNotes('');
      setQuoteDelivery(0);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to load quotation details.');
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleRouteToSellers = async () => {
    if (!selectedRfq?._id) return;
    if (selectedSellerIds.length === 0) {
      toast.error('Select at least one approved seller to route.');
      return;
    }
    try {
      setRoutingSubmitting(true);
      const res = await api.post(`/rfq/${selectedRfq._id}/route`, { sellerIds: selectedSellerIds });
      toast.success(res.data?.message || 'RFQ routed to sellers.');
      await openDetail(selectedRfq._id);
      fetchRfqs();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to route RFQ.');
    } finally {
      setRoutingSubmitting(false);
    }
  };

  const handleSubmitAdminQuote = async (e) => {
    e.preventDefault();
    if (!selectedRfq?._id) return;
    if (quoteLines.some((l) => Number(l.unitRate) <= 0)) {
      toast.error('Enter a valid unit rate (> 0) for every line item.');
      return;
    }
    try {
      setQuoteSubmitting(true);
      await api.post(`/rfq/${selectedRfq._id}/quote`, {
        items: quoteLines,
        notes: quoteNotes,
        deliveryCharges: Number(quoteDelivery) || 0,
      });
      toast.success('Quotation submitted to customer!');
      setQuoteMode(false);
      await openDetail(selectedRfq._id);
      fetchRfqs();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to submit quotation.');
    } finally {
      setQuoteSubmitting(false);
    }
  };

  const handleRejectRfq = async () => {
    if (!selectedRfq?._id) return;
    const reason = window.prompt('Reason for rejecting this quotation request (optional):') || '';
    try {
      await api.post(`/rfq/${selectedRfq._id}/reject`, { reason });
      toast.success('Quotation request rejected.');
      setSelectedRfq(null);
      fetchRfqs();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to reject RFQ.');
    }
  };

  const filteredRfqs = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return rfqs.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!q) return true;
      const customerName = (r.customerId?.fullName || r.customerId?.name || '').toLowerCase();
      return (
        (r.rfqNumber || '').toLowerCase().includes(q) ||
        (r.projectName || '').toLowerCase().includes(q) ||
        customerName.includes(q) ||
        formatDeliveryLocation(r.deliveryLocation).toLowerCase().includes(q)
      );
    });
  }, [rfqs, statusFilter, searchTerm]);

  return (
    <PageWrapper>
      <div className="w-full space-y-6 pb-16">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm">
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-slate-800 flex items-center gap-2">
              <FiFileText className="text-[#189D91]" size={24} /> User Quotation Requests (RFQ)
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Review customer quote requests, route them to verified sellers, or issue an admin quotation directly.
            </p>
          </div>
          <button
            onClick={fetchRfqs}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold uppercase tracking-wider transition-colors self-start sm:self-auto"
          >
            <FiRefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
        </div>

        {/* Filters & Search */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap gap-1.5 bg-white p-1.5 rounded-2xl border border-slate-200/80 shadow-sm">
            {STATUS_TABS.map((t) => (
              <button
                key={t.key}
                onClick={() => setStatusFilter(t.key)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                  statusFilter === t.key
                    ? 'bg-[#189D91] text-white shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-80">
            <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search RFQ #, project, customer..."
              className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#189D91]/20 focus:border-[#189D91]"
            />
          </div>
        </div>

        {/* Table */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200/80 text-[10px] font-black uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3.5">RFQ #</th>
                  <th className="px-5 py-3.5">Customer</th>
                  <th className="px-5 py-3.5">Project / Location</th>
                  <th className="px-5 py-3.5 text-center">Items</th>
                  <th className="px-5 py-3.5">Required By</th>
                  <th className="px-5 py-3.5 text-center">Status</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {loading ? (
                  <tr>
                    <td colSpan="7" className="px-5 py-12 text-center text-slate-400">
                      Loading quotation requests...
                    </td>
                  </tr>
                ) : filteredRfqs.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="px-5 py-12 text-center text-slate-400">
                      <FiAlertCircle className="mx-auto mb-2 text-slate-300" size={28} />
                      No quotation requests found.
                    </td>
                  </tr>
                ) : (
                  filteredRfqs.map((r) => (
                    <tr key={r._id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-4 font-mono font-bold text-slate-800">
                        {r.rfqNumber || r._id.slice(-8).toUpperCase()}
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-bold text-slate-800">
                          {r.customerId?.fullName || r.customerId?.name || 'Customer'}
                        </p>
                        <p className="text-[11px] text-slate-400">{r.customerId?.phone || r.customerId?.email || ''}</p>
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-semibold text-slate-800">{r.projectName || 'General Requirement'}</p>
                        <p className="text-[11px] text-slate-400">{formatDeliveryLocation(r.deliveryLocation) || '—'}</p>
                      </td>
                      <td className="px-5 py-4 text-center font-bold text-slate-700">
                        {(r.lineItems || []).length}
                      </td>
                      <td className="px-5 py-4 text-slate-600">
                        {r.requiredDate ? new Date(r.requiredDate).toLocaleDateString('en-IN') : '—'}
                      </td>
                      <td className="px-5 py-4 text-center">
                        <span className={`inline-flex px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border ${STATUS_BADGE[r.status] || STATUS_BADGE.submitted}`}>
                          {(r.status || 'submitted').replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <button
                          onClick={() => openDetail(r._id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#189D91] hover:bg-[#14847a] text-white text-[11px] font-bold transition-colors"
                        >
                          <FiEye size={13} /> View
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Detail & Action Modal */}
      {(selectedRfq || loadingDetail) && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white w-full max-w-3xl max-h-[90vh] rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {loadingDetail ? 'Loading RFQ...' : `Quotation Request ${selectedRfq.rfqNumber}`}
                </h2>
                {selectedRfq && (
                  <p className="text-xs text-slate-500">
                    Submitted {new Date(selectedRfq.createdAt).toLocaleString('en-IN')}
                  </p>
                )}
              </div>
              <button
                onClick={() => setSelectedRfq(null)}
                className="p-2 rounded-lg hover:bg-slate-200 text-slate-500"
              >
                <FiX size={18} />
              </button>
            </div>

            {loadingDetail ? (
              <div className="p-12 text-center text-sm text-slate-400">Loading details...</div>
            ) : selectedRfq && (
              <div className="p-6 overflow-y-auto space-y-6 text-xs">
                {/* Customer & Delivery Meta */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-100">
                  <div className="flex items-start gap-2.5">
                    <FiUser className="text-[#189D91] mt-0.5 shrink-0" />
                    <div>
                      <p className="text-[10px] font-bold uppercase text-slate-400">Customer</p>
                      <p className="font-bold text-slate-800">{selectedRfq.customerId?.fullName || selectedRfq.customerId?.name || 'Customer'}</p>
                      <p className="text-slate-500">{selectedRfq.customerId?.phone || selectedRfq.customerId?.email}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <FiMapPin className="text-[#189D91] mt-0.5 shrink-0" />
                    <div>
                      <p className="text-[10px] font-bold uppercase text-slate-400">Delivery Location</p>
                      <p className="font-semibold text-slate-800">{formatDeliveryLocation(selectedRfq.deliveryLocation) || '—'}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <FiCalendar className="text-[#189D91] mt-0.5 shrink-0" />
                    <div>
                      <p className="text-[10px] font-bold uppercase text-slate-400">Required By</p>
                      <p className="font-semibold text-slate-800">
                        {selectedRfq.requiredDate ? new Date(selectedRfq.requiredDate).toLocaleDateString('en-IN') : '—'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Line Items */}
                <div>
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-600 mb-2">
                    Requested Line Items ({(selectedRfq.lineItems || []).length})
                  </h3>
                  <div className="border border-slate-200 rounded-xl overflow-hidden">
                    <table className="w-full text-left">
                      <thead className="bg-slate-50 text-[10px] uppercase text-slate-500 font-bold">
                        <tr>
                          <th className="px-3 py-2">Description</th>
                          <th className="px-3 py-2 text-center">Qty</th>
                          <th className="px-3 py-2">Specs</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {(selectedRfq.lineItems || []).map((li, i) => (
                          <tr key={i}>
                            <td className="px-3 py-2.5 font-semibold text-slate-800">{li.productDescription}</td>
                            <td className="px-3 py-2.5 text-center font-bold">{li.quantity} {li.unit}</td>
                            <td className="px-3 py-2.5 text-slate-500">
                              {[li.size, li.finish, li.brandPreference].filter(Boolean).join(' · ') || '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Attachments */}
                {selectedRfq.attachments?.length > 0 && (
                  <div>
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-600 mb-2">Attachments</h3>
                    <div className="flex flex-wrap gap-2">
                      {selectedRfq.attachments.map((att, idx) => (
                        <a
                          key={idx}
                          href={att.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold"
                        >
                          <FiPaperclip size={12} /> {att.filename || `File ${idx + 1}`}
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                {/* Route to Sellers */}
                <div className="border border-slate-200 rounded-xl p-4 space-y-3">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-700">
                    Route to Verified Sellers
                  </h3>
                  <div className="max-h-36 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {sellers.length === 0 ? (
                      <p className="col-span-2 text-slate-400 italic py-2">No approved sellers available.</p>
                    ) : sellers.map((s) => {
                      const sid = String(s._id);
                      const checked = selectedSellerIds.includes(sid);
                      return (
                        <label
                          key={sid}
                          className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer ${
                            checked ? 'border-[#189D91] bg-teal-50/40' : 'border-slate-200'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedSellerIds((prev) =>
                                prev.includes(sid) ? prev.filter((id) => id !== sid) : [...prev, sid]
                              )
                            }
                          />
                          <span className="font-semibold text-slate-800 truncate">{s.shopName || s.fullName}</span>
                        </label>
                      );
                    })}
                  </div>
                  <button
                    onClick={handleRouteToSellers}
                    disabled={routingSubmitting}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#189D91] hover:bg-[#14847a] text-white font-bold disabled:opacity-50"
                  >
                    <FiSend size={13} /> {routingSubmitting ? 'Routing...' : 'Route to Selected Sellers'}
                  </button>
                </div>

                {/* Admin Direct Quote Form */}
                {quoteMode && (
                  <form onSubmit={handleSubmitAdminQuote} className="border border-teal-200 bg-teal-50/30 rounded-xl p-4 space-y-3">
                    <h3 className="text-xs font-black uppercase tracking-wider text-[#189D91]">
                      Submit Direct Admin Quotation
                    </h3>
                    <div className="space-y-2">
                      {quoteLines.map((ql, idx) => (
                        <div key={idx} className="grid grid-cols-12 gap-2 items-center bg-white p-2.5 rounded-lg border border-slate-200">
                          <div className="col-span-6 font-semibold text-slate-800 truncate">
                            {ql.description} ({ql.quantity} {ql.unit})
                          </div>
                          <div className="col-span-3">
                            <input
                              type="number"
                              min="1"
                              step="0.01"
                              placeholder="Unit Rate (₹)"
                              value={ql.unitRate || ''}
                              onChange={(e) => {
                                const val = e.target.value;
                                setQuoteLines((prev) => prev.map((row, i) => (i === idx ? { ...row, unitRate: val } : row)));
                              }}
                              className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                              required
                            />
                          </div>
                          <div className="col-span-3">
                            <select
                              value={ql.taxRate}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                setQuoteLines((prev) => prev.map((row, i) => (i === idx ? { ...row, taxRate: val } : row)));
                              }}
                              className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-xs"
                            >
                              {[0, 5, 12, 18].map((r) => (
                                <option key={r} value={r}>GST {r}%</option>
                              ))}
                            </select>
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="number"
                        min="0"
                        placeholder="Delivery Charges (₹)"
                        value={quoteDelivery}
                        onChange={(e) => setQuoteDelivery(e.target.value)}
                        className="px-3 py-2 border border-slate-300 rounded-lg bg-white text-xs"
                      />
                      <input
                        type="text"
                        placeholder="Notes for customer (optional)"
                        value={quoteNotes}
                        onChange={(e) => setQuoteNotes(e.target.value)}
                        className="px-3 py-2 border border-slate-300 rounded-lg bg-white text-xs"
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="submit"
                        disabled={quoteSubmitting}
                        className="px-4 py-2 rounded-xl bg-[#189D91] hover:bg-[#14847a] text-white font-bold flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <FiCheck size={14} /> {quoteSubmitting ? 'Submitting...' : 'Send Quotation'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setQuoteMode(false)}
                        className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-600 font-bold"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {selectedRfq && !loadingDetail && (
              <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap justify-between gap-3">
                <button
                  onClick={handleRejectRfq}
                  className="px-4 py-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-bold"
                >
                  Reject Request
                </button>
                <div className="flex gap-2">
                  {!quoteMode && (
                    <button
                      onClick={() => setQuoteMode(true)}
                      className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
                    >
                      Create Admin Quote
                    </button>
                  )}
                  <button
                    onClick={() => setSelectedRfq(null)}
                    className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold"
                  >
                    Close
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </PageWrapper>
  );
};

export default QuotationRequestsPage;
