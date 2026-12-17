import {
  collection,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  getDoc,
  query,
  where,
  orderBy,
  serverTimestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { ChatzoOfficialContent, OfficialContentType, OfficialContentStatus } from '../types';
import { makePosterSvgDataUri } from '../utils/freshPlaceholders';

export const OFFICIAL_CONTENT_COLLECTION = 'chatzo_official_content';

// Initial Official Content catalog for offline fallback & first-time bootstrapping
export const INITIAL_OFFICIAL_CONTENT: ChatzoOfficialContent[] = [
  {
    id: 'ai-gift-dragon-fire',
    type: 'gift',
    name: 'Dragon Fire',
    description: 'Cinematic mythical fire dragon breathing realistic swirling flames, sparks, and golden embers',
    category: 'Cinematic Gift',
    coinPrice: 50000,
    vipRequirement: 'VIP 5+',
    referenceImageUrl: makePosterSvgDataUri('Dragon Fire', '#EF4444', '#F59E0B', '#FDE68A'),
    videoUrl: 'https://assets.mixkit.co/videos/preview/mixkit-fire-flames-in-the-dark-42861-large.mp4',
    thumbnailUrl: makePosterSvgDataUri('Dragon Fire', '#EF4444', '#F59E0B', '#FDE68A'),
    prompt: 'Animate the uploaded dragon while preserving the exact original design, colors, face, scales, horns and composition. Make the dragon breathe powerful realistic fire with glowing flames, sparks, smoke and cinematic lighting. Keep the character consistent and create a premium mobile-game gift animation.',
    duration: 5,
    status: 'published',
    isPublished: true,
    createdBy: 'Chatzo Official Admin',
    createdAt: '2026-09-20T10:00:00Z',
    updatedAt: '2026-09-27T12:00:00Z',
    version: 1,
    sortOrder: 1,
    generationProgress: 100,
    aiProvider: 'Higgsfield AI Studio',
  },
  {
    id: 'ai-frame-royal-crown',
    type: 'frame',
    name: 'Royal Crown Frame',
    description: 'Golden imperial crown with ruby gemstones, glittering starlight sparkles, and soft velvet glow',
    category: 'Luxury Frame',
    coinPrice: 35000,
    vipRequirement: 'SVIP 1+',
    referenceImageUrl: makePosterSvgDataUri('Royal Crown Frame', '#F59E0B', '#8B5CF6', '#FEF3C7'),
    videoUrl: '',
    thumbnailUrl: makePosterSvgDataUri('Royal Crown Frame', '#F59E0B', '#8B5CF6', '#FEF3C7'),
    prompt: 'Animate the royal crown with rotating golden halo rays, shimmering ruby glints, floating stardust particles, and a breathing golden inner rim that keeps the profile photo aperture 100% stable.',
    duration: 5,
    status: 'published',
    isPublished: true,
    createdBy: 'Chatzo Official Admin',
    createdAt: '2026-09-22T14:30:00Z',
    updatedAt: '2026-09-27T12:00:00Z',
    version: 1,
    sortOrder: 2,
    generationProgress: 100,
    aiProvider: 'Kling AI Studio',
  },
  {
    id: 'ai-entry-dragon-monarch',
    type: 'entry',
    name: 'Royal Dragon Entry',
    description: 'Dragon swoops onto stage with golden smoke, fireworks burst, and royal red carpet reveal',
    category: 'Cinematic Entry',
    coinPrice: 75000,
    vipRequirement: 'SVIP 2+',
    referenceImageUrl: makePosterSvgDataUri('Royal Dragon Entry', '#6366F1', '#EC4899', '#FDE68A'),
    videoUrl: 'https://assets.mixkit.co/videos/preview/mixkit-golden-particles-in-the-dark-41551-large.mp4',
    thumbnailUrl: makePosterSvgDataUri('Royal Dragon Entry', '#6366F1', '#EC4899', '#FDE68A'),
    prompt: 'Royal Dragon appears with fire and smoke effects, golden particles shower, cinematic camera sweep, and user avatar/name banner appearing in majestic 3D typography.',
    duration: 6,
    status: 'published',
    isPublished: true,
    createdBy: 'Chatzo Official Admin',
    createdAt: '2026-09-24T18:00:00Z',
    updatedAt: '2026-09-27T12:00:00Z',
    version: 1,
    sortOrder: 3,
    generationProgress: 100,
    aiProvider: 'Higgsfield AI Studio',
  },
  {
    id: 'ai-vip-phoenix-halo',
    type: 'vip_effect',
    name: 'Phoenix Celestial Aura',
    description: 'Golden phoenix wings unfurling behind user avatar with rotating sunburst crest',
    category: 'VIP/SVIP Effect',
    coinPrice: 40000,
    vipRequirement: 'VIP 4+',
    referenceImageUrl: makePosterSvgDataUri('Phoenix Halo', '#F97316', '#EC4899', '#FEF3C7'),
    videoUrl: '',
    thumbnailUrl: makePosterSvgDataUri('Phoenix Halo', '#F97316', '#EC4899', '#FEF3C7'),
    prompt: 'Phoenix wings unfurling in radiant golden light, feathers glowing with ember particles, expanding outwards behind profile photo.',
    duration: 5,
    status: 'draft',
    isPublished: false,
    createdBy: 'Chatzo Official Admin',
    createdAt: '2026-09-26T09:15:00Z',
    updatedAt: '2026-09-27T08:00:00Z',
    version: 1,
    sortOrder: 4,
    generationProgress: 0,
    aiProvider: 'Kling AI Studio',
  },
  {
    id: 'ai-event-tournament-glory',
    type: 'event_animation',
    name: 'Tournament Champion War Trophy',
    description: 'Massive golden tournament trophy descending with laser spotlights and confetti explosion',
    category: 'Event Animation',
    coinPrice: 100000,
    vipRequirement: 'Tournament MVP',
    referenceImageUrl: makePosterSvgDataUri('Tournament Trophy', '#3B82F6', '#06B6D4', '#FDE68A'),
    videoUrl: '',
    thumbnailUrl: makePosterSvgDataUri('Tournament Trophy', '#3B82F6', '#06B6D4', '#FDE68A'),
    prompt: 'Tournament championship trophy shining in golden spotlight, beams of cyan and gold light scanning the stadium, confetti bursting.',
    duration: 7,
    status: 'generated',
    isPublished: false,
    createdBy: 'Chatzo Official Admin',
    createdAt: '2026-09-27T02:00:00Z',
    updatedAt: '2026-09-27T04:00:00Z',
    version: 1,
    sortOrder: 5,
    generationProgress: 100,
    aiProvider: 'Chatzo Neural Engine',
  },
];

// Local in-memory cache to guarantee instant reactivity
let cachedOfficialContent: ChatzoOfficialContent[] = [...INITIAL_OFFICIAL_CONTENT];

/**
 * Real-time subscription for Chatzo Official Admin (Full Access: drafts, generating, published, etc.)
 */
export function subscribeToOfficialContent(
  onUpdate: (items: ChatzoOfficialContent[]) => void
): () => void {
  try {
    const colRef = collection(db, OFFICIAL_CONTENT_COLLECTION);
    const q = query(colRef, orderBy('sortOrder', 'asc'));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        if (!snapshot.empty) {
          const items: ChatzoOfficialContent[] = [];
          snapshot.forEach((docSnap) => {
            items.push({ ...(docSnap.data() as ChatzoOfficialContent), id: docSnap.id });
          });
          cachedOfficialContent = items;
          onUpdate(items);
        } else {
          // If Firestore collection is empty, seed initial templates for admin
          seedInitialOfficialContentIfEmpty();
          onUpdate(cachedOfficialContent);
        }
      },
      (error) => {
        console.warn('Firestore official content listener fallback:', error.message);
        onUpdate(cachedOfficialContent);
      }
    );

    return unsubscribe;
  } catch (err) {
    console.warn('Could not initialize official content snapshot:', err);
    onUpdate(cachedOfficialContent);
    return () => {};
  }
}

/**
 * Real-time subscription for Normal Chatzo Users (ONLY published content is retrieved)
 */
export function subscribeToPublishedOfficialContent(
  onUpdate: (items: ChatzoOfficialContent[]) => void
): () => void {
  try {
    const colRef = collection(db, OFFICIAL_CONTENT_COLLECTION);
    const q = query(
      colRef,
      where('isPublished', '==', true),
      where('status', '==', 'published')
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        if (!snapshot.empty) {
          const publishedItems: ChatzoOfficialContent[] = [];
          snapshot.forEach((docSnap) => {
            publishedItems.push({ ...(docSnap.data() as ChatzoOfficialContent), id: docSnap.id });
          });
          onUpdate(publishedItems);
        } else {
          // Return only published items from local cache
          onUpdate(cachedOfficialContent.filter((i) => i.isPublished && i.status === 'published'));
        }
      },
      (error) => {
        console.warn('Firestore published content listener fallback:', error.message);
        onUpdate(cachedOfficialContent.filter((i) => i.isPublished && i.status === 'published'));
      }
    );

    return unsubscribe;
  } catch (err) {
    console.warn('Could not initialize published content snapshot:', err);
    onUpdate(cachedOfficialContent.filter((i) => i.isPublished && i.status === 'published'));
    return () => {};
  }
}

/**
 * Seed initial content into Firestore if collection is empty
 */
async function seedInitialOfficialContentIfEmpty() {
  try {
    for (const item of INITIAL_OFFICIAL_CONTENT) {
      const docRef = doc(db, OFFICIAL_CONTENT_COLLECTION, item.id);
      await setDoc(docRef, item, { merge: true });
    }
  } catch (err) {
    console.warn('Seeding official content skipped (offline/perms):', err);
  }
}

/**
 * Save or Create new Content Draft
 */
export async function saveOfficialContentDraft(
  payload: Partial<ChatzoOfficialContent>
): Promise<{ success: boolean; id?: string; error?: string }> {
  const id = payload.id || `ai-${payload.type || 'gift'}-${Date.now()}`;
  const now = new Date().toISOString();

  const fullItem: ChatzoOfficialContent = {
    id,
    type: payload.type || 'gift',
    name: payload.name?.trim() || 'Untitled AI Creation',
    description: payload.description?.trim() || 'Generated with Chatzo Official AI Studio',
    category: payload.category || 'Cinematic Gift',
    coinPrice: Number(payload.coinPrice) || 25000,
    vipRequirement: payload.vipRequirement || 'Everyone',
    referenceImageUrl: payload.referenceImageUrl || '',
    videoUrl: payload.videoUrl || '',
    thumbnailUrl: payload.thumbnailUrl || payload.referenceImageUrl || '',
    prompt: payload.prompt || '',
    duration: Number(payload.duration) || 5,
    status: payload.status || 'draft',
    isPublished: payload.isPublished || false,
    createdBy: payload.createdBy || 'Chatzo Official Admin',
    createdAt: payload.createdAt || now,
    updatedAt: now,
    version: (payload.version || 0) + 1,
    sortOrder: payload.sortOrder ?? cachedOfficialContent.length + 1,
    generationProgress: payload.generationProgress ?? 0,
    aiProvider: payload.aiProvider || 'Higgsfield AI Studio',
  };

  // Update local cache immediately
  const existingIdx = cachedOfficialContent.findIndex((i) => i.id === id);
  if (existingIdx !== -1) {
    cachedOfficialContent[existingIdx] = fullItem;
  } else {
    cachedOfficialContent.unshift(fullItem);
  }

  try {
    const docRef = doc(db, OFFICIAL_CONTENT_COLLECTION, id);
    await setDoc(docRef, fullItem, { merge: true });
    return { success: true, id };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${OFFICIAL_CONTENT_COLLECTION}/${id}`);
    return { success: true, id }; // optimistic fallback
  }
}

/**
 * Modular AI Video Generation Pipeline
 * Simulates real high-definition video synthesis job with progress polling
 */
export async function runAiVideoGenerationJob(
  contentId: string,
  onProgress?: (percent: number) => void
): Promise<{ success: boolean; videoUrl?: string; thumbnailUrl?: string; error?: string }> {
  const item = cachedOfficialContent.find((i) => i.id === contentId);
  if (!item) return { success: false, error: 'Item not found' };

  // Set status to generating
  await updateOfficialContentMetadata(contentId, {
    status: 'generating',
    generationProgress: 10,
  });
  onProgress?.(10);

  // Progressive steps simulation representing remote video neural rendering
  const steps = [25, 50, 75, 90, 100];
  for (const step of steps) {
    await new Promise((r) => setTimeout(r, 600));
    onProgress?.(step);
    await updateOfficialContentMetadata(contentId, {
      generationProgress: step,
    });
  }

  // Select sample high-quality mobile-game visual based on type
  let generatedVideoUrl = item.videoUrl;
  let generatedThumbnailUrl = item.thumbnailUrl || item.referenceImageUrl;

  if (!generatedVideoUrl) {
    if (item.type === 'gift') {
      generatedVideoUrl = 'https://assets.mixkit.co/videos/preview/mixkit-fire-flames-in-the-dark-42861-large.mp4';
      generatedThumbnailUrl = item.referenceImageUrl || makePosterSvgDataUri(item.name || 'Gift FX', '#EF4444', '#F59E0B', '#FDE68A');
    } else if (item.type === 'entry') {
      generatedVideoUrl = 'https://assets.mixkit.co/videos/preview/mixkit-golden-particles-in-the-dark-41551-large.mp4';
      generatedThumbnailUrl = item.referenceImageUrl || makePosterSvgDataUri(item.name || 'Entry FX', '#6366F1', '#EC4899', '#FDE68A');
    } else {
      generatedThumbnailUrl = item.referenceImageUrl || makePosterSvgDataUri(item.name || 'Royal Effect', '#8B5CF6', '#06B6D4', '#FEF3C7');
    }
  }

  await updateOfficialContentMetadata(contentId, {
    status: 'generated',
    generationProgress: 100,
    videoUrl: generatedVideoUrl,
    thumbnailUrl: generatedThumbnailUrl,
    updatedAt: new Date().toISOString(),
  });

  return {
    success: true,
    videoUrl: generatedVideoUrl,
    thumbnailUrl: generatedThumbnailUrl,
  };
}

/**
 * Approve AI Content
 */
export async function approveOfficialContent(
  contentId: string
): Promise<{ success: boolean; error?: string }> {
  return updateOfficialContentMetadata(contentId, {
    status: 'approved',
    updatedAt: new Date().toISOString(),
  });
}

/**
 * Publish Content to Chatzo (Remote Content System)
 * Instantly broadcasts to all normal user devices via Firestore
 */
export async function publishOfficialContentToChatzo(
  contentId: string
): Promise<{ success: boolean; error?: string }> {
  const item = cachedOfficialContent.find((i) => i.id === contentId);

  const res = await updateOfficialContentMetadata(contentId, {
    status: 'published',
    isPublished: true,
    updatedAt: new Date().toISOString(),
  });

  // If item is a gift, also sync to master 'gifts' collection in Firestore
  if (item && item.type === 'gift') {
    try {
      const price = item.coinPrice ? Math.max(1, Math.round(item.coinPrice / 10)) : 5000;
      const giftDocRef = doc(db, 'gifts', item.id);
      await setDoc(
        giftDocRef,
        {
          id: item.id,
          name: item.name,
          category: item.category || 'Chatzo Official Gifts',
          price,
          diamondPrice: price,
          coinPrice: item.coinPrice || price * 10,
          icon: item.thumbnailUrl || '🔥',
          thumbnailUrl: item.thumbnailUrl || item.referenceImageUrl,
          animationUrl: item.videoUrl || '',
          videoUrl: item.videoUrl || '',
          soundUrl: '',
          soundEffect: 'fanfare',
          currency: 'Diamonds',
          description: item.description || 'Chatzo Official AI Studio Gift',
          effectType: 'FULL SCREEN',
          fullScreenEffect: true,
          roomBroadcast: true,
          globalBroadcast: true,
          soundEnabled: true,
          vibrationEnabled: true,
          loopEnabled: true,
          animationDuration: item.duration || 5,
          effectPriority: 3,
          vipOnly: Boolean(item.vipRequirement?.includes('VIP')),
          svipOnly: Boolean(item.vipRequirement?.includes('SVIP')),
          eventGift: false,
          limitedGift: false,
          active: true,
          deleted: false,
          isAnimated: true,
          badge: '🔥 NEW GIFT',
          isNew: true,
          createdAt: item.createdAt || new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          createdBy: item.createdBy || 'Chatzo Official Admin',
        },
        { merge: true }
      );
    } catch (e) {
      console.warn('Syncing official gift to gifts collection:', e);
    }
  }

  // Trigger UI notifications
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('chatzo-gifts-updated'));
    window.dispatchEvent(new CustomEvent('chatzo-bag-items-updated'));
  }

  return res;
}

/**
 * Unpublish Content
 */
export async function unpublishOfficialContent(
  contentId: string
): Promise<{ success: boolean; error?: string }> {
  const item = cachedOfficialContent.find((i) => i.id === contentId);
  const res = await updateOfficialContentMetadata(contentId, {
    status: 'unpublished',
    isPublished: false,
    updatedAt: new Date().toISOString(),
  });

  if (item && item.type === 'gift') {
    try {
      const giftDocRef = doc(db, 'gifts', item.id);
      await updateDoc(giftDocRef, { active: false });
    } catch (e) {
      console.warn('Deactivating official gift in gifts collection:', e);
    }
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('chatzo-gifts-updated'));
    window.dispatchEvent(new CustomEvent('chatzo-bag-items-updated'));
  }

  return res;
}

/**
 * Duplicate Content item
 */
export async function duplicateOfficialContent(
  source: ChatzoOfficialContent
): Promise<{ success: boolean; newId?: string; error?: string }> {
  const newId = `ai-${source.type}-${Date.now()}`;
  const duplicated: ChatzoOfficialContent = {
    ...source,
    id: newId,
    name: `${source.name} (Copy)`,
    status: 'draft',
    isPublished: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    version: 1,
    generationProgress: 0,
  };

  return saveOfficialContentDraft(duplicated);
}

/**
 * Delete Official Content
 */
export async function deleteOfficialContent(
  contentId: string
): Promise<{ success: boolean; error?: string }> {
  cachedOfficialContent = cachedOfficialContent.filter((i) => i.id !== contentId);

  try {
    const docRef = doc(db, OFFICIAL_CONTENT_COLLECTION, contentId);
    await deleteDoc(docRef);
    return { success: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${OFFICIAL_CONTENT_COLLECTION}/${contentId}`);
    return { success: true };
  }
}

/**
 * Update partial metadata
 */
export async function updateOfficialContentMetadata(
  contentId: string,
  fields: Partial<ChatzoOfficialContent>
): Promise<{ success: boolean; error?: string }> {
  const idx = cachedOfficialContent.findIndex((i) => i.id === contentId);
  if (idx !== -1) {
    cachedOfficialContent[idx] = { ...cachedOfficialContent[idx], ...fields };
  }

  try {
    const docRef = doc(db, OFFICIAL_CONTENT_COLLECTION, contentId);
    await updateDoc(docRef, { ...fields, updatedAt: serverTimestamp() });
    return { success: true };
  } catch (error) {
    // If update fails due to offline/document not existing yet in Firestore, try setDoc with merge
    try {
      const docRef = doc(db, OFFICIAL_CONTENT_COLLECTION, contentId);
      await setDoc(docRef, { ...fields, updatedAt: new Date().toISOString() }, { merge: true });
      return { success: true };
    } catch (innerErr) {
      handleFirestoreError(innerErr, OperationType.UPDATE, `${OFFICIAL_CONTENT_COLLECTION}/${contentId}`);
      return { success: true };
    }
  }
}
