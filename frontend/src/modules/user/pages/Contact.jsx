import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { FiMail, FiPhone, FiMapPin, FiClock, FiSend, FiArrowLeft } from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../../../shared/utils/api';
import ProfileBreadcrumb from '../components/ProfileBreadcrumb';

const DEFAULT_CONTACT_SETTINGS = {
  badgeText: 'Get in Touch',
  heading: 'Contact Us',
  subheading: 'Have a question or need design advice? Reach out through any of the channels below.',
  address: '123 Interior Hub, Design Street, Mumbai, MH 400001',
  phone: '+91 98765 43210',
  email: 'info@riddhainterio.com',
  workingHours: 'Mon – Sat: 10 AM – 8 PM',
};

const Contact = () => {
  const navigate = useNavigate();
  const [contactSettings, setContactSettings] = useState(DEFAULT_CONTACT_SETTINGS);
  const [form, setForm] = useState({ name: '', email: '', message: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let mounted = true;
    api.get('/settings')
      .then(({ data }) => {
        if (mounted && data?.success && data?.data?.contactSettings) {
          setContactSettings({
            ...DEFAULT_CONTACT_SETTINGS,
            ...Object.fromEntries(
              Object.entries(data.data.contactSettings).filter(([, v]) => typeof v === 'string' && v.trim() !== '')
            ),
          });
        }
      })
      .catch((err) => {
        console.error('Failed to load contact settings:', err);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const contactInfo = [
    { icon: FiMapPin, label: 'Visit Us', value: contactSettings.address },
    { icon: FiPhone, label: 'Call Us', value: contactSettings.phone, href: `tel:${contactSettings.phone.replace(/\s+/g, '')}` },
    { icon: FiMail, label: 'Email Us', value: contactSettings.email, href: `mailto:${contactSettings.email}` },
    { icon: FiClock, label: 'Working Hours', value: contactSettings.workingHours },
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const { data } = await api.post('/contact', form);
      if (data?.success) {
        toast.success("Message sent! We'll get back to you soon.");
        setForm({ name: '', email: '', message: '' });
      } else {
        toast.error(data?.error || 'Failed to send message.');
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to send message. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4 }}
      className="py-8 md:py-12"
    >
      <div className="max-w-5xl mx-auto px-4 sm:px-6">

        {/* Header */}
        <div className="mb-8 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <ProfileBreadcrumb currentLabel="Contact Us" />
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white border border-gray-200 text-xs font-bold text-slate-700 hover:text-[#189D91] shadow-xs cursor-pointer"
            >
              <FiArrowLeft size={14} /> Back
            </button>
          </div>
          <div>
            <div className="flex items-center gap-2 text-warm-sand mb-1.5">
            <FiMail className="h-4 w-4" />
            <span className="text-[10px] uppercase tracking-[0.2em] font-bold">{contactSettings.badgeText}</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-display font-bold tracking-tight text-deep-espresso">{contactSettings.heading}</h1>
          <p className="text-deep-espresso/50 text-sm font-light mt-1 max-w-xl">
            {contactSettings.subheading}
          </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">

          {/* Left: info cards */}
          <div className="lg:col-span-2 flex flex-col gap-3">
            {contactInfo.map((item, i) => (
              <motion.div
                key={item.label}
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.05 + i * 0.06 }}
                className="flex items-start gap-3 bg-white border border-soft-oatmeal/30 rounded-xl px-4 py-3 hover:border-warm-sand/40 hover:shadow-sm transition-all"
              >
                <div className="w-8 h-8 rounded-lg bg-golden-glow/50 flex items-center justify-center shrink-0 mt-0.5">
                  <item.icon className="h-3.5 w-3.5 text-warm-sand" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-black text-deep-espresso uppercase tracking-wider">{item.label}</p>
                  {item.href ? (
                    <a
                      href={item.href}
                      className="text-deep-espresso/60 hover:text-warm-sand text-xs font-medium leading-relaxed mt-0.5 block break-words transition-colors"
                    >
                      {item.value}
                    </a>
                  ) : (
                    <p className="text-deep-espresso/60 text-xs font-medium leading-relaxed mt-0.5 break-words">{item.value}</p>
                  )}
                </div>
              </motion.div>
            ))}
          </div>

          {/* Right: form */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="lg:col-span-3 bg-white border border-soft-oatmeal/30 rounded-xl p-5"
          >
            <h2 className="text-base font-display font-bold text-deep-espresso mb-4">Send a Message</h2>
            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[10px] uppercase tracking-wider text-deep-espresso/60 font-bold mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Your name"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full border border-soft-oatmeal/40 rounded-lg px-4 py-2.5 text-sm font-medium text-deep-espresso focus:outline-none focus:ring-2 focus:ring-warm-sand/30 focus:border-warm-sand/50 transition-all bg-transparent"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase tracking-wider text-deep-espresso/60 font-bold mb-1.5">
                    Email
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="your@email.com"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full border border-soft-oatmeal/40 rounded-lg px-4 py-2.5 text-sm font-medium text-deep-espresso focus:outline-none focus:ring-2 focus:ring-warm-sand/30 focus:border-warm-sand/50 transition-all bg-transparent"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-wider text-deep-espresso/60 font-bold mb-1.5">
                  Message
                </label>
                <textarea
                  rows={5}
                  required
                  placeholder="How can we help?"
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  className="w-full border border-soft-oatmeal/40 rounded-lg px-4 py-2.5 text-sm font-medium text-deep-espresso focus:outline-none focus:ring-2 focus:ring-warm-sand/30 focus:border-warm-sand/50 transition-all bg-transparent resize-none"
                />
              </div>
              <motion.button
                type="submit"
                disabled={isSubmitting}
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                className="w-full bg-warm-sand text-white rounded-lg py-3 font-bold uppercase tracking-wider text-xs hover:bg-dusty-cocoa transition-colors flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                <FiSend size={13} /> {isSubmitting ? 'Sending...' : 'Send Message'}
              </motion.button>
            </form>
          </motion.div>

        </div>
      </div>
    </motion.div>
  );
};

export default Contact;
