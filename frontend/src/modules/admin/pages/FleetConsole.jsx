import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import PageWrapper from '../components/PageWrapper';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'react-hot-toast';
import {
  LuTruck, LuUser, LuMail, LuPhone, LuCheck, LuX, LuTrash2,
  LuSearch, LuFileText, LuShieldCheck, LuBriefcase,
  LuCircleCheck, LuCircleAlert, LuImage, LuEye, LuPlus
} from 'react-icons/lu';
import { FiMoreVertical } from 'react-icons/fi';
import api from '../../../shared/utils/api';
import Pagination, { usePagination } from '../../../shared/components/Pagination';

// ─── Tab Configuration ────────────────────────────────────────────────────────
const TABS = [
  { id: 'All',     label: 'All Partners',          filter: null },
  { id: 'Pending', label: 'Pending Verification',  filter: 'Pending' },
  { id: 'Active',  label: 'Active Fleet',           filter: 'Approved' },
  { id: 'Suspended', label: 'Suspended',            filter: 'Suspended' },
  { id: 'Rejected', label: 'Rejected',              filter: 'Rejected' },
];

// ─── Document Label Map ───────────────────────────────────────────────────────
const DOC_LABELS = {
  rc:          'RC Book (Vehicle Registration)',
  dl:          'Driving License',
  aadhar:      'Aadhar Card',
  bankDetails: 'Bank Account Proof',
  insurance:   'Vehicle Insurance',
  pollution:   'Pollution Certificate',
};

// ─── Filters (same look and behaviour as the Order list filters) ──────────────
const EMPTY_FILTERS = { status: '', vehicle: '', documents: '', fromDate: '', toDate: '', minDeliveries: '', maxDeliveries: '' };

const matchesFilters = (p, f) => {
  if (f.status && p.status !== f.status) return false;
  if (f.vehicle && p.vehicleType !== f.vehicle) return false;
  if (f.documents) {
    const uploaded = Object.values(p.documents || {}).some(v => v && String(v).trim());
    if (uploaded !== (f.documents === 'uploaded')) return false;
  }
  const joined = new Date(p.createdAt);
  if (f.fromDate && joined < new Date(`${f.fromDate}T00:00:00`)) return false;
  if (f.toDate && joined > new Date(`${f.toDate}T23:59:59.999`)) return false;
  const delivered = p.totalDeliveries ?? 0;
  if (f.minDeliveries !== '' && delivered < Number(f.minDeliveries)) return false;
  if (f.maxDeliveries !== '' && delivered > Number(f.maxDeliveries)) return false;
  return true;
};

const filterChips = (f) => [
  f.status && { key: 'status', label: `Live Status: ${f.status}` },
  f.vehicle && { key: 'vehicle', label: `Vehicle: ${f.vehicle}` },
  f.documents && { key: 'documents', label: `Documents: ${f.documents === 'uploaded' ? 'Uploaded' : 'Missing'}` },
  f.fromDate && { key: 'fromDate', label: `From: ${f.fromDate}` },
  f.toDate && { key: 'toDate', label: `To: ${f.toDate}` },
  f.minDeliveries !== '' && { key: 'minDeliveries', label: `Min deliveries: ${f.minDeliveries}` },
  f.maxDeliveries !== '' && { key: 'maxDeliveries', label: `Max deliveries: ${f.maxDeliveries}` },
].filter(Boolean);

const FleetFilterBar = ({ filters, onApply, vehicleTypes }) => {
  const [draft, setDraft] = useState(filters);
  useEffect(() => setDraft(filters), [filters]);

  const set = (k, v) => setDraft(d => ({ ...d, [k]: v }));
  // Dropdowns filter immediately; number/date inputs wait for Apply (or Enter).
  const setNow = (k, v) => { const next = { ...draft, [k]: v }; setDraft(next); onApply(next); };
  const apply = () => onApply(draft);
  const onKey = (e) => e.key === 'Enter' && apply();
  const clearAll = () => onApply({ ...EMPTY_FILTERS });
  const chips = filterChips(filters);

  const sel = 'w-full bg-white border border-slate-200 rounded-xl px-3 py-2.5 text-sm font-medium focus:outline-none cursor-pointer';
  const lbl = 'block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5';

  return (
    <div className="space-y-3">
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className={lbl}>Live Status</label>
            <select className={sel} value={draft.status} onChange={(e) => setNow('status', e.target.value)}>
              <option value="">All Status</option>
              <option value="Available">Available</option>
              <option value="Busy">Busy</option>
              <option value="Offline">Offline</option>
            </select>
          </div>
          <div>
            <label className={lbl}>Vehicle Type</label>
            <select className={sel} value={draft.vehicle} onChange={(e) => setNow('vehicle', e.target.value)}>
              <option value="">All Vehicles</option>
              {vehicleTypes.map(v => <option key={v} value={v}>{v}</option>)}
            </select>
          </div>
          <div>
            <label className={lbl}>Documents</label>
            <select className={sel} value={draft.documents} onChange={(e) => setNow('documents', e.target.value)}>
              <option value="">All</option>
              <option value="uploaded">Uploaded</option>
              <option value="missing">Missing</option>
            </select>
          </div>
          <div>
            <label className={lbl}>Deliveries Range</label>
            <div className="flex items-center gap-1.5">
              <input type="number" min="0" placeholder="Min" value={draft.minDeliveries} onKeyDown={onKey} onChange={(e) => set('minDeliveries', e.target.value)} className={`${sel} min-w-0`} />
              <span className="text-slate-400">-</span>
              <input type="number" min="0" placeholder="Max" value={draft.maxDeliveries} onKeyDown={onKey} onChange={(e) => set('maxDeliveries', e.target.value)} className={`${sel} min-w-0`} />
            </div>
          </div>
          <div>
            <label className={lbl}>Joined From</label>
            <input type="date" className={sel} value={draft.fromDate} max={draft.toDate || undefined} onKeyDown={onKey} onChange={(e) => set('fromDate', e.target.value)} />
          </div>
          <div>
            <label className={lbl}>Joined To</label>
            <input type="date" className={sel} value={draft.toDate} min={draft.fromDate || undefined} onKeyDown={onKey} onChange={(e) => set('toDate', e.target.value)} />
          </div>
        </div>
        <div className="flex items-center justify-end gap-3">
          <button type="button" onClick={clearAll} className="text-sm font-bold text-slate-600 hover:text-slate-900 px-3 py-2">↻ Clear All</button>
          <button type="button" onClick={apply} className="bg-[#189D91] text-white px-5 py-2.5 rounded-xl font-bold text-sm hover:opacity-90 active:scale-95 transition-all">
            Apply Filters
          </button>
        </div>
      </div>

      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-bold text-slate-800">Active Filters:</span>
          {chips.map(c => (
            <span key={c.key} className="inline-flex items-center gap-2 px-3 py-1 rounded-full border text-xs font-bold bg-emerald-50 border-emerald-200 text-slate-800">
              {c.label}
              <button type="button" aria-label={`Remove ${c.label}`} onClick={() => onApply({ ...filters, [c.key]: '' })}>✕</button>
            </span>
          ))}
          <button type="button" onClick={clearAll} className="text-xs font-bold underline text-[#189D91]">Clear All</button>
        </div>
      )}
    </div>
  );
};

// ─── Status Badge Component ───────────────────────────────────────────────────
const StatusBadge = ({ status }) => {
  const styles = {
    Approved:  'text-green-700 bg-green-50 border-green-200',
    Rejected:  'text-red-700 bg-red-50 border-red-200',
    Suspended: 'text-orange-700 bg-orange-50 border-orange-200',
    Pending:   'text-amber-700 bg-amber-50 border-amber-200',
    Available: 'text-emerald-700 bg-emerald-50 border-emerald-200',
    Busy:      'text-blue-700 bg-blue-50 border-blue-200',
    Offline:   'text-gray-600 bg-gray-50 border-gray-200',
  };
  return (
    <span className={`text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full border ${styles[status] || 'text-gray-600 bg-gray-50'}`}>
      {status}
    </span>
  );
};

// ─── Partner Detail & Document Viewer Drawer ──────────────────────────────────
const DocumentDrawer = ({ partner, onClose, onStatusUpdate }) => {
  if (!partner) return null;
  const docs = partner.documents || {};
  const plateNumber = partner.vehicleNumber || partner.vehicleDetails?.plateNumber || 'Not provided';

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[200] flex justify-end">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
          onClick={onClose}
        />
        <motion.div
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          transition={{ type: 'spring', stiffness: 300, damping: 30 }}
          className="relative w-full max-w-lg bg-white shadow-2xl flex flex-col h-full overflow-hidden"
        >
          {/* Drawer Header */}
          <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100 shrink-0">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-bold text-slate-800 leading-tight truncate">{partner.fullName}</h3>
                <StatusBadge status={partner.approvalStatus || 'Pending'} />
              </div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mt-1">
                Joined {new Date(partner.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })} • Live: {partner.status || 'Offline'}
              </p>
            </div>
            <button
              onClick={onClose}
              className="w-9 h-9 bg-slate-100 hover:bg-slate-200 rounded-xl flex items-center justify-center text-slate-500 transition-colors shrink-0"
            >
              <LuX size={18} />
            </button>
          </div>

          {/* Drawer Body */}
          <div className="flex-1 overflow-y-auto p-6 space-y-5">
            {/* Personal & Contact Info */}
            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 space-y-3">
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Partner Profile & Contact</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Full Name</span>
                  <span className="font-semibold text-slate-800">{partner.fullName || '—'}</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Phone Number</span>
                  <span className="font-semibold text-slate-800">{partner.phone || '—'}</span>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Email Address</span>
                  <span className="font-semibold text-slate-800 break-all">{partner.email || '—'}</span>
                </div>
              </div>
            </div>

            {/* Vehicle & Delivery Stats */}
            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 space-y-3">
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Vehicle & Fleet Details</p>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Vehicle Type</span>
                  <span className="font-semibold text-slate-800">{partner.vehicleType || '—'}</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Vehicle Number</span>
                  <span className="font-semibold text-slate-800 uppercase">{plateNumber}</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Completed Deliveries</span>
                  <span className="font-semibold text-slate-800">{partner.totalDeliveries ?? 0}</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Active Deliveries</span>
                  <span className="font-semibold text-slate-800">{partner.activeDeliveries ?? 0}</span>
                </div>
              </div>
              {Array.isArray(partner.servicePincodes) && partner.servicePincodes.length > 0 && (
                <div className="pt-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">Service Pincodes</span>
                  <div className="flex flex-wrap gap-1.5">
                    {partner.servicePincodes.map((pin) => (
                      <span key={pin} className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[10px] font-bold text-slate-600">
                        {pin}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Terms & Digital Signature */}
            {(partner.termsSignature || partner.termsAgreedAt) && (
              <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Terms & Digital Signature</p>
                  {partner.termsAgreedAt && (
                    <span className="text-[10px] font-semibold text-slate-500">
                      Signed {new Date(partner.termsAgreedAt).toLocaleDateString('en-IN')}
                    </span>
                  )}
                </div>
                {partner.termsSignature && (
                  <div className="bg-white border border-slate-200 rounded-xl p-2 flex justify-center">
                    <img src={partner.termsSignature} alt="Partner Signature" className="max-h-20 object-contain" />
                  </div>
                )}
              </div>
            )}

            {/* Verification Documents */}
            <div className="space-y-3">
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Verification Documents</p>
              {Object.entries(DOC_LABELS).map(([key, label]) => {
                const url = docs[key];
                const hasUrl = Boolean(url && String(url).trim());
                const isImage = hasUrl && (/\.(jpg|jpeg|png|webp|gif)$/i.test(url) || url.startsWith('data:image'));
                return (
                  <div key={key} className="border border-slate-100 rounded-xl overflow-hidden bg-slate-50">
                    <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-100 bg-white">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <LuShieldCheck size={14} className={hasUrl ? 'text-[var(--color-primary)] shrink-0' : 'text-slate-300 shrink-0'} />
                        <span className="text-xs font-bold text-slate-700 truncate">{label}</span>
                      </div>
                      <span className={`text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full ${
                        hasUrl ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-500'
                      }`}>
                        {hasUrl ? 'Uploaded' : 'Missing'}
                      </span>
                    </div>
                    {!hasUrl ? null : isImage ? (
                      <div className="p-3">
                        <img
                          src={url}
                          alt={label}
                          className="w-full rounded-lg object-contain max-h-48 bg-white border border-slate-100"
                          onError={(e) => { e.target.style.display = 'none'; }}
                        />
                        <a
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block text-center mt-2 text-[10px] font-bold uppercase tracking-wider text-[var(--color-primary)] hover:underline"
                        >
                          Open Full Size
                        </a>
                      </div>
                    ) : (
                      <div className="p-4 flex items-center gap-3">
                        <LuImage size={20} className="text-slate-300 shrink-0" />
                        <a
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-bold text-[var(--color-primary)] hover:underline truncate"
                        >
                          View Document
                        </a>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Drawer Footer */}
          <div className="shrink-0 px-6 py-4 border-t border-slate-100 bg-slate-50 flex items-center justify-between gap-3">
            <p className="text-[9px] font-bold uppercase tracking-widest text-slate-400">
              Verify details before approving
            </p>
            <div className="flex items-center gap-2">
              {partner.approvalStatus !== 'Rejected' && partner.approvalStatus !== 'Suspended' && (
                <button
                  type="button"
                  onClick={() => { onStatusUpdate(partner._id, 'Rejected'); onClose(); }}
                  className="px-3.5 py-2 rounded-xl text-[10px] font-bold uppercase tracking-wider bg-rose-50 text-rose-600 hover:bg-rose-100 transition-colors"
                >
                  Reject
                </button>
              )}
              {partner.approvalStatus !== 'Approved' && (
                <button
                  type="button"
                  onClick={() => { onStatusUpdate(partner._id, 'Approved'); onClose(); }}
                  className="px-4 py-2 rounded-xl text-[10px] font-bold uppercase tracking-wider bg-emerald-600 text-white hover:bg-emerald-700 transition-colors"
                >
                  Approve Partner
                </button>
              )}
              {partner.approvalStatus === 'Approved' && (
                <button
                  type="button"
                  onClick={() => { onStatusUpdate(partner._id, 'Suspended'); onClose(); }}
                  className="px-3.5 py-2 rounded-xl text-[10px] font-bold uppercase tracking-wider bg-amber-50 text-amber-700 hover:bg-amber-100 transition-colors"
                >
                  Suspend
                </button>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

// ─── Delete Confirmation Modal ────────────────────────────────────────────────
const DeleteModal = ({ partner, onConfirm, onCancel, isDeleting }) => (
  <AnimatePresence>
    {partner && (
      <div className="fixed inset-0 z-[300] flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
          onClick={onCancel}
        />
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 10 }}
          className="relative w-full max-w-sm bg-white rounded-2xl shadow-2xl p-6 border border-slate-100"
        >
          <div className="w-12 h-12 bg-red-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <LuCircleAlert size={24} className="text-red-500" />
          </div>
          <h3 className="text-center text-base font-bold text-slate-800 mb-2">Remove Partner Permanently?</h3>
          <p className="text-center text-xs text-slate-500 mb-6">
            <strong>{partner.fullName}</strong> will be deleted from the system. Their historical order records will be preserved with anonymized references.
          </p>
          <div className="flex gap-3">
            <button
              onClick={onCancel}
              className="flex-1 py-3 border border-slate-200 text-slate-600 rounded-xl text-xs font-bold uppercase tracking-wider hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={onConfirm}
              disabled={isDeleting}
              className="flex-1 py-3 bg-red-600 text-white rounded-xl text-xs font-bold uppercase tracking-wider hover:bg-red-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {isDeleting ? (
                <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <LuTrash2 size={14} />
              )}
              {isDeleting ? 'Removing...' : 'Remove'}
            </button>
          </div>
        </motion.div>
      </div>
    )}
  </AnimatePresence>
);

// ─── Main Fleet Console Component ─────────────────────────────────────────────
const FleetConsole = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [partners, setPartners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [filters, setFilters] = useState({ ...EMPTY_FILTERS });
  const [activeMenu, setActiveMenu] = useState(null);
  const [docPartner, setDocPartner] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showAddPartnerModal, setShowAddPartnerModal] = useState(false);

  useEffect(() => {
    if (searchParams.get('add') === '1') {
      setShowAddPartnerModal(true);
      const next = new URLSearchParams(searchParams);
      next.delete('add');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);
  const [isAddingPartner, setIsAddingPartner] = useState(false);
  const [newPartnerForm, setNewPartnerForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    vehicleType: 'Bike',
    vehicleNumber: '',
  });

  const handleAddDeliveryPerson = async (e) => {
    e.preventDefault();
    const cleanPhone = newPartnerForm.phone.replace(/\D/g, '');
    if (!newPartnerForm.fullName.trim() || !newPartnerForm.email.trim() || cleanPhone.length !== 10 || newPartnerForm.password.length < 6) {
      toast.error('Enter valid name, email, 10-digit phone, and password (min 6 chars)');
      return;
    }
    try {
      setIsAddingPartner(true);
      const { data } = await api.post('/delivery/register', {
        ...newPartnerForm,
        fullName: newPartnerForm.fullName.trim(),
        email: newPartnerForm.email.trim(),
        phone: cleanPhone,
      });
      const createdId = data?.data?._id || data?.user?._id;
      if (createdId) {
        await api.put(`/delivery/${createdId}/approve`, { approvalStatus: 'Approved' }).catch(() => {});
      }
      toast.success('Delivery person added & activated!');
      setNewPartnerForm({ fullName: '', email: '', phone: '', password: '', vehicleType: 'Bike', vehicleNumber: '' });
      setShowAddPartnerModal(false);
      fetchPartners();
    } catch (err) {
      toast.error(err.response?.data?.message || err.response?.data?.error || 'Failed to add delivery person');
    } finally {
      setIsAddingPartner(false);
    }
  };

  const fetchPartners = async () => {
    try {
      setLoading(true);
      const { data } = await api.get('/delivery');
      if (data.success) setPartners(data.data);
    } catch (err) {
      console.error('Failed to fetch partners:', err);
      toast.error('Failed to load delivery partners');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchPartners(); }, []);

  const handleStatusUpdate = async (id, status) => {
    try {
      const { data } = await api.put(`/delivery/${id}/approve`, { approvalStatus: status });
      if (data.success) {
        setPartners(prev => prev.map(p => p._id === id ? { ...p, approvalStatus: status } : p));
        toast.success(`Partner ${status.toLowerCase()} successfully`);
      }
    } catch (err) {
      console.error('Failed to update status:', err);
      toast.error('Failed to update partner status');
    }
    setActiveMenu(null);
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    try {
      setIsDeleting(true);
      const { data } = await api.delete(`/delivery/${deleteTarget._id}`);
      if (data.success) {
        setPartners(prev => prev.filter(p => p._id !== deleteTarget._id));
        toast.success(data.message || 'Partner removed permanently');
      }
    } catch (err) {
      console.error('Failed to delete partner:', err);
      toast.error(err.response?.data?.error || 'Failed to delete partner');
    } finally {
      setIsDeleting(false);
      setDeleteTarget(null);
    }
  };

  // ── Derived lists ──────────────────────────────────────────────────────────
  const currentTab = TABS.find(t => t.id === activeTab);
  const filtered = partners
    .filter(p => !currentTab.filter || p.approvalStatus === currentTab.filter)
    .filter(p =>
      p.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.phone.toLowerCase().includes(searchTerm.toLowerCase())
    )
    .filter(p => matchesFilters(p, filters));

  const vehicleTypes = [...new Set(partners.map(p => p.vehicleType).filter(Boolean))].sort();

  // ── Tab counts ─────────────────────────────────────────────────────────────
  const counts = {
    All:       partners.length,
    Pending:   partners.filter(p => p.approvalStatus === 'Pending').length,
    Active:    partners.filter(p => p.approvalStatus === 'Approved').length,
    Suspended: partners.filter(p => p.approvalStatus === 'Suspended').length,
    Rejected:  partners.filter(p => p.approvalStatus === 'Rejected').length,
  };

  const { pageItems: pagedFiltered, paginationProps: pagerFiltered } = usePagination(filtered, 10, `${activeTab}|${searchTerm}|${JSON.stringify(filters)}`);
  return (
    <PageWrapper>
      <div className="w-full space-y-6 pb-12">
        {/* ── Page Header ─────────────────────────────────────────────────── */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200/80 shadow-sm">
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-slate-800 flex items-center gap-2">
              <LuTruck className="text-[var(--color-primary)]" size={20} />
              Fleet Operations Console
            </h1>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">
              Manage, verify and operate your entire delivery fleet from one place
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setShowAddPartnerModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--color-primary)] text-white text-xs font-bold hover:opacity-90 transition-all shadow-sm cursor-pointer"
            >
              <LuPlus size={14} /> Add Delivery Person
            </button>
            <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-100 rounded-lg px-3 py-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">
                {partners.filter(p => p.status === 'Available').length} Online Now
              </span>
            </div>
          </div>
        </div>

        {/* ── Tab Bar ─────────────────────────────────────────────────────── */}
        <div className="flex flex-wrap gap-2">
          {TABS.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`relative flex items-center gap-2 px-4 py-2.5 rounded-xl text-[11px] font-bold uppercase tracking-wider transition-all ${
                activeTab === tab.id
                  ? 'bg-[var(--color-primary)] text-white shadow-md'
                  : 'bg-white border border-slate-200 text-slate-500 hover:border-slate-300 hover:text-slate-700'
              }`}
            >
              {tab.label}
              {counts[tab.id] > 0 && (
                <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-full ${
                  activeTab === tab.id ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                }`}>
                  {counts[tab.id]}
                </span>
              )}
              {tab.id === 'Pending' && counts.Pending > 0 && activeTab !== 'Pending' && (
                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-amber-500 rounded-full border-2 border-white" />
              )}
            </button>
          ))}
        </div>

        {/* ── Search Bar ──────────────────────────────────────────────────── */}
        <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm flex gap-3">
          <div className="relative flex-grow">
            <LuSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
            <input
              type="text"
              placeholder="Search by name, phone or email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-10 pr-4 py-2.5 focus:outline-none focus:border-[var(--color-primary)] transition-all text-sm font-semibold text-slate-700 placeholder-slate-400"
            />
          </div>
        </div>

        <FleetFilterBar filters={filters} onApply={setFilters} vehicleTypes={vehicleTypes} />

        {/* ── Partner Table ────────────────────────────────────────────────── */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 gap-4">
              <div className="w-10 h-10 border-4 border-slate-100 border-t-[var(--color-primary)] rounded-full animate-spin" />
              <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Loading fleet data...</p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-16 text-center">
              <LuTruck size={36} className="mx-auto text-slate-200 mb-3" />
              <h3 className="text-sm font-bold text-slate-500">No partners found</h3>
              <p className="text-xs text-slate-300 mt-1">Try adjusting your search, tab or filters.</p>
            </div>
          ) : (
            <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr>
                    {['Delivery Partner', 'Contact Info', 'Vehicle', 'Performance', 'Live Status', 'Approval', 'Documents', 'Actions'].map(h => (
                      <th key={h} className="px-5 py-4 text-[9px] font-black text-slate-400 uppercase tracking-widest">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pagedFiltered.map((partner) => (
                    <tr key={partner._id} className="hover:bg-slate-50/50 transition-colors group">
                      {/* Name */}
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-slate-100 flex items-center justify-center text-slate-500 border border-slate-200 shrink-0">
                            <LuUser size={18} />
                          </div>
                          <div>
                            <p className="font-bold text-slate-800 text-sm">{partner.fullName}</p>
                            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider mt-0.5">
                              Joined {new Date(partner.createdAt).toLocaleDateString('en-IN')}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Contact */}
                      <td className="px-5 py-4">
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
                            <LuMail size={11} className="text-slate-300 shrink-0" />
                            <span className="truncate max-w-[140px]">{partner.email}</span>
                          </div>
                          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
                            <LuPhone size={11} className="text-slate-300 shrink-0" />
                            {partner.phone}
                          </div>
                        </div>
                      </td>

                      {/* Vehicle */}
                      <td className="px-5 py-4">
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-600 bg-slate-100 px-2 py-1 rounded border border-slate-200 w-fit">
                            <LuTruck size={11} />
                            {partner.vehicleType}
                          </div>
                          <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider ml-0.5">
                            {partner.vehicleNumber || 'No Plate'}
                          </p>
                        </div>
                      </td>

                      {/* Performance */}
                      <td className="px-5 py-4">
                        <div className="flex flex-col gap-0.5">
                          <p className="text-sm font-bold text-slate-700">
                            {partner.totalDeliveries ?? 0}
                            <span className="text-[9px] font-bold text-slate-400 ml-1">delivered</span>
                          </p>
                          {(partner.activeDeliveries ?? 0) > 0 && (
                            <p className="text-[9px] font-bold text-emerald-600 uppercase tracking-wider">
                              {partner.activeDeliveries} active now
                            </p>
                          )}
                        </div>
                      </td>

                      {/* Live Status */}
                      <td className="px-5 py-4">
                        <StatusBadge status={partner.status} />
                      </td>

                      {/* Approval */}
                      <td className="px-5 py-4">
                        <StatusBadge status={partner.approvalStatus} />
                      </td>

                      {/* Documents / Details Button */}
                      <td className="px-5 py-4">
                        <button
                          onClick={() => setDocPartner(partner)}
                          className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-600 hover:text-[var(--color-primary)] px-3 py-1.5 rounded-lg border border-slate-200 hover:border-[var(--color-primary)] transition-all whitespace-nowrap"
                        >
                          <LuEye size={13} />
                          View Details
                        </button>
                      </td>

                      {/* Actions Menu */}
                      <td className="px-5 py-4 text-right relative">
                        <button
                          onClick={() => setActiveMenu(activeMenu === partner._id ? null : partner._id)}
                          className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
                        >
                          <FiMoreVertical size={16} />
                        </button>

                        {activeMenu === partner._id && (
                          <>
                            <div className="fixed inset-0 z-10" onClick={() => setActiveMenu(null)} />
                            <div className="absolute right-10 top-3 w-52 bg-white rounded-xl shadow-xl border border-slate-100 py-1.5 z-20 overflow-hidden">
                              <button
                                onClick={() => { setDocPartner(partner); setActiveMenu(null); }}
                                className="w-full text-left px-4 py-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-700 hover:bg-slate-50 transition-colors flex items-center gap-2.5"
                              >
                                <LuEye size={13} /> View Full Details
                              </button>
                              {/* Approve */}
                              {partner.approvalStatus !== 'Approved' && (
                                <button
                                  onClick={() => handleStatusUpdate(partner._id, 'Approved')}
                                  className="w-full text-left px-4 py-2.5 text-[10px] font-bold uppercase tracking-wider text-emerald-600 hover:bg-emerald-50 transition-colors flex items-center gap-2.5"
                                >
                                  <LuCheck size={13} /> Approve Partner
                                </button>
                              )}
                              {/* Suspend */}
                              {partner.approvalStatus === 'Approved' && (
                                <button
                                  onClick={() => handleStatusUpdate(partner._id, 'Suspended')}
                                  className="w-full text-left px-4 py-2.5 text-[10px] font-bold uppercase tracking-wider text-amber-600 hover:bg-amber-50 transition-colors flex items-center gap-2.5"
                                >
                                  <LuCircleAlert size={13} /> Suspend Partner
                                </button>
                              )}
                              {/* Unsuspend */}
                              {partner.approvalStatus === 'Suspended' && (
                                <button
                                  onClick={() => handleStatusUpdate(partner._id, 'Approved')}
                                  className="w-full text-left px-4 py-2.5 text-[10px] font-bold uppercase tracking-wider text-emerald-600 hover:bg-emerald-50 transition-colors flex items-center gap-2.5"
                                >
                                  <LuCircleCheck size={13} /> Unsuspend
                                </button>
                              )}
                              {/* Reject */}
                              {partner.approvalStatus !== 'Rejected' && partner.approvalStatus !== 'Suspended' && (
                                <button
                                  onClick={() => handleStatusUpdate(partner._id, 'Rejected')}
                                  className="w-full text-left px-4 py-2.5 text-[10px] font-bold uppercase tracking-wider text-rose-600 hover:bg-rose-50 transition-colors flex items-center gap-2.5"
                                >
                                  <LuX size={13} /> Reject Partner
                                </button>
                              )}
                              {/* Reconsider (pending) */}
                              {(partner.approvalStatus === 'Rejected') && (
                                <button
                                  onClick={() => handleStatusUpdate(partner._id, 'Pending')}
                                  className="w-full text-left px-4 py-2.5 text-[10px] font-bold uppercase tracking-wider text-blue-600 hover:bg-blue-50 transition-colors flex items-center gap-2.5"
                                >
                                  <LuBriefcase size={13} /> Move to Pending
                                </button>
                              )}

                              <div className="h-px bg-slate-100 my-1 mx-3" />

                              {/* Permanent Delete */}
                              <button
                                onClick={() => { setDeleteTarget(partner); setActiveMenu(null); }}
                                className="w-full text-left px-4 py-2.5 text-[10px] font-bold uppercase tracking-wider text-red-700 hover:bg-red-50 transition-colors flex items-center gap-2.5"
                              >
                                <LuTrash2 size={13} /> Remove Permanently
                              </button>
                            </div>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination {...pagerFiltered} />
            </>
          )}
        </div>
      </div>

      {/* ── Partner Detail & Document Viewer Drawer ────────────────────────── */}
      {docPartner && (
        <DocumentDrawer
          partner={docPartner}
          onClose={() => setDocPartner(null)}
          onStatusUpdate={handleStatusUpdate}
        />
      )}

      {/* ── Delete Confirmation Modal ──────────────────────────────────────── */}
      <DeleteModal
        partner={deleteTarget}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
        isDeleting={isDeleting}
      />

      {/* ── Add Self-Managed / In-House Delivery Person Modal ─────────────── */}
      {showAddPartnerModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowAddPartnerModal(false)}
        >
          <div
            className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Add Delivery Person</h3>
                <p className="text-xs text-slate-500 mt-0.5">Register &amp; activate a self-managed delivery partner</p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddPartnerModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <LuX size={18} />
              </button>
            </div>
            <form onSubmit={handleAddDeliveryPerson} className="space-y-3.5">
              <input
                type="text"
                required
                placeholder="Full Name *"
                value={newPartnerForm.fullName}
                onChange={(e) => setNewPartnerForm({ ...newPartnerForm, fullName: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm outline-none focus:border-[var(--color-primary)]"
              />
              <input
                type="email"
                required
                placeholder="Email Address *"
                value={newPartnerForm.email}
                onChange={(e) => setNewPartnerForm({ ...newPartnerForm, email: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm outline-none focus:border-[var(--color-primary)]"
              />
              <input
                type="tel"
                required
                maxLength={10}
                placeholder="10-Digit Phone Number *"
                value={newPartnerForm.phone}
                onChange={(e) => setNewPartnerForm({ ...newPartnerForm, phone: e.target.value.replace(/\D/g, '') })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm outline-none focus:border-[var(--color-primary)]"
              />
              <input
                type="password"
                required
                minLength={6}
                placeholder="Login Password (min 6 chars) *"
                value={newPartnerForm.password}
                onChange={(e) => setNewPartnerForm({ ...newPartnerForm, password: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm outline-none focus:border-[var(--color-primary)]"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={newPartnerForm.vehicleType}
                  onChange={(e) => setNewPartnerForm({ ...newPartnerForm, vehicleType: e.target.value })}
                  className="px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm outline-none focus:border-[var(--color-primary)]"
                >
                  <option value="Bike">Bike</option>
                  <option value="Scooter">Scooter</option>
                  <option value="Van">Van</option>
                  <option value="Truck">Truck</option>
                </select>
                <input
                  type="text"
                  placeholder="Vehicle Number"
                  value={newPartnerForm.vehicleNumber}
                  onChange={(e) => setNewPartnerForm({ ...newPartnerForm, vehicleNumber: e.target.value.toUpperCase() })}
                  className="px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm outline-none focus:border-[var(--color-primary)]"
                />
              </div>
              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddPartnerModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isAddingPartner}
                  className="px-5 py-2 rounded-xl bg-[var(--color-primary)] text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
                >
                  {isAddingPartner ? 'Adding...' : 'Add & Activate'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </PageWrapper>
  );
};

export default FleetConsole;
