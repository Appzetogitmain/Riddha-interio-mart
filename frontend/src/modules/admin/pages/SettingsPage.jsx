import React, { useState, useEffect } from "react";
import PageLinkSelect from '../components/PageLinkSelect';
import { Link } from "react-router-dom";
import PageWrapper from "../components/PageWrapper";
import {
  FiUser,
  FiMail,
  FiShield,
  FiBell,
  FiSave,
  FiCheck,
  FiRefreshCw,
  FiPlus,
  FiTrash2,
  FiLayout,
} from "react-icons/fi";
import api from "../../../shared/utils/api";
import { toast } from "react-hot-toast";
import {
  ROLE_FEATURES,
  DEFAULT_FEATURE_VISIBILITY,
  mergeFeatureVisibility,
} from "../../../shared/constants/featureVisibility";

const SettingsPage = () => {
  const [activeTab, setActiveTab] = useState("Profile");
  const [isSaving, setIsSaving] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  const [profile, setProfile] = useState({
    fullName: "",
    email: "",
  });

  const [passwordData, setPasswordData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const [notifications, setNotifications] = useState(true);

  const [systemSettings, setSystemSettings] = useState({
    whatsappNumber: "9111661100",
    deliveryCommissionRate: 50.0,
    salesCommissionRate: 10.0,
    b2bCommissionRate: 5.0,
    b2bMinOrderQty: 10,
    returnSettings: {
      chargeMode: 'free',
      b2cCharge: 0,
      b2bCharge: 0,
      freeForDamagedOrWrong: true,
    },
    invoiceSettings: {
      showAdminDetails: true,
      adminName: "Riddha Interior Mart Pvt. Ltd.",
      adminAddress: "123 Luxury Avenue, Design District, Indore, MP - 452001",
      showAdminGST: true,
      adminGST: "23AAAAA0000A1Z5",
      showSellerDetails: true,
      showShippingDetails: true,
      showBillingDetails: true,
      showGSTBreakdown: true,
      invoiceFooterText: "This is a computer-generated invoice."
    },
    trustBarSubheading: '',
    trustBarHeading: { title: 'Why Shop With', highlight: 'Riddha' },
    trustBarCards: [],
    trustBarHelp: { enabled: true, title: 'Need Help?', liveLabel: 'Live', subtitle: 'Interior experts available', buttonText: 'Contact Us', buttonLink: '/contact' },
    trustBarItems: [],
    contactSettings: {
      badgeText: 'Get in Touch',
      heading: 'Contact Us',
      subheading: 'Have a question or need design advice? Reach out through any of the channels below.',
      address: '123 Interior Hub, Design Street, Mumbai, MH 400001',
      phone: '+91 98765 43210',
      email: 'info@riddhainterio.com',
      workingHours: 'Mon – Sat: 10 AM – 8 PM',
    },
    featureVisibility: DEFAULT_FEATURE_VISIBILITY
  });
  const [contactMessages, setContactMessages] = useState([]);
  const [contactMessagesLoading, setContactMessagesLoading] = useState(false);

  // Fetch Admin Profile and Settings on mount
  useEffect(() => {
    const load = async () => {
      try {
        setIsLoading(true);
        const { data } = await api.get("/auth/admin/me");
        if (data.success) {
          setProfile({
            fullName: data.data.fullName || "",
            email: data.data.email || "",
          });
        }

        // Fetch System Settings
        const settingsRes = await api.get("/settings");
        if (settingsRes.data?.success && settingsRes.data?.data) {
          setSystemSettings({
            whatsappNumber: settingsRes.data.data.whatsappNumber || "9111661100",
            deliveryCommissionRate:
              settingsRes.data.data.deliveryCommissionRate ?? 50.0,
            salesCommissionRate:
              settingsRes.data.data.salesCommissionRate ?? 10.0,
            b2bCommissionRate:
              settingsRes.data.data.b2bCommissionRate ?? 5.0,
            b2bMinOrderQty:
              settingsRes.data.data.b2bMinOrderQty ?? 10,
            returnSettings: {
              chargeMode: settingsRes.data.data.returnSettings?.chargeMode || 'free',
              b2cCharge: settingsRes.data.data.returnSettings?.b2cCharge ?? 0,
              b2bCharge: settingsRes.data.data.returnSettings?.b2bCharge ?? 0,
              freeForDamagedOrWrong: settingsRes.data.data.returnSettings?.freeForDamagedOrWrong ?? true,
            },
            invoiceSettings: settingsRes.data.data.invoiceSettings || {
              showAdminDetails: true,
              adminName: "Riddha Interior Mart Pvt. Ltd.",
              adminAddress: "123 Luxury Avenue, Design District, Indore, MP - 452001",
              showAdminGST: true,
              adminGST: "23AAAAA0000A1Z5",
              showSellerDetails: true,
              showShippingDetails: true,
              showBillingDetails: true,
              showGSTBreakdown: true,
              invoiceFooterText: "This is a computer-generated invoice."
            },
            trustBarSubheading: settingsRes.data.data.trustBarSubheading || '',
            trustBarHeading: settingsRes.data.data.trustBarHeading || { title: 'Why Shop With', highlight: 'Riddha' },
            trustBarCards: settingsRes.data.data.trustBarCards || [],
            trustBarHelp: settingsRes.data.data.trustBarHelp || { enabled: true, title: 'Need Help?', liveLabel: 'Live', subtitle: 'Interior experts available', buttonText: 'Contact Us', buttonLink: '/contact' },
            trustBarItems: settingsRes.data.data.trustBarItems || [],
            contactSettings: settingsRes.data.data.contactSettings || {
              badgeText: 'Get in Touch',
              heading: 'Contact Us',
              subheading: 'Have a question or need design advice? Reach out through any of the channels below.',
              address: '123 Interior Hub, Design Street, Mumbai, MH 400001',
              phone: '+91 98765 43210',
              email: 'info@riddhainterio.com',
              workingHours: 'Mon – Sat: 10 AM – 8 PM',
            },
            featureVisibility: mergeFeatureVisibility(settingsRes.data.data.featureVisibility)
          });
        }
      } catch (err) {
        console.error("Failed to load admin profile", err);
        setError("Failed to load profile data.");
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, []);

  const handleSaveProfile = async () => {
    setIsSaving(true);
    setError("");
    setIsSaved(false);

    try {
      const { data } = await api.put("/auth/admin/profile", {
        fullName: profile.fullName,
        email: profile.email,
      });
      if (data.success) {
        setIsSaved(true);
        toast.success("Profile updated successfully");
        setTimeout(() => setIsSaved(false), 3000);
      }
    } catch (err) {
      console.error("Failed to update profile", err);
      toast.error(err.response?.data?.error || "Failed to update profile.");
      setError(err.response?.data?.error || "Failed to update profile.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSavePassword = async () => {
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setError("New passwords do not match.");
      return;
    }
    if (passwordData.newPassword.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }

    setIsSaving(true);
    setError("");
    setIsSaved(false);

    try {
      const { data } = await api.put("/auth/admin/password", {
        currentPassword: passwordData.currentPassword,
        newPassword: passwordData.newPassword,
      });
      if (data.success) {
        setIsSaved(true);
        toast.success("Password updated successfully");
        setPasswordData({
          currentPassword: "",
          newPassword: "",
          confirmPassword: "",
        });
        setTimeout(() => setIsSaved(false), 3000);
      }
    } catch (err) {
      console.error("Failed to update password", err);
      toast.error(err.response?.data?.error || "Failed to update password.");
      setError(err.response?.data?.error || "Failed to update password.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveNotifications = () => {
    setIsSaving(true);
    setError("");
    setIsSaved(false);
    setTimeout(() => {
      setIsSaving(false);
      setIsSaved(true);
      toast.success("Notification preferences updated");
      setTimeout(() => setIsSaved(false), 3000);
    }, 600);
  };

  const handleSaveSystemSettings = async () => {
    setIsSaving(true);
    setError("");
    setIsSaved(false);

    try {
      const { data } = await api.put("/settings", systemSettings);
      if (data.success) {
        setIsSaved(true);
        toast.success("System settings updated");
        setTimeout(() => setIsSaved(false), 3000);
      }
    } catch (err) {
      console.error("Failed to update system settings", err);
      toast.error(err.response?.data?.error || "Failed to update system settings.");
      setError(
        err.response?.data?.error || "Failed to update system settings.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const loadContactMessages = async () => {
    setContactMessagesLoading(true);
    try {
      const { data } = await api.get("/contact");
      if (data?.success) setContactMessages(data.data || []);
    } catch (err) {
      console.error("Failed to load contact messages", err);
    } finally {
      setContactMessagesLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === "Contact") {
      loadContactMessages();
    }
  }, [activeTab]);

  const handleContactStatusChange = async (id, status) => {
    try {
      const { data } = await api.patch(`/contact/${id}`, { status });
      if (data?.success) {
        setContactMessages((prev) => prev.map((m) => (m._id === id ? data.data : m)));
        toast.success(`Marked as ${status}`);
      }
    } catch {
      toast.error("Failed to update status");
    }
  };

  const handleDeleteContactMessage = async (id) => {
    try {
      const { data } = await api.delete(`/contact/${id}`);
      if (data?.success) {
        setContactMessages((prev) => prev.filter((m) => m._id !== id));
        toast.success("Message deleted");
      }
    } catch {
      toast.error("Failed to delete message");
    }
  };

  const handleSave = () => {
    if (activeTab === "Profile") handleSaveProfile();
    else if (activeTab === "Security") handleSavePassword();
    else if (activeTab === "Notifications") handleSaveNotifications();
    else if (activeTab === "System" || activeTab === "Invoice" || activeTab === "Homepage" || activeTab === "Contact" || activeTab === "Feature Visibility") handleSaveSystemSettings();
  };

  if (isLoading) {
    return (
      <div className="p-6 flex justify-center items-center h-64">
        <FiRefreshCw className="animate-spin text-warm-sand" size={24} />
      </div>
    );
  }

  return (
    <PageWrapper>
      <div className="w-full space-y-8">
        <div className="space-y-1">
          <h1 className="text-xl md:text-2xl font-bold text-deep-espresso">
            System Settings
          </h1>
          <p className="text-warm-sand text-sm md:text-base font-medium">
            Manage your administrator account and preferences.
          </p>
        </div>

        <div className="bg-white rounded-2xl md:rounded-[32px] shadow-xl border border-soft-oatmeal overflow-hidden">
          {/* Tabs header */}
          <div className="flex border-b border-soft-oatmeal px-4 md:px-8 bg-soft-oatmeal/5 overflow-x-auto no-scrollbar">
            {["Profile", "Notifications", "Security", "System", "Invoice", "Homepage", "Contact", "Feature Visibility"].map((tab) => (
              <button
                key={tab}
                onClick={() => {
                  setActiveTab(tab);
                  setError("");
                  setIsSaved(false);
                }}
                className={`py-5 px-6 text-[10px] font-black uppercase tracking-[0.2em] transition-all whitespace-nowrap border-b-2 ${
                  activeTab === tab
                    ? "text-dusty-cocoa border-dusty-cocoa"
                    : "text-warm-sand border-transparent hover:text-deep-espresso"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="p-6 md:p-12">
            {error && (
              <div className="mb-6 p-4 bg-rose-50 border border-rose-100 rounded-xl text-rose-600 text-xs font-bold uppercase tracking-wider">
                {error}
              </div>
            )}

            {activeTab === "Profile" && (
              <div className="space-y-6 w-full animate-in fade-in slide-in-from-bottom-2 duration-300">
                <h3 className="text-xl font-display font-bold text-deep-espresso flex items-center gap-3">
                  <FiUser className="text-warm-sand" /> Personal Details
                </h3>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-warm-sand uppercase tracking-widest pl-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      value={profile.fullName}
                      onChange={(e) =>
                        setProfile({ ...profile, fullName: e.target.value })
                      }
                      className="w-full bg-soft-oatmeal/10 border border-soft-oatmeal rounded-2xl px-5 py-4 text-sm focus:outline-none focus:ring-2 focus:ring-warm-sand/20 focus:bg-white transition-all font-medium"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-warm-sand uppercase tracking-widest pl-1">
                      Email Address
                    </label>
                    <div className="relative">
                      <FiMail
                        className="absolute left-5 top-1/2 -translate-y-1/2 text-warm-sand"
                        size={18}
                      />
                      <input
                        type="email"
                        value={profile.email}
                        onChange={(e) =>
                          setProfile({ ...profile, email: e.target.value })
                        }
                        className="w-full bg-soft-oatmeal/10 border border-soft-oatmeal rounded-2xl pl-14 pr-5 py-4 text-sm focus:outline-none focus:ring-2 focus:ring-warm-sand/20 focus:bg-white transition-all font-medium"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === "Security" && (
              <div className="space-y-6 w-full animate-in fade-in slide-in-from-bottom-2 duration-300">
                <h3 className="text-xl font-display font-bold text-deep-espresso flex items-center gap-3">
                  <FiShield className="text-warm-sand" /> Authentication
                </h3>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-warm-sand uppercase tracking-widest pl-1">
                      Current Password
                    </label>
                    <input
                      type="password"
                      placeholder="••••••••"
                      value={passwordData.currentPassword}
                      onChange={(e) =>
                        setPasswordData({
                          ...passwordData,
                          currentPassword: e.target.value,
                        })
                      }
                      className="w-full bg-soft-oatmeal/10 border border-soft-oatmeal rounded-2xl px-5 py-4 text-sm focus:outline-none focus:ring-2 focus:ring-warm-sand/20 focus:bg-white transition-all"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-warm-sand uppercase tracking-widest pl-1">
                      New Password
                    </label>
                    <input
                      type="password"
                      placeholder="Min. 6 characters"
                      value={passwordData.newPassword}
                      onChange={(e) =>
                        setPasswordData({
                          ...passwordData,
                          newPassword: e.target.value,
                        })
                      }
                      className="w-full bg-soft-oatmeal/10 border border-soft-oatmeal rounded-2xl px-5 py-4 text-sm focus:outline-none focus:ring-2 focus:ring-warm-sand/20 focus:bg-white transition-all"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-warm-sand uppercase tracking-widest pl-1">
                      Confirm New Password
                    </label>
                    <input
                      type="password"
                      placeholder="Min. 6 characters"
                      value={passwordData.confirmPassword}
                      onChange={(e) =>
                        setPasswordData({
                          ...passwordData,
                          confirmPassword: e.target.value,
                        })
                      }
                      className="w-full bg-soft-oatmeal/10 border border-soft-oatmeal rounded-2xl px-5 py-4 text-sm focus:outline-none focus:ring-2 focus:ring-warm-sand/20 focus:bg-white transition-all"
                    />
                  </div>
                </div>
              </div>
            )}

            {activeTab === "Notifications" && (
              <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                <h3 className="text-xl font-display font-bold text-deep-espresso flex items-center gap-3">
                  <FiBell className="text-warm-sand" /> Notification Settings
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div
                    onClick={() => setNotifications(!notifications)}
                    className="group flex items-center justify-between p-6 rounded-[24px] bg-soft-oatmeal/5 border border-soft-oatmeal hover:border-warm-sand/30 hover:bg-white transition-all cursor-pointer"
                  >
                    <div className="flex items-center gap-5">
                      <div
                        className={`p-4 rounded-2xl transition-colors ${
                          notifications
                            ? "bg-emerald-50 text-emerald-500"
                            : "bg-soft-oatmeal text-warm-sand"
                        }`}
                      >
                        <FiBell size={24} />
                      </div>
                      <div>
                        <h4 className="font-bold text-deep-espresso">
                          Email Reports
                        </h4>
                        <p className="text-xs text-warm-sand">
                          Weekly analytics summaries.
                        </p>
                      </div>
                    </div>
                    <div
                      className={`w-14 h-8 rounded-full relative transition-all duration-300 ${
                        notifications ? "bg-emerald-500" : "bg-soft-oatmeal"
                      }`}
                    >
                      <div
                        className={`absolute top-1 w-6 h-6 bg-white rounded-full shadow-lg transition-all duration-300 ${
                          notifications ? "right-1" : "left-1"
                        }`}
                      ></div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === "System" && (
              <div className="space-y-6 w-full animate-in fade-in slide-in-from-bottom-2 duration-300">
                <h3 className="text-xl font-display font-bold text-deep-espresso flex items-center gap-3">
                  <FiSave className="text-warm-sand" /> System Configuration
                </h3>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-warm-sand uppercase tracking-widest pl-1">
                      Delivery Commission Rate (₹ / Order)
                    </label>
                    <div className="relative">
                      <span className="absolute left-5 top-1/2 -translate-y-1/2 text-warm-sand font-bold">
                        ₹
                      </span>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={systemSettings.deliveryCommissionRate}
                        onChange={(e) =>
                          setSystemSettings({
                            ...systemSettings,
                            deliveryCommissionRate:
                              parseFloat(e.target.value) || 0,
                          })
                        }
                        className="w-full bg-soft-oatmeal/10 border border-soft-oatmeal rounded-2xl pl-10 px-5 py-4 text-sm focus:outline-none focus:ring-2 focus:ring-warm-sand/20 focus:bg-white transition-all font-medium"
                      />
                    </div>
                    <p className="text-xs text-warm-sand/70 pl-1">
                      This rate is automatically applied to all completed
                      deliveries.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-warm-sand uppercase tracking-widest pl-1">
                      B2C Commission Rate (%)
                    </label>
                    <div className="relative">
                      <span className="absolute left-5 top-1/2 -translate-y-1/2 text-warm-sand font-bold">
                        %
                      </span>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.01"
                        value={systemSettings.salesCommissionRate}
                        onChange={(e) =>
                          setSystemSettings({
                            ...systemSettings,
                            salesCommissionRate:
                              parseFloat(e.target.value) || 0,
                          })
                        }
                        className="w-full bg-soft-oatmeal/10 border border-soft-oatmeal rounded-2xl pl-10 px-5 py-4 text-sm focus:outline-none focus:ring-2 focus:ring-warm-sand/20 focus:bg-white transition-all font-medium"
                      />
                    </div>
                    <p className="text-xs text-warm-sand/70 pl-1">
                      Percentage deducted from seller earnings on regular (B2C) sales.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-warm-sand uppercase tracking-widest pl-1">
                      B2B Commission Rate (%)
                    </label>
                    <div className="relative">
                      <span className="absolute left-5 top-1/2 -translate-y-1/2 text-warm-sand font-bold">
                        %
                      </span>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.01"
                        value={systemSettings.b2bCommissionRate}
                        onChange={(e) =>
                          setSystemSettings({
                            ...systemSettings,
                            b2bCommissionRate:
                              parseFloat(e.target.value) || 0,
                          })
                        }
                        className="w-full bg-soft-oatmeal/10 border border-soft-oatmeal rounded-2xl pl-10 px-5 py-4 text-sm focus:outline-none focus:ring-2 focus:ring-warm-sand/20 focus:bg-white transition-all font-medium"
                      />
                    </div>
                    <p className="text-xs text-warm-sand/70 pl-1">
                      Percentage deducted from seller earnings on bulk (B2B) sales.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-warm-sand uppercase tracking-widest pl-1">
                      B2B Min Order Quantity (Global)
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={systemSettings.b2bMinOrderQty}
                      onChange={(e) =>
                        setSystemSettings({
                          ...systemSettings,
                          b2bMinOrderQty: parseInt(e.target.value) || 1,
                        })
                      }
                      className="w-full bg-soft-oatmeal/10 border border-soft-oatmeal rounded-2xl px-5 py-4 text-sm focus:outline-none focus:ring-2 focus:ring-warm-sand/20 focus:bg-white transition-all font-medium"
                    />
                    <p className="text-xs text-warm-sand/70 pl-1">
                      Default minimum quantity an order must have to qualify for B2B pricing and commission.
                    </p>
                  </div>

                  {/* Super Admin Return Delivery Charges Config */}
                  <div className="md:col-span-2 p-5 rounded-2xl border border-soft-oatmeal bg-soft-oatmeal/10 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-black uppercase tracking-widest text-deep-espresso">
                          Return Delivery Charges
                        </p>
                        <p className="text-xs text-warm-sand mt-0.5">
                          Configure Free Returns or Paid Returns for B2C and B2B orders
                        </p>
                      </div>
                      <div className="inline-flex rounded-xl bg-white border border-soft-oatmeal p-1">
                        {[
                          { id: 'free', label: 'Free Returns' },
                          { id: 'paid', label: 'Paid Returns' },
                        ].map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() =>
                              setSystemSettings((prev) => ({
                                ...prev,
                                returnSettings: { ...prev.returnSettings, chargeMode: opt.id },
                              }))
                            }
                            className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${
                              systemSettings.returnSettings?.chargeMode === opt.id
                                ? 'bg-deep-espresso text-white'
                                : 'text-warm-sand hover:text-deep-espresso'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {systemSettings.returnSettings?.chargeMode === 'paid' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label className="text-[10px] font-black text-warm-sand uppercase tracking-widest pl-1">
                            B2C Return Charge (₹)
                          </label>
                          <input
                            type="number"
                            min="0"
                            value={systemSettings.returnSettings?.b2cCharge ?? 0}
                            onChange={(e) =>
                              setSystemSettings((prev) => ({
                                ...prev,
                                returnSettings: {
                                  ...prev.returnSettings,
                                  b2cCharge: Math.max(0, Number(e.target.value) || 0),
                                },
                              }))
                            }
                            className="w-full bg-white border border-soft-oatmeal rounded-xl px-4 py-3 text-sm font-semibold outline-none"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-[10px] font-black text-warm-sand uppercase tracking-widest pl-1">
                            B2B Return Charge (₹)
                          </label>
                          <input
                            type="number"
                            min="0"
                            value={systemSettings.returnSettings?.b2bCharge ?? 0}
                            onChange={(e) =>
                              setSystemSettings((prev) => ({
                                ...prev,
                                returnSettings: {
                                  ...prev.returnSettings,
                                  b2bCharge: Math.max(0, Number(e.target.value) || 0),
                                },
                              }))
                            }
                            className="w-full bg-white border border-soft-oatmeal rounded-xl px-4 py-3 text-sm font-semibold outline-none"
                          />
                        </div>
                        <label className="sm:col-span-2 inline-flex items-center gap-2 text-xs font-semibold text-deep-espresso cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(systemSettings.returnSettings?.freeForDamagedOrWrong)}
                            onChange={(e) =>
                              setSystemSettings((prev) => ({
                                ...prev,
                                returnSettings: {
                                  ...prev.returnSettings,
                                  freeForDamagedOrWrong: e.target.checked,
                                },
                              }))
                            }
                            className="rounded border-soft-oatmeal"
                          />
                          Waive return delivery charge for Damaged Product / Wrong Product returns
                        </label>
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-warm-sand uppercase tracking-widest pl-1">
                      WhatsApp Number
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 9111661100"
                      value={systemSettings.whatsappNumber}
                      onChange={(e) =>
                        setSystemSettings({
                          ...systemSettings,
                          whatsappNumber: e.target.value,
                        })
                      }
                      className="w-full bg-soft-oatmeal/10 border border-soft-oatmeal rounded-2xl px-5 py-4 text-sm focus:outline-none focus:ring-2 focus:ring-warm-sand/20 focus:bg-white transition-all font-medium"
                    />
                    <p className="text-xs text-warm-sand/70 pl-1">
                      This number is used for the floating WhatsApp button on the storefront.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {activeTab === "Invoice" && (
              <div className="space-y-6 w-full animate-in fade-in slide-in-from-bottom-2 duration-300">
                <div className="flex items-center justify-between flex-wrap gap-3">
                  <h3 className="text-xl font-display font-bold text-deep-espresso flex items-center gap-3">
                    <FiSave className="text-warm-sand" /> Invoice Formatting
                  </h3>
                  <Link
                    to="/admin/invoice-templates"
                    className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-deep-espresso text-white text-[10px] font-black uppercase tracking-widest hover:bg-dusty-cocoa transition-all"
                  >
                    <FiLayout size={13} /> Manage Invoice & Document Templates
                  </Link>
                </div>

                <div className="space-y-4">
                  {/* Admin Name */}
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-warm-sand uppercase tracking-widest pl-1">Platform Name (Sold By)</label>
                    <input 
                      type="text" 
                      value={systemSettings.invoiceSettings?.adminName || ''}
                      onChange={e => setSystemSettings({...systemSettings, invoiceSettings: {...systemSettings.invoiceSettings, adminName: e.target.value}})}
                      className="w-full bg-soft-oatmeal/10 border border-soft-oatmeal rounded-2xl px-5 py-4 text-sm focus:outline-none focus:ring-2 focus:ring-warm-sand/20 focus:bg-white transition-all font-medium" 
                    />
                  </div>

                  {/* Admin Address */}
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-warm-sand uppercase tracking-widest pl-1">Platform Address</label>
                    <input 
                      type="text" 
                      value={systemSettings.invoiceSettings?.adminAddress || ''}
                      onChange={e => setSystemSettings({...systemSettings, invoiceSettings: {...systemSettings.invoiceSettings, adminAddress: e.target.value}})}
                      className="w-full bg-soft-oatmeal/10 border border-soft-oatmeal rounded-2xl px-5 py-4 text-sm focus:outline-none focus:ring-2 focus:ring-warm-sand/20 focus:bg-white transition-all font-medium" 
                    />
                  </div>
                  
                  {/* Admin GST */}
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-warm-sand uppercase tracking-widest pl-1">Platform GST Number</label>
                    <input 
                      type="text" 
                      value={systemSettings.invoiceSettings?.adminGST || ''}
                      onChange={e => setSystemSettings({...systemSettings, invoiceSettings: {...systemSettings.invoiceSettings, adminGST: e.target.value}})}
                      className="w-full bg-soft-oatmeal/10 border border-soft-oatmeal rounded-2xl px-5 py-4 text-sm focus:outline-none focus:ring-2 focus:ring-warm-sand/20 focus:bg-white transition-all font-medium" 
                    />
                  </div>
                  
                  {/* Footer Text */}
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-warm-sand uppercase tracking-widest pl-1">Footer / Declaration</label>
                    <textarea 
                      value={systemSettings.invoiceSettings?.invoiceFooterText || ''}
                      onChange={e => setSystemSettings({...systemSettings, invoiceSettings: {...systemSettings.invoiceSettings, invoiceFooterText: e.target.value}})}
                      rows={2}
                      className="w-full bg-soft-oatmeal/10 border border-soft-oatmeal rounded-2xl px-5 py-4 text-sm focus:outline-none focus:ring-2 focus:ring-warm-sand/20 focus:bg-white transition-all font-medium resize-none" 
                    />
                  </div>

                  {/* Toggles */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6">
                    {[
                      { key: 'showAdminDetails', label: 'Show Platform Details' },
                      { key: 'showAdminGST', label: 'Show Platform GST' },
                      { key: 'showSellerDetails', label: 'Show Seller Details' },
                      { key: 'showShippingDetails', label: 'Show Ship To' },
                      { key: 'showBillingDetails', label: 'Show Bill To' },
                      { key: 'showGSTBreakdown', label: 'Show GST Breakdown' },
                    ].map(toggle => (
                      <div key={toggle.key} className="flex items-center justify-between p-4 border border-soft-oatmeal rounded-2xl bg-white shadow-sm">
                        <span className="text-xs font-bold text-deep-espresso">{toggle.label}</span>
                        <div 
                          onClick={() => setSystemSettings({...systemSettings, invoiceSettings: {...systemSettings.invoiceSettings, [toggle.key]: !systemSettings.invoiceSettings?.[toggle.key]}})}
                          className={`w-10 h-6 rounded-full relative cursor-pointer transition-all duration-300 ${systemSettings.invoiceSettings?.[toggle.key] ? 'bg-emerald-500' : 'bg-soft-oatmeal'}`}
                        >
                          <div className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow-md transition-all duration-300 ${systemSettings.invoiceSettings?.[toggle.key] ? 'right-1' : 'left-1'}`}></div>
                        </div>
                      </div>
                    ))}
                  </div>

                </div>
              </div>
            )}

            {activeTab === "Homepage" && (
              <div className="space-y-6 w-full animate-in fade-in slide-in-from-bottom-2 duration-300">
                <div className="flex items-center justify-between">
                  <h3 className="text-xl font-display font-bold text-deep-espresso flex items-center gap-3">
                    <FiLayout className="text-warm-sand" /> Trust Bar Stats
                  </h3>
                  <button 
                    onClick={() => {
                      setSystemSettings({
                        ...systemSettings,
                        trustBarItems: [...(systemSettings.trustBarItems || []), { iconName: 'LuAward', title: 'New Stat', subtitle: 'Description' }]
                      });
                    }}
                    className="flex items-center gap-2 bg-emerald-50 text-emerald-600 px-4 py-2 rounded-xl text-xs font-bold hover:bg-emerald-100 transition-colors"
                  >
                    <FiPlus /> Add Item
                  </button>
                </div>
                
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-warm-sand uppercase tracking-widest pl-1">Section Sub-heading (shown under "Why Shop With Riddha")</label>
                  <textarea
                    rows={2}
                    value={systemSettings.trustBarSubheading || ''}
                    onChange={(e) => setSystemSettings({ ...systemSettings, trustBarSubheading: e.target.value })}
                    className="w-full bg-white border border-soft-oatmeal rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 font-medium"
                  />
                </div>


                {/* Section heading */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-warm-sand uppercase tracking-widest pl-1">Heading (dark text)</label>
                    <input type="text" value={systemSettings.trustBarHeading?.title || ''} onChange={(e) => setSystemSettings({ ...systemSettings, trustBarHeading: { ...systemSettings.trustBarHeading, title: e.target.value } })} className="w-full bg-white border border-soft-oatmeal rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 font-medium" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-warm-sand uppercase tracking-widest pl-1">Heading highlight (teal text)</label>
                    <input type="text" value={systemSettings.trustBarHeading?.highlight || ''} onChange={(e) => setSystemSettings({ ...systemSettings, trustBarHeading: { ...systemSettings.trustBarHeading, highlight: e.target.value } })} className="w-full bg-white border border-soft-oatmeal rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 font-medium" />
                  </div>
                </div>

                {/* Feature cards */}
                <div className="flex items-center justify-between pt-4">
                  <h4 className="text-base font-bold text-deep-espresso">Top Feature Cards</h4>
                  <button
                    onClick={() => setSystemSettings({ ...systemSettings, trustBarCards: [...(systemSettings.trustBarCards || []), { iconName: 'LuStar', title: 'New Card', subtitle: 'Description' }] })}
                    className="flex items-center gap-2 bg-emerald-50 text-emerald-600 px-4 py-2 rounded-xl text-xs font-bold hover:bg-emerald-100 transition-colors"
                  >
                    <FiPlus /> Add Card
                  </button>
                </div>
                <div className="space-y-4">
                  {(systemSettings.trustBarCards || []).map((card, idx) => (
                    <div key={idx} className="flex flex-col sm:flex-row items-center gap-4 bg-soft-oatmeal/10 border border-soft-oatmeal p-4 rounded-2xl relative">
                      <div className="w-full sm:w-1/3 space-y-2">
                        <label className="text-[10px] font-black text-warm-sand uppercase tracking-widest pl-1">Icon</label>
                        <select value={card.iconName} onChange={(e) => { const n = [...systemSettings.trustBarCards]; n[idx] = { ...n[idx], iconName: e.target.value }; setSystemSettings({ ...systemSettings, trustBarCards: n }); }} className="w-full bg-white border border-soft-oatmeal rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 font-medium"><option value="LuAward">Award</option><option value="LuUsers">Users</option><option value="LuStar">Star</option><option value="LuTruck">Truck</option><option value="LuRotateCcw">Rotate / Returns</option><option value="LuFileText">File / Invoice</option><option value="LuHeadphones">Headphones / Support</option><option value="LuShield">Shield / Secure</option><option value="LuCheck">Checkmark</option><option value="LuHeart">Heart</option></select>
                      </div>
                      <div className="w-full sm:w-1/3 space-y-2">
                        <label className="text-[10px] font-black text-warm-sand uppercase tracking-widest pl-1">Title</label>
                        <input type="text" value={card.title} onChange={(e) => { const n = [...systemSettings.trustBarCards]; n[idx] = { ...n[idx], title: e.target.value }; setSystemSettings({ ...systemSettings, trustBarCards: n }); }} className="w-full bg-white border border-soft-oatmeal rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 font-medium" />
                      </div>
                      <div className="w-full sm:w-1/3 space-y-2">
                        <label className="text-[10px] font-black text-warm-sand uppercase tracking-widest pl-1">Description</label>
                        <input type="text" value={card.subtitle} onChange={(e) => { const n = [...systemSettings.trustBarCards]; n[idx] = { ...n[idx], subtitle: e.target.value }; setSystemSettings({ ...systemSettings, trustBarCards: n }); }} className="w-full bg-white border border-soft-oatmeal rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 font-medium" />
                      </div>
                      <button onClick={() => setSystemSettings({ ...systemSettings, trustBarCards: systemSettings.trustBarCards.filter((_, i) => i !== idx) })} className="absolute -top-2 -right-2 sm:static sm:mt-6 bg-red-50 text-red-500 p-2 rounded-full hover:bg-red-100 transition-colors shadow-sm">
                        <FiTrash2 size={16} />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Help box */}
                <div className="pt-4 space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-base font-bold text-deep-espresso">Help Box (teal box)</h4>
                    <label className="flex items-center gap-2 text-xs font-bold text-deep-espresso cursor-pointer">
                      <input type="checkbox" checked={systemSettings.trustBarHelp?.enabled !== false} onChange={(e) => setSystemSettings({ ...systemSettings, trustBarHelp: { ...systemSettings.trustBarHelp, enabled: e.target.checked } })} className="accent-emerald-600" />
                      Show on homepage
                    </label>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2"><label className="text-[10px] font-black text-warm-sand uppercase tracking-widest pl-1">Title</label><input type="text" value={systemSettings.trustBarHelp?.title || ''} onChange={(e) => setSystemSettings({ ...systemSettings, trustBarHelp: { ...systemSettings.trustBarHelp, title: e.target.value } })} className="w-full bg-white border border-soft-oatmeal rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 font-medium" /></div>
                    <div className="space-y-2"><label className="text-[10px] font-black text-warm-sand uppercase tracking-widest pl-1">Live label (leave empty to hide the wording)</label><input type="text" value={systemSettings.trustBarHelp?.liveLabel || ''} onChange={(e) => setSystemSettings({ ...systemSettings, trustBarHelp: { ...systemSettings.trustBarHelp, liveLabel: e.target.value } })} className="w-full bg-white border border-soft-oatmeal rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 font-medium" /></div>
                    <div className="space-y-2"><label className="text-[10px] font-black text-warm-sand uppercase tracking-widest pl-1">Sub-text</label><input type="text" value={systemSettings.trustBarHelp?.subtitle || ''} onChange={(e) => setSystemSettings({ ...systemSettings, trustBarHelp: { ...systemSettings.trustBarHelp, subtitle: e.target.value } })} className="w-full bg-white border border-soft-oatmeal rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 font-medium" /></div>
                    <div className="space-y-2"><label className="text-[10px] font-black text-warm-sand uppercase tracking-widest pl-1">Button text</label><input type="text" value={systemSettings.trustBarHelp?.buttonText || ''} onChange={(e) => setSystemSettings({ ...systemSettings, trustBarHelp: { ...systemSettings.trustBarHelp, buttonText: e.target.value } })} className="w-full bg-white border border-soft-oatmeal rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 font-medium" /></div>
                    <div className="space-y-2 sm:col-span-2"><label className="text-[10px] font-black text-warm-sand uppercase tracking-widest pl-1">Button link</label><PageLinkSelect value={systemSettings.trustBarHelp?.buttonLink || ''} onChange={(v) => setSystemSettings({ ...systemSettings, trustBarHelp: { ...systemSettings.trustBarHelp, buttonLink: v } })} className="w-full bg-white border border-soft-oatmeal rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 font-medium" placeholder="/contact" /></div>
                  </div>
                </div>

                <h4 className="text-base font-bold text-deep-espresso pt-4">Bottom Stats Row</h4>
                <p className="text-xs text-warm-sand mb-4">Manage the statistics and trust badges displayed just below the hero banners on the homepage.</p>
                
                <div className="space-y-4">
                  {(systemSettings.trustBarItems || []).map((item, idx) => (
                    <div key={idx} className="flex flex-col sm:flex-row items-center gap-4 bg-soft-oatmeal/10 border border-soft-oatmeal p-4 rounded-2xl relative group">
                      <div className="w-full sm:w-1/3 space-y-2">
                        <label className="text-[10px] font-black text-warm-sand uppercase tracking-widest pl-1">Icon Type</label>
                        <select
                          value={item.iconName}
                          onChange={(e) => {
                            const newItems = [...systemSettings.trustBarItems];
                            newItems[idx].iconName = e.target.value;
                            setSystemSettings({...systemSettings, trustBarItems: newItems});
                          }}
                          className="w-full bg-white border border-soft-oatmeal rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 font-medium"
                        >
                          <option value="LuAward">Award</option>
                          <option value="LuUsers">Users</option>
                          <option value="LuStar">Star</option>
                          <option value="LuTruck">Truck</option>
                          <option value="LuRotateCcw">Rotate / Returns</option>
                          <option value="LuFileText">File / Invoice</option>
                          <option value="LuHeadphones">Headphones / Support</option>
                          <option value="LuShield">Shield / Secure</option>
                          <option value="LuCheck">Checkmark</option>
                          <option value="LuHeart">Heart</option>
                        </select>
                      </div>
                      
                      <div className="w-full sm:w-1/3 space-y-2">
                        <label className="text-[10px] font-black text-warm-sand uppercase tracking-widest pl-1">Highlight Value (e.g. 500+)</label>
                        <input
                          type="text"
                          value={item.title}
                          onChange={(e) => {
                            const newItems = [...systemSettings.trustBarItems];
                            newItems[idx].title = e.target.value;
                            setSystemSettings({...systemSettings, trustBarItems: newItems});
                          }}
                          className="w-full bg-white border border-soft-oatmeal rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 font-medium"
                        />
                      </div>
                      
                      <div className="w-full sm:w-1/3 space-y-2">
                        <label className="text-[10px] font-black text-warm-sand uppercase tracking-widest pl-1">Label (e.g. Top Brands)</label>
                        <input
                          type="text"
                          value={item.subtitle}
                          onChange={(e) => {
                            const newItems = [...systemSettings.trustBarItems];
                            newItems[idx].subtitle = e.target.value;
                            setSystemSettings({...systemSettings, trustBarItems: newItems});
                          }}
                          className="w-full bg-white border border-soft-oatmeal rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 font-medium"
                        />
                      </div>
                      
                      <button 
                        onClick={() => {
                          const newItems = systemSettings.trustBarItems.filter((_, i) => i !== idx);
                          setSystemSettings({...systemSettings, trustBarItems: newItems});
                        }}
                        className="absolute -top-2 -right-2 sm:static sm:mt-6 bg-red-50 text-red-500 p-2 rounded-full hover:bg-red-100 transition-colors shadow-sm"
                      >
                        <FiTrash2 size={16} />
                      </button>
                    </div>
                  ))}
                  {(!systemSettings.trustBarItems || systemSettings.trustBarItems.length === 0) && (
                    <div className="p-8 text-center text-warm-sand bg-soft-oatmeal/5 rounded-2xl border border-dashed border-soft-oatmeal">
                      No Trust Bar items defined. Click "Add Item" to create one.
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === "Contact" && (
              <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-300">
                <div className="space-y-4">
                  <div>
                    <h3 className="text-lg font-bold text-deep-espresso">Contact Us Page Details</h3>
                    <p className="text-xs text-warm-sand mt-1">
                      These details are displayed dynamically on the public Contact Us page. Click Save Changes below to publish.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-5 bg-soft-oatmeal/5 rounded-2xl border border-soft-oatmeal/60">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-warm-sand uppercase tracking-widest pl-1">Badge Text</label>
                      <input
                        type="text"
                        value={systemSettings.contactSettings?.badgeText || ''}
                        onChange={(e) => setSystemSettings({ ...systemSettings, contactSettings: { ...systemSettings.contactSettings, badgeText: e.target.value } })}
                        className="w-full bg-white border border-soft-oatmeal rounded-xl px-4 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                        placeholder="Get in Touch"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-warm-sand uppercase tracking-widest pl-1">Page Heading</label>
                      <input
                        type="text"
                        value={systemSettings.contactSettings?.heading || ''}
                        onChange={(e) => setSystemSettings({ ...systemSettings, contactSettings: { ...systemSettings.contactSettings, heading: e.target.value } })}
                        className="w-full bg-white border border-soft-oatmeal rounded-xl px-4 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                        placeholder="Contact Us"
                      />
                    </div>
                    <div className="space-y-1.5 md:col-span-2">
                      <label className="text-[10px] font-black text-warm-sand uppercase tracking-widest pl-1">Subheading</label>
                      <input
                        type="text"
                        value={systemSettings.contactSettings?.subheading || ''}
                        onChange={(e) => setSystemSettings({ ...systemSettings, contactSettings: { ...systemSettings.contactSettings, subheading: e.target.value } })}
                        className="w-full bg-white border border-soft-oatmeal rounded-xl px-4 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                        placeholder="Have a question or need design advice? Reach out through any of the channels below."
                      />
                    </div>
                    <div className="space-y-1.5 md:col-span-2">
                      <label className="text-[10px] font-black text-warm-sand uppercase tracking-widest pl-1">Visit Us (Address)</label>
                      <input
                        type="text"
                        value={systemSettings.contactSettings?.address || ''}
                        onChange={(e) => setSystemSettings({ ...systemSettings, contactSettings: { ...systemSettings.contactSettings, address: e.target.value } })}
                        className="w-full bg-white border border-soft-oatmeal rounded-xl px-4 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                        placeholder="123 Interior Hub, Design Street, Mumbai, MH 400001"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-warm-sand uppercase tracking-widest pl-1">Call Us (Phone)</label>
                      <input
                        type="text"
                        value={systemSettings.contactSettings?.phone || ''}
                        onChange={(e) => setSystemSettings({ ...systemSettings, contactSettings: { ...systemSettings.contactSettings, phone: e.target.value } })}
                        className="w-full bg-white border border-soft-oatmeal rounded-xl px-4 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                        placeholder="+91 98765 43210"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-warm-sand uppercase tracking-widest pl-1">Email Us</label>
                      <input
                        type="email"
                        value={systemSettings.contactSettings?.email || ''}
                        onChange={(e) => setSystemSettings({ ...systemSettings, contactSettings: { ...systemSettings.contactSettings, email: e.target.value } })}
                        className="w-full bg-white border border-soft-oatmeal rounded-xl px-4 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                        placeholder="info@riddhainterio.com"
                      />
                    </div>
                    <div className="space-y-1.5 md:col-span-2">
                      <label className="text-[10px] font-black text-warm-sand uppercase tracking-widest pl-1">Working Hours</label>
                      <input
                        type="text"
                        value={systemSettings.contactSettings?.workingHours || ''}
                        onChange={(e) => setSystemSettings({ ...systemSettings, contactSettings: { ...systemSettings.contactSettings, workingHours: e.target.value } })}
                        className="w-full bg-white border border-soft-oatmeal rounded-xl px-4 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                        placeholder="Mon – Sat: 10 AM – 8 PM"
                      />
                    </div>
                  </div>
                </div>

                {/* Submitted Contact Messages */}
                <div className="space-y-4 pt-4 border-t border-soft-oatmeal/50">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-lg font-bold text-deep-espresso">Customer Inquiries</h3>
                      <p className="text-xs text-warm-sand mt-0.5">Messages submitted from the Contact Us form.</p>
                    </div>
                    <button
                      type="button"
                      onClick={loadContactMessages}
                      className="px-3 py-1.5 rounded-xl border border-soft-oatmeal text-xs font-bold text-deep-espresso hover:bg-soft-oatmeal/10 flex items-center gap-1.5 cursor-pointer"
                    >
                      <FiRefreshCw className={contactMessagesLoading ? "animate-spin" : ""} size={13} /> Refresh
                    </button>
                  </div>

                  {contactMessagesLoading ? (
                    <div className="py-8 flex justify-center">
                      <FiRefreshCw className="animate-spin text-warm-sand" size={20} />
                    </div>
                  ) : contactMessages.length === 0 ? (
                    <div className="p-8 text-center text-warm-sand bg-soft-oatmeal/5 rounded-2xl border border-dashed border-soft-oatmeal text-sm">
                      No contact inquiries yet.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {contactMessages.map((msg) => (
                        <div key={msg._id} className="p-4 rounded-2xl border border-soft-oatmeal/70 bg-white flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div className="space-y-1 min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-sm text-deep-espresso">{msg.name}</span>
                              <a href={`mailto:${msg.email}`} className="text-xs text-[#189D91] font-medium hover:underline">{msg.email}</a>
                              <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                                msg.status === 'Replied' ? 'bg-emerald-100 text-emerald-700' :
                                msg.status === 'Read' ? 'bg-blue-100 text-blue-700' :
                                'bg-amber-100 text-amber-700'
                              }`}>
                                {msg.status}
                              </span>
                            </div>
                            <p className="text-xs text-gray-700 whitespace-pre-wrap leading-relaxed">{msg.message}</p>
                            <p className="text-[10px] text-gray-400">
                              {new Date(msg.createdAt).toLocaleString('en-IN')}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <select
                              value={msg.status}
                              onChange={(e) => handleContactStatusChange(msg._id, e.target.value)}
                              className="text-xs font-bold border border-soft-oatmeal rounded-lg px-2.5 py-1.5 bg-white text-deep-espresso focus:outline-none"
                            >
                              <option value="New">New</option>
                              <option value="Read">Read</option>
                              <option value="Replied">Replied</option>
                            </select>
                            <button
                              type="button"
                              onClick={() => handleDeleteContactMessage(msg._id)}
                              className="p-2 rounded-lg text-red-500 hover:bg-red-50 transition-colors cursor-pointer"
                              title="Delete message"
                            >
                              <FiTrash2 size={14} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === "Feature Visibility" && (
              <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-soft-oatmeal pb-4">
                  <div>
                    <h3 className="text-lg font-bold text-deep-espresso">Role-Based Feature Visibility</h3>
                    <p className="text-xs text-warm-sand mt-1">
                      Configure which AI &amp; Studio tools appear for Sellers, B2B Enterprise Users, and B2C Normal Customers.
                      Existing subscription &amp; plan conditions (such as active B2B / B2C Pro plans) remain enforced.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setSystemSettings((prev) => ({
                        ...prev,
                        featureVisibility: DEFAULT_FEATURE_VISIBILITY,
                      }))
                    }
                    className="px-4 py-2 rounded-xl border border-soft-oatmeal text-[10px] font-black uppercase tracking-widest text-dusty-cocoa hover:bg-soft-oatmeal/10 transition-colors shrink-0"
                  >
                    Reset to Defaults
                  </button>
                </div>

                <div className="overflow-x-auto rounded-2xl border border-soft-oatmeal">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-soft-oatmeal/15 border-b border-soft-oatmeal">
                        <th className="py-3.5 px-4 text-[10px] font-black uppercase tracking-widest text-warm-sand">Feature</th>
                        <th className="py-3.5 px-4 text-[10px] font-black uppercase tracking-widest text-warm-sand text-center">Seller</th>
                        <th className="py-3.5 px-4 text-[10px] font-black uppercase tracking-widest text-warm-sand text-center">Enterprise (B2B)</th>
                        <th className="py-3.5 px-4 text-[10px] font-black uppercase tracking-widest text-warm-sand text-center">Customer (B2C)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-soft-oatmeal/60">
                      {ROLE_FEATURES.map((feat) => {
                        const row = systemSettings.featureVisibility?.[feat.id] || feat.defaults;
                        const toggleRole = (roleKey) => {
                          setSystemSettings((prev) => {
                            const current = mergeFeatureVisibility(prev.featureVisibility);
                            return {
                              ...prev,
                              featureVisibility: {
                                ...current,
                                [feat.id]: {
                                  ...current[feat.id],
                                  [roleKey]: !current[feat.id][roleKey],
                                },
                              },
                            };
                          });
                        };
                        return (
                          <tr key={feat.id} className="hover:bg-soft-oatmeal/5 transition-colors">
                            <td className="py-3.5 px-4">
                              <p className="text-sm font-bold text-deep-espresso">{feat.label}</p>
                              <p className="text-xs text-warm-sand mt-0.5">{feat.description}</p>
                            </td>
                            {["seller", "enterpriser", "customer"].map((roleKey) => {
                              const enabled = Boolean(row[roleKey]);
                              return (
                                <td key={roleKey} className="py-3.5 px-4 text-center">
                                  <button
                                    type="button"
                                    onClick={() => toggleRole(roleKey)}
                                    aria-label={`Toggle ${feat.label} for ${roleKey}`}
                                    className={`inline-flex items-center justify-center w-11 h-6 rounded-full transition-colors p-0.5 ${
                                      enabled ? "bg-emerald-500" : "bg-gray-200"
                                    }`}
                                  >
                                    <span
                                      className={`w-5 h-5 rounded-full bg-white shadow transform transition-transform ${
                                        enabled ? "translate-x-5" : "translate-x-0"
                                      }`}
                                    />
                                  </button>
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="pt-6 flex justify-end">
              <button
                onClick={handleSave}
                disabled={isSaving || isSaved}
                className={`w-full md:w-auto flex items-center justify-center gap-3 px-10 py-4.5 rounded-2xl font-black uppercase tracking-[0.2em] text-[10px] transition-all active:scale-95 shadow-2xl ${
                  isSaved
                    ? "bg-emerald-500 text-white"
                    : "bg-deep-espresso text-white hover:bg-dusty-cocoa shadow-deep-espresso/20"
                }`}
              >
                {isSaving ? (
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                ) : isSaved ? (
                  <FiCheck size={16} />
                ) : (
                  <FiSave size={16} />
                )}
                {isSaving
                  ? "Processing..."
                  : isSaved
                    ? "Preferences Saved"
                    : "Update Settings"}
              </button>
            </div>
          </div>
        </div>

        <div className="bg-golden-glow/10 p-6 md:p-8 rounded-2xl md:rounded-[32px] border border-warm-sand/10 flex flex-col items-center text-center">
          <div className="px-4 py-1.5 bg-green-50 text-green-600 rounded-full text-[10px] font-black uppercase tracking-[0.2em] mb-4">
            Store Active
          </div>
          <h4 className="text-xl md:text-2xl font-display font-bold text-deep-espresso">
            Riddha Interior Mart
          </h4>
          <p className="text-xs md:text-sm text-warm-sand mt-2 max-w-md italic">
            Your configuration affects all administrative access and catalog
            automation rules.
          </p>
        </div>
      </div>
    </PageWrapper>
  );
};

export default SettingsPage;
