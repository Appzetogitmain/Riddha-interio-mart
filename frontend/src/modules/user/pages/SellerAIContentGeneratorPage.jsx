import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiEdit3, FiCopy, FiCheck, FiUploadCloud, FiTag, FiFileText,
  FiShare2, FiMail, FiGlobe, FiLayers, FiRefreshCw, FiZap,
  FiBookOpen, FiDollarSign, FiSearch, FiExternalLink, FiSliders
} from 'react-icons/fi';
import { LuSparkles, LuBrain, LuPenTool, LuBoxes, LuTrendingUp } from 'react-icons/lu';
import { contentGeneratorService } from '../services/contentGeneratorService';
import toast from 'react-hot-toast';

const CONTENT_TYPES = [
  { id: 'description', label: 'Product Description', icon: FiFileText, desc: 'Full engaging benefits, features & care instructions' },
  { id: 'title', label: 'Product Titles (4 Variants)', icon: LuPenTool, desc: 'SEO, Marketing, Catchy & Luxury title options' },
  { id: 'meta_description', label: 'SEO Meta Description', icon: FiSearch, desc: '150-160 char Google search snippets' },
  { id: 'hashtags_keywords', label: 'Hashtags & Keywords', icon: FiTag, desc: 'Instagram hashtags & long-tail SEO terms' },
  { id: 'social_post', label: 'Social Media Copy', icon: FiShare2, desc: 'Instagram captions & Facebook posts with emojis' },
  { id: 'email_body', label: 'Email Campaign', icon: FiMail, desc: 'Subject lines & persuasive HTML email copy' },
  { id: 'blog_post', label: 'SEO Blog Article', icon: FiBookOpen, desc: 'Long-form H1/H2 markdown articles' },
  { id: 'ab_test', label: 'A/B Test Copy Variants', icon: FiSliders, desc: 'Variant A vs Variant B with predicted CTRs' }
];

const SellerAIContentGeneratorPage = () => {
  const [activeTab, setActiveTab] = useState('studio'); // 'studio' | 'library'
  const [selectedType, setSelectedType] = useState('description');
  const [generating, setGenerating] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [copied, setCopied] = useState(false);

  // Form Inputs
  const [productName, setProductName] = useState('Nordic Solid Teak Sectional Sofa');
  const [category, setCategory] = useState('Living Room Furniture');
  const [features, setFeatures] = useState('Solid plantation teak frame, Stain-resistant velvet fabric, Modular L-shape');
  const [materials, setMaterials] = useState('Teak Wood, Velvet Upholstery, High-Density Cushioning');
  const [tone, setTone] = useState('luxury');
  const [length, setLength] = useState('medium');
  const [targetAudience, setTargetAudience] = useState('Modern homeowners & villa luxury interiors');
  const [additionalInstructions, setAdditionalInstructions] = useState('');

  // Output Generated Content
  const [generatedOutput, setGeneratedOutput] = useState(null);
  const [editableBody, setEditableBody] = useState('');

  // Seller Library
  const [libraryContent, setLibraryContent] = useState([]);

  useEffect(() => {
    if (activeTab === 'library') fetchLibrary();
  }, [activeTab]);

  const fetchLibrary = async () => {
    try {
      const res = await contentGeneratorService.getSellerLibrary().catch(() => null);
      if (res && res.success && res.data) {
        setLibraryContent(res.data.content || []);
      } else {
        setLibraryContent([
          {
            _id: 'lib-1',
            contentType: 'description',
            content: { title: 'Nordic Teak Sofa', body: 'Handcrafted solid teak modular sectional sofa with stain-resistant velvet fabric.' },
            status: 'published',
            createdAt: new Date(Date.now() - 3600000).toISOString()
          },
          {
            _id: 'lib-2',
            contentType: 'social_post',
            content: { title: 'Instagram Caption', body: '✨ Elevate your home with our Nordic Teak Collection! Tap link in bio.' },
            status: 'draft',
            createdAt: new Date(Date.now() - 7200000).toISOString()
          }
        ]);
      }
    } catch (e) {}
  };

  const handleGenerate = async (e) => {
    e.preventDefault();
    setGenerating(true);
    setCopied(false);
    try {
      const res = await contentGeneratorService.generateContent({
        name: productName,
        category,
        features: features.split(',').map(f => f.trim()),
        materials,
        targetAudience,
        contentType: selectedType === 'ab_test' ? 'description' : selectedType,
        tone,
        length,
        generateVariants: selectedType === 'ab_test',
        additionalInstructions
      });

      if (res.success && res.data) {
        setGeneratedOutput(res.data);
        setEditableBody(res.data.content?.body || '');
        toast.success('Gemini AI generated content successfully!');
      }
    } catch (e) {
      toast.error('Failed to generate content with Gemini AI.');
    } finally {
      setGenerating(false);
    }
  };

  const handleCopyToClipboard = () => {
    if (!editableBody) return;
    navigator.clipboard.writeText(editableBody);
    setCopied(true);
    toast.success('Content copied to clipboard!');
    setTimeout(() => setCopied(false), 2500);
  };

  const handlePublishToProduct = async () => {
    if (!generatedOutput) return;
    setPublishing(true);
    try {
      const res = await contentGeneratorService.publishContent(generatedOutput._id, {
        targetField: selectedType === 'title' ? 'title' : 'description'
      });
      if (res.success) {
        toast.success('1-Click published to product listing!');
        setGeneratedOutput(prev => ({ ...prev, status: 'published' }));
      }
    } catch (e) {
      toast.error('Failed to publish content.');
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="w-full">
      <div className="w-full space-y-6">

        {/* Hero Banner */}
        <div className="bg-gradient-to-r from-[#0F766E] via-[#14847a] to-[#189D91] rounded-3xl p-6 sm:p-8 text-white shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-6 border border-teal-700/20">
          <div className="space-y-3">
            <div className="inline-flex items-center space-x-2 bg-white/15 border border-white/25 px-3 py-1 rounded-full text-xs font-semibold text-white">
              <LuSparkles className="text-teal-100" />
              <span>Seller AI Content Generator with Gemini</span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-display font-black text-white tracking-tight">
              AI Copywriting &amp; <span className="text-teal-100">Marketing Studio</span>
            </h1>
            <p className="text-teal-50/90 text-xs sm:text-sm max-w-2xl leading-relaxed">
              Auto-generate high-converting product descriptions, SEO meta titles, hashtags, social media posts, email campaigns, and A/B test variants in seconds.
            </p>
          </div>

          <div className="flex gap-2 shrink-0 self-start md:self-auto">
            <button
              onClick={() => setActiveTab('studio')}
              className={`px-4 py-2.5 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                activeTab === 'studio' ? 'bg-white text-[#0F766E] shadow-md' : 'bg-white/15 text-white hover:bg-white/25 border border-white/20'
              }`}
            >
              AI Studio Workspace
            </button>
            <button
              onClick={() => setActiveTab('library')}
              className={`px-4 py-2.5 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                activeTab === 'library' ? 'bg-white text-[#0F766E] shadow-md' : 'bg-white/15 text-white hover:bg-white/25 border border-white/20'
              }`}
            >
              Content Library
            </button>
          </div>
        </div>

        {activeTab === 'studio' && (
          <div className="space-y-6">

            {/* 8 Content Types Selector */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
              {CONTENT_TYPES.map((type) => {
                const isSelected = selectedType === type.id;
                return (
                  <button
                    key={type.id}
                    onClick={() => setSelectedType(type.id)}
                    className={`p-3 rounded-2xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-teal-50/80 border-[#189D91] text-[#0F766E] ring-2 ring-[#189D91]/25 shadow-sm'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-[#189D91]/40'
                    }`}
                  >
                    <type.icon className={isSelected ? 'text-[#189D91] text-lg' : 'text-slate-400 text-lg'} />
                    <div className="mt-2">
                      <div className="font-extrabold text-[11px] leading-snug">{type.label}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Workspace Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

              {/* Left Column: Product Inputs Form */}
              <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4 text-xs">
                <div className="border-b border-slate-100 pb-3">
                  <h3 className="text-base font-bold text-slate-900 font-display">Product & Tone Input</h3>
                  <p className="text-slate-500">Provide basic product attributes for Gemini AI copywriting.</p>
                </div>

                <form onSubmit={handleGenerate} className="space-y-3.5">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Product Title / Name</label>
                    <input
                      type="text"
                      required
                      value={productName}
                      onChange={(e) => setProductName(e.target.value)}
                      className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl font-semibold"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Category</label>
                      <input
                        type="text"
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Tone & Brand Voice</label>
                      <select
                        value={tone}
                        onChange={(e) => setTone(e.target.value)}
                        className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl font-semibold"
                      >
                        <option value="luxury">Luxury & Premium</option>
                        <option value="professional">Professional & Direct</option>
                        <option value="casual">Casual & Conversational</option>
                        <option value="budget">Budget & Value-Focused</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Key Features (Comma separated)</label>
                    <textarea
                      rows="2"
                      value={features}
                      onChange={(e) => setFeatures(e.target.value)}
                      className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl"
                    ></textarea>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Materials & Craftsmanship</label>
                    <input
                      type="text"
                      value={materials}
                      onChange={(e) => setMaterials(e.target.value)}
                      className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Target Customer Audience</label>
                    <input
                      type="text"
                      value={targetAudience}
                      onChange={(e) => setTargetAudience(e.target.value)}
                      className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Additional Instructions for AI (Optional)</label>
                    <textarea
                      rows="2"
                      placeholder="e.g. Emphasize the 5-year warranty, avoid mentioning price, write in a playful tone..."
                      value={additionalInstructions}
                      onChange={(e) => setAdditionalInstructions(e.target.value)}
                      className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={generating}
                    className="w-full py-3 bg-[#189D91] hover:bg-[#14847a] text-white font-bold text-sm rounded-xl shadow-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <LuSparkles /> {generating ? 'Gemini Generating Content...' : 'Generate Content with Gemini AI'}
                  </button>
                </form>
              </div>

              {/* Right Column: AI Output & Editing Workspace */}
              <div className="bg-white text-slate-800 rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4 text-xs flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div className="flex items-center space-x-2">
                      <h3 className="text-base font-bold text-slate-900 font-display">Generated Output Workspace</h3>
                      {generatedOutput?.status && (
                        <span className="text-[10px] font-black uppercase bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full border border-emerald-200">
                          {generatedOutput.status}
                        </span>
                      )}
                    </div>

                    <div className="flex gap-2">
                      <button
                        onClick={handleCopyToClipboard}
                        disabled={!editableBody}
                        className="px-3 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-xl font-bold text-[11px] inline-flex items-center gap-1 disabled:opacity-50 cursor-pointer"
                      >
                        <FiCopy /> {copied ? 'Copied!' : 'Copy'}
                      </button>
                      <button
                        onClick={handlePublishToProduct}
                        disabled={!generatedOutput || publishing}
                        className="px-3 py-1.5 bg-[#189D91] hover:bg-[#14847a] text-white rounded-xl font-bold text-[11px] inline-flex items-center gap-1 shadow-sm disabled:opacity-50 cursor-pointer"
                      >
                        <FiUploadCloud /> {publishing ? 'Publishing...' : '1-Click Publish'}
                      </button>
                    </div>
                  </div>

                  {/* Generated Content Editable Area */}
                  {generatedOutput ? (
                    <div className="mt-4 space-y-3">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                          Generated Title / Hook
                        </label>
                        <div className="font-extrabold text-slate-900 text-sm bg-slate-50 p-3 rounded-xl border border-slate-200">
                          {generatedOutput.content?.title || productName}
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                          Body Content (Editable)
                        </label>
                        <textarea
                          rows="8"
                          value={editableBody}
                          onChange={(e) => setEditableBody(e.target.value)}
                          className="w-full p-3.5 bg-slate-50 text-slate-800 border border-slate-200 rounded-2xl font-mono leading-relaxed focus:outline-none focus:border-[#189D91] focus:bg-white"
                        ></textarea>
                      </div>

                      {/* Hashtags & Keywords Pills */}
                      {(generatedOutput.content?.hashtags?.length > 0 || generatedOutput.content?.keywords?.length > 0) && (
                        <div className="space-y-2 pt-2">
                          <span className="text-[10px] font-bold text-[#0F766E] uppercase">Hashtags & Keywords</span>
                          <div className="flex flex-wrap gap-1.5">
                            {[...(generatedOutput.content.hashtags || []), ...(generatedOutput.content.keywords || [])].map((tag, idx) => (
                              <span key={idx} className="bg-teal-50 text-[#0F766E] text-[10px] font-mono px-2.5 py-1 rounded-full border border-teal-200">
                                {tag}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* A/B Test Variants Drawer */}
                      {generatedOutput.variants?.length > 0 && (
                        <div className="mt-4 pt-3 border-t border-slate-100 space-y-2">
                          <span className="text-[10px] font-bold text-[#0F766E] uppercase">A/B Test Variants</span>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {generatedOutput.variants.map((v, idx) => (
                              <div key={idx} className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                                <div className="flex justify-between font-bold text-[#0F766E]">
                                  <span>{v.variantId}</span>
                                  <span className="text-[10px] text-emerald-700">{v.predictedCtr}% CTR</span>
                                </div>
                                <p className="text-[11px] text-slate-700 leading-snug">{v.content}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="py-20 text-center text-slate-400 space-y-3">
                      <div className="w-14 h-14 rounded-2xl bg-teal-50 border border-teal-100 flex items-center justify-center mx-auto">
                        <LuBrain className="w-8 h-8 text-[#189D91]" />
                      </div>
                      <p className="font-semibold text-xs text-slate-500 max-w-xs mx-auto">Fill in product details and click "Generate Content with Gemini AI" to start.</p>
                    </div>
                  )}
                </div>
              </div>

            </div>
          </div>
        )}

        {/* Content Library Tab */}
        {activeTab === 'library' && (
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4 text-xs">
            <h3 className="text-base font-bold text-slate-900 font-display">Seller Content Library</h3>
            <div className="space-y-3">
              {libraryContent.map((item) => (
                <div key={item._id} className="p-4 bg-slate-50 rounded-2xl border border-slate-200 flex items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center space-x-2">
                      <span className="font-bold text-slate-900 text-sm">{item.content?.title || 'Generated Item'}</span>
                      <span className="bg-teal-50 text-[#0F766E] border border-teal-200 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full">
                        {item.contentType}
                      </span>
                    </div>
                    <p className="text-slate-600 text-xs mt-1 max-w-2xl truncate">{item.content?.body}</p>
                  </div>
                  <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                    item.status === 'published' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
                  }`}>
                    {item.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

export default SellerAIContentGeneratorPage;
