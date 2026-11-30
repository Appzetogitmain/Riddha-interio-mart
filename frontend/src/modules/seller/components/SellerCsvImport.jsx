import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Download, Upload, FileSpreadsheet, CheckCircle2, AlertCircle,
  Save, Send, Trash2, ImageOff, FileText, Pencil
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../../shared/utils/api';

const saveBlob = (blob, filename) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
};

const downloadTemplate = async () => {
  try {
    const res = await api.get('/products/bulk/template', { responseType: 'blob' });
    saveBlob(new Blob([res.data], { type: 'text/csv;charset=utf-8' }), 'product-bulk-upload-template.csv');
  } catch {
    toast.error('Download failed. Please try again.');
  }
};

const Step = ({ n }) => (
  <span className="w-7 h-7 rounded-full bg-seller-primary text-white text-sm font-bold flex items-center justify-center shrink-0">
    {n}
  </span>
);

// ── CSV upload tab ──────────────────────────────────────────────────
export const CsvUploadTab = ({ onImported, onOpenDrafts }) => {
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(''); // '' | 'draft' | 'submit'
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const pick = (f) => {
    setResult(null);
    setError('');
    if (!f) return setFile(null);
    if (!/\.csv$/i.test(f.name)) {
      setFile(null);
      return setError('Please choose a .csv file.');
    }
    setFile(f);
  };

  const upload = async (saveAs) => {
    if (!file) return;
    const form = new FormData();
    form.append('saveAs', saveAs);
    form.append('file', file);
    try {
      setBusy(saveAs);
      setError('');
      const { data } = await api.post('/products/bulk/import', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setResult(data.data);
      if (data.data.created > 0) {
        toast.success(
          saveAs === 'submit'
            ? `${data.data.created} product(s) added to your Submit Batch list`
            : `${data.data.created} product(s) saved as draft`
        );
        onImported?.();
      }
    } catch (err) {
      setError(err.response?.data?.error || err.response?.data?.message || 'Upload failed.');
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Bulk upload with CSV</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Add many products at once. Download the template, fill it in, then upload it here.
          </p>
        </div>

        {/* Step 1 */}
        <div className="flex items-start gap-4 p-4 rounded-xl bg-seller-light/30 border border-seller-light">
          <Step n={1} />
          <div className="flex-1">
            <p className="text-sm font-semibold text-slate-800">Download the demo CSV</p>
            <p className="text-xs text-slate-500 mt-0.5">
              Two example rows show the format. Replace them with your own products, or delete them.
            </p>
            <button
              type="button"
              onClick={downloadTemplate}
              className="mt-3 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-seller-primary/40 text-seller-primary text-xs font-bold hover:bg-seller-light/40 cursor-pointer"
            >
              <Download size={14} /> Download Template
            </button>
          </div>
        </div>

        {/* Step 2 */}
        <div className="flex items-start gap-4 p-4 rounded-xl bg-slate-50 border border-slate-100">
          <Step n={2} />
          <div className="flex-1">
            <p className="text-sm font-semibold text-slate-800">Upload the filled CSV</p>
            <input
              ref={inputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => pick(e.target.files?.[0])}
            />
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="mt-3 w-full flex items-center justify-center gap-2 px-4 py-6 rounded-xl border-2 border-dashed border-slate-300 hover:border-seller-primary text-sm text-slate-600 cursor-pointer"
            >
              <FileSpreadsheet size={18} className="text-seller-primary" />
              {file ? file.name : 'Choose CSV file'}
            </button>
            {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
          </div>
        </div>

        {/* Step 3 */}
        <div className="flex items-start gap-4 p-4 rounded-xl bg-slate-50 border border-slate-100">
          <Step n={3} />
          <div className="flex-1">
            <p className="text-sm font-semibold text-slate-800">Save as draft or send for review</p>
            <p className="text-xs text-slate-500 mt-0.5">
              Drafts stay private so you can check them first. The other option adds them to the Submit Batch tab,
              where you send everything to admin for approval in one go.
            </p>
            <div className="mt-3 flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => upload('draft')}
                disabled={!file || !!busy}
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm font-bold hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <Save size={16} /> {busy === 'draft' ? 'Saving…' : 'Save as Draft'}
              </button>
              <button
                type="button"
                onClick={() => upload('submit')}
                disabled={!file || !!busy}
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-seller-primary text-white text-sm font-bold hover:bg-seller-dark disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <Send size={16} /> {busy === 'submit' ? 'Uploading…' : 'Upload & Add to Submit Batch'}
              </button>
            </div>
          </div>
        </div>

        <div className="text-[11px] text-slate-500 leading-relaxed space-y-1">
          <p>
            <b>Required:</b> name, description, price, category, countInStock. Category, subcategory and
            sub-subcategory names must already exist (not case-sensitive).
          </p>
          <p>
            <b>SKU:</b> each SKU must be new. A SKU that already exists is skipped; edit that product from
            My Products instead.
          </p>
          <p>
            <b>Images:</b> full links separated by <code>;</code>. <b>Tags:</b> separated by <code>;</code>.
            Up to 2000 rows per file.
          </p>
        </div>
      </div>

      {/* Result */}
      {result && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
          <div className="grid grid-cols-3 text-center text-xs font-bold">
            <div className="p-3 bg-slate-50">Rows<br /><span className="text-lg">{result.total}</span></div>
            <div className="p-3 bg-emerald-50 text-emerald-700">
              {result.status === 'pending' ? 'Added to batch' : 'Saved as draft'}<br />
              <span className="text-lg">{result.created}</span>
            </div>
            <div className="p-3 bg-red-50 text-red-700">Failed<br /><span className="text-lg">{result.failed}</span></div>
          </div>

          {result.created > 0 && result.status !== 'pending' && onOpenDrafts && (
            <div className="p-3 border-t border-amber-200 bg-amber-50 flex items-center justify-between gap-3">
              <p className="text-xs text-amber-800">
                <b>{result.created} product(s) saved as drafts.</b> Review them, then send them for approval.
              </p>
              <button
                type="button"
                onClick={onOpenDrafts}
                className="shrink-0 px-3 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer"
              >
                Review drafts
              </button>
            </div>
          )}

          {result.failed === 0 ? (
            <p className="p-3 text-xs text-emerald-700 flex items-center gap-2">
              <CheckCircle2 size={14} /> All rows were processed successfully.
            </p>
          ) : (
            <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 border-t border-slate-100">
              {result.errors.map((e, i) => (
                <p key={i} className="px-3 py-2 text-xs text-red-700 flex gap-2">
                  <AlertCircle size={14} className="shrink-0 mt-0.5" />
                  <span>
                    <b>Row {e.row}</b>
                    {e.sku ? ` (${e.sku})` : e.name ? ` (${e.name})` : ''}: {e.message}
                  </span>
                </p>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// Thumbnail that falls back to a placeholder when the link is missing or broken
const DraftThumb = ({ src }) => {
  const [failed, setFailed] = useState(false);
  if (!src || src.startsWith('C:') || failed) {
    return (
      <span className="w-12 h-12 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
        <ImageOff size={16} className="text-slate-400" />
      </span>
    );
  }
  return (
    <img
      src={src}
      alt=""
      onError={() => setFailed(true)}
      className="w-12 h-12 rounded-lg object-cover border border-slate-200 shrink-0"
    />
  );
};

// ── Drafts tab ──────────────────────────────────────────────────────
export const DraftsTab = ({ drafts, loading, onChanged, onGoToUpload }) => {
  const navigate = useNavigate();
  const [selected, setSelected] = useState(new Set());
  const [busy, setBusy] = useState(false);

  const selectedIds = drafts.filter((d) => selected.has(d._id)).map((d) => d._id);
  const allSelected = drafts.length > 0 && selectedIds.length === drafts.length;

  const toggle = (id) =>
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(drafts.map((d) => d._id)));

  const submit = async () => {
    if (!selectedIds.length) return toast.error('Select at least one draft');
    try {
      setBusy(true);
      const { data } = await api.post('/products/bulk/submit-drafts', { ids: selectedIds });
      toast.success(`${data.data.submitted} product(s) sent to the submit-batch list`);
      setSelected(new Set());
      onChanged?.();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not submit drafts');
    } finally {
      setBusy(false);
    }
  };

  const discard = async () => {
    if (!selectedIds.length) return toast.error('Select at least one draft');
    if (!window.confirm(`Delete ${selectedIds.length} draft product(s)? This cannot be undone.`)) return;
    try {
      setBusy(true);
      await Promise.all(selectedIds.map((id) => api.delete(`/products/${id}`)));
      toast.success('Drafts deleted');
      setSelected(new Set());
      onChanged?.();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not delete some drafts');
      onChanged?.();
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <div className="p-10 text-center text-sm text-slate-400">Loading drafts…</div>;
  }

  if (!drafts.length) {
    return (
      <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-10 text-center">
        <FileText size={28} className="mx-auto text-slate-300 mb-3" />
        <p className="text-sm font-semibold text-slate-700">No drafts yet</p>
        <p className="text-xs text-slate-500 mt-1">Products you save as draft from a CSV upload will appear here.</p>
        <button
          type="button"
          onClick={onGoToUpload}
          className="mt-4 px-4 py-2 rounded-xl bg-seller-primary text-white text-xs font-bold cursor-pointer"
        >
          Upload a CSV
        </button>
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 border-b border-slate-100">
        <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 cursor-pointer">
          <input type="checkbox" checked={allSelected} onChange={toggleAll} className="h-4 w-4 accent-[var(--color-seller-primary,#189D91)]" />
          {selectedIds.length} of {drafts.length} selected
        </label>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={discard}
            disabled={busy || !selectedIds.length}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-red-200 text-red-600 text-xs font-bold hover:bg-red-50 disabled:opacity-50 cursor-pointer"
          >
            <Trash2 size={14} /> Delete
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={busy || !selectedIds.length}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-seller-primary text-white text-xs font-bold hover:bg-seller-dark disabled:opacity-50 cursor-pointer"
          >
            <Send size={14} /> Submit for review
          </button>
        </div>
      </div>

      <ul className="divide-y divide-slate-100 max-h-[560px] overflow-y-auto">
        {drafts.map((p) => {
          return (
            <li key={p._id}>
              <label className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selected.has(p._id)}
                  onChange={() => toggle(p._id)}
                  className="h-4 w-4 accent-[var(--color-seller-primary,#189D91)]"
                />
                <DraftThumb src={p.images?.[0]} />
                <span className="flex-1 min-w-0">
                  <span className="block truncate text-sm font-semibold text-slate-900">{p.name}</span>
                  <span className="block truncate text-xs text-slate-500">
                    {p.category}{p.sku ? ` · ${p.sku}` : ''}
                  </span>
                </span>
                <span className="shrink-0 text-sm font-semibold text-slate-700">
                  Rs. {Number(p.price || 0).toLocaleString('en-IN')}
                </span>
                <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-full bg-slate-100 text-slate-600">
                  Draft
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    navigate(`/seller/edit-product/${p._id}?from=bulk-upload`);
                  }}
                  className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:border-seller-primary hover:text-seller-primary cursor-pointer"
                >
                  <Pencil size={13} /> Edit
                </button>
              </label>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
