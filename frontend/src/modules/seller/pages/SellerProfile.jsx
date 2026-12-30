import React, { useState, useEffect, useCallback, useRef } from 'react';
import PageWrapper from '../components/PageWrapper';
import { 
  User, 
  ShoppingBag, 
  Star, 
  Settings, 
  LogOut, 
  Pencil, 
  Mail, 
  Phone, 
  CheckCircle2, 
  Save, 
  MapPin, 
  CreditCard, 
  ImagePlus,
  ShieldCheck,
  Calendar,
  ChevronRight,
  Store,
  Briefcase,
  BarChart3,
  Globe,
  Zap,
  Lock,
  Bell,
  HelpCircle,
  FileText
} from 'lucide-react';
import sellerBanner from '../../../assets/seller_banner.png';
import { useNavigate } from 'react-router-dom';
import { useSeller } from '../data/SellerContext';
import api from '../../../shared/utils/api';
import { uploadImage } from '../../../shared/utils/upload';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'react-hot-toast';
import LocationPicker from '../../../shared/components/LocationPicker';

const STORE_SECTIONS = [
  { id: 'store-profile', label: 'Store Profile', path: '/seller/profile' },
  { id: 'business-info', label: 'Business Information', path: '/seller/store/business-info' },
  { id: 'kyc', label: 'KYC', path: '/seller/store/kyc' },
  { id: 'gst-pan', label: 'GST & PAN', path: '/seller/store/gst-pan' },
  { id: 'policies', label: 'Store Policies', path: '/seller/store/policies' },
];

const SellerProfile = ({ activeSection = 'store-profile' }) => {
  const navigate = useNavigate();
  const { sellerLogout, seller: currentUser, setSeller: setUser } = useSeller();
  const avatarInputRef = useRef(null);
  const signatureInputRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  
  const [stats, setStats] = useState({
    revenue: 0,
    rating: 4.9,
    service: 98
  });

  const [profileData, setProfileData] = useState({
    shopName: currentUser?.shopName || "",
    fullName: currentUser?.fullName || "",
    email: currentUser?.email || "",
    phone: currentUser?.phone || "",
    avatar: currentUser?.avatar || "",
    signatureImage: currentUser?.signatureImage || "",
    shopAddress: "",
    gstNumber: "",
    panNumber: "",
    hsnNumber: "",
    gstDoc: "",
    panDoc: "",
    shopDoc: "",
    status: "pending",
    verificationStatus: "unverified",
    region: "pan_india",
    location: {},
    deliveryCapabilities: {},
    tier: "Standard Seller",
    rating: 0,
    joinDate: "N/A"
  });

  const [bankData, setBankData] = useState({
    accountHolderName: "",
    accountNumber: "",
    ifscCode: "",
    bankName: ""
  });
  const [isEditingBank, setIsEditingBank] = useState(false);
  const [isSavingBank, setIsSavingBank] = useState(false);
  const hasBankDetails = bankData.accountNumber && bankData.accountNumber.trim() !== '';

  const fetchProfile = useCallback(async () => {
    try {
      setLoading(true);
      const [profileRes, analyticsRes] = await Promise.all([
        api.get('/auth/seller/me'),
        api.get('/seller/analytics?timeRange=yearly').catch(() => null)
      ]);
      
      if (profileRes.data.success && profileRes.data.data) {
        const s = profileRes.data.data;
        const rawCoords = Array.isArray(s.location?.coordinates?.coordinates)
          ? s.location.coordinates.coordinates
          : s.location?.coordinates;
        const savedLng = Array.isArray(rawCoords) && rawCoords.length === 2 ? Number(rawCoords[0]) : null;
        const savedLat = Array.isArray(rawCoords) && rawCoords.length === 2 ? Number(rawCoords[1]) : null;
        setProfileData({
          shopName: s.shopName || "",
          fullName: s.fullName || "",
          email: s.email || "",
          phone: s.phone || "",
          avatar: s.avatar || "",
          signatureImage: s.signatureImage || "",
          shopAddress: s.shopAddress || s.location?.address || "",
          gstNumber: s.gstNumber || "",
          panNumber: s.panNumber || "",
          hsnNumber: s.hsnNumber || "",
          gstDoc: s.gstDoc || "",
          panDoc: s.panDoc || "",
          shopDoc: s.shopDoc || "",
          status: s.status || "pending",
          verificationStatus: s.verificationStatus || "unverified",
          region: s.region || "pan_india",
          location: {
            ...(s.location || {}),
            address: s.location?.address || s.shopAddress || "",
            city: s.location?.city || "",
            state: s.location?.state || "",
            zipCode: s.location?.zipCode || "",
            latitude: savedLat,
            longitude: savedLng,
          },
          deliveryCapabilities: s.deliveryCapabilities || {},
          tier: s.isVerified ? "Premium Seller" : "Standard Seller",
          rating: 4.8, 
          joinDate: s.createdAt ? new Date(s.createdAt).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) : "N/A"
        });
        if (s.bankDetails) {
          setBankData({
            accountHolderName: s.bankDetails.accountHolderName || "",
            accountNumber: s.bankDetails.accountNumber || "",
            ifscCode: s.bankDetails.ifscCode || "",
            bankName: s.bankDetails.bankName || ""
          });
        }
      }

      if (analyticsRes?.data?.success) {
        const totalRevenue = analyticsRes.data.data.stats.totalRevenue || 0;
        setStats(prev => ({ ...prev, revenue: totalRevenue }));
      }

    } catch (err) {
      console.error('Failed to fetch seller profile:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const handleLocationSelect = (loc) => {
    setProfileData((prev) => {
      const nextAddress = loc.fullAddress || prev.shopAddress;
      return {
        ...prev,
        shopAddress: nextAddress,
        location: {
          ...(prev.location || {}),
          address: nextAddress,
          city: loc.city || prev.location?.city || "",
          state: loc.state || prev.location?.state || "",
          zipCode: loc.pincode || prev.location?.zipCode || "",
          latitude: loc.latitude ?? prev.location?.latitude ?? null,
          longitude: loc.longitude ?? prev.location?.longitude ?? null,
        }
      };
    });
  };

  const handleSave = async (e) => {
    if (e) e.preventDefault();
    setIsSaving(true);
    try {
      const loc = profileData.location || {};
      const fullAddrText = profileData.shopAddress || loc.address || "";
      const { data } = await api.put('/auth/seller/profile', {
        fullName: profileData.fullName,
        email: profileData.email,
        shopName: profileData.shopName,
        shopAddress: fullAddrText,
        location: {
          address: fullAddrText,
          city: loc.city || "",
          state: loc.state || "",
          zipCode: loc.zipCode || "",
          latitude: loc.latitude ?? null,
          longitude: loc.longitude ?? null,
        },
        phone: profileData.phone,
        avatar: profileData.avatar,
        gstNumber: profileData.gstNumber,
        panNumber: profileData.panNumber,
        hsnNumber: profileData.hsnNumber
      });
      if (data.success && data.data) {
        const updated = data.data;
        const rawCoords = Array.isArray(updated.location?.coordinates?.coordinates)
          ? updated.location.coordinates.coordinates
          : updated.location?.coordinates;
        setProfileData((prev) => ({
          ...prev,
          shopAddress: updated.shopAddress || prev.shopAddress,
          location: {
            ...(updated.location || prev.location),
            latitude: Array.isArray(rawCoords) && rawCoords.length === 2 ? Number(rawCoords[1]) : prev.location?.latitude,
            longitude: Array.isArray(rawCoords) && rawCoords.length === 2 ? Number(rawCoords[0]) : prev.location?.longitude,
          }
        }));
        setIsEditing(false);
        toast.success('Profile updated successfully.');
        setUser({ 
          ...currentUser, 
          fullName: updated.fullName, 
          avatar: updated.avatar, 
          shopName: updated.shopName,
          shopAddress: updated.shopAddress
        });
      }
    } catch (err) {
      console.error('Update failed:', err);
      toast.error(err.response?.data?.message || 'Failed to update profile.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveBank = async (e) => {
    if (e) e.preventDefault();
    if (!bankData.accountNumber.trim() || !bankData.ifscCode.trim() || !bankData.bankName.trim()) {
      toast.error('Please fill in all required bank details fields.');
      return;
    }
    setIsSavingBank(true);
    try {
      const { data } = await api.put('/auth/seller/profile', {
        bankDetails: {
          accountHolderName: bankData.accountHolderName,
          accountNumber: bankData.accountNumber,
          ifscCode: bankData.ifscCode.toUpperCase(),
          bankName: bankData.bankName
        }
      });
      if (data.success) {
        setIsEditingBank(false);
        toast.success('Bank details saved successfully.');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save bank details.');
    } finally {
      setIsSavingBank(false);
    }
  };

  const handleAvatarChange = async (e) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    setIsSaving(true);
    try {
      const url = await uploadImage(file);
      setProfileData(prev => ({ ...prev, avatar: url }));
      const { data } = await api.put('/auth/seller/profile', { avatar: url });
      if (data.success) {
        setUser({ ...currentUser, avatar: url });
        toast.success('Profile photo updated.');
      }
    } catch (err) {
      console.error('Upload failed:', err);
      toast.error(err.response?.data?.error || err.response?.data?.message || 'Failed to upload profile photo.');
    } finally {
      setIsSaving(false);
      input.value = '';
    }
  };

  const handleSignatureChange = async (e) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    setIsSaving(true);
    try {
      const url = await uploadImage(file);
      setProfileData(prev => ({ ...prev, signatureImage: url }));
      const { data } = await api.put('/auth/seller/profile', { signatureImage: url });
      if (data.success) {
        toast.success('Signature photo updated successfully.');
      }
    } catch (err) {
      console.error('Signature upload failed:', err);
      toast.error(err.response?.data?.error || err.response?.data?.message || 'Failed to upload signature.');
    } finally {
      setIsSaving(false);
      input.value = '';
    }
  };

  const [isEditingKyc, setIsEditingKyc] = useState(false);
  const [isEditingGstPan, setIsEditingGstPan] = useState(false);
  const [isEditingBusiness, setIsEditingBusiness] = useState(false);
  const [uploadingDocField, setUploadingDocField] = useState(null);

  const handleDocUpload = async (field, file) => {
    if (!file) return;
    setUploadingDocField(field);
    try {
      const url = await uploadImage(file);
      setProfileData(prev => ({ ...prev, [field]: url }));
      const { data } = await api.put('/auth/seller/profile', { [field]: url });
      if (data?.success) {
        toast.success('Document updated successfully');
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to upload document');
    } finally {
      setUploadingDocField(null);
    }
  };

  const renderDocPreview = (url, label) => {
    if (!url) {
      return <p className="text-xs text-slate-400 italic mt-2">No {label} uploaded</p>;
    }
    const isPdf = /\.pdf(\?|$)/i.test(url);
    return isPdf ? (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-2 inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-seller-primary hover:bg-slate-50"
      >
        <FileText size={14} /> View {label} (PDF)
      </a>
    ) : (
      <a href={url} target="_blank" rel="noopener noreferrer" className="mt-2 block group">
        <img
          src={url}
          alt={label}
          className="w-full max-w-[260px] h-40 object-cover rounded-xl border border-slate-200 bg-white group-hover:ring-2 group-hover:ring-seller-primary transition-all"
        />
      </a>
    );
  };

  if (loading) {
    return (
      <PageWrapper>
        <div className="py-24 text-center space-y-4">
           <div className="w-12 h-12 border-4 border-seller-light border-t-seller-primary rounded-full animate-spin mx-auto"></div>
           <p className="text-sm font-semibold text-slate-400 uppercase tracking-widest">Loading Profile...</p>
        </div>
      </PageWrapper>
    );
  }

  if (activeSection === 'business-info') {
    return (
      <PageWrapper>
        <div className="w-full space-y-6 pb-12">
          <div className="bg-white p-6 md:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-seller-primary">Store Management</p>
                <h1 className="text-2xl font-bold text-slate-900 mt-1">Business Information</h1>
              </div>
              <button
                type="button"
                onClick={() => setIsEditingBusiness((v) => !v)}
                className="px-4 py-2 rounded-xl bg-seller-primary text-white text-xs font-semibold hover:bg-seller-dark transition-colors"
              >
                {isEditingBusiness ? 'Cancel' : 'Edit Business Info'}
              </button>
            </div>
            {isEditingBusiness ? (
              <form
                onSubmit={async (e) => {
                  await handleSave(e);
                  setIsEditingBusiness(false);
                }}
                className="grid grid-cols-1 sm:grid-cols-2 gap-4"
              >
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600">Shop Name</label>
                  <input type="text" value={profileData.shopName} onChange={(e) => setProfileData({ ...profileData, shopName: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-semibold outline-none focus:border-seller-primary" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600">Owner / Full Name</label>
                  <input type="text" value={profileData.fullName} onChange={(e) => setProfileData({ ...profileData, fullName: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-semibold outline-none focus:border-seller-primary" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600">Business Email</label>
                  <input type="email" value={profileData.email} onChange={(e) => setProfileData({ ...profileData, email: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-semibold outline-none focus:border-seller-primary" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600">Phone</label>
                  <input type="text" value={profileData.phone} onChange={(e) => setProfileData({ ...profileData, phone: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-semibold outline-none focus:border-seller-primary" />
                </div>
                <div className="sm:col-span-2 space-y-2">
                  <label className="text-xs font-semibold text-slate-600">Pin Store Location on Map</label>
                  <LocationPicker
                    compact
                    latitude={profileData.location?.latitude}
                    longitude={profileData.location?.longitude}
                    onLocationSelect={handleLocationSelect}
                  />
                </div>
                <div className="sm:col-span-2 space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600">Store / Street Address</label>
                  <input type="text" value={profileData.shopAddress} onChange={(e) => setProfileData({ ...profileData, shopAddress: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-semibold outline-none focus:border-seller-primary" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600">City</label>
                  <input type="text" value={profileData.location?.city || ''} onChange={(e) => setProfileData({ ...profileData, location: { ...profileData.location, city: e.target.value } })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-semibold outline-none focus:border-seller-primary" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600">State</label>
                  <input type="text" value={profileData.location?.state || ''} onChange={(e) => setProfileData({ ...profileData, location: { ...profileData.location, state: e.target.value } })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-semibold outline-none focus:border-seller-primary" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600">Pincode</label>
                  <input type="text" maxLength={6} value={profileData.location?.zipCode || ''} onChange={(e) => setProfileData({ ...profileData, location: { ...profileData.location, zipCode: e.target.value.replace(/\D/g, '').slice(0, 6) } })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-semibold outline-none focus:border-seller-primary" />
                </div>
                <div className="sm:col-span-2 flex justify-end">
                  <button type="submit" disabled={isSaving} className="px-5 py-2.5 rounded-xl bg-seller-primary text-white text-xs font-semibold hover:bg-seller-dark disabled:opacity-50">
                    {isSaving ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  {[
                    { label: 'Store / Shop Name', value: profileData.shopName || '—' },
                    { label: 'Owner / Contact Name', value: profileData.fullName || '—' },
                    { label: 'Business Email', value: profileData.email || '—' },
                    { label: 'Contact Phone', value: profileData.phone || '—' },
                    { label: 'Store Address', value: profileData.shopAddress || profileData.location?.address || '—' },
                    { label: 'City / State / Pincode', value: [profileData.location?.city, profileData.location?.state, profileData.location?.zipCode].filter(Boolean).join(', ') || '—' },
                    { label: 'Service Region', value: String(profileData.region || 'pan_india').replace(/_/g, ' ').toUpperCase() },
                    { label: 'Seller Tier', value: profileData.tier },
                  ].map((field) => (
                    <div key={field.label} className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{field.label}</p>
                      <p className="text-sm font-semibold text-slate-900 mt-1 break-words">{field.value}</p>
                    </div>
                  ))}
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-700 mb-2">Delivery Capabilities</p>
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(profileData.deliveryCapabilities || {}).filter(([, v]) => Boolean(v)).length > 0 ? (
                      Object.entries(profileData.deliveryCapabilities)
                        .filter(([, v]) => Boolean(v))
                        .map(([k]) => (
                          <span key={k} className="px-3 py-1 rounded-full bg-teal-50 text-[#189D91] border border-teal-100 text-xs font-semibold capitalize">
                            {k.replace(/([A-Z])/g, ' $1').trim()}
                          </span>
                        ))
                    ) : (
                      <span className="text-xs text-slate-400">Standard Delivery enabled</span>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </PageWrapper>
    );
  }

  if (activeSection === 'kyc') {
    return (
      <PageWrapper>
        <div className="w-full space-y-6 pb-12">
          <div className="bg-white p-6 md:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-seller-primary">Store Management</p>
                <h1 className="text-2xl font-bold text-slate-900 mt-1">KYC &amp; Bank Verification</h1>
              </div>
              <button
                type="button"
                onClick={() => setIsEditingKyc((v) => !v)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-seller-primary text-white text-xs font-semibold hover:bg-seller-dark transition-colors"
              >
                <Pencil size={13} />
                {isEditingKyc ? 'Close Edit' : 'Edit KYC'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Account Approval Status</p>
                <p className="text-sm font-bold text-slate-900 capitalize mt-1">{profileData.status}</p>
              </div>
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Vendor Verification Badge</p>
                <p className="text-sm font-bold text-slate-900 capitalize mt-1">
                  {String(profileData.verificationStatus || 'unverified').replace(/_/g, ' ')}
                </p>
              </div>
            </div>

            {/* Bank Details KYC */}
            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-100 space-y-4">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Bank Account KYC Details</p>
              {isEditingKyc ? (
                <form
                  onSubmit={async (e) => {
                    await handleSaveBank(e);
                    setIsEditingKyc(false);
                  }}
                  className="grid grid-cols-1 sm:grid-cols-2 gap-4"
                >
                  <input
                    type="text"
                    placeholder="Account Holder Name"
                    value={bankData.accountHolderName}
                    onChange={(e) => setBankData({ ...bankData, accountHolderName: e.target.value })}
                    className="bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-semibold outline-none focus:border-seller-primary"
                  />
                  <input
                    type="text"
                    placeholder="Bank Name"
                    value={bankData.bankName}
                    onChange={(e) => setBankData({ ...bankData, bankName: e.target.value })}
                    className="bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-semibold outline-none focus:border-seller-primary"
                  />
                  <input
                    type="text"
                    placeholder="Account Number"
                    value={bankData.accountNumber}
                    onChange={(e) => setBankData({ ...bankData, accountNumber: e.target.value })}
                    className="bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-semibold outline-none focus:border-seller-primary"
                  />
                  <input
                    type="text"
                    placeholder="IFSC Code"
                    value={bankData.ifscCode}
                    onChange={(e) => setBankData({ ...bankData, ifscCode: e.target.value.toUpperCase() })}
                    className="bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-semibold outline-none focus:border-seller-primary"
                  />
                  <div className="sm:col-span-2 flex justify-end">
                    <button type="submit" disabled={isSavingBank} className="px-5 py-2.5 rounded-xl bg-seller-primary text-white text-xs font-semibold hover:bg-seller-dark disabled:opacity-50">
                      {isSavingBank ? 'Saving...' : 'Save Bank KYC'}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <div>
                    <span className="text-xs text-slate-400">Account Holder:</span>
                    <p className="font-semibold text-slate-900">{bankData.accountHolderName || '—'}</p>
                  </div>
                  <div>
                    <span className="text-xs text-slate-400">Bank Name:</span>
                    <p className="font-semibold text-slate-900">{bankData.bankName || '—'}</p>
                  </div>
                  <div>
                    <span className="text-xs text-slate-400">Account Number:</span>
                    <p className="font-semibold text-slate-900">{bankData.accountNumber || '—'}</p>
                  </div>
                  <div>
                    <span className="text-xs text-slate-400">IFSC Code:</span>
                    <p className="font-semibold text-slate-900">{bankData.ifscCode || '—'}</p>
                  </div>
                </div>
              )}
            </div>

            {/* KYC Documents */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Shop Registration Document</p>
                  {isEditingKyc && (
                    <label className="text-xs font-semibold text-seller-primary cursor-pointer hover:underline">
                      {uploadingDocField === 'shopDoc' ? 'Uploading...' : 'Upload / Replace'}
                      <input type="file" className="hidden" accept=".jpg,.jpeg,.png,.webp,.pdf" onChange={(e) => handleDocUpload('shopDoc', e.target.files?.[0])} />
                    </label>
                  )}
                </div>
                {renderDocPreview(profileData.shopDoc, 'Shop Document')}
              </div>

              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Authorized Signature</p>
                  {isEditingKyc && (
                    <label className="text-xs font-semibold text-seller-primary cursor-pointer hover:underline">
                      {isSaving ? 'Uploading...' : 'Upload / Replace'}
                      <input type="file" className="hidden" accept=".jpg,.jpeg,.png,.webp" onChange={handleSignatureChange} />
                    </label>
                  )}
                </div>
                {renderDocPreview(profileData.signatureImage, 'Signature')}
              </div>
            </div>
          </div>
        </div>
      </PageWrapper>
    );
  }

  if (activeSection === 'gst-pan') {
    return (
      <PageWrapper>
        <div className="w-full space-y-6 pb-12">
          <div className="bg-white p-6 md:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-seller-primary">Store Management</p>
                <h1 className="text-2xl font-bold text-slate-900 mt-1">GST &amp; PAN Details</h1>
              </div>
              <button
                type="button"
                onClick={() => setIsEditingGstPan((v) => !v)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-seller-primary text-white text-xs font-semibold hover:bg-seller-dark transition-colors"
              >
                <Pencil size={13} />
                {isEditingGstPan ? 'Close Edit' : 'Edit GST & PAN'}
              </button>
            </div>

            {isEditingGstPan ? (
              <form
                onSubmit={async (e) => {
                  await handleSave(e);
                  setIsEditingGstPan(false);
                }}
                className="grid grid-cols-1 sm:grid-cols-3 gap-4"
              >
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600">GSTIN Number</label>
                  <input
                    type="text"
                    value={profileData.gstNumber}
                    onChange={(e) => setProfileData({ ...profileData, gstNumber: e.target.value.toUpperCase() })}
                    placeholder="e.g. 22AAAAA0000A1Z5"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-semibold outline-none focus:border-seller-primary"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600">PAN Number</label>
                  <input
                    type="text"
                    value={profileData.panNumber}
                    onChange={(e) => setProfileData({ ...profileData, panNumber: e.target.value.toUpperCase() })}
                    placeholder="e.g. ABCDE1234F"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-semibold outline-none focus:border-seller-primary"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600">Primary HSN Code</label>
                  <input
                    type="text"
                    value={profileData.hsnNumber}
                    onChange={(e) => setProfileData({ ...profileData, hsnNumber: e.target.value })}
                    placeholder="e.g. 9403"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-semibold outline-none focus:border-seller-primary"
                  />
                </div>
                <div className="sm:col-span-3 flex justify-end">
                  <button type="submit" disabled={isSaving} className="px-5 py-2.5 rounded-xl bg-seller-primary text-white text-xs font-semibold hover:bg-seller-dark disabled:opacity-50">
                    {isSaving ? 'Saving...' : 'Save GST & PAN'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">GSTIN Number</p>
                  <p className="text-sm font-bold text-slate-900 mt-1">{profileData.gstNumber || 'Not Provided'}</p>
                </div>
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">PAN Number</p>
                  <p className="text-sm font-bold text-slate-900 mt-1">{profileData.panNumber || 'Not Provided'}</p>
                </div>
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Primary HSN Code</p>
                  <p className="text-sm font-bold text-slate-900 mt-1">{profileData.hsnNumber || 'Configured per product'}</p>
                </div>
              </div>
            )}

            {/* GST & PAN Document Images */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">GST Certificate Image</p>
                  {isEditingGstPan && (
                    <label className="text-xs font-semibold text-seller-primary cursor-pointer hover:underline">
                      {uploadingDocField === 'gstDoc' ? 'Uploading...' : 'Upload / Replace'}
                      <input type="file" className="hidden" accept=".jpg,.jpeg,.png,.webp,.pdf" onChange={(e) => handleDocUpload('gstDoc', e.target.files?.[0])} />
                    </label>
                  )}
                </div>
                {renderDocPreview(profileData.gstDoc, 'GST Certificate')}
              </div>

              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">PAN Card Image</p>
                  {isEditingGstPan && (
                    <label className="text-xs font-semibold text-seller-primary cursor-pointer hover:underline">
                      {uploadingDocField === 'panDoc' ? 'Uploading...' : 'Upload / Replace'}
                      <input type="file" className="hidden" accept=".jpg,.jpeg,.png,.webp,.pdf" onChange={(e) => handleDocUpload('panDoc', e.target.files?.[0])} />
                    </label>
                  )}
                </div>
                {renderDocPreview(profileData.panDoc, 'PAN Card')}
              </div>
            </div>
          </div>
        </div>
      </PageWrapper>
    );
  }

  if (activeSection === 'policies') {
    return (
      <PageWrapper>
        <div className="w-full space-y-6 pb-12">
          <div className="bg-white p-6 md:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-seller-primary">Store Management</p>
                <h1 className="text-2xl font-bold text-slate-900 mt-1">Store Policies</h1>
              </div>
              <button
                type="button"
                onClick={() => navigate('/seller/terms')}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                View Seller Terms
              </button>
            </div>
            <div className="space-y-3 text-sm">
              {[
                {
                  title: 'Return & Inspection Policy',
                  desc: 'Approved returns are picked up by assigned delivery partners and inspected before stock restoration and refund release.',
                },
                {
                  title: 'Shipping & Dispatch Policy',
                  desc: 'Orders should be packed and marked Ready for Dispatch promptly using in-app, seller-managed, or courier delivery.',
                },
                {
                  title: 'Payout & Settlement Policy',
                  desc: 'Order earnings move from pending settlement to withdrawable wallet balance once delivered and past the return window.',
                },
              ].map((item) => (
                <div key={item.title} className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                  <p className="text-sm font-bold text-slate-900">{item.title}</p>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </PageWrapper>
    );
  }

  return (
    <PageWrapper>
      <div className="w-full pb-20 px-4 md:px-0">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column (col-4): Compact Store Profile Card + Merchant Hub */}
          <div className="lg:col-span-4 space-y-6">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white rounded-2xl overflow-hidden shadow-lg shadow-slate-200/50 border border-slate-100 relative"
            >
              <div className="h-24 relative overflow-hidden">
                <img src={sellerBanner} className="absolute inset-0 w-full h-full object-cover" alt="Banner" />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent" />
              </div>

              <div className="px-5 pb-5 -mt-10 relative z-10 space-y-4">
                <div className="flex items-end justify-between gap-3">
                  <div className="relative">
                    <div className="h-20 w-20 rounded-lg bg-white p-1 shadow-lg ring-2 ring-white">
                      <div className="h-full w-full rounded-md overflow-hidden bg-slate-50 flex items-center justify-center relative">
                        {profileData.avatar ? (
                          <img src={profileData.avatar} alt="Shop Avatar" className="w-full h-full object-cover" />
                        ) : (
                          <Store size={28} className="text-slate-300" />
                        )}
                      </div>
                    </div>
                    <label className="absolute -bottom-1 -right-1 h-7 w-7 bg-seller-primary text-white rounded-lg flex items-center justify-center shadow-md cursor-pointer hover:scale-105 transition-all z-20 border-2 border-white">
                      <ImagePlus size={12} />
                      <input
                        ref={avatarInputRef}
                        type="file"
                        className="hidden"
                        onChange={handleAvatarChange}
                        accept=".jpg,.jpeg,.png,.webp,.heic,.heif"
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pb-1">
                    <span className="px-2 py-0.5 bg-seller-primary/10 text-seller-primary text-[9px] font-semibold uppercase tracking-wider rounded-md border border-seller-primary/10">
                      {profileData.tier}
                    </span>
                    <span className="flex items-center gap-1 px-2 py-0.5 bg-slate-900 text-white text-[9px] font-semibold uppercase tracking-wider rounded-md">
                      <CheckCircle2 size={10} /> Verified
                    </span>
                  </div>
                </div>

                <div className="space-y-1">
                  <h1 className="text-lg font-bold text-slate-900 tracking-tight leading-snug">{profileData.shopName}</h1>
                  <div className="space-y-1 text-slate-500 font-medium text-xs">
                    <p className="flex items-center gap-1.5">
                      <User size={12} className="text-seller-primary shrink-0" />
                      <span className="truncate">{profileData.fullName}</span>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <MapPin size={12} className="text-seller-primary shrink-0" />
                      <span className="truncate">{profileData.shopAddress.split(',')[0] || 'Warehouse'}</span>
                    </p>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 space-y-2">
                  <button
                    onClick={() => setIsEditing(!isEditing)}
                    className={`w-full py-2.5 rounded-xl font-semibold text-xs uppercase tracking-wider transition-all border ${isEditing ? 'bg-slate-50 text-slate-600 border-slate-200' : 'bg-seller-primary text-white border-seller-primary hover:bg-seller-dark active:scale-95 shadow-sm'}`}
                  >
                    {isEditing ? 'Discard Changes' : 'Manage Profile'}
                  </button>
                  <p className="text-[10px] font-medium text-slate-400 text-center">
                    <Calendar size={10} className="inline mr-1" /> Member Since {profileData.joinDate}
                  </p>
                </div>
              </div>
            </motion.div>

            {/* Quick Actions Sidebar */}
            <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-5">
              <div className="space-y-0.5">
                <h3 className="text-base font-semibold text-slate-900 tracking-tight">Merchant Hub</h3>
                <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest">System Control</p>
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {[
                  { label: 'Analytics', icon: <BarChart3 size={16} />, path: '/seller/reports/sales', color: 'bg-blue-50 text-blue-600' },
                  { label: 'Finances', icon: <CreditCard size={16} />, path: '/seller/wallet', color: 'bg-emerald-50 text-emerald-600' },
                  { label: 'Settings', icon: <Settings size={16} />, path: '/seller/profile', color: 'bg-slate-50 text-slate-600' },
                  { label: 'System', icon: <Bell size={16} />, path: '/seller/notifications', color: 'bg-rose-50 text-rose-600' },
                ].map((tool, i) => (
                  <button
                    key={i}
                    onClick={() => navigate(tool.path)}
                    className="flex items-center justify-between p-3 rounded-xl bg-slate-50/50 hover:bg-white border border-transparent hover:border-slate-100 transition-all group"
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-lg ${tool.color} flex items-center justify-center transition-transform group-hover:scale-110`}>
                        {tool.icon}
                      </div>
                      <span className="text-[10px] font-semibold text-slate-700 uppercase tracking-widest">{tool.label}</span>
                    </div>
                    <ChevronRight size={14} className="text-slate-300 group-hover:translate-x-1 transition-transform" />
                  </button>
                ))}
              </div>
              <button
                onClick={() => logout()}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-slate-800 text-white hover:bg-slate-700 transition-all font-semibold text-[10px] uppercase tracking-widest shadow-sm"
              >
                <LogOut size={14} /> Terminate Session
              </button>
            </div>
          </div>

          {/* Right Column (col-8): Main Info / Form */}
          <div className="lg:col-span-8 space-y-6">
            {activeSection === 'business-info' && (
              <div className="bg-white p-6 md:p-8 rounded-[2rem] border border-slate-200 shadow-sm space-y-6">
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-seller-primary">Store Management</p>
                    <h3 className="text-lg font-bold text-slate-900 mt-0.5">Business Information</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => { navigate('/seller/profile'); setIsEditing(true); }}
                    className="px-4 py-2 rounded-xl bg-seller-primary text-white text-xs font-semibold hover:bg-seller-dark transition-colors"
                  >
                    Edit Details
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  {[
                    { label: 'Store / Shop Name', value: profileData.shopName || '—' },
                    { label: 'Owner / Contact Name', value: profileData.fullName || '—' },
                    { label: 'Business Email', value: profileData.email || '—' },
                    { label: 'Contact Phone', value: profileData.phone || '—' },
                    { label: 'Store Address', value: profileData.shopAddress || profileData.location?.address || '—' },
                    { label: 'City / State / Pincode', value: [profileData.location?.city, profileData.location?.state, profileData.location?.zipCode].filter(Boolean).join(', ') || '—' },
                    { label: 'Service Region', value: String(profileData.region || 'pan_india').replace(/_/g, ' ').toUpperCase() },
                    { label: 'Seller Tier', value: profileData.tier },
                  ].map((field) => (
                    <div key={field.label} className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{field.label}</p>
                      <p className="text-sm font-semibold text-slate-900 mt-1 break-words">{field.value}</p>
                    </div>
                  ))}
                </div>
                <div className="pt-2">
                  <p className="text-xs font-bold text-slate-700 mb-2">Delivery Capabilities</p>
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(profileData.deliveryCapabilities || {}).filter(([, v]) => Boolean(v)).length > 0 ? (
                      Object.entries(profileData.deliveryCapabilities)
                        .filter(([, v]) => Boolean(v))
                        .map(([k]) => (
                          <span key={k} className="px-3 py-1 rounded-full bg-teal-50 text-[#189D91] border border-teal-100 text-xs font-semibold capitalize">
                            {k.replace(/([A-Z])/g, ' $1').trim()}
                          </span>
                        ))
                    ) : (
                      <span className="text-xs text-slate-400">Standard Delivery enabled</span>
                    )}
                  </div>
                </div>
              </div>
            )}

            {activeSection === 'kyc' && (
              <div className="bg-white p-6 md:p-8 rounded-[2rem] border border-slate-200 shadow-sm space-y-6">
                <div className="border-b border-slate-100 pb-4">
                  <p className="text-[10px] font-black uppercase tracking-[0.2em] text-seller-primary">Store Management</p>
                  <h3 className="text-lg font-bold text-slate-900 mt-0.5">KYC &amp; Verification</h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Account Approval Status</p>
                    <p className="text-sm font-bold text-slate-900 capitalize mt-1">{profileData.status}</p>
                  </div>
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Vendor Verification Badge</p>
                    <p className="text-sm font-bold text-slate-900 capitalize mt-1">
                      {String(profileData.verificationStatus || 'unverified').replace(/_/g, ' ')}
                    </p>
                  </div>
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Bank Account KYC</p>
                    <p className="text-sm font-bold text-slate-900 mt-1">
                      {hasBankDetails ? `${bankData.bankName || 'Bank'} •••• ${bankData.accountNumber.slice(-4)}` : 'Not Added Yet'}
                    </p>
                  </div>
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Shop Registration Document</p>
                    {profileData.shopDoc ? (
                      <a href={profileData.shopDoc} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-seller-primary hover:underline mt-1 inline-block">
                        View Uploaded Document
                      </a>
                    ) : (
                      <p className="text-xs text-slate-400 mt-1">No shop document uploaded</p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {activeSection === 'gst-pan' && (
              <div className="bg-white p-6 md:p-8 rounded-[2rem] border border-slate-200 shadow-sm space-y-6">
                <div className="border-b border-slate-100 pb-4">
                  <p className="text-[10px] font-black uppercase tracking-[0.2em] text-seller-primary">Store Management</p>
                  <h3 className="text-lg font-bold text-slate-900 mt-0.5">GST &amp; PAN Details</h3>
                </div>
                <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-600">GSTIN Number</label>
                    <input
                      type="text"
                      value={profileData.gstNumber}
                      onChange={(e) => setProfileData({ ...profileData, gstNumber: e.target.value.toUpperCase() })}
                      placeholder="e.g. 22AAAAA0000A1Z5"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-semibold outline-none focus:border-seller-primary"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-600">PAN Number</label>
                    <input
                      type="text"
                      value={profileData.panNumber}
                      onChange={(e) => setProfileData({ ...profileData, panNumber: e.target.value.toUpperCase() })}
                      placeholder="e.g. ABCDE1234F"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-semibold outline-none focus:border-seller-primary"
                    />
                  </div>
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Primary HSN Code</p>
                    <p className="text-sm font-semibold text-slate-900 mt-1">{profileData.hsnNumber || 'Configured per product'}</p>
                  </div>
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-1">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Tax Certificates</p>
                    <div className="flex flex-wrap gap-3 pt-1">
                      {profileData.gstDoc ? (
                        <a href={profileData.gstDoc} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-seller-primary hover:underline">
                          GST Certificate
                        </a>
                      ) : (
                        <span className="text-xs text-slate-400">No GST Doc</span>
                      )}
                      {profileData.panDoc ? (
                        <a href={profileData.panDoc} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-seller-primary hover:underline">
                          PAN Card
                        </a>
                      ) : (
                        <span className="text-xs text-slate-400">No PAN Doc</span>
                      )}
                    </div>
                  </div>
                  <div className="sm:col-span-2 flex justify-end pt-2">
                    <button
                      type="submit"
                      disabled={isSaving}
                      className="px-5 py-2.5 rounded-xl bg-seller-primary text-white text-xs font-semibold hover:bg-seller-dark transition-colors disabled:opacity-50"
                    >
                      {isSaving ? 'Saving...' : 'Save GST & PAN'}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {activeSection === 'policies' && (
              <div className="bg-white p-6 md:p-8 rounded-[2rem] border border-slate-200 shadow-sm space-y-5">
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-seller-primary">Store Management</p>
                    <h3 className="text-lg font-bold text-slate-900 mt-0.5">Store Policies</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/seller/terms')}
                    className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    View Seller Terms
                  </button>
                </div>
                <div className="space-y-3 text-sm">
                  {[
                    {
                      title: 'Return & Inspection Policy',
                      desc: 'Approved returns are picked up by assigned delivery partners and inspected before stock restoration and refund release.',
                    },
                    {
                      title: 'Shipping & Dispatch Policy',
                      desc: 'Orders should be packed and marked Ready for Dispatch promptly using in-app, seller-managed, or courier delivery.',
                    },
                    {
                      title: 'Payout & Settlement Policy',
                      desc: 'Order earnings move from pending settlement to withdrawable wallet balance once delivered and past the return window.',
                    },
                  ].map((item) => (
                    <div key={item.title} className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                      <p className="text-sm font-bold text-slate-900">{item.title}</p>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">{item.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeSection === 'store-profile' && (
            <AnimatePresence mode="wait">
              {isEditing ? (
                <motion.div 
                  key="edit-form"
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  className="bg-white p-6 md:p-10 rounded-[2rem] border border-slate-200 shadow-sm space-y-8"
                >
                  <div className="flex items-center gap-3 pb-2 border-b border-slate-50">
                     <div className="w-10 h-10 bg-seller-light/40 rounded-xl flex items-center justify-center text-seller-primary">
                        <Pencil size={20} />
                     </div>
                     <h3 className="text-lg md:text-xl font-semibold text-slate-900 tracking-tight">Personal &amp; Business Info</h3>
                  </div>
                  
                  <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8">
                     <div className="space-y-1.5">
                        <label className="text-[10px] font-semibold text-slate-600 uppercase tracking-wider ml-1">Shop Name</label>
                        <input type="text" value={profileData.shopName} onChange={(e) => setProfileData({...profileData, shopName: e.target.value})} className="w-full bg-slate-50 border-none rounded-xl px-5 py-3.5 text-sm font-semibold focus:ring-2 focus:ring-seller-primary/10 transition-all outline-none" />
                     </div>
                     <div className="space-y-1.5">
                        <label className="text-[10px] font-semibold text-slate-600 uppercase tracking-wider ml-1">Full Name</label>
                        <input type="text" value={profileData.fullName} onChange={(e) => setProfileData({...profileData, fullName: e.target.value})} className="w-full bg-slate-50 border-none rounded-xl px-5 py-3.5 text-sm font-semibold focus:ring-2 focus:ring-seller-primary/10 transition-all outline-none" />
                     </div>
                     <div className="space-y-1.5">
                        <label className="text-[10px] font-semibold text-slate-600 uppercase tracking-wider ml-1">Email Address</label>
                        <input type="email" value={profileData.email} onChange={(e) => setProfileData({...profileData, email: e.target.value})} className="w-full bg-slate-50 border-none rounded-xl px-5 py-3.5 text-sm font-semibold focus:ring-2 focus:ring-seller-primary/10 transition-all outline-none" />
                     </div>
                     <div className="space-y-1.5">
                        <label className="text-[10px] font-semibold text-slate-600 uppercase tracking-wider ml-1">Phone Number</label>
                        <input type="tel" value={profileData.phone} onChange={(e) => setProfileData({...profileData, phone: e.target.value})} className="w-full bg-slate-50 border-none rounded-xl px-5 py-3.5 text-sm font-semibold focus:ring-2 focus:ring-seller-primary/10 transition-all outline-none" />
                     </div>
                     <div className="space-y-2 md:col-span-2">
                        <label className="text-[10px] font-semibold text-slate-600 uppercase tracking-wider ml-1">Pin Store Location on Map</label>
                        <LocationPicker
                          latitude={profileData.location?.latitude}
                          longitude={profileData.location?.longitude}
                          onLocationSelect={handleLocationSelect}
                        />
                     </div>
                     <div className="space-y-1.5 md:col-span-2">
                        <label className="text-[10px] font-semibold text-slate-600 uppercase tracking-wider ml-1">Store / Street Address</label>
                        <textarea value={profileData.shopAddress} onChange={(e) => setProfileData({...profileData, shopAddress: e.target.value})} className="w-full bg-slate-50 border-none rounded-xl px-5 py-3.5 text-sm font-semibold focus:ring-2 focus:ring-seller-primary/10 transition-all outline-none h-24 resize-none" />
                     </div>
                     <div className="space-y-1.5">
                        <label className="text-[10px] font-semibold text-slate-600 uppercase tracking-wider ml-1">City</label>
                        <input type="text" placeholder="e.g. Indore" value={profileData.location?.city || ''} onChange={(e) => setProfileData({...profileData, location: {...profileData.location, city: e.target.value}})} className="w-full bg-slate-50 border-none rounded-xl px-5 py-3.5 text-sm font-semibold focus:ring-2 focus:ring-seller-primary/10 transition-all outline-none" />
                     </div>
                     <div className="space-y-1.5">
                        <label className="text-[10px] font-semibold text-slate-600 uppercase tracking-wider ml-1">State</label>
                        <input type="text" placeholder="e.g. Madhya Pradesh" value={profileData.location?.state || ''} onChange={(e) => setProfileData({...profileData, location: {...profileData.location, state: e.target.value}})} className="w-full bg-slate-50 border-none rounded-xl px-5 py-3.5 text-sm font-semibold focus:ring-2 focus:ring-seller-primary/10 transition-all outline-none" />
                     </div>
                     <div className="space-y-1.5">
                        <label className="text-[10px] font-semibold text-slate-600 uppercase tracking-wider ml-1">Pincode</label>
                        <input type="text" maxLength={6} placeholder="6-digit pincode" value={profileData.location?.zipCode || ''} onChange={(e) => setProfileData({...profileData, location: {...profileData.location, zipCode: e.target.value.replace(/\D/g, '').slice(0, 6)}})} className="w-full bg-slate-50 border-none rounded-xl px-5 py-3.5 text-sm font-semibold focus:ring-2 focus:ring-seller-primary/10 transition-all outline-none" />
                     </div>
                     <div className="space-y-1.5">
                        <label className="text-[10px] font-semibold text-slate-600 uppercase tracking-wider ml-1">GSTIN Number</label>
                        <input type="text" value={profileData.gstNumber} onChange={(e) => setProfileData({...profileData, gstNumber: e.target.value})} className="w-full bg-slate-50 border-none rounded-xl px-5 py-3.5 text-sm font-semibold focus:ring-2 focus:ring-seller-primary/10 transition-all outline-none" />
                     </div>
                     <div className="space-y-1.5">
                        <label className="text-[10px] font-semibold text-slate-600 uppercase tracking-wider ml-1">PAN Card Number</label>
                        <input type="text" value={profileData.panNumber} onChange={(e) => setProfileData({...profileData, panNumber: e.target.value})} className="w-full bg-slate-50 border-none rounded-xl px-5 py-3.5 text-sm font-semibold focus:ring-2 focus:ring-seller-primary/10 transition-all outline-none" />
                     </div>
                     <div className="md:col-span-2 pt-2">
                         <button type="submit" disabled={isSaving} className="w-full py-4 bg-seller-primary text-white rounded-xl font-semibold text-[10px] uppercase tracking-widest shadow-xl shadow-seller-primary/20 hover:bg-seller-dark transition-all flex items-center justify-center gap-3">
                           {isSaving ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Save size={18} />}
                           {isSaving ? 'Processing...' : 'Apply Changes'}
                        </button>
                     </div>
                  </form>
                </motion.div>
              ) : (
                <motion.div 
                  key="view-info"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="space-y-6 md:space-y-8"
                >
                  {/* Stats Row */}
                  <div className="grid grid-cols-3 gap-3 md:gap-6">
                     {[
                       { label: 'Revenue', value: stats.revenue >= 100000 ? `₹${(stats.revenue / 100000).toFixed(1)}L` : `₹${stats.revenue.toLocaleString()}`, icon: <ShoppingBag size={18} />, color: 'text-seller-primary', bg: 'bg-seller-primary/5' },
                       { label: 'Rating', value: `${stats.rating}/5`, icon: <Star size={18} />, color: 'text-amber-500', bg: 'bg-amber-50' },
                       { label: 'Service', value: `${stats.service}%`, icon: <Zap size={18} />, color: 'text-emerald-600', bg: 'bg-emerald-50' }
                     ].map((stat, i) => (
                       <div key={i} className="bg-white p-3.5 md:p-6 rounded-[1.5rem] md:rounded-[1.8rem] border border-slate-100 shadow-sm flex flex-col md:flex-row items-center gap-2 md:gap-4 group">
                          <div className={`w-8 h-8 md:w-11 md:h-11 rounded-xl ${stat.bg} ${stat.color} flex items-center justify-center shrink-0`}>
                             {stat.icon}
                          </div>
                          <div className="text-center md:text-left">
                             <p className="text-[8px] md:text-[9px] font-semibold text-slate-400 uppercase tracking-widest leading-none mb-1">{stat.label}</p>
                             <h4 className="text-sm md:text-xl font-semibold text-slate-900 tracking-tight leading-none">{stat.value}</h4>
                          </div>
                       </div>
                     ))}
                  </div>

                  {/* Merchant Details Card */}
                  <div className="bg-white p-6 md:p-8 rounded-[2rem] md:rounded-[2.5rem] border border-slate-100 shadow-sm space-y-8 relative overflow-hidden">
                     <h3 className="text-base md:text-lg font-semibold text-slate-900 tracking-tight flex items-center gap-3">
                        <div className="w-1.5 h-5 md:h-6 bg-seller-primary rounded-full" />
                        Merchant Identification
                     </h3>
                     <div className="grid grid-cols-1 md:grid-cols-2 gap-y-5 md:gap-y-6 gap-x-8 md:gap-x-10">
                        {[
                          { label: 'Registered Email', value: profileData.email, icon: <Mail size={14} /> },
                          { label: 'Merchant Hotline', value: profileData.phone, icon: <Phone size={14} /> },
                          { label: 'GST Identification', value: profileData.gstNumber, icon: <CheckCircle2 size={14} /> },
                          { label: 'Tax Identity (PAN)', value: profileData.panNumber, icon: <CreditCard size={14} /> },
                          { label: 'Primary Fulfillment Center', value: profileData.shopAddress, icon: <MapPin size={14} />, full: true },
                        ].map((field, i) => (
                          <div key={i} className={`${field.full ? 'md:col-span-2' : ''} space-y-1`}>
                             <div className="flex items-center gap-2 text-slate-400 font-semibold text-[8px] md:text-[9px] uppercase tracking-widest">
                                {field.icon} {field.label}
                             </div>
                             <p className="text-[12px] md:text-sm font-semibold text-slate-900 truncate">
                                {field.value || 'N/A'}
                             </p>
                          </div>
                        ))}
                     </div>
                  </div>

                  {/* Compliance Section */}
                  <div className="bg-slate-50/50 p-6 md:p-8 rounded-[2rem] md:rounded-[2.5rem] border border-slate-200/50 space-y-6">
                     <div className="flex items-center justify-between">
                        <h3 className="text-[10px] md:text-xs font-semibold text-slate-900 uppercase tracking-[0.2em] flex items-center gap-2">
                           <Lock size={14} className="text-seller-primary" /> Security &amp; Compliance
                        </h3>
                        <span className="px-2 py-0.5 bg-emerald-100 text-emerald-600 text-[7px] md:text-[8px] font-semibold uppercase tracking-widest rounded-md border border-emerald-200/50">Lvl 3 Secure</span>
                     </div>
                     <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        {[
                          { title: 'Privacy', val: 'E2E Encryption', icon: <ShieldCheck size={14} /> },
                          { title: 'Tax Flow', val: 'Verified Q1', icon: <FileText size={14} /> },
                          { title: 'Identity', val: 'KYC Tier 2', icon: <Globe size={14} /> }
                        ].map((item, i) => (
                          <div key={i} className="bg-white px-4 py-3.5 rounded-xl border border-slate-100 shadow-sm flex items-center gap-3">
                             <div className="text-seller-primary opacity-60 shrink-0">{item.icon}</div>
                             <div>
                                <p className="text-[7px] md:text-[8px] font-semibold text-slate-400 uppercase tracking-widest leading-none mb-0.5">{item.title}</p>
                                <p className="text-[9px] md:text-[10px] font-semibold text-slate-900 uppercase tracking-widest leading-none">{item.val}</p>
                             </div>
                          </div>
                        ))}
                     </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
            )}

            {/* Bank Account Details Card — always visible */}
            <div className="bg-white p-6 md:p-8 rounded-[2rem] md:rounded-[2.5rem] border border-slate-100 shadow-sm space-y-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-1.5 h-5 md:h-6 bg-seller-primary rounded-full" />
                  <h3 className="text-base md:text-lg font-semibold text-slate-900 tracking-tight">Bank Account Details</h3>
                </div>
                <button
                  onClick={() => setIsEditingBank(!isEditingBank)}
                  className={`px-4 py-2 rounded-xl font-semibold text-[9px] uppercase tracking-widest transition-all border ${
                    isEditingBank
                      ? 'bg-slate-50 text-slate-500 border-slate-200'
                      : 'bg-seller-primary text-white border-seller-primary hover:bg-seller-dark active:scale-95'
                  }`}
                >
                  {isEditingBank ? 'Cancel' : hasBankDetails ? 'Edit Details' : 'Add Details'}
                </button>
              </div>

              {/* Warning if bank details not set */}
              {!hasBankDetails && !isEditingBank && (
                <div className="flex items-start gap-3 p-4 bg-amber-50 border border-amber-200 rounded-xl">
                  <div className="w-5 h-5 rounded-full bg-amber-500 text-white flex items-center justify-center text-[9px] font-black shrink-0 mt-0.5">!</div>
                  <div>
                    <p className="text-xs font-bold text-amber-800">Bank details required for withdrawals</p>
                    <p className="text-[10px] text-amber-700 mt-0.5">Add your bank account details before requesting a payout from your wallet.</p>
                  </div>
                </div>
              )}

              {isEditingBank ? (
                <form onSubmit={handleSaveBank} className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-semibold text-slate-600 uppercase tracking-wider ml-1">Account Holder Name</label>
                    <input
                      type="text"
                      value={bankData.accountHolderName}
                      onChange={(e) => setBankData({...bankData, accountHolderName: e.target.value})}
                      placeholder="Full name as on bank account"
                      className="w-full bg-slate-50 border-none rounded-xl px-5 py-3.5 text-sm font-semibold focus:ring-2 focus:ring-seller-primary/10 transition-all outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-semibold text-slate-600 uppercase tracking-wider ml-1">Bank Name <span className="text-red-400">*</span></label>
                    <input
                      type="text"
                      required
                      value={bankData.bankName}
                      onChange={(e) => setBankData({...bankData, bankName: e.target.value})}
                      placeholder="e.g. State Bank of India"
                      className="w-full bg-slate-50 border-none rounded-xl px-5 py-3.5 text-sm font-semibold focus:ring-2 focus:ring-seller-primary/10 transition-all outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-semibold text-slate-600 uppercase tracking-wider ml-1">Account Number <span className="text-red-400">*</span></label>
                    <input
                      type="text"
                      required
                      value={bankData.accountNumber}
                      onChange={(e) => setBankData({...bankData, accountNumber: e.target.value.replace(/\D/g, '')})}
                      placeholder="Enter account number"
                      className="w-full bg-slate-50 border-none rounded-xl px-5 py-3.5 text-sm font-semibold focus:ring-2 focus:ring-seller-primary/10 transition-all outline-none font-mono"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-semibold text-slate-600 uppercase tracking-wider ml-1">IFSC Code <span className="text-red-400">*</span></label>
                    <input
                      type="text"
                      required
                      value={bankData.ifscCode}
                      onChange={(e) => setBankData({...bankData, ifscCode: e.target.value.toUpperCase()})}
                      placeholder="e.g. SBIN0001234"
                      maxLength={11}
                      className="w-full bg-slate-50 border-none rounded-xl px-5 py-3.5 text-sm font-semibold focus:ring-2 focus:ring-seller-primary/10 transition-all outline-none font-mono"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <button
                      type="submit"
                      disabled={isSavingBank}
                      className="w-full py-4 bg-seller-primary text-white rounded-xl font-semibold text-[10px] uppercase tracking-widest shadow-xl shadow-seller-primary/20 hover:bg-seller-dark transition-all flex items-center justify-center gap-3"
                    >
                      {isSavingBank ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Save size={18} />}
                      {isSavingBank ? 'Saving...' : 'Save Bank Details'}
                    </button>
                  </div>
                </form>
              ) : hasBankDetails ? (
                <div className="grid grid-cols-2 gap-y-4 gap-x-6">
                  {[
                    { label: 'Account Holder', value: bankData.accountHolderName || 'N/A' },
                    { label: 'Bank Name', value: bankData.bankName },
                    { label: 'Account Number', value: 'X'.repeat(Math.max(0, bankData.accountNumber.length - 4)) + bankData.accountNumber.slice(-4) },
                    { label: 'IFSC Code', value: bankData.ifscCode },
                  ].map((field, i) => (
                    <div key={i} className="space-y-0.5">
                      <p className="text-[9px] font-semibold text-slate-400 uppercase tracking-widest">{field.label}</p>
                      <p className="text-sm font-semibold text-slate-900 font-mono">{field.value}</p>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>

            {/* Signature Upload Card */}
            <div className="bg-white p-6 md:p-8 rounded-[2rem] md:rounded-[2.5rem] border border-slate-100 shadow-sm space-y-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-1.5 h-5 md:h-6 bg-seller-primary rounded-full" />
                  <h3 className="text-base md:text-lg font-semibold text-slate-900 tracking-tight">Authorized Signature</h3>
                </div>
                <button
                  type="button"
                  onClick={() => signatureInputRef.current?.click()}
                  className="px-4 py-2 bg-seller-primary text-white hover:bg-seller-dark border border-seller-primary active:scale-95 rounded-xl font-semibold text-[9px] uppercase tracking-widest transition-all"
                >
                  Upload Signature
                </button>
                <input
                  type="file"
                  ref={signatureInputRef}
                  onChange={handleSignatureChange}
                  accept="image/*"
                  className="hidden"
                />
              </div>

              {/* Signature Preview */}
              <div className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50/50 min-h-[140px]">
                {profileData.signatureImage ? (
                  <div className="flex flex-col items-center gap-3 w-full">
                    <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-100 max-w-[280px]">
                      <img 
                        src={profileData.signatureImage} 
                        alt="Seller Signature" 
                        className="max-h-[60px] object-contain mx-auto" 
                      />
                    </div>
                    <p className="text-[9px] font-semibold text-slate-400 uppercase tracking-widest">Active Signature Image</p>
                  </div>
                ) : (
                  <div className="text-center space-y-2">
                    <p className="text-xs font-bold text-slate-500">No Signature Uploaded</p>
                    <p className="text-[10px] text-slate-400 max-w-xs mx-auto">Upload a clean signature image with a white background. This signature will appear on tax invoices.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </PageWrapper>
  );
};

export default SellerProfile;
