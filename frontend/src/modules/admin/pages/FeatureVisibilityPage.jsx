import React, { useState, useEffect, useMemo } from "react";
import PageWrapper from "../components/PageWrapper";
import api from "../../../shared/utils/api";
import { toast } from "react-hot-toast";
import {
  FiSliders,
  FiSave,
  FiCheck,
  FiRefreshCw,
  FiSearch,
  FiRotateCcw,
} from "react-icons/fi";
import {
  ROLE_FEATURES,
  DEFAULT_FEATURE_VISIBILITY,
  mergeFeatureVisibility,
} from "../../../shared/constants/featureVisibility";

const ROLES = [
  { key: "seller", label: "Seller", hint: "Seller Portal (role: seller)" },
  { key: "enterpriser", label: "Enterprise (B2B)", hint: "B2B Users (userType: enterpriser)" },
  { key: "customer", label: "Customer (B2C)", hint: "Normal Users (userType: customer)" },
];

const FeatureVisibilityPage = () => {
  const [featureVisibility, setFeatureVisibility] = useState(DEFAULT_FEATURE_VISIBILITY);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    const load = async () => {
      try {
        setIsLoading(true);
        const { data } = await api.get("/settings");
        if (data?.success && data?.data?.featureVisibility) {
          setFeatureVisibility(mergeFeatureVisibility(data.data.featureVisibility));
        }
      } catch (err) {
        console.error("Failed to load feature visibility settings", err);
        toast.error("Failed to load feature visibility settings.");
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, []);

  const filteredFeatures = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return ROLE_FEATURES;
    return ROLE_FEATURES.filter(
      (f) =>
        f.label.toLowerCase().includes(q) ||
        f.description.toLowerCase().includes(q) ||
        f.id.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const roleCounts = useMemo(() => {
    const counts = { seller: 0, enterpriser: 0, customer: 0 };
    for (const feat of ROLE_FEATURES) {
      for (const r of ROLES) {
        if (featureVisibility[feat.id]?.[r.key]) counts[r.key] += 1;
      }
    }
    return counts;
  }, [featureVisibility]);

  const toggleRoleFeature = (featureId, roleKey) => {
    setIsSaved(false);
    setFeatureVisibility((prev) => {
      const current = mergeFeatureVisibility(prev);
      return {
        ...current,
        [featureId]: {
          ...current[featureId],
          [roleKey]: !current[featureId][roleKey],
        },
      };
    });
  };

  const setAllForRole = (roleKey, value) => {
    setIsSaved(false);
    setFeatureVisibility((prev) => {
      const current = mergeFeatureVisibility(prev);
      const next = { ...current };
      for (const feat of ROLE_FEATURES) {
        next[feat.id] = { ...next[feat.id], [roleKey]: value };
      }
      return next;
    });
  };

  const handleReset = () => {
    setIsSaved(false);
    setFeatureVisibility(DEFAULT_FEATURE_VISIBILITY);
  };

  const handleSave = async () => {
    try {
      setIsSaving(true);
      setIsSaved(false);
      const { data } = await api.put("/settings", { featureVisibility });
      if (data?.success) {
        setIsSaved(true);
        toast.success("Feature visibility configuration saved");
        setTimeout(() => setIsSaved(false), 3000);
      }
    } catch (err) {
      console.error("Failed to save feature visibility", err);
      toast.error(err.response?.data?.error || "Failed to save configuration.");
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <PageWrapper>
        <div className="p-6 flex justify-center items-center h-64">
          <FiRefreshCw className="animate-spin text-warm-sand" size={24} />
        </div>
      </PageWrapper>
    );
  }

  return (
    <PageWrapper>
      <div className="w-full space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-xl md:text-2xl font-bold text-deep-espresso flex items-center gap-2.5">
              <FiSliders className="text-dusty-cocoa" size={22} />
              Feature Visibility Configuration
            </h1>
            <p className="text-warm-sand text-sm font-medium">
              Control which AI &amp; Studio tools are shown to Sellers, B2B Enterprise Users, and B2C Normal Customers.
              Existing subscription &amp; plan conditions remain enforced.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleReset}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-soft-oatmeal bg-white text-xs font-bold text-deep-espresso hover:bg-soft-oatmeal/10 transition-colors"
            >
              <FiRotateCcw size={14} />
              Reset Defaults
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving || isSaved}
              className={`flex items-center gap-2 px-6 py-2.5 rounded-xl font-black uppercase tracking-wider text-xs transition-all shadow-md ${
                isSaved
                  ? "bg-emerald-500 text-white"
                  : "bg-deep-espresso text-white hover:bg-dusty-cocoa"
              }`}
            >
              {isSaving ? (
                <FiRefreshCw className="animate-spin" size={14} />
              ) : isSaved ? (
                <FiCheck size={14} />
              ) : (
                <FiSave size={14} />
              )}
              {isSaving ? "Saving..." : isSaved ? "Saved" : "Save Configuration"}
            </button>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {ROLES.map((r) => (
            <div
              key={r.key}
              className="bg-white rounded-2xl border border-soft-oatmeal p-4 shadow-sm flex items-center justify-between gap-3"
            >
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-warm-sand">
                  {r.label}
                </p>
                <p className="text-2xl font-extrabold text-deep-espresso mt-1">
                  {roleCounts[r.key]} <span className="text-xs font-semibold text-warm-sand">/ {ROLE_FEATURES.length} enabled</span>
                </p>
                <p className="text-[11px] text-warm-sand mt-0.5">{r.hint}</p>
              </div>
              <div className="flex flex-col gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setAllForRole(r.key, true)}
                  className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-[10px] font-bold transition-colors"
                >
                  Enable All
                </button>
                <button
                  type="button"
                  onClick={() => setAllForRole(r.key, false)}
                  className="px-2.5 py-1 rounded-lg bg-gray-100 text-gray-600 hover:bg-gray-200 text-[10px] font-bold transition-colors"
                >
                  Disable All
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Matrix Card */}
        <div className="bg-white rounded-2xl md:rounded-[28px] shadow-xl border border-soft-oatmeal overflow-hidden">
          <div className="p-4 md:p-6 border-b border-soft-oatmeal flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-soft-oatmeal/5">
            <div className="relative w-full sm:w-80">
              <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-warm-sand" size={15} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search features..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-soft-oatmeal bg-white text-sm text-deep-espresso focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
            <p className="text-xs text-warm-sand font-medium">
              Showing {filteredFeatures.length} of {ROLE_FEATURES.length} configurable features
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-soft-oatmeal/15 border-b border-soft-oatmeal">
                  <th className="py-4 px-5 text-[10px] font-black uppercase tracking-widest text-warm-sand">
                    Feature
                  </th>
                  {ROLES.map((r) => (
                    <th
                      key={r.key}
                      className="py-4 px-5 text-[10px] font-black uppercase tracking-widest text-warm-sand text-center whitespace-nowrap"
                    >
                      {r.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-soft-oatmeal/60">
                {filteredFeatures.map((feat) => {
                  const row = featureVisibility?.[feat.id] || feat.defaults;
                  return (
                    <tr key={feat.id} className="hover:bg-soft-oatmeal/5 transition-colors">
                      <td className="py-4 px-5">
                        <p className="text-sm font-bold text-deep-espresso">{feat.label}</p>
                        <p className="text-xs text-warm-sand mt-0.5">{feat.description}</p>
                      </td>
                      {ROLES.map((r) => {
                        const enabled = Boolean(row[r.key]);
                        return (
                          <td key={r.key} className="py-4 px-5 text-center">
                            <button
                              type="button"
                              onClick={() => toggleRoleFeature(feat.id, r.key)}
                              aria-label={`Toggle ${feat.label} for ${r.label}`}
                              className={`inline-flex items-center w-11 h-6 rounded-full transition-colors p-0.5 ${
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
                {filteredFeatures.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-10 text-center text-sm text-warm-sand">
                      No features match "{searchQuery}".
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </PageWrapper>
  );
};

export default FeatureVisibilityPage;
