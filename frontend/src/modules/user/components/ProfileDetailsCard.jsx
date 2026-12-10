import React from 'react';
import { Link } from 'react-router-dom';
import { FiEdit3, FiCheckCircle, FiClock } from 'react-icons/fi';

const ProfileDetailsCard = ({ user, isEnterprise, memberSince, addresses = [] }) => {
  const defaultAddress = addresses.find((a) => a.isDefault) || addresses[0];
  const hasBusinessDetails =
    isEnterprise ||
    user?.businessDetails?.shopName ||
    user?.businessDetails?.gstNumber ||
    user?.businessDetails?.taxationCode;

  return (
    <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm p-5 sm:p-6 space-y-6">
      <div className="flex items-center justify-between gap-3 border-b border-gray-100 pb-4">
        <div>
          <h3 className="text-base sm:text-lg font-sans font-extrabold text-slate-900">
            Personal &amp; Registration Details
          </h3>
          <p className="text-xs text-gray-500">
            Your account and registration information
          </p>
        </div>
        <Link
          to="/profile/edit"
          state={{ from: { label: 'My Profile', path: '/profile?tab=profile' } }}
          className="px-4 py-2 rounded-xl bg-[#189D91] hover:bg-[#14847a] text-white text-xs font-bold flex items-center gap-1.5 shrink-0"
        >
          <FiEdit3 size={13} /> Edit Profile
        </Link>
      </div>

      {/* Personal & Account Details */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-100">
          <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider">Full Name</p>
          <p className="text-sm font-bold text-slate-800 mt-1">{user?.fullName || user?.name || '—'}</p>
        </div>

        <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-100">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider">Email</p>
            {user?.isEmailVerified && (
              <span className="inline-flex items-center gap-1 text-[9px] font-black text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-full">
                <FiCheckCircle size={10} /> Verified
              </span>
            )}
          </div>
          <p className="text-sm font-bold text-slate-800 mt-1 truncate">{user?.email || '—'}</p>
        </div>

        <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-100">
          <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider">Phone</p>
          <p className="text-sm font-bold text-slate-800 mt-1">{user?.phone || 'Not added'}</p>
        </div>

        <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-100">
          <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider">Account Type</p>
          <p className="text-sm font-bold text-slate-800 mt-1">
            {isEnterprise ? 'B2B Enterprise' : 'Normal Customer (B2C)'}
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-100">
          <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider">Member Since</p>
          <p className="text-sm font-bold text-slate-800 mt-1">{memberSince}</p>
        </div>

        <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-100">
          <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider">Referral Code</p>
          <p className="text-sm font-mono font-bold text-[#189D91] mt-1">{user?.referralCode || '—'}</p>
        </div>
      </div>

      {/* Business / Registration Details (when Enterprise or populated) */}
      {hasBusinessDetails && (
        <div className="pt-4 border-t border-gray-100 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-black uppercase tracking-widest text-[#189D91]">
              Business &amp; Registration Details
            </p>
            {user?.businessDetails?.isVerified ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-black uppercase">
                <FiCheckCircle size={11} /> Verified Business
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-[10px] font-bold uppercase">
                <FiClock size={11} /> Verification Pending
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-100">
              <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider">Business / Shop Name</p>
              <p className="text-sm font-bold text-slate-800 mt-1">{user?.businessDetails?.shopName || 'Not provided'}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-100">
              <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider">GST Number</p>
              <p className="text-sm font-mono font-bold text-slate-800 mt-1">{user?.businessDetails?.gstNumber || 'Not linked'}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-100">
              <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider">Taxation Code</p>
              <p className="text-sm font-mono font-bold text-slate-800 mt-1">{user?.businessDetails?.taxationCode || 'Not provided'}</p>
            </div>
          </div>
        </div>
      )}

      {/* Primary Saved Address */}
      {defaultAddress && (
        <div className="pt-4 border-t border-gray-100 space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-black uppercase tracking-widest text-gray-400">Primary Address</p>
            <Link
              to="/addresses"
              state={{ from: { label: 'My Profile', path: '/profile?tab=profile' } }}
              className="text-xs font-bold text-[#189D91] hover:underline"
            >
              Manage Addresses →
            </Link>
          </div>
          <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-100 text-xs text-slate-700 space-y-1">
            <p className="font-bold text-slate-900">
              {defaultAddress.fullName} ({defaultAddress.addressType || 'Home'})
            </p>
            <p className="leading-relaxed">
              {[defaultAddress.fullAddress, defaultAddress.landmark, defaultAddress.city, defaultAddress.state].filter(Boolean).join(', ')}
              {defaultAddress.pincode ? ` – ${defaultAddress.pincode}` : ''}
            </p>
            {defaultAddress.mobileNumber && (
              <p className="text-gray-500 font-medium">
                Phone: +91 {defaultAddress.mobileNumber}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default ProfileDetailsCard;
