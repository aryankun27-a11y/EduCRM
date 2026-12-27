import React, { useEffect, useState } from 'react';
import {
  X,
  Phone,
  MessageSquare,
  Smartphone,
  Mail,
  Globe,
  Video,
  MapPin,
  Radio,
  ShieldCheck,
  CheckCircle2,
  Code2,
} from 'lucide-react';

const CHANNEL_OPTIONS = [
  { id: 'WHATSAPP', label: 'WhatsApp', icon: MessageSquare },
  { id: 'CALL', label: 'Call Log', icon: Phone },
  { id: 'SMS', label: 'SMS', icon: Smartphone },
  { id: 'EMAIL', label: 'Email', icon: Mail },
  { id: 'WEB_CHAT', label: 'Web Chat', icon: Globe },
  { id: 'VIDEO_CALL', label: 'Video Call', icon: Video },
  { id: 'WALK_IN', label: 'Walk-in', icon: MapPin },
];

const DEMO_PRESETS = [
  {
    label: 'PII Leak Stress Test (WhatsApp)',
    channel: 'WHATSAPP',
    direction: 'INBOUND',
    actorType: 'STUDENT',
    content:
      'Hi, please email the B.Tech CSE merit scholarship fee PDF to student.private99@gmail.com or call my father on +91 98450 99887. Aadhaar 4512 8890 1234 ready for hostel verification.',
    metadata: { waMessageType: 'text' },
  },
  {
    label: 'Campus Walk-in Check-in',
    channel: 'WALK_IN',
    direction: 'IN_PERSON',
    actorType: 'STUDENT',
    content:
      'Checked in at Block A Admissions Desk 2 with parents for hostel tour, CSE robotics lab walkthrough, and scholarship document review.',
    metadata: { desk: 'Block A • Reception Desk 2', visitorPass: 'VP-2027-512' },
  },
  {
    label: 'Drop-Off Risk Alert (Call)',
    channel: 'CALL',
    direction: 'INBOUND',
    actorType: 'GUARDIAN',
    content:
      'Father called regarding competing offer from another college in Pune and mentioned hostel fee feels too expensive without additional merit waiver.',
    metadata: { durationSec: 340, disposition: 'CONNECTED' },
  },
  {
    label: 'Seat Offer Acceptance (Email)',
    channel: 'EMAIL',
    direction: 'INBOUND',
    actorType: 'STUDENT',
    content:
      'We accept offer and are confirming seat booking! Token fee paid and Class 12 marksheet uploaded for verification.',
    metadata: { subject: 'Seat Booking Confirmed - 2027 Intake' },
  },
];

export default function SimulateEventDrawer({
  open,
  leadsIndex,
  defaultLeadId,
  onClose,
  onIngest,
}) {
  const [leadId, setLeadId] = useState(defaultLeadId || '');
  const [channel, setChannel] = useState('WHATSAPP');
  const [direction, setDirection] = useState('INBOUND');
  const [actorType, setActorType] = useState('STUDENT');
  const [content, setContent] = useState(DEMO_PRESETS[0].content);
  const [durationSec, setDurationSec] = useState('240');
  const [desk, setDesk] = useState('Block A • Reception Desk 2');
  const [subject, setSubject] = useState('Admissions Query - Intake 2027');
  const [showJsonPreview, setShowJsonPreview] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (open) {
      setError('');
      setResult(null);
      if (defaultLeadId && leadsIndex.some((l) => l.id === defaultLeadId)) {
        setLeadId(defaultLeadId);
      } else if (leadsIndex.length > 0 && !leadId) {
        setLeadId(leadsIndex[0].id);
      }
    }
  }, [open, defaultLeadId, leadsIndex]);

  if (!open) return null;

  const buildPayload = () => {
    const metadata = {};
    if (channel === 'CALL' || channel === 'VIDEO_CALL') {
      metadata.durationSec = Number(durationSec) || 180;
    }
    if (channel === 'WALK_IN') {
      metadata.desk = desk || 'Block A • Admissions Desk';
      metadata.visitorPass = `VP-2027-${Math.floor(450 + Math.random() * 500)}`;
    }
    if (channel === 'EMAIL') {
      metadata.subject = subject || 'Admissions Inquiry';
    }
    return {
      leadId,
      channel,
      direction: channel === 'WALK_IN' ? 'IN_PERSON' : direction,
      actorType,
      content,
      metadata,
    };
  };

  const applyPreset = (preset) => {
    setChannel(preset.channel);
    setDirection(preset.direction);
    setActorType(preset.actorType);
    setContent(preset.content);
    if (preset.metadata?.durationSec) setDurationSec(String(preset.metadata.durationSec));
    if (preset.metadata?.desk) setDesk(preset.metadata.desk);
    if (preset.metadata?.subject) setSubject(preset.metadata.subject);
    setResult(null);
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!leadId) {
      setError('Select a student lead first.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await onIngest(buildPayload());
      setResult(res);
    } catch (err) {
      setError(err.message || 'Event ingestion failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-slate-950/35 backdrop-blur-[1px]" onClick={onClose} />
      <div className="relative z-10 w-full max-w-xl bg-white h-full border-l border-slate-200 flex flex-col shadow-2xl">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center">
              <Radio className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-950">Simulate Incoming Event</h2>
              <p className="text-[11px] text-slate-500">
                Test live omnichannel ingestion &amp; automatic local PII redaction
              </p>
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

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          <div>
            <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2">
              Quick Scenarios
            </div>
            <div className="flex flex-wrap gap-1.5">
              {DEMO_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => applyPreset(p)}
                  className="px-3 py-1.5 rounded-full text-xs font-medium bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-transparent hover:border-blue-200 transition-colors cursor-pointer"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Target Student
              </label>
              <select
                value={leadId}
                onChange={(e) => setLeadId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-blue-600"
              >
                {leadsIndex.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.fullName} ({l.id}) — {l.programInterest} • {l.maskedPhone}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Channel</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {CHANNEL_OPTIONS.map((ch) => {
                  const Icon = ch.icon;
                  const active = channel === ch.id;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => {
                        setChannel(ch.id);
                        if (ch.id === 'WALK_IN') setDirection('IN_PERSON');
                        else if (direction === 'IN_PERSON') setDirection('INBOUND');
                      }}
                      className={`px-2.5 py-2 rounded-xl border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                        active
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{ch.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Direction</label>
                <select
                  value={channel === 'WALK_IN' ? 'IN_PERSON' : direction}
                  disabled={channel === 'WALK_IN'}
                  onChange={(e) => setDirection(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 disabled:bg-slate-50"
                >
                  <option value="INBOUND">Inbound</option>
                  <option value="OUTBOUND">Outbound</option>
                  <option value="IN_PERSON">In-Person</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Sender</label>
                <select
                  value={actorType}
                  onChange={(e) => setActorType(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
                >
                  <option value="STUDENT">Student Applicant</option>
                  <option value="GUARDIAN">Parent / Guardian</option>
                  <option value="COUNSELLOR">Counsellor</option>
                </select>
              </div>
            </div>

            {(channel === 'CALL' || channel === 'VIDEO_CALL') && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Duration (sec)</label>
                <input
                  type="number"
                  min={1}
                  value={durationSec}
                  onChange={(e) => setDurationSec(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono"
                />
              </div>
            )}

            {channel === 'WALK_IN' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Campus Desk</label>
                <input
                  type="text"
                  value={desk}
                  onChange={(e) => setDesk(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
            )}

            {channel === 'EMAIL' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Subject</label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-700">Incoming Message</label>
                <span className="text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200/70 px-2 py-0.5 rounded-full">
                  Local PII Scrubber Active
                </span>
              </div>
              <textarea
                rows={4}
                required
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs text-slate-900 focus:outline-none focus:border-blue-600"
              />
            </div>

            <div className="border border-slate-200/80 rounded-xl bg-slate-50/70">
              <button
                type="button"
                onClick={() => setShowJsonPreview((v) => !v)}
                className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Code2 className="w-3.5 h-3.5" />
                  Payload Preview
                </span>
                <span className="text-[11px]">{showJsonPreview ? 'Hide' : 'Show'}</span>
              </button>
              {showJsonPreview && (
                <pre className="px-3.5 pb-3 text-[11px] font-mono text-slate-700 overflow-x-auto border-t border-slate-200/70 pt-2">
                  {JSON.stringify(buildPayload(), null, 2)}
                </pre>
              )}
            </div>

            {error && (
              <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2">
                {error}
              </div>
            )}

            {result && (
              <div className="bg-emerald-50/80 border border-emerald-200 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-900 inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    Ingested &amp; Added to Timeline
                  </span>
                  <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-slate-900 text-white">
                    {result.redactionReport?.processingBadge || 'Redacted • Local'}
                  </span>
                </div>
                <div className="text-xs text-slate-800 bg-white border border-emerald-200/80 rounded-lg p-3">
                  <div className="text-[10px] text-slate-400 uppercase mb-1">
                    Stored Safely ({result.redactionReport?.piiRedactedCount || 0} raw PII tokens scrubbed • 0 external AI calls)
                  </div>
                  <p>{result.interaction?.redactedContent}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-emerald-800">
                  <span>Intent: <strong>{result.interaction?.intentTag}</strong></span>
                  <span>•</span>
                  <span>Audit: <strong>{result.auditId}</strong></span>
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                {submitting ? 'Ingesting...' : 'Fire Live Event'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
