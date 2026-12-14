import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useNavigate, Link } from 'react-router-dom';
import { FiArrowLeft, FiUpload, FiCheck, FiUser, FiMail, FiPhone } from 'react-icons/fi';
import { useUser } from '../data/UserContext';
import api from '../../../shared/utils/api';
import { uploadImage } from '../../../shared/utils/upload';
import { toast } from 'react-hot-toast';
import ProfileSidebar from '../components/ProfileSidebar';
import ProfileBreadcrumb from '../components/ProfileBreadcrumb';
import SubscriptionModal from '../components/SubscriptionModal';
import B2CSubscriptionModal from '../components/B2CSubscriptionModal';

const EditProfile = () => {
  const navigate = useNavigate();
  const { user: currentUser, setUser, logout, addresses } = useUser();
  const [isSaving, setIsSaving] = useState(false);
  const [isSubscriptionModalOpen, setIsSubscriptionModalOpen] = useState(false);
  const [isB2CModalOpen, setIsB2CModalOpen] = useState(false);

  const userTypeStr = String(currentUser?.userType || '').toLowerCase();
  const isEnterprise = userTypeStr === 'enterpriser' || userTypeStr === 'enterprise';
  const isProActive = isEnterprise && currentUser?.subscription?.status === 'active' && currentUser?.subscription?.endDate && new Date(currentUser.subscription.endDate) > new Date();
  const isB2CActive = !isEnterprise && currentUser?.b2cSubscription?.status === 'active' && currentUser?.b2cSubscription?.endDate && new Date(currentUser.b2cSubscription.endDate) > new Date();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };
  const [profile, setProfile] = useState({
    name: "",
    email: "",
    phone: "",
    avatar: ""
  });

  useEffect(() => {
    if (currentUser) {
      setProfile({
        name: currentUser.fullName || currentUser.name || "",
        email: currentUser.email || "",
        phone: currentUser.phone || "",
        avatar: currentUser.avatar || ""
      });
    }
  }, [currentUser]);

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    setIsSaving(true);
    try {
      const { data } = await api.put('/auth/user/profile', {
        fullName: profile.name,
        email: profile.email,
        phone: profile.phone,
        avatar: profile.avatar
      });
      if (data.success && data.data) {
        let storedAuth = {};
        try {
          storedAuth = JSON.parse(localStorage.getItem('riddha_user') || '{}') || {};
        } catch {
          storedAuth = {};
        }
        setUser((prev) => {
          const base = prev || currentUser || storedAuth || {};
          return {
            ...storedAuth,
            ...base,
            fullName: data.data.fullName,
            email: data.data.email,
            phone: data.data.phone,
            avatar: data.data.avatar,
            role: base.role || data.data.role || 'user',
            token: base.token || storedAuth.token,
            refreshToken: base.refreshToken || storedAuth.refreshToken,
          };
        });
        toast.success('Profile updated successfully!');
        navigate('/profile?tab=profile');
      }
    } catch (err) {
      console.error('Update failed:', err);
      toast.error(err.response?.data?.error || 'Failed to update profile');
    } finally {
      setIsSaving(false);
    }
  };

  const handleAvatarChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      setIsSaving(true);
      const url = await uploadImage(file);
      setProfile(prev => ({ ...prev, avatar: url }));
      toast.success('Avatar uploaded!');
    } catch (err) {
      console.error('Upload failed:', err);
      toast.error('Avatar upload failed');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="min-h-screen bg-[#F4F6F9] pb-[calc(6.5rem+env(safe-area-inset-bottom,0px))] md:pb-16"
    >
      <div className="w-full px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 space-y-4 sm:space-y-6">
        <ProfileBreadcrumb currentLabel="Edit Profile" />

        <div className="flex flex-col lg:flex-row gap-6 items-start">
          {/* Profile Sidebar */}
          <aside className="w-full lg:w-72 shrink-0">
            <ProfileSidebar
              user={currentUser}
              isEnterprise={isEnterprise}
              isProActive={isProActive}
              isB2CActive={isB2CActive}
              activeTab="profile"
              onSelectTab={(tabId) => navigate(`/profile?tab=${tabId}`)}
              onOpenSubscription={() => {
                if (isEnterprise) setIsSubscriptionModalOpen(true);
                else setIsB2CModalOpen(true);
              }}
              onLogout={handleLogout}
              addressesCount={addresses?.length || 0}
            />
          </aside>

          {/* Right Panel: Edit Profile Form */}
          <main className="flex-1 min-w-0 w-full space-y-6">
            {/* Header Card */}
            <div className="flex items-center justify-between bg-white p-4 md:p-5 rounded-2xl border border-gray-200/80 shadow-sm">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => navigate('/profile?tab=profile')}
                  className="p-2.5 rounded-xl bg-gray-50 hover:bg-gray-100 text-slate-700 transition-colors cursor-pointer"
                >
                  <FiArrowLeft className="h-5 w-5" />
                </button>
                <div>
                  <h1 className="text-lg md:text-xl font-black text-slate-800 tracking-tight">Edit Profile</h1>
                  <p className="text-xs text-gray-400 font-medium">Update your personal details & avatar</p>
                </div>
              </div>
              <Link to="/profile?tab=profile" className="text-xs font-bold text-[#189D91] hover:underline">
                Back to Profile
              </Link>
            </div>

            {/* Main Form Card */}
            <div className="bg-white rounded-3xl p-6 md:p-10 border border-gray-200/80 shadow-sm space-y-8">
          {/* Avatar Section */}
          <div className="flex flex-col items-center gap-3">
            <div className="relative group">
              <div className="h-24 w-24 md:h-32 md:w-32 rounded-3xl bg-[#189D91]/10 flex items-center justify-center border-4 border-white shadow-xl overflow-hidden relative">
                {profile.avatar ? (
                  <img src={profile.avatar} alt="Profile" className="h-full w-full object-cover" />
                ) : (
                  <span className="text-3xl font-black text-[#189D91]">
                    {(profile.name || 'U').slice(0, 2).toUpperCase()}
                  </span>
                )}
                {isSaving && (
                  <div className="absolute inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center">
                    <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  </div>
                )}
              </div>
              <label className="absolute -bottom-2 -right-2 h-10 w-10 bg-[#189D91] hover:bg-[#14847a] text-white rounded-2xl flex items-center justify-center shadow-lg border-2 border-white cursor-pointer transition-all active:scale-90">
                <FiUpload className="h-4 w-4" />
                <input type="file" className="hidden" onChange={handleAvatarChange} accept="image/*" />
              </label>
            </div>
            <div className="text-center space-y-0.5">
              <p className="text-[10px] font-black uppercase tracking-widest text-[#189D91]">Profile Picture</p>
              <p className="text-xs text-gray-400 font-medium">PNG or JPG up to 5MB</p>
            </div>
          </div>

          {/* Form Section */}
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-5">
              {/* Full Name */}
              <div className="space-y-1.5">
                <label className="text-xs font-black uppercase tracking-wider text-slate-700 ml-1">
                  Full Name
                </label>
                <div className="relative">
                  <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
                    <FiUser size={18} />
                  </div>
                  <input
                    type="text"
                    required
                    placeholder="Your Full Name"
                    className="w-full pl-12 pr-4 py-3.5 rounded-2xl border border-gray-200 bg-gray-50/50 focus:bg-white focus:border-[#189D91] focus:ring-2 focus:ring-[#189D91]/20 focus:outline-none font-bold text-sm text-slate-800 transition-all"
                    value={profile.name}
                    onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                  />
                </div>
              </div>

              {/* Email Address */}
              <div className="space-y-1.5">
                <label className="text-xs font-black uppercase tracking-wider text-slate-700 ml-1">
                  Email Address
                </label>
                <div className="relative">
                  <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
                    <FiMail size={18} />
                  </div>
                  <input
                    type="email"
                    required
                    placeholder="Email Address"
                    className="w-full pl-12 pr-4 py-3.5 rounded-2xl border border-gray-200 bg-gray-50/50 focus:bg-white focus:border-[#189D91] focus:ring-2 focus:ring-[#189D91]/20 focus:outline-none font-bold text-sm text-slate-800 transition-all"
                    value={profile.email}
                    onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                  />
                </div>
              </div>

              {/* Phone Number */}
              <div className="space-y-1.5">
                <label className="text-xs font-black uppercase tracking-wider text-slate-700 ml-1">
                  Phone Number
                </label>
                <div className="relative">
                  <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
                    <FiPhone size={18} />
                  </div>
                  <input
                    type="tel"
                    placeholder="+91 00000 00000"
                    className="w-full pl-12 pr-4 py-3.5 rounded-2xl border border-gray-200 bg-gray-50/50 focus:bg-white focus:border-[#189D91] focus:ring-2 focus:ring-[#189D91]/20 focus:outline-none font-bold text-sm text-slate-800 transition-all"
                    value={profile.phone}
                    onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                  />
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="pt-4 flex flex-wrap items-center justify-end gap-3 border-t border-gray-100">
              <button
                type="button"
                onClick={() => {
                  if (currentUser) {
                    setProfile({
                      name: currentUser.fullName || currentUser.name || "",
                      email: currentUser.email || "",
                      phone: currentUser.phone || "",
                      avatar: currentUser.avatar || ""
                    });
                  }
                  toast('Changes discarded');
                }}
                className="px-4 py-2.5 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-xs font-bold text-slate-600 transition-colors cursor-pointer"
              >
                Discard Changes
              </button>

              <button
                disabled={isSaving}
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-[#189D91] hover:bg-[#14847a] text-white font-bold text-xs shadow-sm flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer disabled:opacity-60"
              >
                {isSaving ? (
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <>
                    <FiCheck className="w-4 h-4" /> Save Changes
                  </>
                )}
              </button>
            </div>
          </form>
            </div>
          </main>
        </div>
      </div>

      <SubscriptionModal isOpen={isSubscriptionModalOpen} onClose={() => setIsSubscriptionModalOpen(false)} />
      <B2CSubscriptionModal isOpen={isB2CModalOpen} onClose={() => setIsB2CModalOpen(false)} />
    </motion.div>
  );
};

export default EditProfile;
