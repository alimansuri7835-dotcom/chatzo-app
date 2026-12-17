import React, { useEffect, useState } from 'react';
import { collection, getDocs, limit, query } from 'firebase/firestore';
import { X, Search, Heart, Gem, Send, Loader2, Sparkles, CheckCircle2, Users } from 'lucide-react';
import { db } from '../../lib/firebase';
import { useApp } from '../../context/AppContext';
import {
  RelationshipCardDefinition,
  RELATIONSHIP_CARDS_CONFIG,
} from '../../config/relationshipSystemConfig';
import { sendRelationshipCardRequest } from '../../services/relationshipGiftingService';
import { findUsersByQuery, isFakeUserId, isFakeUserRecord } from '../../services/userService';
import { DEFAULT_AVATAR_DATA_URI } from '../../utils/freshPlaceholders';
import { soundEngine } from '../../utils/soundEffects';
import { User } from '../../types';
import { RelationshipCardArtwork } from './RelationshipCardArtwork';

interface RecipientOption {
  id: string;
  uniqueId: string;
  name: string;
  avatar: string;
  level: number;
}

interface SendRelationshipCardModalProps {
  card: RelationshipCardDefinition | null;
  onClose: () => void;
  onSentSuccess?: (recipientName: string, card: RelationshipCardDefinition) => void;
  initialRecipient?: User | null;
}

export const SendRelationshipCardModal: React.FC<SendRelationshipCardModalProps> = ({
  card,
  onClose,
  onSentSuccess,
  initialRecipient,
}) => {
  const {
    user,
    updateUser,
    showToast,
    setCurrentScreen,
    triggerGlobalRelationshipCelebration,
  } = useApp();
  const [activeCard, setActiveCard] = useState<RelationshipCardDefinition | null>(card);
  const [searchText, setSearchText] = useState('');
  const [recipients, setRecipients] = useState<RecipientOption[]>([]);
  const [selectedRecipient, setSelectedRecipient] = useState<RecipientOption | null>(null);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [sentConfirmation, setSentConfirmation] = useState<{
    recipientName: string;
    card: RelationshipCardDefinition;
  } | null>(null);

  useEffect(() => {
    setActiveCard(card);
    if (
      initialRecipient &&
      initialRecipient.id &&
      initialRecipient.id !== user.id &&
      !isFakeUserId(initialRecipient.id)
    ) {
      setSelectedRecipient({
        id: initialRecipient.id,
        uniqueId: String(initialRecipient.uniqueId || initialRecipient.id.slice(0, 8)),
        name: initialRecipient.name || 'Chatzo User',
        avatar: initialRecipient.avatar || DEFAULT_AVATAR_DATA_URI,
        level: Number(initialRecipient.vipLevel ?? initialRecipient.level ?? 0),
      });
    } else {
      setSelectedRecipient(null);
    }
    setSentConfirmation(null);
    setSearchText('');
  }, [card, initialRecipient, user.id]);

  useEffect(() => {
    if (!activeCard) return;
    let mounted = true;
    setIsLoadingUsers(true);

    const loadRecipients = async () => {
      try {
        const q = searchText.trim();
        let found: User[] = [];
        if (q.length >= 1) {
          found = await findUsersByQuery(q);
        } else {
          const snap = await getDocs(query(collection(db, 'users'), limit(40)));
          snap.forEach((docSnap) => {
            const d = docSnap.data() as any;
            const uid = docSnap.id;
            if (!uid || isFakeUserId(uid) || isFakeUserRecord(uid, d)) return;
            found.push({
              ...d,
              id: uid,
              uniqueId: String(d.uniqueId || uid.slice(0, 8)),
              name: d.name || d.displayName || 'Chatzo User',
              avatar: d.avatar || d.photoURL || '',
              level: Number(d.vipLevel ?? d.level ?? 0),
            } as User);
          });
        }

        if (!mounted) return;
        const cleanList: RecipientOption[] = found
          .filter(
            (u) =>
              u &&
              u.id &&
              u.id !== user.id &&
              !isFakeUserId(u.id) &&
              !isFakeUserRecord(u.id, u as any)
          )
          .slice(0, 30)
          .map((u) => ({
            id: u.id,
            uniqueId: String(u.uniqueId || u.id.slice(0, 8)),
            name: u.name || 'Chatzo User',
            avatar: u.avatar || DEFAULT_AVATAR_DATA_URI,
            level: Number(u.vipLevel ?? u.level ?? 0),
          }));

        setRecipients(cleanList);
      } catch {
        if (mounted) setRecipients([]);
      } finally {
        if (mounted) setIsLoadingUsers(false);
      }
    };

    const timer = window.setTimeout(loadRecipients, searchText.trim() ? 220 : 0);
    return () => {
      mounted = false;
      window.clearTimeout(timer);
    };
  }, [activeCard, searchText, user.id]);

  if (!activeCard) return null;

  const canAfford = Number(user.diamonds || 0) >= activeCard.coinCost;

  const handleSendCard = async () => {
    if (!selectedRecipient) {
      showToast('Please select a recipient first!', 'info');
      return;
    }
    if (!canAfford) {
      soundEngine.playError();
      showToast(
        `Need ${activeCard.coinCost.toLocaleString()} Diamonds to send ${activeCard.cardName}.`,
        'error'
      );
      return;
    }
    if (isSending) return;

    setIsSending(true);
    soundEngine.playClick();

    const res = await sendRelationshipCardRequest({
      sender: user,
      receiver: selectedRecipient,
      relationshipType: activeCard.relationshipType,
    });

    setIsSending(false);

    if (!res.success) {
      soundEngine.playError();
      showToast(res.error || 'Could not send Relationship Card.', 'error');
      return;
    }

    if (typeof res.newSenderDiamonds === 'number') {
      updateUser({ diamonds: res.newSenderDiamonds });
    }

    soundEngine.playPurchaseSuccess();
    setSentConfirmation({ recipientName: selectedRecipient.name, card: activeCard });
    showToast(
      `💌 Sent ${activeCard.label} Card (+${activeCard.cpPoints.toLocaleString()} CP) to ${selectedRecipient.name}! Waiting for acceptance.`,
      'success'
    );
    onSentSuccess?.(selectedRecipient.name, activeCard);
  };

  return (
    <div
      className="fixed inset-0 z-[145] bg-slate-900/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl border border-amber-200/80 max-h-[88vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Ornate Card Banner */}
        <div
          className={`relative p-4 bg-gradient-to-r ${activeCard.gradient} text-white overflow-hidden`}
        >
          <div className="pointer-events-none absolute -right-8 -top-8 w-32 h-32 rounded-full bg-white/15 blur-2xl" />
          <div className="flex items-start justify-between relative z-10">
            <div className="flex items-center space-x-3">
              <div className="w-14 h-[74px] rounded-xl overflow-hidden border-2 border-amber-200/90 shadow-lg bg-black/30 shrink-0">
                <RelationshipCardArtwork
                  card={activeCard}
                  loading="eager"
                  className="w-full h-full object-cover select-none"
                />
              </div>
              <div>
                <div className="flex items-center space-x-1.5">
                  <span className="px-2 py-0.5 rounded-full bg-black/25 text-[9.5px] font-black tracking-wider uppercase">
                    {activeCard.label} CARD
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-amber-300 text-amber-950 text-[9.5px] font-black tabular-nums">
                    +{activeCard.cpPoints.toLocaleString()} CP
                  </span>
                </div>
                <h3 className="text-base font-black mt-1 drop-shadow-xs">
                  {activeCard.cardName}
                </h3>
                <p className="text-[11px] text-white/90">{activeCard.tagline}</p>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    const partner = selectedRecipient || recipients[0];
                    triggerGlobalRelationshipCelebration({
                      id: `preview_${activeCard.id}_${Date.now()}`,
                      relationshipType: activeCard.relationshipType,
                      cardId: activeCard.id,
                      cardName: activeCard.cardName,
                      senderId: user.id,
                      senderName: user.name || 'MR. ALEX',
                      senderAvatar: user.avatar || DEFAULT_AVATAR_DATA_URI,
                      receiverId: partner?.id || 'partner-preview',
                      receiverName: partner?.name || 'PRINCESS',
                      receiverAvatar: partner?.avatar || DEFAULT_AVATAR_DATA_URI,
                      cpPointsAdded: activeCard.cpPoints,
                      totalCp: activeCard.cpPoints,
                      cpLevel: 1,
                      nextLevelCp: 50000,
                      timestamp: Date.now(),
                    });
                  }}
                  className="mt-1.5 inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full bg-black/30 hover:bg-black/45 border border-amber-200/70 text-[10px] font-black text-amber-100 transition cursor-pointer"
                >
                  <Sparkles className="w-3 h-3 text-amber-200" />
                  <span>Preview 10s Global Effect</span>
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-black/20 hover:bg-black/35 text-white flex items-center justify-center transition cursor-pointer"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Quick Card Type Switcher */}
          <div className="flex items-center space-x-1.5 overflow-x-auto no-scrollbar mt-3 relative z-10">
            {RELATIONSHIP_CARDS_CONFIG.map((c) => {
              const selected = c.id === activeCard.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setActiveCard(c);
                    setSentConfirmation(null);
                  }}
                  className={`px-2.5 py-1 rounded-full text-[10px] font-black whitespace-nowrap transition cursor-pointer border ${
                    selected
                      ? 'bg-white text-[#0F172A] border-white shadow-xs'
                      : 'bg-black/20 text-white/90 border-white/25 hover:bg-black/30'
                  }`}
                >
                  {c.icon} {c.label} ({(c.cpPoints / 1000).toFixed(0)}K CP)
                </button>
              );
            })}
          </div>
        </div>

        {/* Body */}
        {sentConfirmation ? (
          <div className="p-6 text-center space-y-3">
            <div className="w-16 h-16 mx-auto rounded-full bg-emerald-50 border-2 border-emerald-200 flex items-center justify-center">
              <CheckCircle2 className="w-9 h-9 text-emerald-500" />
            </div>
            <h4 className="text-base font-black text-[#0F172A]">
              Relationship Card Sent!
            </h4>
            <p className="text-xs text-[#64748B] leading-relaxed">
              Your <strong className="text-[#0F172A]">{sentConfirmation.card.label} Card</strong>{' '}
              (+{sentConfirmation.card.cpPoints.toLocaleString()} CP) is now{' '}
              <span className="font-bold text-amber-600">Pending</span> with{' '}
              <strong className="text-[#0F172A]">{sentConfirmation.recipientName}</strong>.
              As soon as they tap <strong>Accept</strong>, both profiles will link,{' '}
              +{sentConfirmation.card.cpPoints.toLocaleString()} CP will be added, daily intimacy will start fresh at 0, and a global celebration will play across all chatrooms!
            </p>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  setCurrentScreen('relationships');
                }}
                className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white text-xs font-black shadow-sm cursor-pointer"
              >
                Open Relationships
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl bg-[#F1F5F9] text-[#334155] text-xs font-bold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <div className="p-4 flex-1 overflow-y-auto space-y-3">
            {/* Balance & Cost Summary */}
            <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between">
              <div>
                <div className="text-[10px] font-bold text-[#64748B] uppercase tracking-wide">
                  Card Gift Cost
                </div>
                <div className="flex items-center space-x-1 text-sm font-black text-sky-700 tabular-nums mt-0.5">
                  <Gem className="w-3.5 h-3.5 text-sky-500" />
                  <span>{activeCard.coinCost.toLocaleString()} Diamonds</span>
                </div>
              </div>
              <div className="text-right">
                <div className="text-[10px] font-bold text-[#64748B] uppercase tracking-wide">
                  Your Balance
                </div>
                <div
                  className={`text-xs font-black tabular-nums mt-0.5 ${
                    canAfford ? 'text-emerald-600' : 'text-rose-600'
                  }`}
                >
                  {Number(user.diamonds || 0).toLocaleString()} 💎
                </div>
              </div>
            </div>

            {/* Recipient Search */}
            <div>
              <label className="text-xs font-extrabold text-[#0F172A] block mb-1.5">
                Choose Recipient (Real Chatzo User)
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="Search by Name or 8-digit Chatzo ID..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#F1F5F9] border border-[#E2E8F0] text-xs text-[#0F172A] placeholder-[#64748B] focus:outline-none focus:border-[#6366F1]"
                />
              </div>
            </div>

            {/* Recipient List */}
            <div className="space-y-1.5 max-h-52 overflow-y-auto no-scrollbar pr-0.5">
              {isLoadingUsers ? (
                <div className="py-8 flex items-center justify-center space-x-2 text-xs text-[#64748B]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#6366F1]" />
                  <span>Loading real Chatzo users...</span>
                </div>
              ) : recipients.length === 0 ? (
                <div className="py-8 text-center rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0]">
                  <Users className="w-6 h-6 text-[#64748B] mx-auto mb-1" />
                  <p className="text-xs font-bold text-[#0F172A]">No users found</p>
                  <p className="text-[10px] text-[#64748B]">
                    Try typing a friend&apos;s Name or Chatzo ID.
                  </p>
                </div>
              ) : (
                recipients.map((rec) => {
                  const isPicked = selectedRecipient?.id === rec.id;
                  return (
                    <button
                      key={rec.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setSelectedRecipient(rec);
                      }}
                      className={`w-full p-2.5 rounded-2xl border flex items-center justify-between transition cursor-pointer ${
                        isPicked
                          ? 'bg-indigo-50/90 border-[#6366F1] ring-2 ring-indigo-500/20'
                          : 'bg-white border-[#E2E8F0] hover:border-indigo-200'
                      }`}
                    >
                      <div className="flex items-center space-x-2.5 min-w-0">
                        <img
                          src={rec.avatar}
                          alt={rec.name}
                          className="w-9 h-9 rounded-full object-cover border border-indigo-200 shrink-0"
                          referrerPolicy="no-referrer"
                        />
                        <div className="text-left min-w-0">
                          <span className="text-xs font-extrabold text-[#0F172A] block truncate">
                            {rec.name}
                          </span>
                          <span className="text-[10px] text-[#64748B] tabular-nums block">
                            ID: {rec.uniqueId}
                          </span>
                        </div>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-black shrink-0 ${
                          isPicked
                            ? 'bg-[#6366F1] text-white'
                            : 'bg-[#F1F5F9] text-[#475569]'
                        }`}
                      >
                        {isPicked ? 'Selected ✓' : 'Select'}
                      </span>
                    </button>
                  );
                })
              )}
            </div>

            {/* Rules Note */}
            <div className="p-2.5 rounded-xl bg-amber-50/90 border border-amber-200/80 text-[10.5px] text-amber-900 flex items-start space-x-2">
              <Sparkles className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
              <span>
                Pending until recipient taps <strong>Accept</strong>. Upon acceptance,{' '}
                <strong>+{activeCard.cpPoints.toLocaleString()} CP</strong> is added to your shared total, Daily Intimacy starts fresh at <strong>0</strong>, and a full-screen celebration broadcasts across all global rooms.
              </span>
            </div>

            {/* Action Buttons */}
            <div className="pt-1 flex items-center gap-2">
              {!canAfford ? (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    setCurrentScreen('wallet');
                  }}
                  className="flex-1 py-3 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 text-white text-xs font-black shadow-md active:scale-95 transition flex items-center justify-center space-x-1.5 cursor-pointer"
                >
                  <Gem className="w-4 h-4" />
                  <span>Top Up Diamonds</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!selectedRecipient || isSending}
                  onClick={handleSendCard}
                  className={`flex-1 py-3 rounded-xl bg-gradient-to-r ${activeCard.gradient} text-white text-xs font-black shadow-md active:scale-95 transition flex items-center justify-center space-x-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed`}
                >
                  {isSending ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Sending Card...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      <span>
                        Send {activeCard.label} Card ({activeCard.coinCost.toLocaleString()} 💎)
                      </span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
