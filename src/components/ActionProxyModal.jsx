import React, { useEffect, useState } from 'react';
import { Phone, MessageSquare, Mail, Smartphone, Lock, X, CheckCircle2, Send } from 'lucide-react';

const CHANNEL_UI = {
  CALL: {
    label: 'Masked Voice Call',
    icon: Phone,
    badge: 'Campus SIP Proxy',
    actionText: 'Start Masked Call',
    accent: 'bg-slate-900 hover:bg-slate-800 text-white',
  },
  WHATSAPP: {
    label: 'WhatsApp Proxy',
    icon: MessageSquare,
    badge: 'Official Template Relay',
    actionText: 'Send WhatsApp',
    accent: 'bg-emerald-600 hover:bg-emerald-700 text-white',
  },
  SMS: {
    label: 'DLT SMS Relay',
    icon: Smartphone,
    badge: 'TRAI DLT Proxy',
    actionText: 'Send SMS',
    accent: 'bg-blue-600 hover:bg-blue-700 text-white',
  },
  EMAIL: {
    label: 'Institutional Email',
    icon: Mail,
    badge: 'Masked SMTP Relay',
    actionText: 'Send Email',
    accent: 'bg-indigo-600 hover:bg-indigo-700 text-white',
  },
};

export default function ActionProxyModal({
  open,
  lead,
  channel,
  templates,
  onClose,
  onDispatch,
}) {
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [customNote, setCustomNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState(null);

  const channelTemplates = templates?.[channel] || [];
  const ui = CHANNEL_UI[channel] || CHANNEL_UI.CALL;
  const Icon = ui.icon;

  useEffect(() => {
    if (open) {
      setSelectedTemplateId(channelTemplates[0]?.id || '');
      setCustomNote('');
      setError('');
      setReceipt(null);
    }
  }, [open, channel, lead?.id]);

  if (!open || !lead || !channel) return null;

  const maskedDestination = channel === 'EMAIL' ? lead.maskedEmail : lead.maskedPhone;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await onDispatch({
        leadId: lead.id,
        channel,
        templateId: selectedTemplateId || undefined,
        customNote: customNote.trim() || undefined,
      });
      setReceipt(res);
    } catch (err) {
      setError(err.message || 'Proxy dispatch failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center">
              <Icon className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-950">{ui.label}</h3>
              <p className="text-[11px] text-slate-500">{ui.badge} • Action-Only Proxy</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6">
          <div className="pii-protected bg-slate-50 border border-slate-200/80 rounded-xl p-3.5 mb-5 flex items-center justify-between gap-3">
            <div>
              <div className="text-[11px] text-slate-400">Recipient</div>
              <div className="text-sm font-semibold text-slate-950">
                {lead.fullName} <span className="font-mono text-xs text-slate-400">({lead.id})</span>
              </div>
              <div className="text-xs font-mono text-slate-600 mt-0.5">{maskedDestination}</div>
            </div>
            <div className="text-right">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-semibold">
                <Lock className="w-3 h-3" />
                Contact Protected
              </span>
              <div className="text-[10px] text-slate-400 mt-1">Routed server-side only</div>
            </div>
          </div>

          {receipt ? (
            <div className="space-y-4">
              <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-4">
                <div className="flex items-center gap-2 text-emerald-900 font-semibold text-sm">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Dispatched via Masked Proxy
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3 text-xs font-mono text-emerald-950">
                  <div>
                    <span className="text-emerald-700 block text-[10px] font-sans">Proxy Ref</span>
                    <strong>{receipt.proxyRefId}</strong>
                  </div>
                  <div>
                    <span className="text-emerald-700 block text-[10px] font-sans">Audit ID</span>
                    <strong>{receipt.auditId}</strong>
                  </div>
                  <div className="col-span-2">
                    <span className="text-emerald-700 block text-[10px] font-sans">Destination</span>
                    <strong>{receipt.maskedTarget}</strong> (0 raw PII exposed)
                  </div>
                </div>
                {receipt.stageUpdated && (
                  <p className="mt-2.5 text-xs text-emerald-800">
                    Stage automatically progressed from <strong>New → Contacted</strong>.
                  </p>
                )}
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {channelTemplates.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-2">
                    Choose Approved Template
                  </label>
                  <div className="space-y-2">
                    {channelTemplates.map((tpl) => (
                      <label
                        key={tpl.id}
                        className={`block border rounded-xl p-3 cursor-pointer transition-all ${
                          selectedTemplateId === tpl.id
                            ? 'border-blue-500 bg-blue-50/40 ring-1 ring-blue-500/20'
                            : 'border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="radio"
                            name="proxyTemplate"
                            checked={selectedTemplateId === tpl.id}
                            onChange={() => setSelectedTemplateId(tpl.id)}
                            className="accent-blue-600"
                          />
                          <span className="text-xs font-semibold text-slate-900">{tpl.label}</span>
                        </div>
                        <p className="text-xs text-slate-500 mt-1 pl-5 leading-relaxed">{tpl.text}</p>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Optional Note (Auto-redacts PII locally)
                </label>
                <textarea
                  rows={2}
                  value={customNote}
                  onChange={(e) => setCustomNote(e.target.value)}
                  placeholder="Optional custom note logged to the student timeline..."
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs text-slate-900 focus:outline-none focus:border-blue-600"
                />
              </div>

              {error && (
                <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2">
                  {error}
                </div>
              )}

              <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                <span className="text-[11px] text-slate-400">Logged to immutable audit trail</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer ${ui.accent}`}
                  >
                    <Send className="w-3.5 h-3.5" />
                    {submitting ? 'Connecting...' : ui.actionText}
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
