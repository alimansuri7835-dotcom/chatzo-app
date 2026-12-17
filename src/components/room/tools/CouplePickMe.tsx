import React, { useState } from 'react';
import { useApp } from '../../../context/AppContext';
import { Heart, Sparkles, Flame, RotateCcw, Send, UserCheck, Crown } from 'lucide-react';
import { soundEngine } from '../../../utils/soundEffects';
import { PickMeRoyalTiersShowcase } from '../pickme';

const COUPLE_TITLES = [
  '💕 Soulmate Royalty',
  '✨ Star-Crossed Lovers',
  '🔥 Electric Romance',
  '👑 King & Queen of Chatzo',
  '🌸 Sweet Melody Duo',
  '💎 Diamond Chemistry',
  '🌟 Destined Sweethearts',
];

export const CouplePickMe: React.FC = () => {
  const { activeRoom, user, sendRoomMessage, showToast } = useApp();
  const [isPicking, setIsPicking] = useState(false);
  const [matchedCouple, setMatchedCouple] = useState<{
    user1: { name: string; avatar: string; seatIdx: number };
    user2: { name: string; avatar: string; seatIdx: number };
    score: number;
    title: string;
  } | null>(null);
  const [hasEnteredPickMe, setHasEnteredPickMe] = useState(false);
  const [isRoyalShowcaseOpen, setIsRoyalShowcaseOpen] = useState(false);

  // Pool of potential candidates from seats or room
  const seatedUsers = (activeRoom?.seats || [])
    .map((s, idx) => (s.user ? { name: s.user.name, avatar: s.user.avatar, seatIdx: idx } : null))
    .filter((u): u is { name: string; avatar: string; seatIdx: number } => u !== null);

  // If fewer than 2 seated, provide room attendees fallback without external stock photos
  const candidatePool =
    seatedUsers.length >= 2
      ? seatedUsers
      : [
          ...seatedUsers,
          {
            name: user.name,
            avatar: user.avatar,
            seatIdx: 0,
          },
          {
            name: activeRoom?.host.name || 'Party Host',
            avatar: activeRoom?.host.avatar || '',
            seatIdx: 1,
          },
          {
            name: 'Aria Luna',
            avatar: '',
            seatIdx: 2,
          },
          {
            name: 'Leo King',
            avatar: '',
            seatIdx: 3,
          },
          {
            name: 'Maya Spark',
            avatar: '',
            seatIdx: 4,
          },
        ];

  const isRealRoomOwner = activeRoom?.host?.id === user.id || activeRoom?.host?.uniqueId === user.uniqueId || activeRoom?.host?.name === user.name;
  const isRealAdmin = Boolean(user.isAdmin || user.role === 'admin' || user.role === 'chatzo_official_admin');
  const isOwnerOrAdmin = Boolean(isRealRoomOwner || isRealAdmin);

  const handlePickCouple = () => {
    if (!isOwnerOrAdmin) {
      showToast('Only Room Host and Admin can start Pick Me!', 'error');
      return;
    }
    if (candidatePool.length < 2) {
      showToast('Need at least 2 users in the room to pick a couple!', 'info');
      return;
    }

    setIsPicking(true);
    soundEngine.playClick();

    // Random shuffle simulation
    let counter = 0;
    const interval = setInterval(() => {
      counter++;
      if (counter > 12) {
        clearInterval(interval);
        // Pick 2 distinct candidates
        const shuffled = [...candidatePool].sort(() => 0.5 - Math.random());
        const u1 = shuffled[0];
        const u2 = shuffled[1];
        const score = Math.floor(Math.random() * 18) + 82; // 82% to 99%
        const title = COUPLE_TITLES[Math.floor(Math.random() * COUPLE_TITLES.length)];

        setMatchedCouple({
          user1: u1,
          user2: u2,
          score,
          title,
        });
        setIsPicking(false);
        soundEngine.playLoveMatch();
      }
    }, 100);
  };

  const handleAnnounceToChat = () => {
    if (!matchedCouple) return;
    soundEngine.playClick();
    sendRoomMessage(
      `💘 [Couple PickMe Match] ${matchedCouple.user1.name} & ${matchedCouple.user2.name} matched with ${matchedCouple.score}% compatibility! ${matchedCouple.title} 💖`
    );
    showToast('Couple announced to the room chat! 💖', 'success');
  };

  const handlePickMeRequest = () => {
    soundEngine.playClick();
    setHasEnteredPickMe(true);
    sendRoomMessage(`🙋‍♀️ [PickMe] ${user.name} has joined the Couple PickMe pool! Who wants to match? 💘`);
    showToast('You entered the Couple PickMe pool!', 'success');
  };

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="p-3.5 rounded-2xl bg-gradient-to-r from-[#FDF2F8] via-[#EEF2FF] to-[#F5F3FF] border border-pink-200 relative overflow-hidden shadow-[0_4px_20px_rgba(15,23,42,0.06)]">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="p-2 rounded-xl bg-rose-100 text-rose-500 border border-rose-200">
              <Heart className="w-5 h-5 fill-rose-500 text-rose-500 animate-pulse" />
            </div>
            <div>
              <h4 className="text-xs font-black text-[#0F172A] flex items-center space-x-1">
                <span>Couple Pick Me 💘</span>
                <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-rose-100 text-rose-700 border border-rose-200">
                  Chemistry Match
                </span>
              </h4>
              <p className="text-[10px] text-[#64748B]">
                Matchmake room users, calculate love scores &amp; announce VIP couples!
              </p>
            </div>
          </div>

          <button
            onClick={handlePickMeRequest}
            disabled={hasEnteredPickMe}
            className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition active:scale-95 flex items-center space-x-1 cursor-pointer ${
              hasEnteredPickMe
                ? 'bg-emerald-50 border border-emerald-200 text-emerald-700'
                : 'bg-gradient-to-r from-pink-500 to-rose-500 hover:brightness-105 text-white shadow-sm'
            }`}
          >
            {hasEnteredPickMe ? (
              <>
                <UserCheck className="w-3 h-3" />
                <span>In Pool</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3 h-3" />
                <span>Pick Me!</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Royal Tiers Motion Showcase Button */}
      <button
        type="button"
        onClick={() => {
          soundEngine.playClick();
          setIsRoyalShowcaseOpen(true);
        }}
        className="w-full py-2.5 px-3 rounded-2xl bg-gradient-to-r from-pink-600 via-rose-500 to-amber-500 hover:brightness-110 text-white font-black text-xs shadow-md flex items-center justify-center space-x-2 cursor-pointer transition active:scale-95 animate-pulse"
      >
        <span>🎬 Watch 3-Panel Split Motion Video (Royal Tiers Showcase)</span>
      </button>

      {/* Showcase Modal */}
      <PickMeRoyalTiersShowcase
        isOpen={isRoyalShowcaseOpen}
        onClose={() => setIsRoyalShowcaseOpen(false)}
      />

      {/* Matching Display Stage */}
      <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] shadow-xs flex flex-col items-center justify-center relative overflow-hidden min-h-[160px]">
        {isPicking ? (
          <div className="flex flex-col items-center space-y-3 py-4">
            <div className="relative">
              <Heart className="w-12 h-12 text-pink-500 fill-pink-500 animate-ping opacity-80" />
              <Sparkles className="w-6 h-6 text-[#F59E0B] absolute inset-0 m-auto animate-spin" />
            </div>
            <span className="text-xs font-black text-rose-600 animate-pulse">
              Matching Room Hearts... 💕
            </span>
          </div>
        ) : matchedCouple ? (
          <div className="w-full flex flex-col items-center space-y-3">
            <div className="flex items-center justify-center space-x-4 w-full">
              {/* Partner 1 */}
              <div className="flex flex-col items-center">
                <div className="relative">
                  <div className="w-14 h-14 rounded-full p-0.5 bg-gradient-to-tr from-pink-500 to-rose-400 shadow-md">
                    {matchedCouple.user1.avatar ? (
                      <img
                        src={matchedCouple.user1.avatar}
                        alt={matchedCouple.user1.name}
                        className="w-full h-full rounded-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="w-full h-full rounded-full bg-rose-100 text-rose-700 flex items-center justify-center text-base font-black">
                        {matchedCouple.user1.name.slice(0, 1).toUpperCase()}
                      </div>
                    )}
                  </div>
                  <span className="absolute -bottom-1 -left-1 px-1 rounded-full bg-white text-[8px] font-black text-rose-600 border border-rose-200 shadow-xs">
                    #{matchedCouple.user1.seatIdx + 1}
                  </span>
                </div>
                <span className="text-[11px] font-bold text-[#0F172A] mt-1 max-w-[80px] truncate">
                  {matchedCouple.user1.name}
                </span>
              </div>

              {/* Heart Connector with Score */}
              <div className="flex flex-col items-center">
                <div className="relative flex items-center justify-center">
                  <Heart className="w-10 h-10 text-rose-500 fill-rose-500 animate-bounce" />
                  <span className="absolute text-[10px] font-black text-white tabular-nums">
                    {matchedCouple.score}%
                  </span>
                </div>
                <span className="text-[9px] font-black text-[#D97706] mt-0.5">
                  LOVE MATCH
                </span>
              </div>

              {/* Partner 2 */}
              <div className="flex flex-col items-center">
                <div className="relative">
                  <div className="w-14 h-14 rounded-full p-0.5 bg-gradient-to-tr from-rose-500 to-indigo-500 shadow-md">
                    {matchedCouple.user2.avatar ? (
                      <img
                        src={matchedCouple.user2.avatar}
                        alt={matchedCouple.user2.name}
                        className="w-full h-full rounded-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="w-full h-full rounded-full bg-indigo-100 text-[#4F46E5] flex items-center justify-center text-base font-black">
                        {matchedCouple.user2.name.slice(0, 1).toUpperCase()}
                      </div>
                    )}
                  </div>
                  <span className="absolute -bottom-1 -right-1 px-1 rounded-full bg-white text-[8px] font-black text-[#4F46E5] border border-indigo-200 shadow-xs">
                    #{matchedCouple.user2.seatIdx + 1}
                  </span>
                </div>
                <span className="text-[11px] font-bold text-[#0F172A] mt-1 max-w-[80px] truncate">
                  {matchedCouple.user2.name}
                </span>
              </div>
            </div>

            {/* Couple Title Badge */}
            <div className="px-3 py-1 rounded-full bg-rose-50 border border-rose-200 text-[11px] font-extrabold text-rose-700">
              {matchedCouple.title}
            </div>

            {/* Action Buttons */}
            <div className="flex items-center space-x-2 pt-1">
              <button
                onClick={handleAnnounceToChat}
                className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white text-[11px] font-bold flex items-center space-x-1 shadow-sm active:scale-95 transition cursor-pointer"
              >
                <Send className="w-3 h-3" />
                <span>Announce to Chat</span>
              </button>

              <button
                onClick={handlePickCouple}
                className="px-3 py-1.5 rounded-xl bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#475569] border border-[#E2E8F0] text-[11px] font-bold flex items-center space-x-1 active:scale-95 transition cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Pick Again</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="text-center py-5 space-y-2">
            <div className="w-12 h-12 rounded-full bg-rose-50 border border-rose-200 flex items-center justify-center mx-auto text-rose-500">
              <Heart className="w-6 h-6 fill-rose-500/30" />
            </div>
            <p className="text-xs text-[#64748B] font-medium">
              Ready to find the ultimate couple in the room?
            </p>
            <button
              onClick={handlePickCouple}
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#6366F1] via-pink-500 to-rose-500 hover:brightness-105 text-white text-xs font-black uppercase tracking-wider shadow-md active:scale-95 transition cursor-pointer"
            >
              💘 Start Couple PickMe Draw
            </button>
          </div>
        )}
      </div>

      {/* Candidate Roster */}
      <div>
        <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] block mb-1.5">
          Eligible Room Candidates ({candidatePool.length})
        </span>
        <div className="flex items-center space-x-2 overflow-x-auto no-scrollbar pb-1">
          {candidatePool.map((c, i) => (
            <div
              key={i}
              className="flex items-center space-x-1.5 px-2.5 py-1 rounded-xl bg-white border border-[#E2E8F0] shadow-xs shrink-0"
            >
              {c.avatar ? (
                <img
                  src={c.avatar}
                  alt={c.name}
                  className="w-5 h-5 rounded-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-5 h-5 rounded-full bg-[#EEF2FF] text-[#4F46E5] flex items-center justify-center text-[9px] font-black">
                  {c.name.slice(0, 1).toUpperCase()}
                </div>
              )}
              <span className="text-[10px] font-bold text-[#0F172A]">{c.name}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
