import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Plus, Edit, Trash2, Eye, CheckCircle, Clock, XCircle } from 'lucide-react';
import api from '../../../shared/utils/api';
import { toast } from 'react-hot-toast';
import { showConfirmModal } from '../../../shared/components/GlobalDialogProvider';
import { OFFER_TYPES, slugToLabel } from '../../../shared/constants/offerTypes';
import Pagination, { usePagination } from '../../../shared/components/Pagination';

const OffersListPage = () => {
  const navigate = useNavigate();
  const { typeSlug } = useParams();
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState({
    type: typeSlug ? slugToLabel(typeSlug) : 'all',
    approvalStatus: 'all',
    offerStatus: 'all'
  });
  const [approvingId, setApprovingId] = useState(null);
  const [extendOffer, setExtendOffer] = useState(null); // offer being extended
  const [newEndDate, setNewEndDate] = useState('');
  const [extending, setExtending] = useState(false);

  useEffect(() => {
    fetchOffers();
  }, [filter]);

  const fetchOffers = async () => {
    try {
      setLoading(true);
      const params = {};
      if (filter.type && filter.type !== 'all') params.type = filter.type;
      if (filter.approvalStatus && filter.approvalStatus !== 'all') params.approvalStatus = filter.approvalStatus;
      if (filter.offerStatus && filter.offerStatus !== 'all') params.isActive = filter.offerStatus === 'active';

      const res = await api.get('/offers', { params });
      setOffers(res.data?.data || []);
    } catch (err) {
      toast.error('Failed to load offers');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (id) => {
    try {
      setApprovingId(id);
      await api.patch(`/offers/${id}/approval`, { approvalStatus: 'approved' });
      toast.success('Offer approved');
      fetchOffers();
    } catch (err) {
      toast.error('Failed to approve offer');
    } finally {
      setApprovingId(null);
    }
  };

  const handleReject = async (id) => {
    const reason = prompt('Rejection reason (optional):');
    try {
      setApprovingId(id);
      await api.patch(`/offers/${id}/approval`, {
        approvalStatus: 'rejected',
        rejectionReason: reason || ''
      });
      toast.success('Offer rejected');
      fetchOffers();
    } catch (err) {
      toast.error('Failed to reject offer');
    } finally {
      setApprovingId(null);
    }
  };

  const handleDelete = async (id) => {
    const ok = await showConfirmModal('Are you sure you want to delete this offer?', {
      title: 'Delete Offer',
      confirmText: 'Delete',
      variant: 'danger'
    });
    if (!ok) return;
    try {
      await api.delete(`/offers/${id}`);
      toast.success('Offer deleted successfully');
      fetchOffers();
    } catch (err) {
      toast.error('Failed to delete offer');
    }
  };

  const handleCloseOffer = async (id) => {
    try {
      await api.put(`/offers/${id}`, { isActive: false });
      toast.success('Offer disabled');
      fetchOffers();
    } catch (err) {
      toast.error('Failed to disable offer');
    }
  };

  const handleRestartOffer = async (id) => {
    try {
      await api.put(`/offers/${id}`, { isActive: true });
      toast.success('Offer enabled');
      fetchOffers();
    } catch (err) {
      toast.error('Failed to enable offer');
    }
  };

  const formatDate = (date) => {
    return new Date(date).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  };

  const getCreatorInfo = (offer) => {
    if (offer.creatorType === 'Admin') return 'Admin';
    return offer.createdBy?.shopName || offer.createdBy?.fullName || 'Seller not found';
  };

  const toInputDate = (date) => new Date(date).toISOString().slice(0, 10);

  const openExtend = (offer) => {
    // Default to 7 days past the later of today / current end date
    const base = Math.max(Date.now(), new Date(offer.endDate).getTime());
    setNewEndDate(toInputDate(new Date(base + 7 * 86400000)));
    setExtendOffer(offer);
  };

  const handleExtend = async () => {
    if (!newEndDate) return toast.error('Pick a new end date');
    if (new Date(newEndDate) < new Date(extendOffer.startDate)) {
      return toast.error('End date must be after the start date');
    }
    try {
      setExtending(true);
      await api.put(`/offers/${extendOffer._id}`, { endDate: newEndDate });
      toast.success('Offer end date updated');
      setExtendOffer(null);
      fetchOffers();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update end date');
    } finally {
      setExtending(false);
    }
  };

  // Single label describing what shoppers currently see
  const getLiveState = (offer) => {
    const now = new Date();
    if (offer.approvalStatus !== 'approved') return null;
    if (!offer.isActive) return { label: 'Disabled', cls: 'text-slate-600 bg-slate-100' };
    if (new Date(offer.endDate) < now) return { label: 'Expired', cls: 'text-orange-700 bg-orange-100' };
    if (new Date(offer.startDate) > now) return { label: 'Scheduled', cls: 'text-blue-700 bg-blue-100' };
    return { label: 'Live', cls: 'text-green-700 bg-green-100' };
  };

  const { pageItems: pagedOffers, paginationProps: pagerOffers } = usePagination(offers, 10);
  return (
    <div className="p-6 space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-slate-900">Offers & Deals Management</h1>
          <p className="text-sm text-slate-500 mt-1">Review vendor offers, edit any offer, enable/disable it, or extend its end date</p>
        </div>
        <button
          onClick={() => navigate(`/admin/offers/add${typeSlug ? `?type=${typeSlug}` : ''}`)}
          className="flex items-center gap-2 px-6 py-2 bg-red-800 hover:bg-deep-espresso text-white font-semibold rounded-lg transition"
        >
          <Plus size={20} /> Create Offer
        </button>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-semibold text-slate-600 uppercase mb-2">Type</label>
          <select
            value={filter.type}
            onChange={(e) => setFilter({ ...filter, type: e.target.value })}
            className="w-full px-4 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All Types</option>
            {OFFER_TYPES.map(t => (
              <option key={t.slug} value={t.label}>{t.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 uppercase mb-2">Approval Status</label>
          <select
            value={filter.approvalStatus}
            onChange={(e) => setFilter({ ...filter, approvalStatus: e.target.value })}
            className="w-full px-4 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All Status</option>
            <option value="pending">Pending Approval</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 uppercase mb-2">Offer Status</label>
          <select
            value={filter.offerStatus}
            onChange={(e) => setFilter({ ...filter, offerStatus: e.target.value })}
            className="w-full px-4 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All Status</option>
            <option value="active">Active Offers</option>
            <option value="closed">Disabled Offers</option>
          </select>
        </div>
      </div>

      {/* Offers Table */}
      <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="flex justify-center py-12">
            <div className="w-6 h-6 border-3 border-blue-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : offers.length === 0 ? (
          <div className="text-center py-12 text-slate-500">
            <p className="text-sm">No offers found</p>
          </div>
        ) : (
          <>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="px-6 py-3 text-left font-semibold text-slate-900">Title</th>
                  <th className="px-6 py-3 text-left font-semibold text-slate-900">Type</th>
                  <th className="px-6 py-3 text-left font-semibold text-slate-900">Creator</th>
                  <th className="px-6 py-3 text-left font-semibold text-slate-900">Products</th>
                  <th className="px-6 py-3 text-left font-semibold text-slate-900">Period</th>
                  <th className="px-6 py-3 text-left font-semibold text-slate-900">Status</th>
                  <th className="px-6 py-3 text-center font-semibold text-slate-900">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {pagedOffers.map(offer => (
                  <tr key={offer._id} className="hover:bg-slate-50 transition">
                    <td className="px-6 py-4">
                      <div>
                        <p className="font-semibold text-slate-900">{offer.title}</p>
                        <p className="text-xs text-slate-500 line-clamp-1">{offer.description}</p>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="px-2 py-1 bg-blue-100 text-blue-700 rounded text-xs font-semibold">
                        {offer.type}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-600">
                      <p className="font-semibold text-slate-900">{getCreatorInfo(offer)}</p>
                      <p className="text-xs text-slate-500">{offer.creatorType === 'Admin' ? 'Admin offer' : 'Seller offer'}</p>
                    </td>
                    <td className="px-6 py-4 text-slate-600">
                      {offer.products.slice(0, 2).map(p => (
                        <div key={p._id} className="mb-1">
                          <p className="text-sm text-slate-900 line-clamp-1">{p.name}</p>
                          <p className="text-xs text-slate-500">{p.category?.name || 'No category'}</p>
                        </div>
                      ))}
                      {offer.products.length > 2 && (
                        <p className="text-xs font-semibold">+{offer.products.length - 2} more</p>
                      )}
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-600">
                      {formatDate(offer.startDate)} - {formatDate(offer.endDate)}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-2">
                          {offer.approvalStatus === 'pending' && (
                            <Clock size={14} className="text-yellow-600" />
                          )}
                          {offer.approvalStatus === 'approved' && (
                            <CheckCircle size={14} className="text-green-600" />
                          )}
                          {offer.approvalStatus === 'rejected' && (
                            <XCircle size={14} className="text-red-600" />
                          )}
                          <span className={`text-xs font-semibold ${
                            offer.approvalStatus === 'pending' ? 'text-yellow-700' :
                            offer.approvalStatus === 'approved' ? 'text-green-700' :
                            'text-red-700'
                          }`}>
                            {offer.approvalStatus.charAt(0).toUpperCase() + offer.approvalStatus.slice(1)}
                          </span>
                        </div>
                        {(() => {
                          const st = getLiveState(offer);
                          return st && (
                            <span className={`text-xs font-semibold inline-flex items-center gap-1 w-fit px-2 py-0.5 rounded ${st.cls}`}>
                              {st.label === 'Live' && <Eye size={12} />} {st.label}
                            </span>
                          );
                        })()}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <div className="flex justify-center gap-2">
                        {offer.approvalStatus === 'pending' && (
                          <>
                            <button
                              onClick={() => handleApprove(offer._id)}
                              disabled={approvingId === offer._id}
                              className="px-3 py-1 bg-green-100 hover:bg-green-200 text-green-700 font-semibold text-xs rounded transition disabled:opacity-50"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => handleReject(offer._id)}
                              disabled={approvingId === offer._id}
                              className="px-3 py-1 bg-red-100 hover:bg-red-200 text-red-700 font-semibold text-xs rounded transition disabled:opacity-50"
                            >
                              Reject
                            </button>
                          </>
                        )}
                        <button
                          onClick={() => navigate(`/admin/offers/edit/${offer._id}`)}
                          className="p-2 hover:bg-slate-100 rounded transition text-blue-600"
                          title="Edit"
                        >
                          <Edit size={16} />
                        </button>
                        <button
                          onClick={() => openExtend(offer)}
                          className="px-3 py-1 bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold text-xs rounded transition"
                          title="Change end date"
                        >
                          Extend
                        </button>
                        {offer.isActive ? (
                          <button
                            onClick={() => handleCloseOffer(offer._id)}
                            className="px-3 py-1 bg-red-100 hover:bg-red-200 text-red-700 font-semibold text-xs rounded transition"
                            title="Disable this offer (hides it from shoppers; can be re-enabled)"
                          >
                            Disable
                          </button>
                        ) : (
                          <button
                            onClick={() => handleRestartOffer(offer._id)}
                            className="px-3 py-1 bg-green-100 hover:bg-green-200 text-green-700 font-semibold text-xs rounded transition"
                            title="Enable this offer again"
                          >
                            Enable
                          </button>
                        )}
                        <button
                          onClick={() => handleDelete(offer._id)}
                          className="p-2 hover:bg-red-100 rounded transition text-red-600"
                          title="Delete"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination {...pagerOffers} />
          </>
        )}
      </div>

      {extendOffer && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={() => !extending && setExtendOffer(null)}>
          <div className="bg-white rounded-xl shadow-xl w-full max-w-sm p-5 space-y-4" onClick={(e) => e.stopPropagation()}>
            <div>
              <h3 className="font-bold text-slate-900">Change end date</h3>
              <p className="text-xs text-slate-500 mt-1 line-clamp-1">{extendOffer.title}</p>
              <p className="text-xs text-slate-500">Current: {formatDate(extendOffer.startDate)} – {formatDate(extendOffer.endDate)}</p>
            </div>
            <input
              type="date"
              value={newEndDate}
              onChange={(e) => setNewEndDate(e.target.value)}
              className="w-full px-4 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <div className="flex flex-wrap gap-2">
              {[3, 7, 14, 30].map(d => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setNewEndDate(toInputDate(new Date(Math.max(Date.now(), new Date(extendOffer.endDate).getTime()) + d * 86400000)))}
                  className="px-2.5 py-1 text-xs font-semibold rounded border border-slate-200 hover:bg-slate-50"
                >
                  +{d} days
                </button>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setExtendOffer(null)} disabled={extending} className="px-4 py-2 text-sm font-semibold rounded-lg bg-slate-100 hover:bg-slate-200">Cancel</button>
              <button onClick={handleExtend} disabled={extending} className="px-4 py-2 text-sm font-semibold rounded-lg bg-red-800 hover:bg-deep-espresso text-white disabled:opacity-50">
                {extending ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default OffersListPage;
