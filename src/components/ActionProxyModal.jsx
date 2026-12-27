import React, { useEffect, useState } from 'react';
import { Phone, MessageSquare, Mail, Smartphone, Lock, X, CheckCircle2, Send } from 'lucide-react';

const CHANNEL_UI = {
  CALL: {
    label: 'Masked Voice Call',
    icon: Phone,
    badge: 'Campus SIP Proxy',
    actionText: 'Start Masked Call',
  },
  WHATSAPP: {
    label: 'WhatsApp Proxy',
    icon: MessageSquare,
    badge: 'Official Template Relay',
    actionText: 'Send WhatsApp',
  },
  SMS: {
    label: 'DLT SMS Relay',
    icon: Smartphone,
    badge: 'TRAI DLT Proxy',
    actionText: 'Send SMS',
  },
  EMAIL: {
    label: 'Institutional Email',
    icon: Mail,
    badge: 'Masked SMTP Relay',
    actionText: 'Send Email',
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
    <div className="fixed inset-0 z-50 bg-[#141413]/30 flex items-center justify-center p-4">
      <div className="bg-white border border-[#E5E3DC] rounded-xl w-full max-w-lg overflow-hidden shadow-xl">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E5E3DC] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#ECF5EE] border border-[#D2E0D6] text-[#166534] flex items-center justify-center">
              <Icon className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#141413]">{ui.label}</h3>
              <p className="text-[11px] text-[#6E6C66]">{ui.badge} • Action-Only Proxy</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#6E6C66] hover:text-[#141413] hover:bg-[#F4F3EE] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6">
          <div className="pii-protected swiss-vault rounded-lg p-3.5 mb-5 flex items-center justify-between gap-3">
            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-[#6E6C66]">Recipient</div>
              <div className="text-sm font-bold text-[#141413]">
                {lead.fullName} <span className="font-mono text-xs text-[#6E6C66]">({lead.id})</span>
              </div>
              <div className="text-xs font-mono text-[#141413] mt-0.5">{maskedDestination}</div>
            </div>
            <div className="text-right">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-[#C7DEC9] text-[#14532D] text-[11px] font-semibold">
                <Lock className="w-3 h-3 text-[#166534]" />
                Contact Masked
              </span>
              <div className="text-[10px] text-[#6E6C66] mt-1">Routed server-side only</div>
            </div>
          </div>

          {receipt ? (
            <div className="space-y-4">
              <div className="swiss-vault rounded-lg p-4">
                <div className="flex items-center gap-2 text-[#14532D] font-bold text-sm">
                  <CheckCircle2 className="w-4 h-4 text-[#166534]" />
                  Dispatched via Masked Proxy
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3 text-xs font-mono text-[#141413]">
                  <div>
                    <span className="text-[#6E6C66] block text-[10px] font-sans">Proxy Ref</span>
                    <strong>{receipt.proxyRefId}</strong>
                  </div>
                  <div>
                    <span className="text-[#6E6C66] block text-[10px] font-sans">Audit ID</span>
                    <strong>{receipt.auditId}</strong>
                  </div>
                  <div className="col-span-2">
                    <span className="text-[#6E6C66] block text-[10px] font-sans">Destination</span>
                    <strong>{receipt.maskedTarget}</strong> (0 raw PII exposed)
                  </div>
                </div>
                {receipt.stageUpdated && (
                  <p className="mt-2.5 text-xs text-[#14532D]">
                    Stage progressed from <strong>New → Contacted</strong>.
                  </p>
                )}
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs font-semibold cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {channelTemplates.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-[#141413] mb-2">
                    Choose Approved Template
                  </label>
                  <div className="space-y-2">
                    {channelTemplates.map((tpl) => (
                      <label
                        key={tpl.id}
                        className={`block border rounded-lg p-3 cursor-pointer transition-colors ${
                          selectedTemplateId === tpl.id
                            ? 'border-[#166534] bg-[#F2F6F3]'
                            : 'border-[#E5E3DC] hover:bg-[#FAF9F6]'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="radio"
                            name="proxyTemplate"
                            checked={selectedTemplateId === tpl.id}
                            onChange={() => setSelectedTemplateId(tpl.id)}
                            className="accent-[#166534]"
                          />
                          <span className="text-xs font-semibold text-[#141413]">{tpl.label}</span>
                        </div>
                        <p className="text-xs text-[#6E6C66] mt-1 pl-5 leading-relaxed">{tpl.text}</p>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#141413] mb-1.5">
                  Optional Note (Auto-redacts PII locally)
                </label>
                <textarea
                  rows={2}
                  value={customNote}
                  onChange={(e) => setCustomNote(e.target.value)}
                  placeholder="Optional note logged to the student timeline..."
                  className="w-full rounded-lg border border-[#E5E3DC] px-3.5 py-2 text-xs text-[#141413] focus:outline-none focus:border-[#166534]"
                />
              </div>

              {error && (
                <div className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3.5 py-2">
                  {error}
                </div>
              )}

              <div className="flex items-center justify-between pt-3 border-t border-[#E5E3DC]">
                <span className="text-[11px] text-[#6E6C66]">Logged to immutable audit trail</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-3.5 py-2 rounded-lg border border-[#E5E3DC] text-xs font-semibold text-[#6E6C66] hover:bg-[#F7F6F2] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-4 py-2 rounded-lg bg-[#166534] hover:bg-[#14532D] text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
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
