import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useApp } from '../../context/AppContext';
import {
  findUsersByQuery,
  isFakeUserId,
  isFakeUserRecord,
} from '../../services/userService';
import { DEFAULT_AVATAR_DATA_URI } from '../../utils/freshPlaceholders';
import {
  ChevronLeft,
  HelpCircle,
  ChevronRight,
  Heart,
  Plus,
  X,
  Trophy,
  History,
  Search,
  Users,
  Gift,
  Loader2,
  Sparkles,
} from 'lucide-react';
import {
  RelationshipCategory,
  RelationshipItem,
  RelationshipRequest,
  User,
} from '../../types';
import { CpProfileModal } from '../relationship/CpProfileModal';
import { CpStoreModal } from '../relationship/CpStoreModal';
import { CpChatroomAnimation } from '../relationship/CpChatroomAnimation';
import { RelationshipDetailModal } from '../relationship/RelationshipDetailModal';
import { SendRelationshipCardModal } from '../relationship/SendRelationshipCardModal';
import {
  acceptRelationshipCardRequest,
  declineRelationshipCardRequest,
} from '../../services/relationshipGiftingService';
import {
  computeCpLevelProgress,
  getRelationshipCardByType,
  RelationshipCardDefinition,
} from '../../config/relationshipSystemConfig';
import { removeCheckerboardBackgroundFromRing } from '../../utils/frameTransparency';

const CP_DIAMOND_RING_RAW_URL =
  '/assets/aistudio/Download_premium_png_of_PNG_Jewelry_ring_gemstone_diamond__about_png__cartoon__wedding_ring__gold__and_diamond_13279810_4f6d683f.jpg';
const CP_WINGED_VIDEO_URL =
  '/assets/aistudio/gemini_generated_video_d0ae04e1_11dcf431.mp4';
const BESTU_DUAL_FRAME_URL =
  '/assets/aistudio/Gemini_Generated_Image_4j2nq14j2nq14j2n_72775045.jpg';

// Precomputed lookup tables for real-time 60fps Unmult + rose-pink edge recovery
const UNMULT_ALPHA_LUT = new Uint8Array(256);
const UNMULT_INV_LUT = new Float32Array(256);
const UNMULT_BLEND_LUT = new Float32Array(256);
for (let c = 0; c < 256; c++) {
  if (c <= 34) {
    UNMULT_ALPHA_LUT[c] = 0;
    UNMULT_INV_LUT[c] = 0;
    UNMULT_BLEND_LUT[c] = 1;
  } else if (c < 215) {
    const norm = Math.pow((c - 34) / 181.0, 1.15);
    UNMULT_ALPHA_LUT[c] = Math.min(255, Math.max(0, Math.round(norm * 255)));
    UNMULT_INV_LUT[c] = 255.0 / c;
    UNMULT_BLEND_LUT[c] = c < 165 ? (165 - c) / 131.0 : 0;
  } else {
    UNMULT_ALPHA_LUT[c] = 255;
    UNMULT_INV_LUT[c] = 1;
    UNMULT_BLEND_LUT[c] = 0;
  }
}

const AnimatedCpWingedFrameCanvas: React.FC = () => {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const [hasPaintedFirstFrame, setHasPaintedFirstFrame] = React.useState(false);

  useEffect(() => {
    const W = 640;
    const H = 360;
    const cx1 = 257.6;
    const cx2 = 381.95;
    const cy = 176.3;
    const rad = 48.5;
    const innerHoleRad = rad - 2.5;

    let rafId = 0;
    let isDisposed = false;

    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const offscreen = document.createElement('canvas');
    offscreen.width = W;
    offscreen.height = H;
    const offCtx = offscreen.getContext('2d', { willReadFrequently: true });
    if (!offCtx) return;

    // Precompute pixel modes once:
    // 0 = transparent circular avatar aperture
    // 1 = anti-aliased inner ring edge feather
    // 2 = solid pink crystal nameplate core
    // 3 = dynamic flapping wings, flying feathers, hearts & sparkles
    const pixelMode = new Uint8Array(W * H);
    const ringFeather = new Float32Array(W * H);
    pixelMode.fill(3);

    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const p = y * W + x;
        const d1 = Math.hypot(x - cx1, y - cy);
        const d2 = Math.hypot(x - cx2, y - cy);
        const d = d1 < d2 ? d1 : d2;

        if (d < innerHoleRad) {
          pixelMode[p] = 0;
          continue;
        }
        if (d < rad) {
          pixelMode[p] = 1;
          ringFeather[p] = (d - innerHoleRad) / (rad - innerHoleRad);
          continue;
        }
        if (y >= 238 && y <= 318 && x >= 74 && x <= 566) {
          pixelMode[p] = 2;
        }
      }
    }

    const ensurePlaying = () => {
      if (isDisposed || !video) return;
      if (video.paused) {
        video.play().catch(() => {});
      }
    };

    const drawVideoFrame = () => {
      if (isDisposed || video.readyState < 2 || video.videoWidth === 0) return;

      try {
        offCtx.drawImage(video, 0, 0, W, H);
        const frameImage = offCtx.getImageData(0, 0, W, H);
        const data = frameImage.data;
        const total = W * H;

        for (let p = 0; p < total; p++) {
          const mode = pixelMode[p];
          const idx = p * 4;

          if (mode === 0) {
            data[idx + 3] = 0;
            continue;
          }

          const r = data[idx];
          const g = data[idx + 1];
          const b = data[idx + 2];

          // Mask out neutral-white bottom-right corner sparkle watermark without clipping rose ribbons
          const x = p % W;
          const y = (p - x) / W;
          if (
            x >= 566 &&
            y >= 286 &&
            Math.abs(r - g) < 18 &&
            Math.abs(r - b) < 18
          ) {
            data[idx + 3] = 0;
            continue;
          }

          const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;

          if (mode === 2 && maxC > 95) {
            data[idx + 3] = 255;
            continue;
          }

          if (maxC <= 34) {
            data[idx + 3] = 0;
          } else if (maxC < 215) {
            const inv = UNMULT_INV_LUT[maxC];
            let ur = r * inv;
            let ug = g * inv;
            let ub = b * inv;
            if (ur > 255) ur = 255;
            if (ug > 255) ug = 255;
            if (ub > 255) ub = 255;

            const blend = UNMULT_BLEND_LUT[maxC];
            if (blend > 0) {
              const oneMinus = 1 - blend;
              ur = ur * oneMinus + 248 * blend;
              ug = ug * oneMinus + 158 * blend;
              ub = ub * oneMinus + 192 * blend;
            }

            data[idx] = ur;
            data[idx + 1] = ug;
            data[idx + 2] = ub;
            data[idx + 3] =
              mode === 1
                ? Math.round(UNMULT_ALPHA_LUT[maxC] * ringFeather[p])
                : UNMULT_ALPHA_LUT[maxC];
          } else if (mode === 1) {
            data[idx + 3] = Math.round(255 * ringFeather[p]);
          }
        }

        ctx.putImageData(frameImage, 0, 0);
        setHasPaintedFirstFrame(true);
      } catch {
        // Ignore transient decode frame errors
      }
    };

    const renderLoop = () => {
      if (isDisposed) return;
      drawVideoFrame();
      rafId = requestAnimationFrame(renderLoop);
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        ensurePlaying();
      }
    };

    ensurePlaying();
    video.addEventListener('canplay', ensurePlaying);
    video.addEventListener('loadeddata', drawVideoFrame);
    video.addEventListener('loadeddata', ensurePlaying);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pointerdown', ensurePlaying, { passive: true });
    rafId = requestAnimationFrame(renderLoop);

    return () => {
      isDisposed = true;
      cancelAnimationFrame(rafId);
      video.removeEventListener('canplay', ensurePlaying);
      video.removeEventListener('loadeddata', drawVideoFrame);
      video.removeEventListener('loadeddata', ensurePlaying);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pointerdown', ensurePlaying);
    };
  }, []);

  return (
    <>
      <video
        ref={videoRef}
        src={CP_WINGED_VIDEO_URL}
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
        aria-hidden="true"
        className="absolute top-0 left-0 w-px h-px opacity-0 pointer-events-none -z-10"
      />
      {!hasPaintedFirstFrame && (
        <div
          aria-hidden="true"
          className="absolute inset-0 z-15 pointer-events-none flex flex-col items-center justify-end"
        >
          <div
            className="w-[72%] h-[19%] mb-[13.5%] rounded-full border-2 border-amber-300/90 bg-gradient-to-r from-rose-300/95 via-pink-200/95 to-rose-300/95 shadow-[0_6px_18px_rgba(236,72,153,0.4)]"
          />
        </div>
      )}
      <canvas
        ref={canvasRef}
        width={640}
        height={360}
        className="relative z-20 w-full h-full object-contain pointer-events-none select-none drop-shadow-[0_8px_22px_rgba(236,72,153,0.45)]"
      />
    </>
  );
};

// Single-pass alpha-keyed canvas for the Royal Gold & Amethyst Best Friends Dual Frame (1280x720 -> 640x360)
const BestuDualFrameCanvas: React.FC = () => {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let isDisposed = false;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const W = 640;
    const H = 360;
    // Measured circular inner apertures on 640x360
    const cx1 = 159.5;
    const cx2 = 480.0;
    const cy = 174.5;
    const rx = 67.5;
    const ry = 64.8;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (isDisposed) return;
      try {
        ctx.clearRect(0, 0, W, H);
        ctx.drawImage(img, 0, 0, W, H);
        const frame = ctx.getImageData(0, 0, W, H);
        const data = frame.data;

        for (let y = 0; y < H; y++) {
          const dyNorm = (y - cy) / ry;
          const dy2 = dyNorm * dyNorm;
          const inPlaqueY = y >= 258 && y <= 292;

          for (let x = 0; x < W; x++) {
            const idx = (y * W + x) * 4;

            // Mask out bottom-right corner watermark star
            if (x >= 596 && y >= 318) {
              data[idx + 3] = 0;
              continue;
            }

            // Punch transparent circular holes for left & right Bestu DPs with soft 3% inner feather
            const dx1 = (x - cx1) / rx;
            const dx2 = (x - cx2) / rx;
            const d1Sq = dx1 * dx1 + dy2;
            const d2Sq = dx2 * dx2 + dy2;
            const minDSq = d1Sq < d2Sq ? d1Sq : d2Sq;

            if (minDSq < 0.94) {
              data[idx + 3] = 0;
              continue;
            }

            // Keep both dark amethyst nameplate plaque interiors solid & opaque for readable names
            if (
              inPlaqueY &&
              ((x >= 76 && x <= 243) || (x >= 396 && x <= 563))
            ) {
              data[idx + 3] = 255;
              continue;
            }

            const r = data[idx];
            const g = data[idx + 1];
            const b = data[idx + 2];
            const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;

            let alpha = 255;
            if (maxC <= 26) {
              alpha = 0;
            } else if (maxC < 165) {
              const norm = Math.pow((maxC - 26) / 139.0, 1.12);
              alpha = Math.min(255, Math.max(0, Math.round(norm * 255)));
              const inv = 255.0 / maxC;
              data[idx] = Math.min(255, Math.round(r * inv));
              data[idx + 1] = Math.min(255, Math.round(g * inv));
              data[idx + 2] = Math.min(255, Math.round(b * inv));
            }

            // Anti-aliased feather along the inner gold ring edge
            if (minDSq < 1.0 && alpha > 0) {
              const edgeFactor = (minDSq - 0.94) / 0.06;
              alpha = Math.round(alpha * edgeFactor);
            }

            data[idx + 3] = alpha;
          }
        }

        ctx.putImageData(frame, 0, 0);
      } catch {
        // Ignore transient canvas errors
      }
    };
    img.src = BESTU_DUAL_FRAME_URL;

    return () => {
      isDisposed = true;
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      width={640}
      height={360}
      aria-label="Bestu Best Friends Frame"
      className="relative z-20 w-full h-full object-contain pointer-events-none select-none drop-shadow-[0_8px_18px_rgba(124,58,237,0.3)]"
    />
  );
};

// Strict limits mandated by User Instructions:
export const RELATIONSHIP_LIMITS: Record<RelationshipCategory, number> = {
  cp: 1, // Only 1 active CP relationship is allowed
  homie: 10, // Maximum 10 people
  brother: 5, // Maximum 5 people
  sister: 5, // Maximum 5 people
  bestu: 1, // Maximum 1 people
};

const LEGACY_FAKE_RELATIONSHIP_IDS = new Set([
  'cp-1',
  'h-1',
  'h-2',
  'h-3',
  'h-4',
  'h-5',
  'h-6',
  'h-7',
  'b-1',
  'b-2',
  's-1',
  's-2',
  'be-1',
]);

const LEGACY_FAKE_NAMES = new Set([
  '❖MR ֎...',
  '꧁༺Diy...',
  '꧁༺Diy...༻꧂',
  'ROWD...',
  'SA/LI...',
  'KAVYA',
  'KABIR',
  'माही',
  'Nain 🍫',
  'ॐ SIM...',
  'M. AHIR',
  'Vikram ⚡',
  'Ananya 🌸',
  'Pooja 💫',
  'Aarav ✨',
  'Dev 👑',
  'Riya 💫',
  'Karan 🎸',
  'Meera 🌸',
  'Arjun 🔥',
  'Natasha ✨',
  'Rohan G',
]);

function isFakeRelationshipEntry(item: RelationshipItem | null | undefined): boolean {
  if (!item || typeof item !== 'object') return true;
  const idStr = String(item.id || '').trim();
  const partnerIdStr = String(item.partnerId || '').trim();
  if (LEGACY_FAKE_RELATIONSHIP_IDS.has(idStr) || idStr.startsWith('cand-')) return true;
  if (partnerIdStr && (isFakeUserId(partnerIdStr) || partnerIdStr.startsWith('cand-'))) return true;
  if (LEGACY_FAKE_NAMES.has(String(item.name || '').trim())) return true;
  if (item.partnerName && LEGACY_FAKE_NAMES.has(String(item.partnerName).trim())) return true;
  return false;
}

interface RealCandidate {
  id: string;
  uniqueId: string;
  name: string;
  avatar: string;
  level: number;
  rawUser?: User;
}

interface RealRelationshipRanking {
  id: string;
  name1: string;
  avatar1: string;
  name2: string;
  avatar2: string;
  title: string;
  intimacy: number;
}

export const RelationshipsScreen: React.FC = () => {
  const {
    user,
    viewingUser,
    openUserProfile,
    navigateBack,
    showToast,
    setCurrentScreen,
    openConversation,
    setIsCpProfileOpen,
    setIsCpStoreOpen,
    triggerCpEffect,
    triggerGlobalRelationshipCelebration,
  } = useApp();

  const isOwnProfile = !viewingUser || viewingUser.id === user.id;
  const baseProfileUser = isOwnProfile ? user : viewingUser;
  const [liveViewedUserDoc, setLiveViewedUserDoc] = useState<Partial<User> | null>(null);

  const profileUser: User = {
    ...baseProfileUser,
    ...(isOwnProfile ? user : {}),
    ...(liveViewedUserDoc || {}),
  };

  // Subscribe to target profileUser's live Firestore doc in real time
  useEffect(() => {
    if (!baseProfileUser?.id || baseProfileUser.id.startsWith('u-')) {
      setLiveViewedUserDoc(null);
      return;
    }
    const unsub = onSnapshot(
      doc(db, 'users', baseProfileUser.id),
      (snap) => {
        if (snap.exists()) {
          setLiveViewedUserDoc(snap.data() as Partial<User>);
        }
      },
      () => {}
    );
    return () => unsub();
  }, [baseProfileUser?.id]);

  // Strict independent real-user state collections (NO hardcoded fake IDs)
  const [cp, setCp] = useState<RelationshipItem | null>(null);
  const [homies, setHomies] = useState<RelationshipItem[]>([]);
  const [brothers, setBrothers] = useState<RelationshipItem[]>([]);
  const [sisters, setSisters] = useState<RelationshipItem[]>([]);
  const [bestu, setBestu] = useState<RelationshipItem[]>([]);

  // Real Firestore candidates, requests & rankings
  const [realCandidates, setRealCandidates] = useState<RealCandidate[]>([]);
  const [candidateSearch, setCandidateSearch] = useState('');
  const [isLoadingCandidates, setIsLoadingCandidates] = useState(false);
  const [requests, setRequests] = useState<RelationshipRequest[]>([]);
  const [realRankings, setRealRankings] = useState<RealRelationshipRanking[]>([]);
  const [isLoadingRankings, setIsLoadingRankings] = useState(false);

  // Modals state
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [showRankingsModal, setShowRankingsModal] = useState(false);
  const [addCategory, setAddCategory] = useState<RelationshipCategory | null>(null);
  const [selectedItem, setSelectedItem] = useState<RelationshipItem | null>(null);
  const [cleanCoupleRingUrl, setCleanCoupleRingUrl] = useState<string | null>(null);
  const [coupleRingImgFailed, setCoupleRingImgFailed] = useState<boolean>(false);
  const [processingRequestId, setProcessingRequestId] = useState<string | null>(null);
  const [giftCardModal, setGiftCardModal] = useState<RelationshipCardDefinition | null>(null);

  const handleOpenAddCategory = (cat: RelationshipCategory) => {
    if (!isOwnProfile) {
      showToast(`Only ${profileUser?.name || 'the account owner'} can add or edit their relationships`, 'info');
      return;
    }
    setAddCategory(cat);
  };

  useEffect(() => {
    let mounted = true;
    removeCheckerboardBackgroundFromRing(CP_DIAMOND_RING_RAW_URL)
      .then((url) => {
        if (mounted) {
          setCleanCoupleRingUrl(url);
          setCoupleRingImgFailed(false);
        }
      })
      .catch(() => {
        if (mounted) setCoupleRingImgFailed(true);
      });
    return () => {
      mounted = false;
    };
  }, []);

  // Sync target profileUser's relationships in real time
  useEffect(() => {
    if (!profileUser?.id || profileUser.id.startsWith('u-')) {
      setCp(null);
      setHomies([]);
      setBrothers([]);
      setSisters([]);
      setBestu([]);
      return;
    }

    const data = profileUser as any;
    const rel = data?.relationships && typeof data.relationships === 'object' ? data.relationships : {};

    let loadedCp: RelationshipItem | null =
      rel.cp && !isFakeRelationshipEntry(rel.cp) ? (rel.cp as RelationshipItem) : null;

    const profilePartnerId = String(data?.cpPartnerId || '').trim();
    if (
      !loadedCp &&
      profilePartnerId &&
      !isFakeUserId(profilePartnerId) &&
      data?.cpPartnerName &&
      !LEGACY_FAKE_NAMES.has(String(data.cpPartnerName).trim())
    ) {
      loadedCp = {
        id: `cp-${profilePartnerId}`,
        partnerId: profilePartnerId,
        name: profileUser.name || 'User',
        avatar: profileUser.avatar || '',
        category: 'cp',
        level: Math.max(1, Number(data.cpLevel || 1)),
        intimacy: Math.max(0, Number(data.cpPoints || 0)),
        partnerName: String(data.cpPartnerName),
        partnerAvatar: String(data.cpPartnerAvatar || ''),
        title: `Lv. ${Math.max(1, Number(data.cpLevel || 1))} Couple`,
        sinceDate: 'Active',
      };
    }

    const cleanList = (arr: any): RelationshipItem[] =>
      Array.isArray(arr)
        ? arr.filter((item) => !isFakeRelationshipEntry(item))
        : [];

    setCp(loadedCp);
    setHomies(cleanList(rel.homies));
    setBrothers(cleanList(rel.brothers));
    setSisters(cleanList(rel.sisters));
    setBestu(cleanList(rel.bestu));
  }, [
    profileUser?.id,
    profileUser?.name,
    profileUser?.avatar,
    profileUser?.cpPartnerId,
    profileUser?.cpPartnerName,
    profileUser?.cpPartnerAvatar,
    profileUser?.cpLevel,
    profileUser?.cpPoints,
    (profileUser as any)?.relationships,
  ]);

  // Live Firestore listener for real incoming pending relationship card requests
  useEffect(() => {
    if (!isOwnProfile || !profileUser?.id || profileUser.id.startsWith('u-')) {
      setRequests([]);
      return;
    }
    const reqRef = query(collection(db, 'users', profileUser.id, 'relationship_requests'), limit(30));
    const unsub = onSnapshot(
      reqRef,
      (snap) => {
        const list: RelationshipRequest[] = [];
        snap.forEach((docSnap) => {
          const d = docSnap.data() as any;
          if (!d || !d.senderId || isFakeUserId(String(d.senderId))) return;
          if (d.status && d.status !== 'pending') return;
          const relCat = (d.relationshipType || d.category || 'homie') as RelationshipCategory;
          const cardDef = getRelationshipCardByType(relCat);
          list.push({
            id: docSnap.id,
            senderId: String(d.senderId),
            senderUniqueId: d.senderUniqueId ? String(d.senderUniqueId) : String(d.senderId).slice(0, 8),
            senderName: String(d.senderName || 'Chatzo User'),
            senderAvatar: String(d.senderAvatar || ''),
            receiverId: String(d.receiverId || profileUser.id),
            category: relCat,
            relationshipType: relCat,
            cardId: String(d.cardId || cardDef.id),
            cardName: String(d.cardName || cardDef.cardName),
            cpPoints: Number(d.cpPoints || cardDef.cpPoints),
            coinCost: Number(d.coinCost || 0),
            requestedAt: String(d.requestedAt || 'Just now'),
            createdAtMs: Number(d.createdAtMs || 0),
            status: 'pending',
          });
        });
        list.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
        setRequests(list);
      },
      () => setRequests([])
    );
    return () => unsub();
  }, [profileUser?.id, isOwnProfile]);

  // Load real Chatzo users from Firestore when "+ Add Relationship" modal is open
  useEffect(() => {
    if (!addCategory) return;
    let active = true;
    setIsLoadingCandidates(true);

    const loadCandidates = async () => {
      try {
        const qText = candidateSearch.trim();
        let rawUsers: User[] = [];

        if (qText.length >= 1) {
          rawUsers = await findUsersByQuery(qText);
        } else {
          const snap = await getDocs(query(collection(db, 'users'), limit(50)));
          snap.forEach((docSnap) => {
            const d = docSnap.data() as any;
            const uid = docSnap.id;
            if (!uid || isFakeUserId(uid) || isFakeUserRecord(uid, d)) return;
            rawUsers.push({
              ...d,
              id: uid,
              uniqueId: String(d.uniqueId || ''),
              name: d.name || d.displayName || 'Chatzo User',
              avatar: d.avatar || d.photoURL || '',
              level: Number(d.level || d.vipLevel || 1),
            } as User);
          });
        }

        if (!active) return;

        const filtered: RealCandidate[] = rawUsers
          .filter((u) => {
            if (!u || !u.id || u.id === user?.id) return false;
            if (isFakeUserId(u.id) || isFakeUserRecord(u.id, u as any)) return false;
            if (LEGACY_FAKE_NAMES.has(String(u.name || '').trim())) return false;
            return true;
          })
          .slice(0, 40)
          .map((u) => ({
            id: u.id,
            uniqueId: String(u.uniqueId || u.id.slice(0, 8)),
            name: u.name || 'Chatzo User',
            avatar:
              u.avatar ||
              DEFAULT_AVATAR_DATA_URI,
            level: Number(u.vipLevel ?? u.level ?? 0),
            rawUser: u,
          }));

        setRealCandidates(filtered);
      } catch {
        if (active) setRealCandidates([]);
      } finally {
        if (active) setIsLoadingCandidates(false);
      }
    };

    const timer = window.setTimeout(loadCandidates, qTextDelay(candidateSearch));
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [addCategory, candidateSearch, user?.id]);

  // Load real Relationship Rankings from Firestore when Rankings modal opens
  useEffect(() => {
    if (!showRankingsModal) return;
    let active = true;
    setIsLoadingRankings(true);

    const loadRankings = async () => {
      try {
        const snap = await getDocs(query(collection(db, 'users'), limit(50)));
        const pairs: RealRelationshipRanking[] = [];
        const seenPairKeys = new Set<string>();

        snap.forEach((docSnap) => {
          const d = docSnap.data() as any;
          const uid = docSnap.id;
          if (!uid || isFakeUserId(uid) || isFakeUserRecord(uid, d)) return;

          const rel = d?.relationships;
          const relCp = rel?.cp && !isFakeRelationshipEntry(rel.cp) ? (rel.cp as RelationshipItem) : null;
          const partnerId = String(relCp?.partnerId || d?.cpPartnerId || '').trim();
          const partnerName = String(relCp?.partnerName || d?.cpPartnerName || '').trim();
          const partnerAvatar = String(relCp?.partnerAvatar || d?.cpPartnerAvatar || '').trim();

          if (
            partnerId &&
            !isFakeUserId(partnerId) &&
            partnerName &&
            !LEGACY_FAKE_NAMES.has(partnerName)
          ) {
            const pairKey = [uid, partnerId].sort().join('__');
            if (!seenPairKeys.has(pairKey)) {
              seenPairKeys.add(pairKey);
              pairs.push({
                id: pairKey,
                name1: String(d.name || d.displayName || 'Chatzo User'),
                avatar1: String(d.avatar || d.photoURL || ''),
                name2: partnerName,
                avatar2: partnerAvatar,
                title: relCp?.title || `Lv. ${Math.max(1, Number(d.cpLevel || 1))} Couple`,
                intimacy: Math.max(Number(relCp?.intimacy || 0), Number(d.cpPoints || 0)),
              });
            }
          }
        });

        pairs.sort((a, b) => b.intimacy - a.intimacy);
        if (active) setRealRankings(pairs.slice(0, 20));
      } catch {
        if (active) setRealRankings([]);
      } finally {
        if (active) setIsLoadingRankings(false);
      }
    };

    loadRankings();
    return () => {
      active = false;
    };
  }, [showRankingsModal]);

  const existingPartnerIds = useMemo(() => {
    const ids = new Set<string>();
    if (cp?.partnerId) ids.add(cp.partnerId);
    homies.forEach((i) => i.partnerId && ids.add(i.partnerId));
    brothers.forEach((i) => i.partnerId && ids.add(i.partnerId));
    sisters.forEach((i) => i.partnerId && ids.add(i.partnerId));
    bestu.forEach((i) => i.partnerId && ids.add(i.partnerId));
    return ids;
  }, [cp, homies, brothers, sisters, bestu]);

  const persistRelationships = async (next: {
    cp: RelationshipItem | null;
    homies: RelationshipItem[];
    brothers: RelationshipItem[];
    sisters: RelationshipItem[];
    bestu: RelationshipItem[];
  }) => {
    if (!user?.id || user.id.startsWith('u-')) return;
    try {
      const payload: Record<string, any> = {
        relationships: {
          cp: next.cp || null,
          homies: next.homies,
          brothers: next.brothers,
          sisters: next.sisters,
          bestu: next.bestu,
        },
        cpPartnerId: next.cp?.partnerId || '',
        cpPartnerName: next.cp?.partnerName || '',
        cpPartnerAvatar: next.cp?.partnerAvatar || '',
        cpLevel: next.cp ? Math.max(1, next.cp.level) : 0,
        cpPoints: next.cp ? next.cp.intimacy : 0,
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'users', user.id), payload, { merge: true });
    } catch (err) {
      console.warn('Persist relationships note:', err);
    }
  };

  // Formatter for Indian numbering style
  const formatIntimacy = (num: number) => {
    return (Number(num) || 0).toLocaleString('en-IN');
  };

  // Helper to mirror reciprocal relationship onto partner's Firestore doc in real time
  const mirrorRelationshipToPartner = async (
    partnerId: string,
    category: 'cp' | 'homie' | 'brother' | 'sister' | 'bestu',
    action: 'add' | 'remove'
  ) => {
    if (!partnerId || partnerId.startsWith('u-') || !user?.id || user.id.startsWith('u-')) return;
    try {
      const partnerRef = doc(db, 'users', partnerId);
      const partnerSnap = await getDoc(partnerRef);
      const existingData = partnerSnap.exists() ? (partnerSnap.data() as any) : {};
      const existingRel =
        existingData.relationships && typeof existingData.relationships === 'object'
          ? existingData.relationships
          : {};

      const reciprocalUserUniqueId = user.uniqueId || user.id.replace('user-', '') || '78350001';

      if (category === 'cp') {
        if (action === 'add') {
          const partnerCpEntry: RelationshipItem = {
            id: `cp-${user.id}`,
            partnerId: user.id,
            uniqueId: reciprocalUserUniqueId,
            name: existingData.name || 'Partner',
            avatar: existingData.avatar || '',
            category: 'cp',
            level: 1,
            intimacy: 1000,
            partnerName: user.name || 'Chatzo User',
            partnerAvatar: user.avatar || '',
            title: 'Lv. 1 Couple',
            sinceDate: 'Today',
          };
          await setDoc(
            partnerRef,
            {
              relationships: {
                ...existingRel,
                cp: partnerCpEntry,
              },
              cpPartnerId: user.id,
              cpPartnerName: user.name || 'Chatzo User',
              cpPartnerAvatar: user.avatar || '',
              cpLevel: 1,
              cpPoints: 1000,
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
        } else {
          await setDoc(
            partnerRef,
            {
              relationships: {
                ...existingRel,
                cp: null,
              },
              cpPartnerId: '',
              cpPartnerName: '',
              cpPartnerAvatar: '',
              cpLevel: 0,
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
        }
        return;
      }

      const keyMap: Record<'homie' | 'brother' | 'sister' | 'bestu', 'homies' | 'brothers' | 'sisters' | 'bestu'> = {
        homie: 'homies',
        brother: 'brothers',
        sister: 'sisters',
        bestu: 'bestu',
      };
      const prefixMap: Record<'homie' | 'brother' | 'sister' | 'bestu', string> = {
        homie: 'h',
        brother: 'b',
        sister: 's',
        bestu: 'be',
      };
      const titleMap: Record<'homie' | 'brother' | 'sister' | 'bestu', string> = {
        homie: 'Lv. 1 Homie',
        brother: 'Bro Lv. 1',
        sister: 'Sis Lv. 1',
        bestu: 'Bestu Lv. 1',
      };

      const arrayKey = keyMap[category];
      const currentArr: RelationshipItem[] = Array.isArray(existingRel[arrayKey])
        ? existingRel[arrayKey]
        : [];

      if (action === 'add') {
        const filtered = currentArr.filter((entry) => entry?.partnerId !== user.id);
        const reciprocalEntry: RelationshipItem = {
          id: `${prefixMap[category]}-${user.id}`,
          partnerId: user.id,
          uniqueId: reciprocalUserUniqueId,
          name: user.name || 'Chatzo User',
          avatar: user.avatar || '',
          category,
          level: 1,
          intimacy: 500,
          title: titleMap[category],
        };
        await setDoc(
          partnerRef,
          {
            relationships: {
              ...existingRel,
              [arrayKey]: [...filtered, reciprocalEntry],
            },
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      } else {
        const filtered = currentArr.filter((entry) => entry?.partnerId !== user.id);
        await setDoc(
          partnerRef,
          {
            relationships: {
              ...existingRel,
              [arrayKey]: filtered,
            },
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }
    } catch {
      // Non-fatal if partner rules restrict cross-user update
    }
  };

  // Safe handler to add real user relationship respecting strict limits
  const handleAddCandidate = async (candidate: RealCandidate) => {
    if (!addCategory) return;

    if (addCategory === 'cp') {
      if (cp) {
        showToast('Only ONE active CP relationship is allowed!', 'error');
        return;
      }
      const newCp: RelationshipItem = {
        id: `cp-${candidate.id}`,
        partnerId: candidate.id,
        uniqueId: candidate.uniqueId,
        name: user?.name || 'Me',
        avatar: user?.avatar || '',
        category: 'cp',
        level: 1,
        intimacy: 1000,
        partnerName: candidate.name,
        partnerAvatar: candidate.avatar,
        title: 'Lv. 1 Couple',
        sinceDate: 'Today',
      };
      setCp(newCp);
      await persistRelationships({ cp: newCp, homies, brothers, sisters, bestu });
      await mirrorRelationshipToPartner(candidate.id, 'cp', 'add');

      showToast(`Congratulations! You and ${candidate.name} are now CP!`, 'success');
      setAddCategory(null);
      setCandidateSearch('');
      return;
    }

    if (addCategory === 'homie') {
      if (homies.length >= RELATIONSHIP_LIMITS.homie) {
        showToast(`Limit reached: Maximum ${RELATIONSHIP_LIMITS.homie} Homies allowed!`, 'error');
        return;
      }
      const newHomie: RelationshipItem = {
        id: `h-${candidate.id}`,
        partnerId: candidate.id,
        uniqueId: candidate.uniqueId,
        name: candidate.name,
        avatar: candidate.avatar,
        category: 'homie',
        level: 1,
        intimacy: 500,
        title: 'Lv. 1 Homie',
      };
      const nextHomies = [...homies, newHomie];
      setHomies(nextHomies);
      await persistRelationships({ cp, homies: nextHomies, brothers, sisters, bestu });
      await mirrorRelationshipToPartner(candidate.id, 'homie', 'add');
      showToast(`${candidate.name} added to your Homies! (${nextHomies.length}/${RELATIONSHIP_LIMITS.homie})`, 'success');
      setAddCategory(null);
      setCandidateSearch('');
      return;
    }

    if (addCategory === 'brother') {
      if (brothers.length >= RELATIONSHIP_LIMITS.brother) {
        showToast(`Limit reached: Maximum ${RELATIONSHIP_LIMITS.brother} Brothers allowed!`, 'error');
        return;
      }
      const newBro: RelationshipItem = {
        id: `b-${candidate.id}`,
        partnerId: candidate.id,
        uniqueId: candidate.uniqueId,
        name: candidate.name,
        avatar: candidate.avatar,
        category: 'brother',
        level: 1,
        intimacy: 500,
        title: 'Bro Lv. 1',
      };
      const nextBrothers = [...brothers, newBro];
      setBrothers(nextBrothers);
      await persistRelationships({ cp, homies, brothers: nextBrothers, sisters, bestu });
      await mirrorRelationshipToPartner(candidate.id, 'brother', 'add');
      showToast(`${candidate.name} added to your Brothers! (${nextBrothers.length}/${RELATIONSHIP_LIMITS.brother})`, 'success');
      setAddCategory(null);
      setCandidateSearch('');
      return;
    }

    if (addCategory === 'sister') {
      if (sisters.length >= RELATIONSHIP_LIMITS.sister) {
        showToast(`Limit reached: Maximum ${RELATIONSHIP_LIMITS.sister} Sisters allowed!`, 'error');
        return;
      }
      const newSis: RelationshipItem = {
        id: `s-${candidate.id}`,
        partnerId: candidate.id,
        uniqueId: candidate.uniqueId,
        name: candidate.name,
        avatar: candidate.avatar,
        category: 'sister',
        level: 1,
        intimacy: 500,
        title: 'Sis Lv. 1',
      };
      const nextSisters = [...sisters, newSis];
      setSisters(nextSisters);
      await persistRelationships({ cp, homies, brothers, sisters: nextSisters, bestu });
      await mirrorRelationshipToPartner(candidate.id, 'sister', 'add');
      showToast(`${candidate.name} added to your Sisters! (${nextSisters.length}/${RELATIONSHIP_LIMITS.sister})`, 'success');
      setAddCategory(null);
      setCandidateSearch('');
      return;
    }

    if (addCategory === 'bestu') {
      if (bestu.length >= RELATIONSHIP_LIMITS.bestu) {
        showToast(`Limit reached: Maximum ${RELATIONSHIP_LIMITS.bestu} Bestu allowed!`, 'error');
        return;
      }
      const newBestu: RelationshipItem = {
        id: `be-${candidate.id}`,
        partnerId: candidate.id,
        uniqueId: candidate.uniqueId,
        name: candidate.name,
        avatar: candidate.avatar,
        category: 'bestu',
        level: 1,
        intimacy: 500,
        title: 'Bestu Lv. 1',
      };
      const nextBestu = [...bestu, newBestu];
      setBestu(nextBestu);
      await persistRelationships({ cp, homies, brothers, sisters, bestu: nextBestu });
      await mirrorRelationshipToPartner(candidate.id, 'bestu', 'add');
      showToast(`${candidate.name} is now your Bestu! (1/1)`, 'success');
      setAddCategory(null);
      setCandidateSearch('');
      return;
    }
  };

  // Remove relationship and free up slot
  const handleRemoveRelationship = async (item: RelationshipItem) => {
    let nextCp = cp;
    let nextHomies = homies;
    let nextBrothers = brothers;
    let nextSisters = sisters;
    let nextBestu = bestu;
    const prevPartnerId = item.partnerId;

    if (item.category === 'cp') {
      nextCp = null;
      setCp(null);
      if (prevPartnerId) {
        await mirrorRelationshipToPartner(prevPartnerId, 'cp', 'remove');
      }
      showToast('CP relationship dissolved.', 'info');
    } else if (item.category === 'homie') {
      nextHomies = homies.filter((h) => h.id !== item.id);
      setHomies(nextHomies);
      if (prevPartnerId) {
        await mirrorRelationshipToPartner(prevPartnerId, 'homie', 'remove');
      }
      showToast(`${item.name} removed from Homies. Slot freed.`, 'info');
    } else if (item.category === 'brother') {
      nextBrothers = brothers.filter((b) => b.id !== item.id);
      setBrothers(nextBrothers);
      if (prevPartnerId) {
        await mirrorRelationshipToPartner(prevPartnerId, 'brother', 'remove');
      }
      showToast(`${item.name} removed from Brothers. Slot freed.`, 'info');
    } else if (item.category === 'sister') {
      nextSisters = sisters.filter((s) => s.id !== item.id);
      setSisters(nextSisters);
      if (prevPartnerId) {
        await mirrorRelationshipToPartner(prevPartnerId, 'sister', 'remove');
      }
      showToast(`${item.name} removed from Sisters. Slot freed.`, 'info');
    } else if (item.category === 'bestu') {
      nextBestu = bestu.filter((be) => be.id !== item.id);
      setBestu(nextBestu);
      if (prevPartnerId) {
        await mirrorRelationshipToPartner(prevPartnerId, 'bestu', 'remove');
      }
      showToast(`${item.name} removed from Bestu. Slot freed.`, 'info');
    }

    await persistRelationships({
      cp: nextCp,
      homies: nextHomies,
      brothers: nextBrothers,
      sisters: nextSisters,
      bestu: nextBestu,
    });
    setSelectedItem(null);
  };

  // Sync updated bond back into local state after Daily Intimacy / CP Level changes
  const handleBondUpdated = (updated: RelationshipItem) => {
    if (updated.category === 'cp') {
      setCp(updated);
    } else if (updated.category === 'homie') {
      setHomies((prev) => prev.map((h) => (h.id === updated.id || h.partnerId === updated.partnerId ? updated : h)));
    } else if (updated.category === 'brother') {
      setBrothers((prev) => prev.map((b) => (b.id === updated.id || b.partnerId === updated.partnerId ? updated : b)));
    } else if (updated.category === 'sister') {
      setSisters((prev) => prev.map((s) => (s.id === updated.id || s.partnerId === updated.partnerId ? updated : s)));
    } else if (updated.category === 'bestu') {
      setBestu((prev) => prev.map((be) => (be.id === updated.id || be.partnerId === updated.partnerId ? updated : be)));
    }
    setSelectedItem(updated);
  };

  // Atomic Firestore transaction Accept / Decline handler (prevents double-credit & initializes dailyIntimacy at 0)
  const handleRespondToRequest = async (req: RelationshipRequest, accept: boolean) => {
    if (!isOwnProfile || !user?.id || user.id.startsWith('u-') || processingRequestId) return;
    setProcessingRequestId(req.id);
    try {
      if (accept) {
        const res = await acceptRelationshipCardRequest({
          receiverUser: user,
          requestId: req.id,
        });
        if (!res.success) {
          showToast(res.error || 'Could not accept relationship card.', 'error');
          return;
        }
        setRequests((prev) => prev.filter((r) => r.id !== req.id));
        if (res.updatedBond) {
          handleBondUpdated(res.updatedBond);
        }
        const celeb = res.celebration;
        if (celeb) {
          triggerGlobalRelationshipCelebration(celeb);
        }
        const cardDef = getRelationshipCardByType(req.relationshipType || req.category);
        showToast(
          celeb
            ? `🎉 Accepted ${cardDef.label} Card! +${celeb.cpPointsAdded.toLocaleString()} CP added (CP LV.${celeb.cpLevel}). Daily Intimacy starts fresh at 0!`
            : `🎉 Accepted ${cardDef.label} Card!`,
          'success'
        );
      } else {
        const res = await declineRelationshipCardRequest({
          receiverUserId: user.id,
          requestId: req.id,
        });
        if (!res.success) {
          showToast(res.error || 'Could not decline request.', 'error');
          return;
        }
        setRequests((prev) => prev.filter((r) => r.id !== req.id));
        showToast(
          res.refundedAmount && res.refundedAmount > 0
            ? `Request declined & ${res.refundedAmount.toLocaleString()} Diamonds refunded to ${req.senderName}.`
            : 'Relationship request declined.',
          'info'
        );
      }
    } catch (err: any) {
      console.error('Relationship request response error:', err);
      showToast(err?.message || 'Could not update relationship request.', 'error');
    } finally {
      setProcessingRequestId(null);
    }
  };

  // Reusable 3-Column Card Component
  const renderRelationshipCard = (item: RelationshipItem, index: number = 0) => {
    const totalCp = Math.max(0, Number(item.totalCp ?? item.intimacy ?? 0));
    const levelProg = computeCpLevelProgress(totalCp);
    return (
      <motion.div
        key={item.id}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          duration: 0.38,
          delay: Math.min(index * 0.05, 0.35),
          ease: [0.22, 1, 0.36, 1],
        }}
        whileHover={{ y: -3, transition: { duration: 0.15 } }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setSelectedItem(item)}
        className="relative rounded-2xl border border-[#E2E8F0] bg-white p-2 flex flex-col items-center justify-between shadow-[0_4px_20px_rgba(15,23,42,0.06)] cursor-pointer min-h-[142px] overflow-hidden group hover:border-indigo-300"
      >
        {/* Top Metallic Ribbon Banner */}
        <div className="w-full flex justify-center -mt-0.5 relative z-10">
          <div className="relative flex items-center justify-center">
            <div className="bg-gradient-to-r from-[#ffe484] via-[#fff5ba] to-[#ffcb47] text-amber-950 font-black text-[9.5px] px-2 py-0.5 rounded-full border border-amber-300 shadow-2xs tracking-tight whitespace-nowrap">
              LV.{levelProg.cpLevel} • {item.category.toUpperCase()}
            </div>
          </div>
        </div>

        {/* Circular Avatar */}
        <div className="relative my-1">
          <div className="w-13 h-13 rounded-full border-2 border-indigo-200 shadow-sm overflow-hidden bg-[#F1F5F9]">
            <img
              src={item.avatar || DEFAULT_AVATAR_DATA_URI}
              alt={item.name}
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          </div>
        </div>

        {/* Name */}
        <div className="w-full text-center px-0.5">
          <span className="text-xs font-bold text-[#0F172A] truncate block leading-tight">
            {item.name}
          </span>
        </div>

        {/* Intimacy / Total CP Pill */}
        <div className="w-full mt-1">
          <div className="bg-rose-50 border border-rose-200 rounded-full py-0.5 px-1.5 flex items-center justify-center space-x-1 text-[10px] font-black text-rose-600 tabular-nums">
            <span className="text-[10px]">💖</span>
            <span className="tracking-tight">{formatIntimacy(totalCp)}</span>
          </div>
        </div>
      </motion.div>
    );
  };

  // Render "+ Add Slot" card when category is not full
  const renderAddSlotCard = (category: RelationshipCategory, currentCount: number, maxLimit: number) => {
    const slotsLeft = maxLimit - currentCount;
    if (slotsLeft <= 0) return null;

    const labelMap: Record<RelationshipCategory, string> = {
      cp: 'Couple',
      homie: 'Homie',
      brother: 'Brother',
      sister: 'Sister',
      bestu: 'Bestu',
    };

    return (
      <motion.div
        key={`add-${category}`}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          duration: 0.38,
          delay: Math.min(currentCount * 0.05, 0.35),
          ease: [0.22, 1, 0.36, 1],
        }}
        whileHover={{ y: -2, transition: { duration: 0.15 } }}
        whileTap={{ scale: 0.95 }}
        onClick={() => handleOpenAddCategory(category)}
        className="rounded-2xl border-2 border-dashed border-indigo-300 bg-white/80 p-2 flex flex-col items-center justify-center text-center shadow-xs cursor-pointer min-h-[142px] hover:bg-indigo-50/70 group"
      >
        <div className="w-10 h-10 rounded-full bg-indigo-50 border border-indigo-200 flex items-center justify-center text-[#6366F1] mb-2 group-hover:scale-110 transition">
          <Plus className="w-5 h-5 stroke-[2.5]" />
        </div>
        <span className="text-xs font-bold text-[#0F172A] leading-tight">
          + Add {labelMap[category]}
        </span>
        <span className="text-[10px] text-[#64748B] mt-1 font-medium">
          {slotsLeft} slot{slotsLeft > 1 ? 's' : ''} left
        </span>
      </motion.div>
    );
  };

  const selectableCandidates = realCandidates.filter((c) => !existingPartnerIds.has(c.id));

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] pb-20 max-w-md mx-auto select-none font-sans overflow-y-auto relative">
      {/* ━━━━━━━━━━━━━━━━━━━━ TOP HEADER ━━━━━━━━━━━━━━━━━━━━ */}
      <div
        className="sticky top-0 z-30 px-4 pt-3 pb-2.5 flex items-center justify-between border-b border-[#E2E8F0] backdrop-blur-md shadow-xs"
        style={{ background: 'linear-gradient(135deg, #EEF2FF 0%, #F5F3FF 50%, #ECFEFF 100%)' }}
      >
        <button
          onClick={navigateBack}
          className="w-8 h-8 rounded-full bg-white border border-[#E2E8F0] flex items-center justify-center text-[#0F172A] active:scale-90 transition shadow-xs hover:bg-[#F1F5F9] cursor-pointer"
          aria-label="Back"
        >
          <ChevronLeft className="w-5 h-5 stroke-[2.5]" />
        </button>

        <h1 className="text-lg font-black text-[#0F172A] tracking-wide">
          Relationship
        </h1>

        <button
          onClick={() => setShowRulesModal(true)}
          className="w-8 h-8 rounded-full bg-white border border-[#E2E8F0] flex items-center justify-center text-[#6366F1] active:scale-90 transition shadow-xs hover:bg-[#F1F5F9] cursor-pointer"
          title="Relationship Limits & Rules"
        >
          <HelpCircle className="w-4.5 h-4.5 stroke-[2.2]" />
        </button>
      </div>

      {/* ━━━━━━━━━━━━━━━━━━━━ TOP ACTION BUTTONS: Request History & Rankings ━━━━━━━━━━━━━━━━━━━━ */}
      <div className="px-4 py-3 flex items-center justify-center space-x-2.5">
        <button
          onClick={() => setShowHistoryModal(true)}
          className="flex-1 bg-white border border-[#E2E8F0] hover:border-indigo-300 rounded-full px-3 py-2 flex items-center justify-between text-xs font-bold text-[#0F172A] shadow-xs active:scale-95 transition group cursor-pointer"
        >
          <div className="flex items-center space-x-1.5">
            <span className="text-[#F59E0B] text-xs">✦</span>
            <span>Requests{requests.length > 0 ? ` (${requests.length})` : ''}</span>
          </div>
          <ChevronRight className="w-3.5 h-3.5 text-[#6366F1] group-hover:translate-x-0.5 transition" />
        </button>

        {isOwnProfile && (
          <button
            onClick={() => setGiftCardModal(getRelationshipCardByType('cp'))}
            className="px-3.5 py-2 rounded-full bg-gradient-to-r from-rose-500 via-pink-500 to-amber-500 text-white text-xs font-black shadow-sm active:scale-95 transition flex items-center space-x-1 cursor-pointer shrink-0"
          >
            <Gift className="w-3.5 h-3.5" />
            <span>Send Card</span>
          </button>
        )}

        <button
          onClick={() => setShowRankingsModal(true)}
          className="flex-1 bg-white border border-[#E2E8F0] hover:border-indigo-300 rounded-full px-3 py-2 flex items-center justify-between text-xs font-bold text-[#0F172A] shadow-xs active:scale-95 transition group cursor-pointer"
        >
          <div className="flex items-center space-x-1.5">
            <span className="text-[#F59E0B] text-xs">✦</span>
            <span>Rankings</span>
          </div>
          <ChevronRight className="w-3.5 h-3.5 text-[#6366F1] group-hover:translate-x-0.5 transition" />
        </button>
      </div>

      {/* ━━━━━━━━━━━━━━━━━━━━ PENDING RELATIONSHIP CARD INVITES (ACCEPT / DECLINE) ━━━━━━━━━━━━━━━━━━━━ */}
      {isOwnProfile && requests.length > 0 && (
        <div className="px-4 pb-2 space-y-2">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center space-x-1.5">
              <Sparkles className="w-4 h-4 text-rose-500" />
              <span className="text-xs font-black text-[#0F172A] uppercase tracking-wider">
                Pending Card Invites ({requests.length})
              </span>
            </div>
            <span className="text-[10px] font-bold text-rose-600">
              Tap Accept to link &amp; celebrate!
            </span>
          </div>
          {requests.map((req) => {
            const relCat = (req.relationshipType || req.category || 'homie') as RelationshipCategory;
            const cardDef = getRelationshipCardByType(relCat);
            const cpVal = Number(req.cpPoints || cardDef.cpPoints);
            const isBusy = processingRequestId === req.id;
            return (
              <div
                key={`inline-${req.id}`}
                className="rounded-2xl border-2 border-amber-300/90 bg-gradient-to-r from-amber-50/90 via-rose-50/70 to-white p-3 shadow-sm space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center space-x-2.5 min-w-0">
                    <img
                      src={req.senderAvatar || DEFAULT_AVATAR_DATA_URI}
                      alt={req.senderName}
                      className="w-10 h-10 rounded-full object-cover border-2 border-amber-300 shrink-0"
                      referrerPolicy="no-referrer"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center space-x-1.5">
                        <span className="text-xs font-black text-[#0F172A] truncate">
                          {req.senderName}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[9px] font-black text-white bg-gradient-to-r ${cardDef.gradient} shrink-0`}
                        >
                          {cardDef.icon} {cardDef.label}
                        </span>
                      </div>
                      <p className="text-[10.5px] font-bold text-rose-600 tabular-nums mt-0.5">
                        {req.cardName || cardDef.cardName} • +{cpVal.toLocaleString()} CP
                      </p>
                    </div>
                  </div>
                  <span className="text-[9.5px] font-bold text-[#64748B] shrink-0">
                    {req.requestedAt}
                  </span>
                </div>

                <div className="flex items-center space-x-2">
                  <button
                    type="button"
                    disabled={Boolean(processingRequestId)}
                    onClick={() => handleRespondToRequest(req, true)}
                    className={`flex-1 py-2 rounded-xl bg-gradient-to-r ${cardDef.gradient} text-white font-black text-xs shadow-sm active:scale-95 transition flex items-center justify-center space-x-1 cursor-pointer disabled:opacity-55`}
                  >
                    {isBusy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <span>Accept (+{cpVal.toLocaleString()} CP)</span>
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(processingRequestId)}
                    onClick={() => handleRespondToRequest(req, false)}
                    className="px-4 py-2 rounded-xl bg-white hover:bg-[#F1F5F9] text-[#475569] border border-[#E2E8F0] font-bold text-xs transition cursor-pointer disabled:opacity-55"
                  >
                    Decline
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="px-4 space-y-5 pt-1">
        {/* ━━━━━━━━━━━━━━━━━━━━ 1. FEATURED CP / COUPLE SECTION (Strict Max 1) ━━━━━━━━━━━━━━━━━━━━ */}
        <div className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center space-x-2">
              <span className="text-sm font-extrabold text-[#0F172A] tracking-wide">
                CP (Couple)
              </span>
              <span className="text-[10px] font-black bg-indigo-50 text-[#6366F1] px-2 py-0.5 rounded-full border border-indigo-200">
                {cp ? 1 : 0}/{RELATIONSHIP_LIMITS.cp}
              </span>
            </div>
            {!cp ? (
              <button
                onClick={() => handleOpenAddCategory('cp')}
                className="text-xs font-bold text-[#6366F1] hover:text-indigo-700 transition flex items-center space-x-1 cursor-pointer"
              >
                <span>+ Add CP</span>
              </button>
            ) : (
              <span className="text-[11px] font-bold text-emerald-600">Active (1/1)</span>
            )}
          </div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-2.5"
          >
            {/* ROYAL WINGED COUPLE FRAME (CONTINUOUS DYNAMIC ANIMATED VIDEO): Twin Circular DPs + Bottom Nameplate */}
            <motion.div
              whileHover={{ y: -2, transition: { duration: 0.15 } }}
              whileTap={{ scale: 0.98 }}
              onClick={() => (cp ? setSelectedItem(cp) : handleOpenAddCategory('cp'))}
              className="relative w-full aspect-[16/9] -mt-2 cursor-pointer select-none group"
            >
              {/* Soft Pink/Gold Ambient Aura Behind Animated Wings */}
              <div className="absolute inset-x-8 inset-y-4 rounded-full bg-gradient-to-r from-pink-500/25 via-rose-400/30 to-fuchsia-500/25 blur-2xl pointer-events-none" />

              {/* LEFT COUPLE DP (Positioned inside Left Circular Ring Aperture) */}
              <div
                className="absolute z-10 rounded-full overflow-hidden bg-[#2b1046] shadow-inner"
                style={{
                  left: '40.25%',
                  top: '48.98%',
                  width: '15.8%',
                  aspectRatio: '1 / 1',
                  transform: 'translate(-50%, -50%)',
                }}
              >
                <img
                  src={profileUser?.avatar || cp?.avatar || DEFAULT_AVATAR_DATA_URI}
                  alt={profileUser?.name || 'User'}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>

              {/* RIGHT COUPLE DP (Partner DP when active, or + Add Partner when 0/1) */}
              <div
                className="absolute z-10 rounded-full overflow-hidden bg-gradient-to-br from-[#3b155e] via-[#54196b] to-[#260d3d] shadow-inner flex items-center justify-center"
                style={{
                  left: '59.68%',
                  top: '48.98%',
                  width: '15.8%',
                  aspectRatio: '1 / 1',
                  transform: 'translate(-50%, -50%)',
                }}
              >
                {cp ? (
                  <img
                    src={cp.partnerAvatar || DEFAULT_AVATAR_DATA_URI}
                    alt={cp.partnerName}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center bg-pink-500/20 group-hover:bg-pink-500/35 transition">
                    <Plus className="w-5 h-5 text-pink-100 stroke-[2.8] drop-shadow" />
                  </div>
                )}
              </div>

              {/* CONTINUOUS DYNAMIC ANIMATED WINGED ROSE-GOLD COUPLE FRAME OVERLAY */}
              <AnimatedCpWingedFrameCanvas />

              {/* BOTTOM CRYSTAL NAMEPLATE CONTENT: Left Name • Center Ring • Right Name */}
              <div
                className="absolute z-30 flex items-center justify-between px-1.5 pointer-events-none"
                style={{
                  top: '67.49%',
                  height: '18.82%',
                  left: '14%',
                  right: '14%',
                }}
              >
                {/* Left: Profile User Name */}
                <div className="flex-1 min-w-0 pr-1 text-center">
                  <span className="block text-[11px] sm:text-xs font-black text-[#4a0428] truncate leading-tight drop-shadow-[0_1px_1px_rgba(255,255,255,0.9)]">
                    {profileUser?.name || cp?.name || 'User'}
                  </span>
                </div>

                {/* Center: Animated Glowing & Sparkling Couple Diamond Ring */}
                <div className="relative shrink-0 flex items-center justify-center px-1.5">
                  {/* Pulsing Rose-Gold Diamond Halo Behind Ring */}
                  <motion.div
                    aria-hidden="true"
                    animate={{
                      scale: [0.88, 1.22, 0.88],
                      opacity: [0.45, 0.9, 0.45],
                    }}
                    transition={{
                      duration: 2.4,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }}
                    className="absolute inset-0 rounded-full bg-gradient-to-tr from-pink-400/65 via-amber-200/75 to-fuchsia-400/65 blur-md pointer-events-none"
                  />

                  {/* Floating + Gently Tilting + Breathing Diamond Ring */}
                  <motion.div
                    animate={{
                      y: [0, -2.5, 0],
                      rotate: [-7, 7, -7],
                      scale: [1, 1.1, 1],
                    }}
                    transition={{
                      duration: 2.8,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }}
                    className="relative z-10 flex items-center justify-center"
                  >
                    {cleanCoupleRingUrl && !coupleRingImgFailed ? (
                      <img
                        src={cleanCoupleRingUrl}
                        alt="Couple Ring"
                        onError={() => setCoupleRingImgFailed(true)}
                        className="w-10 h-10 sm:w-12 sm:h-12 object-contain select-none drop-shadow-[0_3px_10px_rgba(219,39,119,0.75)]"
                      />
                    ) : (
                      <svg
                        viewBox="0 0 48 48"
                        className="w-9 h-9 sm:w-10 sm:h-10 select-none drop-shadow-[0_3px_8px_rgba(190,24,93,0.65)]"
                        aria-hidden="true"
                      >
                        <defs>
                          <linearGradient id="cpRingGold" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stopColor="#FEF08A" />
                            <stop offset="50%" stopColor="#F59E0B" />
                            <stop offset="100%" stopColor="#FB7185" />
                          </linearGradient>
                          <linearGradient id="cpGemPink" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stopColor="#FFF1F2" />
                            <stop offset="50%" stopColor="#F472B6" />
                            <stop offset="100%" stopColor="#BE185D" />
                          </linearGradient>
                        </defs>
                        <circle
                          cx="24"
                          cy="28"
                          r="13"
                          fill="none"
                          stroke="url(#cpRingGold)"
                          strokeWidth="4.2"
                        />
                        <polygon
                          points="24,5 32,12 24,20 16,12"
                          fill="url(#cpGemPink)"
                          stroke="#FFF1F2"
                          strokeWidth="1.4"
                        />
                        <polygon
                          points="24,7.5 28.5,12 24,16.5 19.5,12"
                          fill="#FFFFFF"
                          fillOpacity="0.45"
                        />
                      </svg>
                    )}

                    {/* Top-Right Twinkling Diamond Sparkle Glint */}
                    <motion.svg
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                      animate={{
                        scale: [0.35, 1.25, 0.35],
                        opacity: [0.15, 1, 0.15],
                        rotate: [0, 45, 90],
                      }}
                      transition={{
                        duration: 1.7,
                        repeat: Infinity,
                        ease: 'easeInOut',
                      }}
                      className="absolute -top-1 right-0 w-3.5 h-3.5 text-white drop-shadow-[0_0_5px_rgba(255,255,255,0.95)] pointer-events-none"
                    >
                      <path
                        fill="currentColor"
                        d="M12 1L14.6 9.4L23 12L14.6 14.6L12 23L9.4 14.6L1 12L9.4 9.4L12 1Z"
                      />
                    </motion.svg>

                    {/* Top-Left Secondary Warm Gold Sparkle Glint */}
                    <motion.svg
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                      animate={{
                        scale: [0.25, 1.05, 0.25],
                        opacity: [0.1, 0.95, 0.1],
                        rotate: [0, -45, -90],
                      }}
                      transition={{
                        duration: 2.1,
                        delay: 0.75,
                        repeat: Infinity,
                        ease: 'easeInOut',
                      }}
                      className="absolute top-0.5 -left-0.5 w-2.5 h-2.5 text-amber-100 drop-shadow-[0_0_4px_rgba(254,240,138,0.95)] pointer-events-none"
                    >
                      <path
                        fill="currentColor"
                        d="M12 1L14.6 9.4L23 12L14.6 14.6L12 23L9.4 14.6L1 12L9.4 9.4L12 1Z"
                      />
                    </motion.svg>
                  </motion.div>
                </div>

                {/* Right: CP Partner Name or + Add CP */}
                <div className="flex-1 min-w-0 pl-1 text-center">
                  <span className="block text-[11px] sm:text-xs font-black text-[#4a0428] truncate leading-tight drop-shadow-[0_1px_1px_rgba(255,255,255,0.9)]">
                    {cp ? cp.partnerName : '+ Add CP'}
                  </span>
                </div>
              </div>
            </motion.div>

            {/* Footer Info & Action Buttons Underneath the Winged Frame */}
            {cp ? (
              <div
                onClick={() => setSelectedItem(cp)}
                className="rounded-2xl bg-white border border-rose-200 p-2.5 space-y-2 shadow-[0_4px_20px_rgba(15,23,42,0.06)] cursor-pointer hover:border-rose-300 transition"
              >
                <div className="flex items-center justify-between px-1">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 font-black text-[10px] border border-amber-200">
                    <span>👑</span>
                    <span>
                      CP LV.{computeCpLevelProgress(cp.totalCp ?? cp.intimacy).cpLevel} •{' '}
                      {cp.title || 'Couple'}
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-600 font-black text-[10px] border border-rose-200 tabular-nums">
                    <span>💖</span>
                    <span>{formatIntimacy(cp.totalCp ?? cp.intimacy)} CP</span>
                  </span>
                </div>

                {isOwnProfile && (
                  <div className="flex items-center justify-between gap-1.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsCpProfileOpen(true);
                      }}
                      className="flex-1 py-1.5 px-2 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white text-[11px] font-black shadow-xs flex items-center justify-center gap-1 hover:brightness-105 active:scale-95 cursor-pointer"
                    >
                      <Heart className="w-3 h-3 fill-white" />
                      <span>CP Space</span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsCpStoreOpen(true);
                      }}
                      className="flex-1 py-1.5 px-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-black flex items-center justify-center gap-1 active:scale-95 cursor-pointer"
                    >
                      <span>🛍️ Store</span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        triggerCpEffect();
                      }}
                      className="flex-1 py-1.5 px-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-black flex items-center justify-center gap-1 active:scale-95 cursor-pointer"
                    >
                      <span>✨ Effect</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleOpenAddCategory('cp')}
                  className="text-[11px] font-bold text-[#64748B] hover:text-[#6366F1] transition cursor-pointer"
                >
                  Tap frame to form a Couple (CP) • Select a real Chatzo user
                </button>
                {isOwnProfile && (
                  <button
                    type="button"
                    onClick={() => setGiftCardModal(getRelationshipCardByType('cp'))}
                    className="px-3.5 py-1.5 rounded-full bg-gradient-to-r from-rose-500 via-pink-500 to-amber-500 text-white text-[11px] font-black shadow-sm flex items-center gap-1.5 hover:brightness-105 active:scale-95 transition cursor-pointer"
                  >
                    <Gift className="w-3.5 h-3.5" />
                    <span>Send Royal CP Card (+45K CP)</span>
                  </button>
                )}
              </div>
            )}
          </motion.div>
        </div>

        {/* ━━━━━━━━━━━━━━━━━━━━ 2. BESTU / BEST FRIEND SECTION (Max 1) ━━━━━━━━━━━━━━━━━━━━ */}
        <div className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center space-x-2">
              <span className="text-sm font-extrabold text-[#0F172A] tracking-wide">
                Bestu - 1
              </span>
              <span className="text-[10px] font-black bg-indigo-50 text-[#6366F1] px-2 py-0.5 rounded-full border border-indigo-200">
                {bestu.length}/{RELATIONSHIP_LIMITS.bestu}
              </span>
            </div>
            {bestu.length < RELATIONSHIP_LIMITS.bestu ? (
              <button
                onClick={() => handleOpenAddCategory('bestu')}
                className="text-xs font-bold text-[#6366F1] hover:text-indigo-700 transition flex items-center space-x-1 cursor-pointer"
              >
                <span>+ Add Bestu</span>
              </button>
            ) : (
              <span className="text-[11px] font-bold text-emerald-600">Full (1/1)</span>
            )}
          </div>

          {(() => {
            const activeBestu = bestu[0] || null;
            return (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-2.5"
              >
                {/* ROYAL GOLD & AMETHYST BEST FRIENDS DUAL FRAME (Exact 16:9 Alignment) */}
                <motion.div
                  whileHover={{ y: -2, transition: { duration: 0.15 } }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => (activeBestu ? setSelectedItem(activeBestu) : handleOpenAddCategory('bestu'))}
                  className="relative w-[92%] max-w-[345px] mx-auto aspect-[16/9] cursor-pointer select-none group"
                >
                  {/* Soft Gold & Violet Ambient Aura Behind Frame */}
                  <div className="absolute inset-x-6 inset-y-3 rounded-full bg-gradient-to-r from-amber-400/20 via-purple-400/20 to-amber-400/20 blur-xl pointer-events-none" />

                  {/* LEFT CIRCULAR DP (Profile User) */}
                  <div
                    className="absolute z-10 rounded-full overflow-hidden bg-[#1b102d] shadow-inner"
                    style={{
                      left: '24.92%',
                      top: '48.47%',
                      width: '21.8%',
                      aspectRatio: '1 / 1',
                      transform: 'translate(-50%, -50%)',
                    }}
                  >
                    <img
                      src={profileUser?.avatar || activeBestu?.avatar || DEFAULT_AVATAR_DATA_URI}
                      alt={profileUser?.name || 'User'}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  </div>

                  {/* RIGHT CIRCULAR DP (Bestu Friend when active, or + Add Bestu when 0/1) */}
                  <div
                    className="absolute z-10 rounded-full overflow-hidden bg-gradient-to-br from-[#23123d] via-[#341857] to-[#160a29] shadow-inner flex items-center justify-center"
                    style={{
                      left: '75.00%',
                      top: '48.47%',
                      width: '21.8%',
                      aspectRatio: '1 / 1',
                      transform: 'translate(-50%, -50%)',
                    }}
                  >
                    {activeBestu ? (
                      <img
                        src={activeBestu.avatar || DEFAULT_AVATAR_DATA_URI}
                        alt={activeBestu.name}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-purple-500/15 group-hover:bg-purple-500/30 transition">
                        <Plus className="w-4 h-4 text-amber-200 stroke-[2.8] drop-shadow" />
                        <span className="text-[7.5px] font-black text-amber-100/90 mt-0.5">
                          Invite
                        </span>
                      </div>
                    )}
                  </div>

                  {/* TRANSPARENT GOLD & AMETHYST BEST FRIENDS FRAME OVERLAY */}
                  <BestuDualFrameCanvas />

                  {/* LEFT AMETHYST NAMEPLATE TEXT (Profile User Name) */}
                  <div
                    className="absolute z-30 flex items-center justify-center px-1.5 pointer-events-none"
                    style={{
                      left: '12.80%',
                      width: '24.40%',
                      top: '72.40%',
                      height: '8.20%',
                    }}
                  >
                    <span className="block text-[8px] sm:text-[9px] font-black text-[#fff8dc] truncate text-center leading-none tracking-wide drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                      {profileUser?.name || 'User'}
                    </span>
                  </div>

                  {/* RIGHT AMETHYST NAMEPLATE TEXT (Bestu Friend Name or + Add Bestu) */}
                  <div
                    className="absolute z-30 flex items-center justify-center px-1.5 pointer-events-none"
                    style={{
                      left: '62.80%',
                      width: '24.40%',
                      top: '72.40%',
                      height: '8.20%',
                    }}
                  >
                    <span className="block text-[8px] sm:text-[9px] font-black text-[#fff8dc] truncate text-center leading-none tracking-wide drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                      {activeBestu ? activeBestu.name : '+ Add Bestu'}
                    </span>
                  </div>
                </motion.div>

                {/* Footer Info Under Bestu Frame */}
                {activeBestu ? (
                  <div
                    onClick={() => setSelectedItem(activeBestu)}
                    className="flex items-center justify-between px-3 py-2 rounded-2xl bg-white border border-amber-200 shadow-xs cursor-pointer hover:border-amber-300 transition"
                  >
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 font-black text-[10px] border border-amber-200">
                      <span>✨</span>
                      <span>
                        CP LV.{computeCpLevelProgress(activeBestu.totalCp ?? activeBestu.intimacy).cpLevel} • Bestu
                      </span>
                    </span>
                    <span className="text-[10px] font-bold text-[#64748B]">
                      Tap for Tasks &amp; Levels
                    </span>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-600 font-black text-[10px] border border-rose-200 tabular-nums">
                      <span>💖</span>
                      <span>{formatIntimacy(activeBestu.totalCp ?? activeBestu.intimacy)} CP</span>
                    </span>
                  </div>
                ) : (
                  <div className="text-center">
                    <button
                      type="button"
                      onClick={() => handleOpenAddCategory('bestu')}
                      className="text-[11px] font-bold text-[#64748B] hover:text-[#6366F1] transition cursor-pointer"
                    >
                      Tap frame to add your Bestu • Real Chatzo user only
                    </button>
                  </div>
                )}
              </motion.div>
            );
          })()}
        </div>

        {/* ━━━━━━━━━━━━━━━━━━━━ 3. HOMIE SECTION (Max 10) ━━━━━━━━━━━━━━━━━━━━ */}
        <div className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center space-x-2">
              <span className="text-sm font-extrabold text-[#0F172A] tracking-wide">
                Homie - 10
              </span>
              <span className="text-[10px] font-black bg-indigo-50 text-[#6366F1] px-2 py-0.5 rounded-full border border-indigo-200">
                {homies.length}/{RELATIONSHIP_LIMITS.homie}
              </span>
            </div>
            {homies.length < RELATIONSHIP_LIMITS.homie ? (
              <button
                onClick={() => handleOpenAddCategory('homie')}
                className="text-xs font-bold text-[#6366F1] hover:text-indigo-700 transition flex items-center space-x-1 cursor-pointer"
              >
                <span>+ Add Homie</span>
              </button>
            ) : (
              <span className="text-[11px] font-bold text-emerald-600">Full (10/10)</span>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {homies.map((item, idx) => renderRelationshipCard(item, idx))}
            {renderAddSlotCard('homie', homies.length, RELATIONSHIP_LIMITS.homie)}
          </div>
        </div>

        {/* ━━━━━━━━━━━━━━━━━━━━ 4. BROTHER SECTION (Max 5) ━━━━━━━━━━━━━━━━━━━━ */}
        <div className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center space-x-2">
              <span className="text-sm font-extrabold text-[#0F172A] tracking-wide">
                Brother - 5
              </span>
              <span className="text-[10px] font-black bg-indigo-50 text-[#6366F1] px-2 py-0.5 rounded-full border border-indigo-200">
                {brothers.length}/{RELATIONSHIP_LIMITS.brother}
              </span>
            </div>
            {brothers.length < RELATIONSHIP_LIMITS.brother ? (
              <button
                onClick={() => handleOpenAddCategory('brother')}
                className="text-xs font-bold text-[#6366F1] hover:text-indigo-700 transition flex items-center space-x-1 cursor-pointer"
              >
                <span>+ Add Brother</span>
              </button>
            ) : (
              <span className="text-[11px] font-bold text-emerald-600">Full (5/5)</span>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {brothers.map((item, idx) => renderRelationshipCard(item, idx))}
            {renderAddSlotCard('brother', brothers.length, RELATIONSHIP_LIMITS.brother)}
          </div>
        </div>

        {/* ━━━━━━━━━━━━━━━━━━━━ 5. SISTER SECTION (Max 5) ━━━━━━━━━━━━━━━━━━━━ */}
        <div className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center space-x-2">
              <span className="text-sm font-extrabold text-[#0F172A] tracking-wide">
                Sister - 5
              </span>
              <span className="text-[10px] font-black bg-indigo-50 text-[#6366F1] px-2 py-0.5 rounded-full border border-indigo-200">
                {sisters.length}/{RELATIONSHIP_LIMITS.sister}
              </span>
            </div>
            {sisters.length < RELATIONSHIP_LIMITS.sister ? (
              <button
                onClick={() => handleOpenAddCategory('sister')}
                className="text-xs font-bold text-[#6366F1] hover:text-indigo-700 transition flex items-center space-x-1 cursor-pointer"
              >
                <span>+ Add Sister</span>
              </button>
            ) : (
              <span className="text-[11px] font-bold text-emerald-600">Full (5/5)</span>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {sisters.map((item, idx) => renderRelationshipCard(item, idx))}
            {renderAddSlotCard('sister', sisters.length, RELATIONSHIP_LIMITS.sister)}
          </div>
        </div>
      </div>

      {/* ━━━━━━━━━━━━━━━━━━━━ MODAL: RULES & LIMITS ━━━━━━━━━━━━━━━━━━━━ */}
      {showRulesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white border border-[#E2E8F0] rounded-3xl p-5 max-w-sm w-full shadow-2xl text-[#0F172A]">
            <div className="flex items-center justify-between mb-4 border-b border-[#E2E8F0] pb-3">
              <div className="flex items-center space-x-2">
                <span className="text-lg">📜</span>
                <h3 className="text-base font-bold text-[#0F172A]">Relationship Limits &amp; Rules</h3>
              </div>
              <button
                onClick={() => setShowRulesModal(false)}
                className="p-1.5 rounded-full bg-[#F1F5F9] hover:bg-slate-200 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <span className="text-base">💍</span>
                  <div>
                    <span className="font-bold text-[#0F172A]">CP / Couple</span>
                    <p className="text-[10px] text-[#64748B]">Featured at the top</p>
                  </div>
                </div>
                <span className="font-black text-amber-700 px-2 py-0.5 rounded bg-amber-50 border border-amber-200">
                  1 Max (Strict)
                </span>
              </div>

              <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <span className="text-base">🤝</span>
                  <div>
                    <span className="font-bold text-[#0F172A]">Homie</span>
                    <p className="text-[10px] text-[#64748B]">Close party circle</p>
                  </div>
                </div>
                <span className="font-black text-amber-700 px-2 py-0.5 rounded bg-amber-50 border border-amber-200">
                  10 Max
                </span>
              </div>

              <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <span className="text-base">🛡️</span>
                  <div>
                    <span className="font-bold text-[#0F172A]">Brother</span>
                    <p className="text-[10px] text-[#64748B]">Brotherhood bond</p>
                  </div>
                </div>
                <span className="font-black text-amber-700 px-2 py-0.5 rounded bg-amber-50 border border-amber-200">
                  5 Max
                </span>
              </div>

              <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <span className="text-base">🌸</span>
                  <div>
                    <span className="font-bold text-[#0F172A]">Sister</span>
                    <p className="text-[10px] text-[#64748B]">Sisterhood bond</p>
                  </div>
                </div>
                <span className="font-black text-amber-700 px-2 py-0.5 rounded bg-amber-50 border border-amber-200">
                  5 Max
                </span>
              </div>

              <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <span className="text-base">⭐</span>
                  <div>
                    <span className="font-bold text-[#0F172A]">Bestu</span>
                    <p className="text-[10px] text-[#64748B]">Best friend forever</p>
                  </div>
                </div>
                <span className="font-black text-amber-700 px-2 py-0.5 rounded bg-amber-50 border border-amber-200">
                  1 Max
                </span>
              </div>
            </div>

            <div className="mt-4 p-3 rounded-2xl bg-amber-50 border border-amber-200 text-[11px] text-amber-800">
              <p className="font-bold">Total Max Relationships: 22</p>
              <p className="text-[10px] text-amber-700 mt-0.5">
                Categories are maintained independently. Only real Chatzo users can be added.
              </p>
            </div>

            <button
              onClick={() => setShowRulesModal(false)}
              className="mt-4 w-full py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-bold text-xs shadow-md active:scale-95 transition cursor-pointer"
            >
              Understood
            </button>
          </div>
        </div>
      )}

      {/* ━━━━━━━━━━━━━━━━━━━━ MODAL: ADD REAL USER TO RELATIONSHIP ━━━━━━━━━━━━━━━━━━━━ */}
      {addCategory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white border border-[#E2E8F0] rounded-3xl p-5 max-w-sm w-full shadow-2xl text-[#0F172A]">
            <div className="flex items-center justify-between mb-3 border-b border-[#E2E8F0] pb-3">
              <div>
                <h3 className="text-base font-bold text-[#0F172A]">
                  Add to {addCategory.toUpperCase()}
                </h3>
                <p className="text-[11px] text-[#64748B]">
                  Limit: {RELATIONSHIP_LIMITS[addCategory]} Maximum • Real Users Only
                </p>
              </div>
              <button
                onClick={() => {
                  setAddCategory(null);
                  setCandidateSearch('');
                }}
                className="p-1.5 rounded-full bg-[#F1F5F9] hover:bg-slate-200 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Send Official Relationship Card Gift CTA */}
            {(() => {
              const cardDef = getRelationshipCardByType(addCategory);
              return (
                <button
                  type="button"
                  onClick={() => {
                    setAddCategory(null);
                    setCandidateSearch('');
                    setGiftCardModal(cardDef);
                  }}
                  className={`w-full mb-3 p-2.5 rounded-2xl bg-gradient-to-r ${cardDef.gradient} text-white flex items-center justify-between shadow-sm active:scale-95 transition cursor-pointer`}
                >
                  <div className="flex items-center space-x-2 text-left">
                    <span className="text-lg">{cardDef.icon}</span>
                    <div>
                      <div className="text-xs font-black">
                        Send {cardDef.label} Card (+{cardDef.cpPoints.toLocaleString()} CP)
                      </div>
                      <div className="text-[9.5px] text-white/90">
                        Official Store Gift • Global Celebration on Accept
                      </div>
                    </div>
                  </div>
                  <Gift className="w-4 h-4 shrink-0" />
                </button>
              );
            })()}

            {/* Search by Real Name or Chatzo ID */}
            <div className="relative mb-3">
              <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={candidateSearch}
                onChange={(e) => setCandidateSearch(e.target.value)}
                placeholder="Search by Name or Chatzo ID..."
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#F1F5F9] border border-[#E2E8F0] text-xs text-[#0F172A] placeholder-[#64748B] focus:outline-none focus:border-[#6366F1]"
              />
            </div>

            {/* Real Firestore Candidates List */}
            <div className="space-y-2 max-h-64 overflow-y-auto no-scrollbar pr-0.5">
              {isLoadingCandidates ? (
                <div className="py-8 text-center text-xs text-[#64748B]">
                  Searching real Chatzo users...
                </div>
              ) : selectableCandidates.length === 0 ? (
                <div className="py-8 text-center rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] px-3">
                  <Users className="w-6 h-6 text-[#64748B] mx-auto mb-1.5" />
                  <p className="text-xs font-bold text-[#0F172A]">Koi user nahi mila</p>
                  <p className="text-[10px] text-[#64748B] mt-0.5">
                    Real Chatzo user ka Name ya 8-digit ID search karein.
                  </p>
                </div>
              ) : (
                selectableCandidates.map((cand) => (
                  <div
                    key={cand.id}
                    className="p-2.5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center space-x-2.5 min-w-0">
                      <img
                        src={cand.avatar}
                        alt={cand.name}
                        className="w-10 h-10 rounded-full object-cover border border-indigo-200 shrink-0"
                        referrerPolicy="no-referrer"
                      />
                      <div className="min-w-0">
                        <span className="text-xs font-bold text-[#0F172A] block truncate">
                          {cand.name}
                        </span>
                        <span className="text-[10px] text-[#64748B] block truncate tabular-nums">
                          ID: {cand.uniqueId}
                        </span>
                      </div>
                    </div>

                    <button
                      onClick={() => handleAddCandidate(cand)}
                      className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-bold text-xs active:scale-95 transition shadow-xs shrink-0 cursor-pointer"
                    >
                      Select
                    </button>
                  </div>
                ))
              )}
            </div>

            <button
              onClick={() => {
                setAddCategory(null);
                setCandidateSearch('');
              }}
              className="mt-4 w-full py-2 rounded-xl bg-[#F1F5F9] hover:bg-slate-200 text-[#1E293B] text-xs font-bold transition cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* ━━━━━━━━━━━━━━━━━━━━ MODAL: RELATIONSHIP DETAIL (CP LEVELS, DAILY INTIMACY, TASKS & SOUVENIRS) ━━━━━━━━━━━━━━━━━━━━ */}
      <RelationshipDetailModal
        item={selectedItem}
        profileUser={profileUser}
        isOwnProfile={isOwnProfile}
        onClose={() => setSelectedItem(null)}
        onBondUpdated={handleBondUpdated}
        onOpenSendCardGift={(item) => {
          setSelectedItem(null);
          setGiftCardModal(getRelationshipCardByType(item.category));
        }}
        onVisitProfile={(item) => {
          const targetUid = item.partnerId!;
          setSelectedItem(null);
          openUserProfile({
            id: targetUid,
            uniqueId: item.uniqueId || targetUid.slice(0, 8),
            name: item.partnerName || item.name,
            username: (item.partnerName || item.name).toLowerCase().replace(/\s+/g, '_'),
            avatar: item.partnerAvatar || item.avatar || DEFAULT_AVATAR_DATA_URI,
            vipTier: 'none',
            level: item.level || 1,
            coins: 0,
            diamonds: 0,
            earningsBalance: 0,
            followersCount: 0,
            followingCount: 0,
            friendsCount: 0,
            charisma: 0,
            contribution: 0,
            bio: '',
            gender: 'other',
            state: 'All India',
            badges: [],
          });
        }}
        onOpenChat={(item) => {
          const targetUid = item.partnerId;
          setSelectedItem(null);
          if (targetUid) {
            const targetUser: User = {
              id: targetUid,
              uniqueId: item.uniqueId || targetUid.slice(0, 8),
              name: item.partnerName || item.name,
              username: (item.partnerName || item.name).toLowerCase().replace(/\s+/g, '_'),
              avatar: item.partnerAvatar || item.avatar || DEFAULT_AVATAR_DATA_URI,
              vipTier: 'none',
              level: 1,
              coins: 0,
              diamonds: 0,
              earningsBalance: 0,
              followersCount: 0,
              followingCount: 0,
              friendsCount: 0,
              charisma: 0,
              contribution: 0,
              bio: '',
              gender: 'other',
              state: 'All India',
              badges: [],
            };
            openConversation({
              id: [user.id, targetUid].sort().join('_'),
              participant: targetUser,
              lastMessage: 'Tap to say hello! 👋',
              lastMessageTime: 'Just now',
              unreadCount: 0,
              isFriend: true,
              messages: [],
            });
          } else {
            setCurrentScreen('inbox');
          }
        }}
        onDissolve={handleRemoveRelationship}
        showToast={showToast}
      />

      {/* ━━━━━━━━━━━━━━━━━━━━ MODAL: SEND RELATIONSHIP CARD GIFT ━━━━━━━━━━━━━━━━━━━━ */}
      <SendRelationshipCardModal
        card={giftCardModal}
        onClose={() => setGiftCardModal(null)}
      />

      {/* ━━━━━━━━━━━━━━━━━━━━ MODAL: REQUEST HISTORY (REAL REQUESTS ONLY) ━━━━━━━━━━━━━━━━━━━━ */}
      {showHistoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white border border-[#E2E8F0] rounded-3xl p-5 max-w-sm w-full shadow-2xl text-[#0F172A]">
            <div className="flex items-center justify-between mb-4 border-b border-[#E2E8F0] pb-3">
              <div className="flex items-center space-x-2">
                <History className="w-4 h-4 text-[#6366F1]" />
                <h3 className="text-base font-bold text-[#0F172A]">Relationship Card Requests</h3>
              </div>
              <button
                onClick={() => setShowHistoryModal(false)}
                className="p-1.5 rounded-full bg-[#F1F5F9] hover:bg-slate-200 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 max-h-64 overflow-y-auto no-scrollbar pr-0.5">
              {requests.length === 0 ? (
                <div className="py-8 text-center rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] px-4">
                  <History className="w-7 h-7 text-[#64748B] mx-auto mb-1.5" />
                  <p className="text-xs font-bold text-[#0F172A]">
                    No pending relationship card requests
                  </p>
                  <p className="text-[10px] text-[#64748B] mt-1">
                    When someone sends you a Couple, Bestu, Homie, Brother, or Sister Card from the Store, you can Accept or Decline it here.
                  </p>
                </div>
              ) : (
                requests.map((req) => {
                  const relCat = (req.relationshipType || req.category || 'homie') as RelationshipCategory;
                  const cardDef = getRelationshipCardByType(relCat);
                  const cpVal = Number(req.cpPoints || cardDef.cpPoints);
                  const isBusy = processingRequestId === req.id;
                  return (
                    <div key={req.id} className="p-3 rounded-2xl bg-[#F8FAFC] border border-amber-200">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2.5 min-w-0">
                          <img
                            src={req.senderAvatar || DEFAULT_AVATAR_DATA_URI}
                            alt={req.senderName}
                            className="w-9 h-9 rounded-full object-cover shrink-0 border border-amber-300"
                            referrerPolicy="no-referrer"
                          />
                          <div className="min-w-0">
                            <span className="text-xs font-bold text-[#0F172A] block truncate">
                              {req.senderName}
                            </span>
                            <span className="text-[10px] text-rose-600 font-bold">
                              {cardDef.icon} {cardDef.label} • +{cpVal.toLocaleString()} CP
                            </span>
                          </div>
                        </div>
                        <span className="text-[10px] text-[#64748B] shrink-0 ml-2">
                          {req.requestedAt}
                        </span>
                      </div>
                      <div className="flex items-center space-x-2 mt-2 pt-2 border-t border-[#E2E8F0]">
                        <button
                          type="button"
                          disabled={Boolean(processingRequestId)}
                          onClick={() => handleRespondToRequest(req, true)}
                          className="flex-1 py-1.5 rounded-lg bg-[#10B981] hover:bg-emerald-600 text-white font-bold text-[11px] transition flex items-center justify-center cursor-pointer disabled:opacity-55"
                        >
                          {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Accept'}
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(processingRequestId)}
                          onClick={() => handleRespondToRequest(req, false)}
                          className="flex-1 py-1.5 rounded-lg bg-[#F1F5F9] hover:bg-slate-200 text-[#64748B] font-bold text-[11px] transition cursor-pointer disabled:opacity-55"
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <button
              onClick={() => setShowHistoryModal(false)}
              className="mt-4 w-full py-2 rounded-xl bg-[#F1F5F9] hover:bg-slate-200 text-[#1E293B] text-xs font-bold transition cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* ━━━━━━━━━━━━━━━━━━━━ MODAL: RANKINGS (REAL COUPLES ONLY) ━━━━━━━━━━━━━━━━━━━━ */}
      {showRankingsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white border border-amber-300 rounded-3xl p-5 max-w-sm w-full shadow-2xl text-[#0F172A]">
            <div className="flex items-center justify-between mb-4 border-b border-[#E2E8F0] pb-3">
              <div className="flex items-center space-x-2">
                <Trophy className="w-5 h-5 text-[#F59E0B]" />
                <h3 className="text-base font-bold text-[#0F172A]">Relationship Leaderboard</h3>
              </div>
              <button
                onClick={() => setShowRankingsModal(false)}
                className="p-1.5 rounded-full bg-[#F1F5F9] hover:bg-slate-200 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 max-h-72 overflow-y-auto no-scrollbar pr-0.5">
              {isLoadingRankings ? (
                <div className="py-8 text-center text-xs text-[#64748B]">
                  Loading live couple rankings...
                </div>
              ) : realRankings.length === 0 ? (
                <div className="py-8 text-center rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] px-4">
                  <Trophy className="w-7 h-7 text-[#F59E0B] mx-auto mb-1.5" />
                  <p className="text-xs font-bold text-[#0F172A]">
                    Abhi koi real couple ranking nahi hai
                  </p>
                  <p className="text-[10px] text-[#64748B] mt-1">
                    Real Chatzo users jab CP banayenge aur gifts bhejenge, unka ranking yahan live show hoga.
                  </p>
                </div>
              ) : (
                realRankings.map((pair, idx) => (
                  <div
                    key={pair.id}
                    className={`p-3 rounded-2xl flex items-center justify-between gap-2 ${
                      idx === 0
                        ? 'bg-amber-50 border border-amber-300'
                        : 'bg-[#F8FAFC] border border-[#E2E8F0]'
                    }`}
                  >
                    <div className="flex items-center space-x-2.5 min-w-0">
                      <span
                        className={`text-sm font-black shrink-0 ${
                          idx === 0
                            ? 'text-amber-600'
                            : idx === 1
                            ? 'text-slate-600'
                            : idx === 2
                            ? 'text-amber-700'
                            : 'text-[#64748B]'
                        }`}
                      >
                        {idx === 0 ? '🥇 1' : idx === 1 ? '🥈 2' : idx === 2 ? '🥉 3' : `#${idx + 1}`}
                      </span>
                      <div className="flex -space-x-2 shrink-0">
                        <img
                          src={
                            pair.avatar1 ||
                            DEFAULT_AVATAR_DATA_URI
                          }
                          className="w-8 h-8 rounded-full border-2 border-amber-300 object-cover"
                          alt={pair.name1}
                          referrerPolicy="no-referrer"
                        />
                        <img
                          src={
                            pair.avatar2 ||
                            DEFAULT_AVATAR_DATA_URI
                          }
                          className="w-8 h-8 rounded-full border-2 border-rose-400 object-cover"
                          alt={pair.name2}
                          referrerPolicy="no-referrer"
                        />
                      </div>
                      <div className="min-w-0">
                        <span className="text-xs font-bold text-[#0F172A] block truncate">
                          {pair.name1} &amp; {pair.name2}
                        </span>
                        <span className="text-[10px] text-amber-700 block truncate">
                          {pair.title}
                        </span>
                      </div>
                    </div>
                    <span className="text-xs font-black text-rose-600 shrink-0 tabular-nums">
                      💖 {formatIntimacy(pair.intimacy)}
                    </span>
                  </div>
                ))
              )}
            </div>

            <button
              onClick={() => setShowRankingsModal(false)}
              className="mt-4 w-full py-2 rounded-xl bg-[#F1F5F9] hover:bg-slate-200 text-[#1E293B] text-xs font-bold transition cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Enhanced CP Space Profile, Store & Animation */}
      <CpProfileModal />
      <CpStoreModal />
      <CpChatroomAnimation />
    </div>
  );
};

function qTextDelay(val: string): number {
  return val.trim().length > 0 ? 220 : 0;
}
