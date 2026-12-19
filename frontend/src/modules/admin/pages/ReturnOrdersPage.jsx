import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { FiImage, FiX } from 'react-icons/fi';
import toast from 'react-hot-toast';
import api from '../../../shared/utils/api';
import PageWrapper from '../components/PageWrapper';
import ReturnInspectionModal from '../../seller/components/ReturnInspectionModal';
import ReturnRequestsView from '../../seller/components/ReturnRequestsView';
import ApprovedReturnsView from '../../seller/components/ApprovedReturnsView';
import ReturnInTransitView from '../../seller/components/ReturnInTransitView';
import ReturnedProductsView from '../../seller/components/ReturnedProductsView';
import InspectionView from '../../seller/components/InspectionView';
import ReturnChargesView from '../../seller/components/ReturnChargesView';
import RefundHistoryView from '../../seller/components/RefundHistoryView';
import ReplacementView from '../../seller/components/ReplacementView';
import DisputesView from '../../seller/components/DisputesView';

const isInHouseReturn = (ret) =>
  !ret?.seller || ret?.order?.sellerType === 'Admin' || ret?.product?.sellerType === 'Admin';

const ReturnOrdersPage = ({ mode = 'requests' }) => {
  const [returns, setReturns] = useState([]);
  const [returnSettings, setReturnSettings] = useState({
    chargeMode: 'free',
    b2cCharge: 0,
    b2bCharge: 0,
    freeForDamagedOrWrong: true,
  });
  const [loading, setLoading] = useState(true);
  const [deliveryPartners, setDeliveryPartners] = useState([]);
  const [processingId, setProcessingId] = useState(null);
  const [selectedReturn, setSelectedReturn] = useState(null);
  const [isInspectionModalOpen, setIsInspectionModalOpen] = useState(false);
  const [receiveReturn, setReceiveReturn] = useState(null);

  const [chargeReturn, setChargeReturn] = useState(null);
  const [chargeForm, setChargeForm] = useState({
    shipping: 0,
    inspection: 0,
    restocking: 0,
    other: 0,
    status: 'Pending',
    notes: '',
  });

  const fetchReturns = async () => {
    try {
      setLoading(true);
      const [retRes, settingsRes, deliveryRes] = await Promise.allSettled([
        api.get('/returns'),
        api.get('/settings'),
        api.get('/delivery'),
      ]);
      if (retRes.status === 'fulfilled' && retRes.value?.data?.success) {
        setReturns(Array.isArray(retRes.value.data.data) ? retRes.value.data.data : []);
      }
      if (settingsRes.status === 'fulfilled' && settingsRes.value?.data?.data?.returnSettings) {
        setReturnSettings(settingsRes.value.data.data.returnSettings);
      }
      if (deliveryRes.status === 'fulfilled' && deliveryRes.value?.data?.success) {
        const list = Array.isArray(deliveryRes.value.data.data) ? deliveryRes.value.data.data : [];
        setDeliveryPartners(list.filter((d) => d.approvalStatus === 'Approved'));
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

  const handleUpdateStatus = async (id, status, extra = {}) => {
    setProcessingId(id);
    try {
      const res = await api.put(`/returns/${id}/status`, { status, ...extra });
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

  const handleUpdateReplacement = async (id, payload = {}) => {
    setProcessingId(id);
    try {
      const res = await api.put(`/returns/${id}/replacement`, payload);
      if (res.data.success) {
        toast.success(`Replacement updated (${payload.status || 'Saved'})`);
        fetchReturns();
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update replacement');
    } finally {
      setProcessingId(null);
    }
  };

  const handleRaiseDispute = async (id, payload = {}) => {
    setProcessingId(id);
    try {
      const res = await api.post(`/returns/${id}/dispute`, payload);
      if (res.data.success) {
        toast.success('Dispute raised successfully');
        fetchReturns();
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to raise dispute');
    } finally {
      setProcessingId(null);
    }
  };

  const handleUpdateDispute = async (id, payload = {}) => {
    setProcessingId(id);
    try {
      const res = await api.put(`/returns/${id}/dispute`, payload);
      if (res.data.success) {
        toast.success(`Dispute marked as ${payload.status || 'Updated'}`);
        fetchReturns();
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update dispute');
    } finally {
      setProcessingId(null);
    }
  };

  const handleUpdateCharges = async (id, payload = {}) => {
    setProcessingId(id);
    try {
      const res = await api.put(`/returns/${id}/charges`, payload);
      if (res.data.success) {
        toast.success(`Charge marked as ${payload.status || 'Updated'}`);
        fetchReturns();
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update charges');
    } finally {
      setProcessingId(null);
    }
  };

  const handleAutoAssign = async (id) => {
    try {
      toast.loading('Assigning delivery boy...', { id: 'auto-assign' });
      const res = await api.post(`/returns/${id}/auto-assign`);
      if (res.data.success) {
        toast.success('Auto-assignment triggered successfully', { id: 'auto-assign' });
        fetchReturns();
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to trigger auto assignment', {
        id: 'auto-assign',
      });
    }
  };

  const handleAssignPartner = async (id, payload = {}) => {
    setProcessingId(id);
    try {
      const res = await api.put(`/returns/${id}/assign-delivery`, payload);
      if (res.data.success) {
        toast.success('Delivery partner assigned to return');
        fetchReturns();
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to assign partner');
    } finally {
      setProcessingId(null);
    }
  };

  const handleOpenReceiveModal = (ret) => {
    setReceiveReturn(ret);
    setIsInspectionModalOpen(true);
  };

  const handleConfirmReceived = async ({ comment, images }) => {
    if (!receiveReturn) return;
    setProcessingId(receiveReturn._id);
    try {
      const payload = {
        status: 'Completed',
        inspectionResult: 'Passed',
        comment: comment || 'Return accepted and inspected by admin',
        dropoffProofImages: images || [],
      };
      const res = await api.put(`/returns/${receiveReturn._id}/status`, payload);
      if (res.data.success) {
        toast.success('Return accepted! Product restocked and refund processed.');
        setIsInspectionModalOpen(false);
        setReceiveReturn(null);
        fetchReturns();
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to complete return');
    } finally {
      setProcessingId(null);
    }
  };

  const openChargeModal = (ret) => {
    const ch = ret.charges || {};
    setChargeReturn(ret);
    setChargeForm({
      shipping: Number(ch.shipping ?? ret.returnDeliveryCharge ?? 0),
      inspection: Number(ch.inspection || 0),
      restocking: Number(ch.restocking || 0),
      other: Number(ch.other || 0),
      status: ch.status || 'Pending',
      notes: ch.notes || '',
    });
  };

  const handleSaveCharges = async (e) => {
    e.preventDefault();
    if (!chargeReturn) return;
    setProcessingId(chargeReturn._id);
    try {
      const res = await api.put(`/returns/${chargeReturn._id}/charges`, chargeForm);
      if (res.data.success) {
        toast.success('Return charges updated');
        setChargeReturn(null);
        fetchReturns();
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update charges');
    } finally {
      setProcessingId(null);
    }
  };

  const handleSaveChargeSettings = async (nextReturnSettings) => {
    try {
      const res = await api.put('/settings', { returnSettings: nextReturnSettings });
      if (res.data?.success) {
        setReturnSettings(res.data?.data?.returnSettings || nextReturnSettings);
        toast.success('Super Admin return charge settings saved');
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to save charge settings');
    }
  };

  return (
    <PageWrapper>
      <div className="p-4 md:p-6 w-full font-sans">
        {mode === 'requests' && (
          <ReturnRequestsView
            returns={returns}
            loading={loading}
            processingId={processingId}
            onUpdateStatus={handleUpdateStatus}
            onView={setSelectedReturn}
          />
        )}

        {mode === 'approved' && (
          <ApprovedReturnsView
            returns={returns}
            deliveryPartners={deliveryPartners}
            loading={loading}
            processingId={processingId}
            onView={setSelectedReturn}
            onUpdateStatus={handleUpdateStatus}
            onOpenReceiveModal={handleOpenReceiveModal}
            onAssignPartner={handleAssignPartner}
            onAutoAssign={handleAutoAssign}
          />
        )}

        {mode === 'in-transit' && (
          <ReturnInTransitView
            returns={returns}
            deliveryPartners={deliveryPartners}
            loading={loading}
            processingId={processingId}
            onView={setSelectedReturn}
            onOpenReceiveModal={handleOpenReceiveModal}
            onAssignPartner={handleAssignPartner}
            onAutoAssign={handleAutoAssign}
          />
        )}

        {mode === 'returned' && (
          <ReturnedProductsView
            returns={returns}
            loading={loading}
            processingId={processingId}
            onView={setSelectedReturn}
            onUpdateStatus={handleUpdateStatus}
            onOpenReceiveModal={handleOpenReceiveModal}
          />
        )}

        {mode === 'inspection' && (
          <InspectionView
            returns={returns}
            loading={loading}
            processingId={processingId}
            onView={setSelectedReturn}
            onUpdateStatus={handleUpdateStatus}
          />
        )}

        {mode === 'charges' && (
          <ReturnChargesView
            returns={returns}
            returnSettings={returnSettings}
            isAdmin
            loading={loading}
            processingId={processingId}
            onView={setSelectedReturn}
            onUpdateCharges={handleUpdateCharges}
            onSaveChargeSettings={handleSaveChargeSettings}
            onEditReturnCharges={openChargeModal}
          />
        )}

        {mode === 'refund-history' && (
          <RefundHistoryView
            returns={returns}
            loading={loading}
            onView={setSelectedReturn}
          />
        )}

        {mode === 'replacement' && (
          <ReplacementView
            returns={returns}
            loading={loading}
            processingId={processingId}
            onView={setSelectedReturn}
            onUpdateReplacement={handleUpdateReplacement}
          />
        )}

        {mode === 'disputes' && (
          <DisputesView
            returns={returns}
            loading={loading}
            processingId={processingId}
            onView={setSelectedReturn}
            onRaiseDispute={handleRaiseDispute}
            onUpdateDispute={handleUpdateDispute}
          />
        )}
      </div>

      <ReturnInspectionModal
        isOpen={isInspectionModalOpen}
        onClose={() => {
          setIsInspectionModalOpen(false);
          setReceiveReturn(null);
        }}
        returnItem={receiveReturn}
        onConfirm={handleConfirmReceived}
        isSubmitting={processingId === receiveReturn?._id}
      />

      {/* Admin Details Modal */}
      {selectedReturn && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto"
          >
            <div className="sticky top-0 bg-white px-6 py-4 border-b border-gray-100 flex justify-between items-center z-10">
              <div className="flex items-center gap-3">
                <div>
                  <h2 className="text-xl font-black text-gray-900">Return Details</h2>
                  <p className="text-xs text-gray-500">
                    {selectedReturn.returnNumber || `RET-${String(selectedReturn._id).slice(-4).toUpperCase()}`}
                  </p>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider border ${
                    selectedReturn.status === 'Approved'
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                      : selectedReturn.status === 'Under Inspection'
                      ? 'bg-amber-100 text-amber-800 border-amber-200'
                      : selectedReturn.status === 'Rejected'
                      ? 'bg-rose-100 text-rose-800 border-rose-200'
                      : selectedReturn.status === 'Completed'
                      ? 'bg-teal-100 text-teal-800 border-teal-200'
                      : selectedReturn.status === 'Received'
                      ? 'bg-indigo-100 text-indigo-800 border-indigo-200'
                      : 'bg-yellow-100 text-yellow-800 border-yellow-200'
                  }`}
                >
                  {selectedReturn.status}
                </span>
              </div>
              <button
                onClick={() => setSelectedReturn(null)}
                className="p-2 hover:bg-gray-100 rounded-full transition-colors"
              >
                <FiX size={20} className="text-gray-500" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* Product & Order at the top with highlighted status */}
              <div className="bg-blue-50/70 p-4 rounded-xl border border-blue-200/80 flex items-start justify-between gap-4">
                <div className="flex items-start gap-4 min-w-0">
                  <img
                    src={selectedReturn.product?.images?.[0]}
                    alt=""
                    className="w-16 h-16 rounded-lg object-cover bg-white shadow-sm shrink-0"
                  />
                  <div className="min-w-0">
                    <h3 className="text-xs font-bold text-blue-500 uppercase tracking-wider mb-1">
                      Product &amp; Order
                    </h3>
                    <p className="font-bold text-blue-950 text-base truncate">
                      {selectedReturn.product?.name}
                    </p>
                    <p className="text-sm text-blue-800/80 mt-0.5 font-mono">
                      Order ID:{' '}
                      {selectedReturn.order?.orderNumber ||
                        (() => {
                          const raw = selectedReturn.order?._id
                            ? String(selectedReturn.order._id)
                            : String(selectedReturn.order || '');
                          return raw ? `#${raw.slice(-8).toUpperCase()}` : 'N/A';
                        })()}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-gray-600">Status:</span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-black uppercase tracking-wider border ${
                          selectedReturn.status === 'Approved'
                            ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                            : selectedReturn.status === 'Under Inspection'
                            ? 'bg-amber-100 text-amber-800 border-amber-200'
                            : selectedReturn.status === 'Rejected'
                            ? 'bg-rose-100 text-rose-800 border-rose-200'
                            : selectedReturn.status === 'Completed'
                            ? 'bg-teal-100 text-teal-800 border-teal-200'
                            : selectedReturn.status === 'Received'
                            ? 'bg-indigo-100 text-indigo-800 border-indigo-200'
                            : 'bg-yellow-100 text-yellow-800 border-yellow-200'
                        }`}
                      >
                        {selectedReturn.status}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Customer, Seller, Delivery Boy & Inspection Person after Product */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-gray-50 p-4 rounded-xl border border-gray-100">
                  <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">
                    Customer Info
                  </h3>
                  <p className="font-bold text-gray-900">{selectedReturn.user?.fullName || 'N/A'}</p>
                  <p className="text-sm text-gray-500 break-all">{selectedReturn.user?.email || 'N/A'}</p>
                  <p className="text-sm text-gray-500">
                    {selectedReturn.user?.phone || selectedReturn.user?.mobileNumber || 'N/A'}
                  </p>
                </div>

                <div className="bg-gray-50 p-4 rounded-xl border border-gray-100">
                  <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">
                    Seller Info
                  </h3>
                  {isInHouseReturn(selectedReturn) ? (
                    <>
                      <p className="font-bold text-teal-700">In House</p>
                      <p className="text-sm text-gray-500">Riddha Interior Mart (Admin Fulfilled)</p>
                    </>
                  ) : (
                    <>
                      <p className="font-bold text-gray-900">
                        {selectedReturn.seller?.shopName || selectedReturn.seller?.fullName || 'In House'}
                      </p>
                      <p className="text-sm text-gray-500 break-all">{selectedReturn.seller?.email || 'N/A'}</p>
                      <p className="text-sm text-gray-500">{selectedReturn.seller?.phone || 'N/A'}</p>
                    </>
                  )}
                </div>

                <div className="bg-gray-50 p-4 rounded-xl border border-gray-100">
                  <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">
                    Delivery Boy
                  </h3>
                  {selectedReturn.deliveryBoy ? (
                    <>
                      <p className="font-bold text-gray-900">{selectedReturn.deliveryBoy.fullName}</p>
                      <p className="text-sm text-gray-500">
                        {selectedReturn.deliveryBoy.phone || 'N/A'}
                      </p>
                      <p className="text-sm mt-1 capitalize text-blue-600 font-semibold">
                        {selectedReturn.deliveryStatus}
                      </p>
                    </>
                  ) : (
                    <p className="font-bold text-gray-500 italic">Not Assigned</p>
                  )}
                </div>

                <div className="bg-gray-50 p-4 rounded-xl border border-gray-100">
                  <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">
                    Inspection Person
                  </h3>
                  {selectedReturn.inspection?.assignedTo ? (
                    <>
                      <p className="font-bold text-gray-900">{selectedReturn.inspection.assignedTo}</p>
                      {selectedReturn.inspectionCaseNumber && (
                        <p className="text-xs text-gray-500 font-mono mt-0.5">
                          {selectedReturn.inspectionCaseNumber}
                        </p>
                      )}
                      <p className="text-sm mt-1 text-amber-700 font-semibold">
                        {selectedReturn.inspection?.status || 'Pending'}
                      </p>
                      {(selectedReturn.inspection?.mode || selectedReturn.inspection?.scheduledDate) && (
                        <p className="text-xs text-gray-600 mt-1">
                          {selectedReturn.inspection?.mode || 'Inspection'}
                          {selectedReturn.inspection?.scheduledDate ? ` • ${selectedReturn.inspection.scheduledDate}` : ''}
                          {selectedReturn.inspection?.scheduledTime ? ` ${selectedReturn.inspection.scheduledTime}` : ''}
                        </p>
                      )}
                    </>
                  ) : (
                    <>
                      <p className="font-bold text-gray-500 italic">Not Assigned</p>
                      {(selectedReturn.inspection?.mode || selectedReturn.inspection?.scheduledDate) && (
                        <p className="text-xs text-gray-600 mt-1">
                          {selectedReturn.inspection?.mode || 'Inspection'}
                          {selectedReturn.inspection?.scheduledDate ? ` • ${selectedReturn.inspection.scheduledDate}` : ''}
                          {selectedReturn.inspection?.scheduledTime ? ` ${selectedReturn.inspection.scheduledTime}` : ''}
                        </p>
                      )}
                    </>
                  )}
                </div>
              </div>

              <div className="bg-gray-50 p-4 rounded-xl border border-gray-100">
                <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">
                  Return Reason &amp; Description
                </h3>
                <p className="font-bold text-gray-900 text-lg mb-2">{selectedReturn.reason}</p>
                <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-wrap">
                  {selectedReturn.description || 'No additional description provided.'}
                </p>
              </div>

              {selectedReturn.images && selectedReturn.images.length > 0 && (
                <div>
                  <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                    <FiImage /> Return Images ({selectedReturn.images.length})
                  </h3>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {selectedReturn.images.map((img, i) => (
                      <a
                        key={i}
                        href={img}
                        target="_blank"
                        rel="noreferrer"
                        className="block relative aspect-square rounded-xl overflow-hidden border border-gray-200 hover:border-blue-400 transition-colors group"
                      >
                        <img src={img} alt="Return proof" className="w-full h-full object-cover" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 flex flex-wrap justify-end gap-3 rounded-b-2xl">
              <button
                onClick={() => setSelectedReturn(null)}
                className="px-4 py-2 bg-white border border-gray-200 text-gray-700 text-sm font-bold rounded-xl hover:bg-gray-50 transition-colors"
              >
                Close
              </button>
              <button
                onClick={() => {
                  const ret = selectedReturn;
                  setSelectedReturn(null);
                  openChargeModal(ret);
                }}
                className="px-4 py-2 bg-amber-50 border border-amber-200 text-amber-800 text-sm font-bold rounded-xl hover:bg-amber-100 transition-colors"
              >
                Manage Charges
              </button>
              {selectedReturn.status === 'Pending' && (
                <button
                  onClick={() => {
                    handleUpdateStatus(selectedReturn._id, 'Approved');
                    setSelectedReturn(null);
                  }}
                  className="px-6 py-2 bg-emerald-600 text-white text-sm font-bold rounded-xl hover:bg-emerald-700 transition-colors"
                >
                  Approve Return
                </button>
              )}
              {selectedReturn.status === 'Approved' && !selectedReturn.deliveryBoy && (
                <button
                  onClick={() => {
                    handleAutoAssign(selectedReturn._id);
                    setSelectedReturn(null);
                  }}
                  className="px-6 py-2 bg-indigo-600 text-white text-sm font-bold rounded-xl hover:bg-indigo-700 transition-colors"
                >
                  Auto Assign Delivery
                </button>
              )}
            </div>
          </motion.div>
        </div>
      )}

      {/* Manage Return Charges Modal */}
      {chargeReturn && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden border border-gray-100">
            <div className="px-6 py-4 bg-gray-50 border-b border-gray-100 flex justify-between items-center">
              <div>
                <h2 className="text-base font-black text-gray-900">Manage Return Charges</h2>
                <p className="text-xs text-gray-500">
                  {chargeReturn.returnNumber ||
                    `RET-${String(chargeReturn._id).slice(-4).toUpperCase()}`}{' '}
                  &bull; {chargeReturn.product?.name}
                </p>
              </div>
              <button
                onClick={() => setChargeReturn(null)}
                className="p-2 hover:bg-gray-200/60 rounded-full"
              >
                <FiX size={18} className="text-gray-500" />
              </button>
            </div>
            <form onSubmit={handleSaveCharges} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-600 mb-1">Shipping Charge (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={chargeForm.shipping}
                    onChange={(e) => setChargeForm({ ...chargeForm, shipping: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-blue-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-600 mb-1">Inspection Charge (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={chargeForm.inspection}
                    onChange={(e) => setChargeForm({ ...chargeForm, inspection: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-blue-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-600 mb-1">Restocking Charge (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={chargeForm.restocking}
                    onChange={(e) => setChargeForm({ ...chargeForm, restocking: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-blue-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-600 mb-1">Other Charge (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={chargeForm.other}
                    onChange={(e) => setChargeForm({ ...chargeForm, other: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-blue-500 outline-none"
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between">
                <span className="font-bold text-amber-900">Total Return Charge</span>
                <span className="text-base font-black text-amber-900">
                  ₹
                  {(
                    (Number(chargeForm.shipping) || 0) +
                    (Number(chargeForm.inspection) || 0) +
                    (Number(chargeForm.restocking) || 0) +
                    (Number(chargeForm.other) || 0)
                  ).toLocaleString('en-IN')}
                </span>
              </div>

              <div>
                <label className="block font-bold text-gray-600 mb-1">Charge Status</label>
                <select
                  value={chargeForm.status}
                  onChange={(e) => setChargeForm({ ...chargeForm, status: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white outline-none focus:border-blue-500"
                >
                  <option value="Pending">Pending</option>
                  <option value="Collected">Collected</option>
                  <option value="Waived">Waived</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-gray-600 mb-1">Admin Notes (Optional)</label>
                <textarea
                  rows={2}
                  value={chargeForm.notes}
                  onChange={(e) => setChargeForm({ ...chargeForm, notes: e.target.value })}
                  placeholder="Reason for charges or waiver..."
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-blue-500 outline-none resize-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setChargeReturn(null)}
                  className="px-4 py-2 rounded-xl border border-gray-200 text-gray-700 font-bold hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={processingId === chargeReturn._id}
                  className="px-5 py-2 rounded-xl bg-gray-900 hover:bg-black text-white font-bold disabled:opacity-50"
                >
                  Save Charges
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </PageWrapper>
  );
};

export default ReturnOrdersPage;
