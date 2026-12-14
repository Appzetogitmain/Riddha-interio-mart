import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiPackage, FiCheckCircle, FiClock, FiAlertCircle, FiSearch,
  FiFilter, FiDollarSign, FiUser, FiExternalLink, FiEdit3, FiCheck, FiX
} from 'react-icons/fi';
import { LuSparkles } from 'react-icons/lu';
import api from '../../../shared/utils/api';
import toast from 'react-hot-toast';
import Pagination, { usePagination } from '../../../shared/components/Pagination';

const BOQSourcingRequestsPage = () => {
  const [loading, setLoading] = useState(true);
  const [requests, setRequests] = useState([]);
  const [filterStatus, setFilterStatus] = useState('all'); // 'all' | 'pending' | 'in-review' | 'sourced'
  const [searchTerm, setSearchTerm] = useState('');

  // Sourcing Modal State
  const [selectedReq, setSelectedReq] = useState(null);
  const [modalStatus, setModalStatus] = useState('sourced');
  const [modalPrice, setModalPrice] = useState('');
  const [modalNotes, setModalNotes] = useState('');
  const [updating, setUpdating] = useState(false);

  const [activeSellers, setActiveSellers] = useState([]);
  const [selectedSellersForRoute, setSelectedSellersForRoute] = useState([]);

  useEffect(() => {
    fetchSourcingRequests();
    fetchActiveSellers();
  }, []);

  const fetchActiveSellers = async () => {
    try {
      const res = await api.get('/auth/admin/sellers/active');
      if (res.data?.success) {
        setActiveSellers(res.data.data);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchSourcingRequests = async () => {
    setLoading(true);
    try {
      const res = await api.get('/boqs/admin/sourcing-requests');
      if (res.data?.success && res.data?.data?.requests) {
        setRequests(res.data.data.requests);
      }
    } catch (e) {
      toast.error('Failed to fetch sourcing requests.');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenModal = (req) => {
    setSelectedReq(req);
    setModalStatus(req.sourcingStatus === 'pending' ? 'in-review' : req.sourcingStatus);
    setModalPrice(req.item.unitCost || '');
    setModalNotes(req.item.sourcingNotes || '');
    setSelectedSellersForRoute([]);
  };

  const handleRouteToSellers = async () => {
    if (selectedSellersForRoute.length === 0) return toast.error('Select at least one seller.');
    setUpdating(true);
    try {
      const res = await api.post(`/boqs/admin/sourcing-requests/${selectedReq.boqId}/items/${selectedReq.item._id}/route`, {
        sellerIds: selectedSellersForRoute
      });
      if (res.data?.success) {
        toast.success('Routed successfully');
        fetchSourcingRequests();
        setSelectedReq(null);
      }
    } catch (e) {
      toast.error('Failed to route');
    } finally {
      setUpdating(false);
    }
  };

  const handleAcceptSellerQuote = async (assignment) => {
    setUpdating(true);
    try {
      const res = await api.put(`/boqs/admin/sourcing-requests/${selectedReq.boqId}/items/${selectedReq.item._id}`, {
        acceptedSellerId: assignment.sellerId._id || assignment.sellerId
      });
      if (res.data?.success) {
        toast.success('Quote accepted!');
        fetchSourcingRequests();
        setSelectedReq(null);
      }
    } catch (e) {
      toast.error('Failed to accept quote');
    } finally {
      setUpdating(false);
    }
  };

  const handleUpdateSourcing = async (e) => {
    e.preventDefault();
    if (!selectedReq) return;

    setUpdating(true);
    try {
      const res = await api.put(`/boqs/admin/sourcing-requests/${selectedReq.boqId}/items/${selectedReq.item._id}`, {
        sourcingStatus: modalStatus,
        unitCost: Number(modalPrice) || selectedReq.item.unitCost,
        notes: modalNotes
      });

      if (res.data?.success) {
        toast.success(`Sourcing status updated to ${modalStatus.toUpperCase()}`);
        setSelectedReq(null);
        fetchSourcingRequests();
      }
    } catch (e) {
      toast.error('Failed to update sourcing request.');
    } finally {
      setUpdating(false);
    }
  };

  const filteredRequests = requests.filter(r => {
    const matchesFilter = filterStatus === 'all' || r.sourcingStatus === filterStatus;
    const matchesSearch = !searchTerm ||
      r.item.itemName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.boqName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (r.client?.email || '').toLowerCase().includes(searchTerm.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  const pendingCount = requests.filter(r => r.sourcingStatus === 'pending').length;
  const inReviewCount = requests.filter(r => r.sourcingStatus === 'in-review').length;
  const sourcedCount = requests.filter(r => r.sourcingStatus === 'sourced').length;

  const { pageItems: pagedFilteredRequests, paginationProps: pagerFilteredRequests } = usePagination(filteredRequests, 10);
  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8 bg-slate-50 min-h-screen">

      {/* Header Banner */}
      <div className="bg-gradient-to-r from-[#1E293B] via-[#163845] to-[#106b63] rounded-3xl p-6 text-white shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center space-x-2 bg-[#189D91]/25 border border-[#189D91]/40 px-3 py-1 rounded-full text-xs font-semibold text-[#E6F6F5] mb-2">
            <LuSparkles className="text-[#5eead4]" />
            <span>Procurement Control Center</span>
          </div>
          <h1 className="text-xl md:text-2xl font-bold !text-white">BOQ Unlisted Sourcing Requests</h1>
          <p className="text-xs text-slate-200 mt-1">Review unlisted interior items requested by clients & designers, quote vendor prices, and link catalog products.</p>
        </div>

        <button
          onClick={fetchSourcingRequests}
          className="px-4 py-2 bg-[#189D91] hover:bg-[#14847a] text-white font-bold text-xs rounded-xl shadow-md shrink-0 transition-colors"
        >
          Refresh Requests
        </button>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-1">
          <span className="text-xs text-slate-500 font-semibold uppercase">Total Requests</span>
          <div className="text-2xl font-bold text-slate-900">{requests.length}</div>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-1">
          <span className="text-xs text-amber-600 font-semibold uppercase">Pending Review</span>
          <div className="text-2xl font-bold text-amber-600">{pendingCount}</div>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-1">
          <span className="text-xs text-blue-600 font-semibold uppercase">In Procurement</span>
          <div className="text-2xl font-bold text-blue-600">{inReviewCount}</div>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-1">
          <span className="text-xs text-emerald-600 font-semibold uppercase">Sourced & Linked</span>
          <div className="text-2xl font-bold text-emerald-600">{sourcedCount}</div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 text-xs">
        <div className="flex bg-slate-100 p-1 rounded-xl font-semibold gap-1">
          {[
            { id: 'all', label: `All (${requests.length})` },
            { id: 'pending', label: `Pending (${pendingCount})` },
            { id: 'in-review', label: `In Review (${inReviewCount})` },
            { id: 'sourced', label: `Sourced (${sourcedCount})` }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setFilterStatus(tab.id)}
              className={`px-3 py-1.5 rounded-lg transition-all ${filterStatus === tab.id ? 'bg-white text-slate-900 shadow-sm font-bold' : 'text-slate-500'}`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative">
          <FiSearch className="absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search items, BOQ name, client..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9 pr-4 py-2 border border-slate-200 rounded-xl text-xs w-full sm:w-64 focus:outline-none"
          />
        </div>
      </div>

      {/* Requests Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-slate-500 text-xs">Loading sourcing requests...</div>
        ) : filteredRequests.length === 0 ? (
          <div className="py-16 text-center text-slate-400 text-xs">No sourcing requests match your filters.</div>
        ) : (
          <>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left text-slate-700">
              <thead className="bg-slate-50 text-slate-900 uppercase font-bold text-[11px]">
                <tr>
                  <th className="px-4 py-3">Client</th>
                  <th className="px-4 py-3">BOQ & Item Specs</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3 text-right">Quantity</th>
                  <th className="px-4 py-3 text-right">Est Unit Price</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-4 py-3 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pagedFilteredRequests.map((req, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/60 transition-colors">
                    <td className="px-4 py-3.5 space-y-0.5">
                      <div className="font-bold text-slate-900">{req.client?.fullName || req.client?.name || 'Client'}</div>
                      <div className="text-[10px] text-slate-400">{req.client?.email}</div>
                    </td>
                    <td className="px-4 py-3.5 space-y-0.5">
                      <div className="font-bold text-[#106b63] text-xs">{req.item.itemName}</div>
                      <div className="text-[10px] text-slate-500">BOQ: {req.boqName}</div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                        {req.item.category}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right font-bold text-slate-900">
                      {req.item.quantity} {req.item.unit}
                    </td>
                    <td className="px-4 py-3.5 text-right font-semibold text-slate-800">
                      Rs. {(req.item.unitCost || 0).toLocaleString()}
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                        req.sourcingStatus === 'sourced' ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' :
                        req.sourcingStatus === 'in-review' ? 'bg-blue-100 text-blue-800 border border-blue-200' :
                        'bg-amber-100 text-amber-800 border border-amber-200'
                      }`}>
                        {req.sourcingStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <button
                        onClick={() => handleOpenModal(req)}
                        className="px-3 py-1.5 bg-[#189D91] hover:bg-[#14847a] text-white font-bold text-[11px] rounded-lg shadow-sm transition-colors"
                      >
                        Process Sourcing
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination {...pagerFilteredRequests} />
          </>
        )}
      </div>

      {/* Sourcing Modal */}
      <AnimatePresence>
        {selectedReq && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4 text-xs">
              <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                <h3 className="font-bold text-slate-900 text-base">Process Sourcing Request</h3>
                <button onClick={() => setSelectedReq(null)} className="p-1 text-slate-400 hover:text-slate-700">
                  <FiX className="text-lg" />
                </button>
              </div>

              <div className="bg-slate-50 p-3 rounded-xl space-y-1">
                <div className="font-bold text-slate-900">{selectedReq.item.itemName}</div>
                <div className="text-slate-500">Client: {selectedReq.client?.email}</div>
                <div className="text-slate-500">Qty: {selectedReq.item.quantity} {selectedReq.item.unit}</div>
              </div>

              {/* AUTOMATED SELLER ROUTING */}
              <div className="border border-slate-200 rounded-xl p-4 space-y-3">
                <h4 className="font-bold text-slate-800 border-b border-slate-100 pb-2">Seller Quotations</h4>
                
                {selectedReq.item.routedTo && selectedReq.item.routedTo.length > 0 ? (
                  <div className="space-y-2">
                    {selectedReq.item.routedTo.map((a, i) => (
                      <div key={i} className="flex justify-between items-center bg-white p-2 border border-slate-100 rounded-lg">
                        <div>
                          <p className="font-bold text-slate-800">{a.sellerId?.shopName || 'Seller'}</p>
                          <p className="text-[10px] text-slate-500 capitalize">Status: {a.status}</p>
                        </div>
                        {a.status === 'quoted' ? (
                          <div className="flex items-center gap-2">
                            <span className="text-emerald-700 font-bold">Rs. {a.unitPrice}</span>
                            <button onClick={() => handleAcceptSellerQuote(a)} className="px-2 py-1 bg-emerald-100 text-emerald-700 rounded text-[10px] font-bold hover:bg-emerald-200">Accept</button>
                          </div>
                        ) : a.status === 'accepted' ? (
                          <span className="text-emerald-700 font-bold px-2 py-1 bg-emerald-50 rounded text-[10px]">Accepted (Rs. {a.unitPrice})</span>
                        ) : (
                          <span className="text-slate-400 text-[10px] font-semibold">{a.status}</span>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-400">Not routed to any sellers yet.</p>
                )}

                {/* Assign to new sellers */}
                <div className="pt-2 border-t border-slate-100 space-y-2">
                  <p className="text-[10px] font-bold text-slate-500 uppercase">Route to New Sellers</p>
                  <div className="max-h-24 overflow-y-auto space-y-1 custom-scrollbar">
                    {activeSellers.filter(s => !(selectedReq.item.routedTo || []).some(r => r.sellerId._id === s._id)).map(s => (
                      <label key={s._id} className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                        <input type="checkbox" className="rounded border-slate-300"
                          checked={selectedSellersForRoute.includes(s._id)}
                          onChange={(e) => {
                            if (e.target.checked) setSelectedSellersForRoute([...selectedSellersForRoute, s._id]);
                            else setSelectedSellersForRoute(selectedSellersForRoute.filter(id => id !== s._id));
                          }}
                        />
                        {s.shopName}
                      </label>
                    ))}
                  </div>
                  {selectedSellersForRoute.length > 0 && (
                    <button onClick={handleRouteToSellers} className="w-full py-1.5 bg-[#189D91] hover:bg-[#14847a] text-white rounded-lg text-[10px] font-bold transition-colors">
                      Route to {selectedSellersForRoute.length} Sellers
                    </button>
                  )}
                </div>
              </div>

              {/* MANUAL SOURCING ENTRY */}
              <div className="border border-slate-200 rounded-xl p-4">
                <h4 className="font-bold text-slate-800 border-b border-slate-100 pb-2 mb-3">Manual Override</h4>
                <form onSubmit={handleUpdateSourcing} className="space-y-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1 text-[10px] uppercase">Status</label>
                    <select
                      value={modalStatus}
                      onChange={(e) => setModalStatus(e.target.value)}
                      className="w-full px-3 py-1.5 border border-slate-200 rounded-xl font-semibold"
                    >
                      <option value="pending">Pending</option>
                      <option value="in-review">In Review / Procuring</option>
                      <option value="sourced">Sourced & Confirmed</option>
                      <option value="unavailable">Unavailable</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1 text-[10px] uppercase">Quoted Unit Price (Rs.)</label>
                    <input
                      type="number"
                      value={modalPrice}
                      onChange={(e) => setModalPrice(e.target.value)}
                      className="w-full px-3 py-1.5 border border-slate-200 rounded-xl font-bold"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1 text-[10px] uppercase">Procurement Notes</label>
                    <textarea
                      rows="1"
                      placeholder="Enter vendor details..."
                      value={modalNotes}
                      onChange={(e) => setModalNotes(e.target.value)}
                      className="w-full px-3 py-1.5 border border-slate-200 rounded-xl"
                    ></textarea>
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      type="submit"
                      disabled={updating}
                      className="px-4 py-1.5 bg-[#189D91] hover:bg-[#14847a] text-white font-bold rounded-lg shadow-sm text-xs transition-colors"
                    >
                      {updating ? 'Saving...' : 'Save Manual Override'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
};

export default BOQSourcingRequestsPage;
