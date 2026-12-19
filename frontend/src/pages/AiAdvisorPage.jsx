import React, { useState } from 'react';
import { AI_SESSION_TEMPLATES, IMAGES } from '../data/mockData';

const QUICK_CHIPS = [
  'Susun pesan WA untuk 82 tamu At-Risk',
  'Rekomendasi bundling Silk Keratin bulan ini',
  'Evaluasi kontribusi VVIP terhadap omzet',
];

const INITIAL_SESSIONS = [
  AI_SESSION_TEMPLATES['at-risk'],
  AI_SESSION_TEMPLATES['q2-services'],
  AI_SESSION_TEMPLATES['vvip-promo'],
];

export default function AiAdvisorPage() {
  const [sessions, setSessions] = useState(INITIAL_SESSIONS);
  const [activeSessionId, setActiveSessionId] = useState('at-risk');
  const [conversations, setConversations] = useState({
    'at-risk': [
      {
        id: 'm1',
        sender: 'user',
        time: '10:23',
        text: 'Bagaimana strategi terbaik mereaktivasi 82 pelanggan At-Risk tanpa menggerus margin keuntungan salon?',
      },
      {
        id: 'm2',
        sender: 'ai',
        time: '10:24',
        text: AI_SESSION_TEMPLATES['at-risk'].reply,
        withSparkline: true,
      },
    ],
    'q2-services': [
      {
        id: 'm3',
        sender: 'ai',
        time: 'Kemarin',
        text: AI_SESSION_TEMPLATES['q2-services'].reply,
      },
    ],
    'vvip-promo': [
      {
        id: 'm4',
        sender: 'ai',
        time: '12 Mei',
        text: AI_SESSION_TEMPLATES['vvip-promo'].reply,
      },
    ],
  });

  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);

  const activeMessages = conversations[activeSessionId] || [];

  const handleNewSession = () => {
    const newId = `session-${Date.now()}`;
    const created = {
      id: newId,
      tag: 'Sesi Baru',
      time: 'Baru saja',
      title: 'Konsultasi Strategi Atelier Baru',
      preview: 'Siap menganalisis metrik RFM & promo',
      tagClass: 'text-primary',
      reply:
        'Halo! Saya LINA, AI Strategist ORLIN Salon. Tanyakan tentang segmen RFM, ide bundling layanan, atau evaluasi kampanye promosi Anda.',
    };
    setSessions((prev) => [created, ...prev]);
    setConversations((prev) => ({
      ...prev,
      [newId]: [
        {
          id: `welcome-${newId}`,
          sender: 'ai',
          time: 'Baru saja',
          text: created.reply,
        },
      ],
    }));
    setActiveSessionId(newId);
  };

  const handleSend = (e) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed || isTyping) return;

    const userMsg = {
      id: `u-${Date.now()}`,
      sender: 'user',
      time: 'Baru saja',
      text: trimmed,
    };

    const currentSessId = activeSessionId;
    setConversations((prev) => ({
      ...prev,
      [currentSessId]: [...(prev[currentSessId] || []), userMsg],
    }));
    setInputText('');
    setIsTyping(true);

    setTimeout(() => {
      const lower = trimmed.toLowerCase();
      let replyText =
        'Rekomendasi LINA: Prioritaskan pendekatan personal via WhatsApp untuk segmen At-Risk dengan bonus complimentary Scalp Analysis guna menjaga nilai rata-rata transaksi di atas Rp 350.000.';
      if (lower.includes('vvip') || lower.includes('omzet')) {
        replyText = AI_SESSION_TEMPLATES['vvip-promo'].reply;
      } else if (lower.includes('keratin') || lower.includes('bundling') || lower.includes('q2')) {
        replyText = AI_SESSION_TEMPLATES['q2-services'].reply;
      } else if (lower.includes('at-risk') || lower.includes('82')) {
        replyText = AI_SESSION_TEMPLATES['at-risk'].reply;
      }

      const aiMsg = {
        id: `a-${Date.now()}`,
        sender: 'ai',
        time: 'Baru saja',
        text: replyText,
      };
      setConversations((prev) => ({
        ...prev,
        [currentSessId]: [...(prev[currentSessId] || []), aiMsg],
      }));
      setIsTyping(false);
    }, 450);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-[640px] lg:h-[calc(100vh-8.5rem)]">
      {/* Left Sessions Sidebar */}
      <div className="lg:col-span-4 bg-surface-container-lowest rounded-3xl p-5 border border-outline-variant/25 shadow-xs flex flex-col justify-between overflow-hidden">
        <div className="space-y-4 overflow-y-auto pr-1">
          <div className="flex items-center justify-between">
            <h1 className="font-serif text-lg font-bold text-on-surface">Riwayat Sesi</h1>
            <button
              type="button"
              onClick={handleNewSession}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-primary text-white text-xs font-bold hover:bg-primary-container transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-sm">add</span>
              <span>Sesi Baru</span>
            </button>
          </div>

          <div className="space-y-2.5">
            {sessions.map((sess) => {
              const active = sess.id === activeSessionId;
              return (
                <button
                  key={sess.id}
                  type="button"
                  onClick={() => setActiveSessionId(sess.id)}
                  className={`w-full text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                    active
                      ? 'bg-surface-container-low border-primary shadow-2xs'
                      : 'bg-surface-container-lowest border-outline-variant/20 hover:border-primary/35'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10.5px] font-bold">
                    <span className={sess.tagClass}>{sess.tag}</span>
                    <span className="text-on-surface-variant">{sess.time}</span>
                  </div>
                  <div className="font-semibold text-xs text-on-surface mt-1">{sess.title}</div>
                  <div className="text-[11px] text-on-surface-variant truncate mt-0.5">
                    {sess.preview}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Knowledge Base Card */}
        <div className="mt-4 pt-4 border-t border-outline-variant/20">
          <div className="rounded-2xl bg-surface-container-low p-3.5 text-xs space-y-1.5">
            <div className="flex items-center gap-2 font-bold text-primary">
              <span className="material-symbols-outlined text-base">menu_book</span>
              <span>RFM Knowledge Base</span>
            </div>
            <p className="text-[11px] text-on-surface-variant leading-relaxed">
              Terhubung ke 200 profil tamu, 5.007 transaksi historis, dan evaluasi klaster k=4.
            </p>
          </div>
        </div>
      </div>

      {/* Right Chat Workspace */}
      <div className="lg:col-span-8 bg-surface-container-lowest rounded-3xl border border-outline-variant/25 shadow-xs flex flex-col overflow-hidden">
        {/* Chat Header */}
        <div className="px-6 py-4 border-b border-outline-variant/20 flex items-center justify-between gap-3 bg-surface-container-low/40">
          <div className="flex items-center gap-3">
            <img
              src={IMAGES.aiAdvisorAvatar}
              alt="LINA AI Strategist"
              className="w-10 h-10 rounded-full object-cover border-2 border-primary/30"
            />
            <div>
              <div className="font-serif text-base font-bold text-on-surface">
                LINA · AI Strategist ORLIN
              </div>
              <div className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span>Siap Menyusun Rekomendasi CRM</span>
              </div>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full bg-primary-fixed text-on-primary-fixed-variant text-[10.5px] font-bold">
            RFM Engine v2.4
          </span>
        </div>

        {/* Messages Feed */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
          {activeMessages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl p-4 text-xs leading-relaxed shadow-2xs ${
                  msg.sender === 'user'
                    ? 'bg-primary text-white rounded-br-sm'
                    : 'bg-surface-container-low text-on-surface rounded-bl-sm border border-outline-variant/20'
                }`}
              >
                <p>{msg.text}</p>

                {msg.withSparkline && (
                  <div className="mt-3 p-3.5 rounded-xl bg-surface-container-lowest border border-outline-variant/20 space-y-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-primary">Insight Data RFM · At-Risk</span>
                      <span className="font-bold text-emerald-700">Proyeksi +18% Reaktivasi</span>
                    </div>
                    <svg viewBox="0 0 220 48" className="w-full h-12" aria-hidden="true">
                      <path
                        d="M4 40C28 38 45 28 72 30C98 32 124 14 152 16C180 18 196 8 216 6"
                        fill="none"
                        stroke="#94451a"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                      />
                    </svg>
                  </div>
                )}

                <div
                  className={`text-[10px] mt-1.5 ${
                    msg.sender === 'user' ? 'text-white/70 text-right' : 'text-on-surface-variant'
                  }`}
                >
                  {msg.time}
                </div>
              </div>
            </div>
          ))}
          {isTyping && (
            <div className="text-xs text-on-surface-variant italic">
              LINA sedang menganalisis data RFM...
            </div>
          )}
        </div>

        {/* Quick Chips & Input */}
        <div className="p-4 border-t border-outline-variant/20 bg-surface-container-low/30 space-y-3">
          <div className="flex flex-wrap gap-2">
            {QUICK_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => setInputText(chip)}
                className="px-3 py-1.5 rounded-full bg-surface-container-lowest border border-outline-variant/30 text-[11px] font-semibold text-on-surface-variant hover:border-primary hover:text-primary transition-colors cursor-pointer"
              >
                {chip}
              </button>
            ))}
          </div>

          <form onSubmit={handleSend} className="flex items-center gap-2.5">
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Tanyakan strategi promosi, retensi tamu, atau proyeksi layanan..."
              className="flex-1 px-4 py-3 rounded-full bg-surface-container-lowest border border-outline-variant/30 text-xs text-on-surface outline-none focus:border-primary"
              aria-label="Tulis pertanyaan ke LINA AI"
            />
            <button
              type="submit"
              className="px-5 py-3 rounded-full bg-gradient-to-r from-primary to-primary-container text-white text-xs font-bold flex items-center gap-1.5 shadow-sm hover:opacity-95 cursor-pointer"
            >
              <span>Kirim</span>
              <span className="material-symbols-outlined text-base">send</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
