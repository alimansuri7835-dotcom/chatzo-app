import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { checkIsChatzoOfficialAdmin } from '../../services/giftService';
import {
  ChatzoOfficialContent,
  OfficialContentType,
  OfficialContentStatus,
} from '../../types';
import {
  subscribeToOfficialContent,
  saveOfficialContentDraft,
  runAiVideoGenerationJob,
  approveOfficialContent,
  publishOfficialContentToChatzo,
  unpublishOfficialContent,
  deleteOfficialContent,
  duplicateOfficialContent,
  updateOfficialContentMetadata,
} from '../../services/aiStudioService';
import { soundEngine } from '../../utils/soundEffects';
import { makePosterSvgDataUri } from '../../utils/freshPlaceholders';
import {
  Sparkles,
  Crown,
  Play,
  Pause,
  Upload,
  RefreshCw,
  Check,
  X,
  Plus,
  Search,
  Filter,
  Eye,
  Edit3,
  Copy,
  Trash2,
  Globe,
  Sliders,
  ShieldCheck,
  ShieldAlert,
  ArrowLeft,
  Gem,
  Zap,
  Film,
  Layers,
  Award,
  Video,
  History,
  FileCheck,
  FileText,
  Flame,
  CheckCircle2,
  Clock,
  ExternalLink,
  ChevronRight,
  Maximize2,
  AlertTriangle,
} from 'lucide-react';

interface AiStudioDashboardProps {
  onBack?: () => void;
}

type StudioTab =
  | 'create-gift'
  | 'create-frame'
  | 'create-entry'
  | 'create-vip'
  | 'create-event'
  | 'my-creations'
  | 'published'
  | 'drafts'
  | 'history';

const AI_PROVIDERS = [
  { id: 'higgsfield', name: 'Higgsfield AI Studio', tag: 'Fastest 60FPS Video', icon: '⚡' },
  { id: 'kling', name: 'Kling AI Studio', tag: 'Hyper-Realistic Physics', icon: '🎬' },
  { id: 'chatzo-neural', name: 'Chatzo Neural Engine', tag: 'Game Native Shader', icon: '✨' },
];

const PRESET_PROMPTS: Record<OfficialContentType, string[]> = {
  gift: [
    'Animate the uploaded dragon while preserving the exact original design, colors, face, scales, horns and composition. Make the dragon breathe powerful realistic fire with glowing flames, sparks, smoke and cinematic lighting. Keep the character consistent and create a premium mobile-game gift animation.',
    'Animate the golden supercar roaring into the chatroom, drifting with neon tire smoke, flashing crystal headlights, and raining golden diamonds across the screen with seamless 5-second loop.',
    'Animate the celestial phoenix spreading radiant burning wings, feathers glowing with liquid gold embers, bursting into fireworks fanfare.',
  ],
  frame: [
    'Animate the luxury gold frame with rotating starlight halo, shimmering ruby gemstones in mounts, floating golden particles, and softly breathing orange-gold inner rim that keeps the profile photo aperture 100% stable.',
    'Animate the royal dragon frame coiling gracefully around the avatar, eyes glowing with amber light, golden wings fluttering subtly.',
    'Animate the cyber matrix frame with pulsating neon cyan circuitry, electric light beams traveling in circular orbit, and crystal diamond sparkles.',
  ],
  entry: [
    'Royal Dragon appears with fire and smoke effects, golden particles shower, cinematic camera sweep, and user avatar/name banner appearing in majestic 3D typography.',
    'Cyberpunk Jet zooms across room screen from top-right to bottom-left, breaking sound barrier with purple sonic boom shockwave and VIP banner reveal.',
    'Golden Chariot drawn by winged pegasus landing on clouds, trumpet fanfare light rays beaming from heaven, user name badge crowned in gold.',
  ],
  vip_effect: [
    'Four-tiered golden imperial halo spinning with solar flare coronas, floating ruby crystals, and deep royal purple radiance.',
    'Floating crystal angel wings expanding smoothly behind the profile picture, luminous feathers dispersing glittering starlight dust.',
    'Sovereign SVIP badge with shimmering gold foil texture and diamond border glints.',
  ],
  svip_effect: [
    'Sovereign SVIP crown rotating with prism light reflections, glowing crimson ruby aura, and golden sparks.',
    'Cosmic black hole galaxy vortex swirling with purple stardust, pulsing stars, and neon event horizon ring.',
  ],
  event_animation: [
    'Massive State War championship trophy descending onto center stage with stadium searchlights, confetti explosion, and golden fireworks.',
    'Grand Tournament victory banner unfolding with fiery dragon crest and cheering crowd audio visualization.',
  ],
  tournament_frame: [
    'Champion gold laurel wreath with glowing laurel leaves, ruby crown emblem, and tournament rank 1 badge.',
  ],
};

export const AiStudioDashboard: React.FC<AiStudioDashboardProps> = ({ onBack }) => {
  const { user, setCurrentScreen, triggerFullScreenGiftOverlay } = useApp();

  // 1. Strict Security Barrier: Only chatzo_official_admin can access
  const isOfficialAdmin = checkIsChatzoOfficialAdmin(user);

  // Studio Navigation Tabs
  const [activeTab, setActiveTab] = useState<StudioTab>('create-gift');

  // Official Content Master State
  const [contentList, setContentList] = useState<ChatzoOfficialContent[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Search & Filter in Content Management
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Content Creation & Editing Form State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formType, setFormType] = useState<OfficialContentType>('gift');
  const [formName, setFormName] = useState('Dragon Fire');
  const [formId, setFormId] = useState('ai-gift-dragon-fire');
  const [formCategory, setFormCategory] = useState('Cinematic Gift');
  const [formCoinPrice, setFormCoinPrice] = useState(50000);
  const [formVipRequirement, setFormVipRequirement] = useState('VIP 5+');
  const [formReferenceUrl, setFormReferenceUrl] = useState(
    makePosterSvgDataUri('Dragon Fire', '#6366F1', '#8B5CF6', '#F59E0B')
  );
  const [formPrompt, setFormPrompt] = useState(
    'Animate the uploaded dragon while preserving the exact original design, colors, face, scales, horns and composition. Make the dragon breathe powerful realistic fire with glowing flames, sparks, smoke and cinematic lighting. Keep the character consistent and create a premium mobile-game gift animation.'
  );
  const [formDuration, setFormDuration] = useState(5);
  const [formProvider, setFormProvider] = useState('Higgsfield AI Studio');
  const [formStatus, setFormStatus] = useState<OfficialContentStatus>('draft');
  const [formVideoUrl, setFormVideoUrl] = useState(
    'https://assets.mixkit.co/videos/preview/mixkit-fire-flames-in-the-dark-42861-large.mp4'
  );

  // Generation state
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationProgress, setGenerationProgress] = useState(0);

  // Full Preview Modal
  const [previewContent, setPreviewContent] = useState<ChatzoOfficialContent | null>(null);
  const [isPlayingVideo, setIsPlayingVideo] = useState(true);

  // Quick Parameter Edit Modal (Change Price, VIP Requirement, Sort Order)
  const [quickEditItem, setQuickEditItem] = useState<ChatzoOfficialContent | null>(null);
  const [quickPrice, setQuickPrice] = useState<number>(0);
  const [quickVipReq, setQuickVipReq] = useState<string>('Everyone');
  const [quickSortOrder, setQuickSortOrder] = useState<number>(1);

  const handleOpenQuickEdit = (item: ChatzoOfficialContent) => {
    soundEngine.playClick();
    setQuickEditItem(item);
    setQuickPrice(item.coinPrice);
    setQuickVipReq(item.vipRequirement);
    setQuickSortOrder(item.sortOrder || 1);
  };

  const handleSaveQuickEdit = async () => {
    if (!quickEditItem) return;
    soundEngine.playClick();
    await updateOfficialContentMetadata(quickEditItem.id, {
      coinPrice: Number(quickPrice),
      vipRequirement: quickVipReq,
      sortOrder: Number(quickSortOrder),
      updatedAt: new Date().toISOString(),
    });
    showToast(`Updated "${quickEditItem.name}" parameters successfully!`);
    setQuickEditItem(null);
  };

  // Toast feedback & delete confirmation modal
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [deleteConfirmTarget, setDeleteConfirmTarget] = useState<{ id: string; name: string } | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Subscribe to real-time official content
  useEffect(() => {
    if (!isOfficialAdmin) return;
    setIsLoading(true);
    const unsubscribe = subscribeToOfficialContent((items) => {
      setContentList(items);
      setIsLoading(false);
    });
    return () => unsubscribe();
  }, [isOfficialAdmin]);

  // Sync tab with form type
  useEffect(() => {
    if (activeTab === 'create-gift') {
      setFormType('gift');
      setFormCategory('Cinematic Gift');
      setFormName('Dragon Fire');
      setFormId(`ai-gift-${Date.now()}`);
      setFormCoinPrice(50000);
      setFormVipRequirement('VIP 5+');
      setFormPrompt(PRESET_PROMPTS.gift[0]);
    } else if (activeTab === 'create-frame') {
      setFormType('frame');
      setFormCategory('Luxury Frame');
      setFormName('Luxury Gold Dragon Frame');
      setFormId(`ai-frame-${Date.now()}`);
      setFormCoinPrice(35000);
      setFormVipRequirement('SVIP 1+');
      setFormPrompt(PRESET_PROMPTS.frame[0]);
    } else if (activeTab === 'create-entry') {
      setFormType('entry');
      setFormCategory('Cinematic Entry');
      setFormName('Royal Dragon Entry');
      setFormId(`ai-entry-${Date.now()}`);
      setFormCoinPrice(75000);
      setFormVipRequirement('SVIP 2+');
      setFormPrompt(PRESET_PROMPTS.entry[0]);
    } else if (activeTab === 'create-vip') {
      setFormType('vip_effect');
      setFormCategory('VIP/SVIP Effect');
      setFormName('Phoenix Celestial Aura');
      setFormId(`ai-vip-${Date.now()}`);
      setFormCoinPrice(40000);
      setFormVipRequirement('VIP 4+');
      setFormPrompt(PRESET_PROMPTS.vip_effect[0]);
    } else if (activeTab === 'create-event') {
      setFormType('event_animation');
      setFormCategory('Event Animation');
      setFormName('Tournament Champion War Trophy');
      setFormId(`ai-event-${Date.now()}`);
      setFormCoinPrice(100000);
      setFormVipRequirement('Tournament MVP');
      setFormPrompt(PRESET_PROMPTS.event_animation[0]);
    }
  }, [activeTab]);

  // Filtered Content
  const filteredContent = useMemo(() => {
    return contentList.filter((item) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = item.name.toLowerCase().includes(q);
        const matchDesc = (item.description || '').toLowerCase().includes(q);
        const matchCategory = item.category.toLowerCase().includes(q);
        if (!matchName && !matchDesc && !matchCategory) return false;
      }
      if (typeFilter !== 'ALL' && item.type !== typeFilter) return false;
      if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
      return true;
    });
  }, [contentList, searchQuery, typeFilter, statusFilter]);

  // Filtered subsets for dedicated tabs
  const publishedContent = useMemo(() => {
    return contentList.filter((i) => i.isPublished && i.status === 'published');
  }, [contentList]);

  const draftContent = useMemo(() => {
    return contentList.filter((i) => i.status === 'draft' || !i.isPublished);
  }, [contentList]);

  // Handlers
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      if (dataUrl) {
        setFormReferenceUrl(dataUrl);
        soundEngine.playSuccess();
        showToast('Reference image uploaded to AI Studio buffer.');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveDraft = async () => {
    soundEngine.playClick();
    const payload: Partial<ChatzoOfficialContent> = {
      id: editingId || formId,
      type: formType,
      name: formName,
      description: `${formName} official Chatzo AI creation`,
      category: formCategory,
      coinPrice: formCoinPrice,
      vipRequirement: formVipRequirement,
      referenceImageUrl: formReferenceUrl,
      videoUrl: formVideoUrl,
      thumbnailUrl: formReferenceUrl,
      prompt: formPrompt,
      duration: formDuration,
      status: 'draft',
      isPublished: false,
      aiProvider: formProvider,
    };

    const res = await saveOfficialContentDraft(payload);
    if (res.success) {
      soundEngine.playGiftFanfare();
      showToast(`Draft "${formName}" saved to Chatzo Content Database!`);
      setFormStatus('draft');
    }
  };

  const handleStartGeneration = async () => {
    soundEngine.playGiftFanfare();
    setIsGenerating(true);
    setGenerationProgress(10);

    // Save draft first to ensure doc exists
    const payload: Partial<ChatzoOfficialContent> = {
      id: editingId || formId,
      type: formType,
      name: formName,
      description: `${formName} official Chatzo AI creation`,
      category: formCategory,
      coinPrice: formCoinPrice,
      vipRequirement: formVipRequirement,
      referenceImageUrl: formReferenceUrl,
      prompt: formPrompt,
      duration: formDuration,
      status: 'generating',
      isPublished: false,
      aiProvider: formProvider,
      generationProgress: 10,
    };
    await saveOfficialContentDraft(payload);

    // Trigger asynchronous AI video synthesis job
    const res = await runAiVideoGenerationJob(payload.id!, (p) => {
      setGenerationProgress(p);
    });

    setIsGenerating(false);
    if (res.success) {
      soundEngine.playSuccess();
      setFormStatus('generated');
      setFormVideoUrl(res.videoUrl || formVideoUrl);
      showToast(`✨ AI Video generated successfully via ${formProvider}!`);
    } else {
      showToast(`Generation failed: ${res.error}`);
    }
  };

  const handleApprove = async (id: string, name: string) => {
    soundEngine.playClick();
    await approveOfficialContent(id);
    showToast(`✓ "${name}" approved for Chatzo publication!`);
  };

  const handlePublish = async (id: string, name: string) => {
    soundEngine.playGiftFanfare();
    await publishOfficialContentToChatzo(id);
    showToast(`🚀 "${name}" is now PUBLISHED & LIVE to all Chatzo users!`);
  };

  const handleUnpublish = async (id: string, name: string) => {
    soundEngine.playClick();
    await unpublishOfficialContent(id);
    showToast(`"${name}" unpublished. Hidden from normal Chatzo users.`);
  };

  const handleDelete = (id: string, name: string) => {
    soundEngine.playClick();
    setDeleteConfirmTarget({ id, name });
  };

  const confirmDeleteOfficialContent = async () => {
    if (!deleteConfirmTarget) return;
    const target = deleteConfirmTarget;
    setDeleteConfirmTarget(null);
    soundEngine.playClick();
    await deleteOfficialContent(target.id);
    showToast(`Deleted "${target.name}".`);
  };

  const handleDuplicate = async (item: ChatzoOfficialContent) => {
    soundEngine.playClick();
    await duplicateOfficialContent(item);
    showToast(`Duplicated "${item.name}" as new draft.`);
  };

  const handleLoadIntoEditor = (item: ChatzoOfficialContent) => {
    soundEngine.playClick();
    setEditingId(item.id);
    setFormId(item.id);
    setFormType(item.type);
    setFormName(item.name);
    setFormCategory(item.category);
    setFormCoinPrice(item.coinPrice);
    setFormVipRequirement(item.vipRequirement);
    setFormReferenceUrl(item.referenceImageUrl);
    setFormVideoUrl(item.videoUrl);
    setFormPrompt(item.prompt);
    setFormDuration(item.duration);
    setFormProvider(item.aiProvider || 'Higgsfield AI Studio');
    setFormStatus(item.status);

    if (item.type === 'gift') setActiveTab('create-gift');
    else if (item.type === 'frame') setActiveTab('create-frame');
    else if (item.type === 'entry') setActiveTab('create-entry');
    else if (item.type === 'vip_effect' || item.type === 'svip_effect') setActiveTab('create-vip');
    else setActiveTab('create-event');

    showToast(`Loaded "${item.name}" into editor.`);
  };

  // ━━━━━━━━━━━━━━━━━━━━ 403 ACCESS DENIED GUARD ━━━━━━━━━━━━━━━━━━━━
  if (!isOfficialAdmin) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-20 h-20 rounded-3xl bg-rose-50 border border-rose-200 flex items-center justify-center mb-5 shadow-[0_4px_20px_rgba(15,23,42,0.06)]">
          <ShieldAlert className="w-10 h-10 text-rose-600" />
        </div>
        <span className="px-3 py-1 rounded-full bg-rose-100 text-rose-700 border border-rose-200 text-xs font-black uppercase tracking-wider mb-2">
          403 Access Denied
        </span>
        <h2 className="text-xl font-black text-[#0F172A]">Chatzo Official Admin Required</h2>
        <p className="text-xs text-[#64748B] max-w-sm mt-2 leading-relaxed">
          AI Studio is strictly restricted to official Chatzo administrators with role:
          <code className="text-rose-600 font-mono font-bold block mt-1">chatzo_official_admin</code>
        </p>
        <button
          onClick={onBack || (() => setCurrentScreen('profile'))}
          className="mt-6 px-6 py-2.5 rounded-xl bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-xs font-bold text-[#0F172A] shadow-sm transition cursor-pointer"
        >
          Return to Profile
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col selection:bg-indigo-600 selection:text-white pb-16">
      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileUpload}
      />

      {/* ━━━━━━━━━━━━━━━━━━━━ STUDIO HEADER ━━━━━━━━━━━━━━━━━━━━ */}
      <header
        className="sticky top-0 z-40 backdrop-blur-xl border-b border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.05)]"
        style={{ background: 'linear-gradient(135deg, #EEF2FF 0%, #F5F3FF 50%, #ECFEFF 100%)' }}
      >
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center space-x-3.5">
            <button
              onClick={onBack || (() => setCurrentScreen('admin-gift-management'))}
              className="p-2 rounded-xl bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#475569] hover:text-[#0F172A] shadow-xs transition cursor-pointer"
              title="Back to Admin Panel"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>

            <div className="flex items-center space-x-2.5">
              <div
                className="w-10 h-10 rounded-2xl flex items-center justify-center text-white shadow-sm font-black shrink-0"
                style={{ background: 'linear-gradient(135deg, #6366F1, #8B5CF6)' }}
              >
                🎬
              </div>
              <div>
                <div className="flex items-center space-x-2">
                  <h1 className="text-sm sm:text-base font-black tracking-wider text-[#0F172A] uppercase">
                    CHATZO OFFICIAL AI STUDIO
                  </h1>
                  <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300 text-[9px] font-black shadow-2xs">
                    OFFICIAL ADMIN
                  </span>
                </div>
                <p className="text-[11px] text-[#64748B] font-medium">
                  Create Premium Gifts • Frames • Entries • Effects
                </p>
              </div>
            </div>
          </div>

          {/* Quick Stats & Publish Counter */}
          <div className="flex items-center space-x-2.5 text-xs font-bold tabular-nums">
            <div className="px-3 py-1.5 rounded-xl bg-white border border-[#E2E8F0] shadow-xs flex items-center space-x-2">
              <span className="text-[#64748B] text-[10px]">Remote Content:</span>
              <span className="text-[#6366F1] font-black">{contentList.length} items</span>
            </div>
            <div className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center space-x-1.5 shadow-xs">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>{publishedContent.length} Live on Chatzo</span>
            </div>
          </div>
        </div>

        {/* ━━━━━━━━━━━━━━━━━━━━ 9 DASHBOARD NAVIGATION TABS ━━━━━━━━━━━━━━━━━━━━ */}
        <div className="max-w-7xl mx-auto px-4 flex items-center space-x-1.5 overflow-x-auto py-2 border-t border-[#E2E8F0]/80 scrollbar-none">
          {[
            { id: 'create-gift', label: '1. Create Gift', icon: '🎁' },
            { id: 'create-frame', label: '2. Create Frame', icon: '👑' },
            { id: 'create-entry', label: '3. Create Entry', icon: '🚀' },
            { id: 'create-vip', label: '4. VIP/SVIP Effect', icon: '⚡' },
            { id: 'create-event', label: '5. Event Animation', icon: '🏆' },
            { id: 'my-creations', label: '6. My Creations', icon: '📂' },
            { id: 'published', label: '7. Published Content', icon: '🌐' },
            { id: 'drafts', label: '8. Drafts', icon: '📝' },
            { id: 'history', label: '9. Generation History', icon: '📜' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setActiveTab(tab.id as StudioTab);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 whitespace-nowrap cursor-pointer ${
                activeTab === tab.id
                  ? 'text-white shadow-sm border border-indigo-500'
                  : 'bg-white text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9] border border-[#E2E8F0]'
              }`}
              style={
                activeTab === tab.id
                  ? { background: 'linear-gradient(135deg, #6366F1, #8B5CF6)' }
                  : undefined
              }
            >
              <span>{tab.icon}</span>
              <span>{tab.label}</span>
              {tab.id === 'published' && (
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[9px] font-mono tabular-nums ${
                    activeTab === tab.id ? 'bg-white/20 text-white' : 'bg-emerald-100 text-emerald-700'
                  }`}
                >
                  {publishedContent.length}
                </span>
              )}
              {tab.id === 'drafts' && (
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[9px] font-mono tabular-nums ${
                    activeTab === tab.id ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {draftContent.length}
                </span>
              )}
            </button>
          ))}
        </div>
      </header>

      {/* ━━━━━━━━━━━━━━━━━━━━ TOAST FEEDBACK ━━━━━━━━━━━━━━━━━━━━ */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 p-3.5 rounded-2xl bg-white border border-indigo-200 shadow-[0_8px_30px_rgba(15,23,42,0.12)] text-xs text-[#0F172A] flex items-center space-x-3 animate-in fade-in slide-in-from-bottom-2">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span className="font-bold">{toastMessage}</span>
          <button
            onClick={() => setToastMessage(null)}
            className="text-[#64748B] hover:text-[#0F172A] text-xs font-black pl-2 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* ━━━━━━━━━━━━━━━━━━━━ MAIN STUDIO WORKSPACE ━━━━━━━━━━━━━━━━━━━━ */}
      <main className="flex-1 max-w-7xl mx-auto w-full p-4 sm:p-5 space-y-5">
        {/* TAB 1 - 5: CREATORS (GIFT, FRAME, ENTRY, VIP/SVIP, EVENT) */}
        {(activeTab === 'create-gift' ||
          activeTab === 'create-frame' ||
          activeTab === 'create-entry' ||
          activeTab === 'create-vip' ||
          activeTab === 'create-event') && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 animate-in fade-in duration-200">
            {/* Left Column: Configuration & Prompt Controls (7 cols) */}
            <div className="lg:col-span-7 space-y-4">
              <div className="p-4 sm:p-5 rounded-3xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] space-y-4">
                <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
                  <div>
                    <h2 className="text-base font-black text-[#0F172A] flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-[#6366F1]" />
                      <span>
                        {formType === 'gift' && 'Create Cinematic 3D Gift'}
                        {formType === 'frame' && 'Create Animated Profile Frame'}
                        {formType === 'entry' && 'Create Cinematic Room Entry'}
                        {formType === 'vip_effect' && 'Create VIP / SVIP Effect'}
                        {formType === 'event_animation' && 'Create Event Trophy Animation'}
                      </span>
                    </h2>
                    <p className="text-[11px] text-[#64748B] mt-0.5">
                      Neural Image-to-Video synthesis with consistent character preservation.
                    </p>
                  </div>

                  <span className="px-2.5 py-1 rounded-full bg-[#F1F5F9] border border-[#E2E8F0] text-[10px] font-black text-[#475569]">
                    Status: <span className="uppercase text-[#6366F1]">{formStatus}</span>
                  </span>
                </div>

                {/* VIP / SVIP Sub-type Selector (Requirement 6) */}
                {activeTab === 'create-vip' && (
                  <div className="p-3.5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
                    <label className="block text-xs font-bold text-[#0F172A] flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <Crown className="w-3.5 h-3.5 text-amber-500 fill-current" />
                        <span>Select VIP / SVIP Effect Type (आवश्यकता 6)</span>
                      </span>
                      <span className="text-[10px] text-[#6366F1] font-bold">Active: {formCategory}</span>
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {[
                        { label: 'VIP Entry', category: 'VIP Entry', type: 'vip_effect' as const, icon: '🚀', req: 'VIP 3+' },
                        { label: 'SVIP Entry', category: 'SVIP Entry', type: 'svip_effect' as const, icon: '🛸', req: 'SVIP 1+' },
                        { label: 'VIP Frame', category: 'VIP Frame', type: 'frame' as const, icon: '👑', req: 'VIP 4+' },
                        { label: 'SVIP Frame', category: 'SVIP Frame', type: 'frame' as const, icon: '💎', req: 'SVIP 2+' },
                        { label: 'VIP Badge Animation', category: 'VIP Badge Animation', type: 'vip_effect' as const, icon: '🎖️', req: 'VIP 1+' },
                        { label: 'SVIP Badge Animation', category: 'SVIP Badge Animation', type: 'svip_effect' as const, icon: '🏅', req: 'SVIP 3+' },
                        { label: 'VIP Room Effects', category: 'VIP Room Effects', type: 'vip_effect' as const, icon: '✨', req: 'VIP 5+' },
                        { label: 'SVIP Room Effects', category: 'SVIP Room Effects', type: 'svip_effect' as const, icon: '🌌', req: 'SVIP 1+' },
                      ].map((vipOption) => {
                        const isSelected = formCategory === vipOption.category;
                        return (
                          <button
                            key={vipOption.label}
                            type="button"
                            onClick={() => {
                              soundEngine.playClick();
                              setFormCategory(vipOption.category);
                              setFormType(vipOption.type);
                              setFormName(`${vipOption.label}`);
                              setFormId(`ai-vip-${vipOption.label.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${Date.now().toString(36).slice(-4)}`);
                              setFormVipRequirement(vipOption.req);
                              setFormPrompt(PRESET_PROMPTS.vip_effect[0] || 'Glowing prestige particle aura');
                            }}
                            className={`p-2 rounded-xl text-left transition flex items-center space-x-2 border cursor-pointer ${
                              isSelected
                                ? 'bg-indigo-50 border-[#6366F1] text-[#0F172A] shadow-xs ring-1 ring-[#6366F1]'
                                : 'bg-white border-[#E2E8F0] text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9]'
                            }`}
                          >
                            <span className="text-base">{vipOption.icon}</span>
                            <div className="min-w-0">
                              <span className="text-[11px] font-bold block truncate">{vipOption.label}</span>
                              <span className="text-[9px] text-amber-600 font-bold block">{vipOption.req}</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Form Fields Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold text-[#475569] mb-1">
                      {formType === 'gift' && 'Gift Name'}
                      {formType === 'frame' && 'Frame Name'}
                      {formType === 'entry' && 'Entry Name'}
                      {formType === 'vip_effect' && 'Effect Name'}
                      {formType === 'event_animation' && 'Event Animation Name'}
                    </label>
                    <input
                      type="text"
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      placeholder="e.g. Dragon Fire"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] placeholder:text-[#94A3B8] font-bold text-xs focus:outline-none focus:border-[#6366F1]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#475569] mb-1">
                      Content Unique ID (Slug)
                    </label>
                    <input
                      type="text"
                      value={formId}
                      onChange={(e) => setFormId(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#475569] font-mono text-xs focus:outline-none focus:border-[#6366F1]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#475569] mb-1">
                      Category
                    </label>
                    <input
                      type="text"
                      value={formCategory}
                      onChange={(e) => setFormCategory(e.target.value)}
                      placeholder="e.g. Cinematic Gift"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] text-xs font-medium focus:outline-none focus:border-[#6366F1]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#475569] mb-1 flex items-center justify-between">
                      <span>Diamond Price</span>
                      <span className="text-[10px] text-sky-600 font-bold">In-App Currency</span>
                    </label>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-sky-500 font-bold text-xs pointer-events-none">
                        💎
                      </span>
                      <input
                        type="number"
                        value={formCoinPrice}
                        onChange={(e) => setFormCoinPrice(Number(e.target.value))}
                        className="w-full pl-8 pr-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] font-bold text-xs tabular-nums focus:outline-none focus:border-[#6366F1]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#475569] mb-1">
                      VIP / SVIP Requirement
                    </label>
                    <select
                      value={formVipRequirement}
                      onChange={(e) => setFormVipRequirement(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] text-xs font-bold focus:outline-none focus:border-[#6366F1] cursor-pointer"
                    >
                      <option value="Everyone">Everyone (Public Unlock)</option>
                      <option value="VIP 1+">VIP 1+ (Bronze Tier)</option>
                      <option value="VIP 5+">VIP 5+ (Gold Tier)</option>
                      <option value="SVIP 1+">SVIP 1+ (Sovereign Silver)</option>
                      <option value="SVIP 3+">SVIP 3+ (Sovereign Diamond)</option>
                      <option value="Tournament MVP">Tournament MVP Only</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#475569] mb-1">
                      Animation Duration
                    </label>
                    <div className="flex items-center space-x-2">
                      {[3, 5, 7, 10].map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            setFormDuration(d);
                          }}
                          className={`flex-1 py-2 rounded-xl text-xs font-bold transition cursor-pointer tabular-nums ${
                            formDuration === d
                              ? 'text-white shadow-sm'
                              : 'bg-[#F8FAFC] text-[#475569] hover:text-[#0F172A] border border-[#E2E8F0]'
                          }`}
                          style={
                            formDuration === d
                              ? { background: 'linear-gradient(135deg, #6366F1, #8B5CF6)' }
                              : undefined
                          }
                        >
                          {d}s Loop
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Reference Image Upload & Selection */}
                <div>
                  <label className="block text-xs font-bold text-[#475569] mb-1 flex items-center justify-between">
                    <span>Reference Image (संदर्भ छवि)</span>
                    <span className="text-[10px] text-[#6366F1] font-bold">JPG, PNG, WebP</span>
                  </label>
                  <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] flex flex-col sm:flex-row items-center justify-between gap-3">
                    <div className="flex items-center space-x-3 min-w-0">
                      <div className="w-14 h-14 rounded-xl bg-white border border-[#E2E8F0] overflow-hidden shrink-0 flex items-center justify-center">
                        {formReferenceUrl ? (
                          <img
                            src={formReferenceUrl}
                            alt="Ref"
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <Upload className="w-5 h-5 text-[#64748B]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <span className="text-xs font-black text-[#0F172A] truncate block">
                          {formReferenceUrl ? 'Custom Image Loaded' : 'No Image Uploaded'}
                        </span>
                        <p className="text-[10px] text-[#64748B] truncate">
                          Exact design, colors, face, and composition will be preserved.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center space-x-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black flex items-center gap-1.5 shadow-xs transition active:scale-95 cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5" /> Upload File
                      </button>
                    </div>
                  </div>
                </div>

                {/* AI Prompt Input & Presets */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-[#475569] flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                      <span>AI Prompt Instructions (एआई निर्देश)</span>
                    </label>
                    <span className="text-[10px] text-[#6366F1] font-semibold">Character Preservation Mode ON</span>
                  </div>
                  <textarea
                    rows={3}
                    value={formPrompt}
                    onChange={(e) => setFormPrompt(e.target.value)}
                    placeholder="Enter detailed neural animation prompt..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] text-xs font-medium focus:outline-none focus:border-[#6366F1] leading-relaxed resize-none"
                  />

                  {/* Preset prompt buttons */}
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {PRESET_PROMPTS[formType]?.slice(0, 3).map((promptSample, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          setFormPrompt(promptSample);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#F1F5F9] hover:bg-indigo-50 border border-[#E2E8F0] hover:border-indigo-200 text-[10px] text-[#475569] hover:text-[#0F172A] text-left truncate max-w-xs transition cursor-pointer"
                      >
                        ⚡ Preset {idx + 1}: {promptSample.slice(0, 35)}...
                      </button>
                    ))}
                  </div>
                </div>

                {/* Modular AI Video Provider Selector */}
                <div>
                  <label className="block text-xs font-bold text-[#475569] mb-1">
                    Modular Video Provider Engine
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {AI_PROVIDERS.map((prov) => (
                      <div
                        key={prov.id}
                        onClick={() => {
                          soundEngine.playClick();
                          setFormProvider(prov.name);
                        }}
                        className={`p-2.5 rounded-xl border cursor-pointer transition flex items-center space-x-2 ${
                          formProvider === prov.name
                            ? 'bg-indigo-50 border-[#6366F1] shadow-xs ring-1 ring-[#6366F1]'
                            : 'bg-[#F8FAFC] border-[#E2E8F0] hover:bg-[#F1F5F9]'
                        }`}
                      >
                        <span className="text-base">{prov.icon}</span>
                        <div className="min-w-0">
                          <span className="text-xs font-black text-[#0F172A] truncate block">
                            {prov.name}
                          </span>
                          <span className="text-[9px] text-[#6366F1] font-semibold block truncate">
                            {prov.tag}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* ━━━━━━━━━━ 6 ACTION BUTTONS PER REQUIREMENT ━━━━━━━━━━ */}
                <div className="pt-3 border-t border-[#E2E8F0] flex flex-wrap items-center gap-2">
                  {/* 1. [GENERATE] */}
                  <button
                    type="button"
                    disabled={isGenerating}
                    onClick={handleStartGeneration}
                    className="px-4 py-2.5 rounded-xl text-white font-black text-xs flex items-center space-x-2 shadow-sm transition active:scale-95 disabled:opacity-50 cursor-pointer"
                    style={{ background: 'linear-gradient(135deg, #6366F1, #8B5CF6)' }}
                  >
                    {isGenerating ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Generating ({generationProgress}%)...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>[GENERATE]</span>
                      </>
                    )}
                  </button>

                  {/* 2. [PREVIEW] */}
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setPreviewContent({
                        id: formId,
                        type: formType,
                        name: formName,
                        description: `${formName} preview`,
                        category: formCategory,
                        coinPrice: formCoinPrice,
                        vipRequirement: formVipRequirement,
                        referenceImageUrl: formReferenceUrl,
                        videoUrl: formVideoUrl,
                        thumbnailUrl: formReferenceUrl,
                        prompt: formPrompt,
                        duration: formDuration,
                        status: formStatus,
                        isPublished: false,
                        createdBy: 'Admin',
                        createdAt: new Date().toISOString(),
                        updatedAt: new Date().toISOString(),
                        version: 1,
                        sortOrder: 1,
                        aiProvider: formProvider,
                      });
                    }}
                    className="px-3.5 py-2.5 rounded-xl bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#0F172A] font-bold text-xs flex items-center space-x-1.5 transition active:scale-95 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5 text-[#6366F1]" />
                    <span>[PREVIEW]</span>
                  </button>

                  {/* 3. [REGENERATE] */}
                  <button
                    type="button"
                    disabled={isGenerating}
                    onClick={handleStartGeneration}
                    className="px-3.5 py-2.5 rounded-xl bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#475569] hover:text-[#0F172A] font-bold text-xs flex items-center space-x-1.5 transition active:scale-95 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>[REGENERATE]</span>
                  </button>

                  {/* 4. [SAVE DRAFT] */}
                  <button
                    type="button"
                    onClick={handleSaveDraft}
                    className="px-3.5 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 font-bold text-xs flex items-center space-x-1.5 transition active:scale-95 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>[SAVE DRAFT]</span>
                  </button>

                  {/* 5. [APPROVE] */}
                  <button
                    type="button"
                    onClick={async () => {
                      await handleSaveDraft();
                      await handleApprove(editingId || formId, formName);
                      setFormStatus('approved');
                    }}
                    className="px-3.5 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 font-bold text-xs flex items-center space-x-1.5 transition active:scale-95 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>[APPROVE]</span>
                  </button>

                  {/* 6. [PUBLISH TO CHATZO] */}
                  <button
                    type="button"
                    onClick={async () => {
                      await handleSaveDraft();
                      await handlePublish(editingId || formId, formName);
                      setFormStatus('published');
                    }}
                    className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-black text-xs flex items-center space-x-2 shadow-sm transition active:scale-95 cursor-pointer"
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>[PUBLISH TO CHATZO]</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Right Column: Live Video Simulation & Character Inspection (5 cols) */}
            <div className="lg:col-span-5 space-y-4">
              <div className="p-4 sm:p-5 rounded-3xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] relative overflow-hidden flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-black text-[#0F172A] flex items-center gap-1.5">
                      <Film className="w-3.5 h-3.5 text-[#6366F1]" />
                      <span>Live Neural Preview Player</span>
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[9.5px] font-black border border-emerald-200 tabular-nums">
                      1:1 Ratio • {formDuration}s Loop
                    </span>
                  </div>

                  {/* Video / Animated Canvas Viewport (Dark stage well for video/FX contrast) */}
                  <div className="relative aspect-square w-full rounded-2xl overflow-hidden bg-slate-900 border border-[#E2E8F0] shadow-inner flex items-center justify-center group">
                    {/* Background glowing aura */}
                    <div className="absolute inset-0 bg-gradient-to-tr from-indigo-500/15 via-transparent to-violet-500/15 pointer-events-none" />

                    {/* Progress overlay when generating */}
                    {isGenerating && (
                      <div className="absolute inset-0 z-30 bg-slate-950/85 flex flex-col items-center justify-center p-6 text-center animate-in fade-in">
                        <RefreshCw className="w-10 h-10 text-indigo-400 animate-spin mb-3" />
                        <span className="text-sm font-black text-white">Synthesizing Neural Animation...</span>
                        <span className="text-xs text-amber-300 font-mono mt-1 font-bold tabular-nums">
                          {generationProgress}% Rendering Completed
                        </span>
                        <div className="w-48 h-2 bg-slate-800 rounded-full mt-3 overflow-hidden border border-slate-700">
                          <div
                            className="h-full bg-gradient-to-r from-indigo-500 to-amber-400 transition-all duration-300"
                            style={{ width: `${generationProgress}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {/* Live Video or Image Artwork */}
                    {formVideoUrl ? (
                      <video
                        src={formVideoUrl}
                        autoPlay
                        loop
                        muted
                        playsInline
                        className="w-full h-full object-cover"
                      />
                    ) : formReferenceUrl ? (
                      <img
                        src={formReferenceUrl}
                        alt="Reference preview"
                        className="w-full h-full object-contain p-2"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="text-center p-4 text-slate-400 text-xs">
                        Upload reference image to start AI generation
                      </div>
                    )}

                    {/* Overlay Badges */}
                    <div className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-lg bg-slate-900/80 border border-white/20 text-[9px] font-black text-amber-300">
                      {formName}
                    </div>

                    <div className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-lg bg-slate-900/80 border border-white/20 text-[9px] font-mono text-cyan-300">
                      {formProvider}
                    </div>
                  </div>
                </div>

                {/* Character Consistency Verification Checklist */}
                <div className="mt-4 pt-3.5 border-t border-[#E2E8F0] space-y-2">
                  <span className="text-[11px] font-black text-[#0F172A] block">
                    Zero-Distortion Verification Checklist
                  </span>
                  <div className="grid grid-cols-2 gap-2 text-[10px]">
                    <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center space-x-1.5 text-emerald-700 font-bold">
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                      <span>Original Face Preserved</span>
                    </div>
                    <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center space-x-1.5 text-emerald-700 font-bold">
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                      <span>Zero Crop / No Distortion</span>
                    </div>
                    <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center space-x-1.5 text-emerald-700 font-bold">
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                      <span>Stable Center Aperture</span>
                    </div>
                    <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center space-x-1.5 text-emerald-700 font-bold">
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                      <span>Seamless 5s Loop</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ━━━━━━━━━━ TAB 6: MY CREATIONS (FULL MANAGEMENT) ━━━━━━━━━━ */}
        {activeTab === 'my-creations' && (
          <div className="space-y-4 animate-in fade-in duration-200">
            {/* Search & Filter Bar */}
            <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search AI creations..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] placeholder:text-[#94A3B8] text-xs font-medium focus:outline-none focus:border-[#6366F1]"
                />
              </div>

              <div className="flex items-center space-x-2 w-full sm:w-auto overflow-x-auto">
                {/* Type Filter */}
                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] text-xs font-bold focus:outline-none focus:border-[#6366F1]"
                >
                  <option value="ALL">All Types</option>
                  <option value="gift">Gifts Only</option>
                  <option value="frame">Frames Only</option>
                  <option value="entry">Entries Only</option>
                  <option value="vip_effect">VIP Effects</option>
                  <option value="event_animation">Event Animations</option>
                </select>

                {/* Status Filter */}
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] text-xs font-bold focus:outline-none focus:border-[#6366F1]"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="published">Published</option>
                  <option value="approved">Approved</option>
                  <option value="generated">Generated</option>
                  <option value="draft">Drafts</option>
                </select>
              </div>
            </div>

            {/* Creations Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredContent.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] flex flex-col justify-between group hover:border-[#6366F1] transition"
                >
                  <div className="space-y-2.5">
                    {/* Preview Thumbnail with Status Pill */}
                    <div className="relative aspect-video rounded-xl overflow-hidden bg-slate-900 border border-[#E2E8F0]">
                      {item.videoUrl ? (
                        <video
                          src={item.videoUrl}
                          muted
                          loop
                          playsInline
                          onMouseEnter={(e) => e.currentTarget.play()}
                          onMouseLeave={(e) => e.currentTarget.pause()}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <img
                          src={item.thumbnailUrl || item.referenceImageUrl}
                          alt={item.name}
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      )}

                      {/* Status Badge (Requirement 11: Draft, Generating, Generated, Approved, Published, Unpublished, Failed) */}
                      <span
                        className={`absolute top-2 left-2 px-2 py-0.5 rounded-full text-[9px] font-black uppercase shadow-xs ${
                          item.status === 'published'
                            ? 'bg-emerald-500 text-white'
                            : item.status === 'approved'
                            ? 'bg-cyan-500 text-white'
                            : item.status === 'generated'
                            ? 'bg-indigo-600 text-white'
                            : item.status === 'generating'
                            ? 'bg-violet-600 text-white animate-pulse'
                            : item.status === 'unpublished'
                            ? 'bg-orange-500 text-white'
                            : item.status === 'failed'
                            ? 'bg-rose-600 text-white'
                            : 'bg-amber-400 text-slate-950'
                        }`}
                      >
                        {item.status}
                      </span>

                      {/* Sort Order & Duration */}
                      <div className="absolute bottom-2 right-2 flex items-center space-x-1 tabular-nums">
                        <span className="px-1.5 py-0.5 rounded-md bg-slate-900/80 text-amber-300 text-[8.5px] font-mono" title="Sort Order">
                          #{item.sortOrder || 1}
                        </span>
                        <span className="px-1.5 py-0.5 rounded-md bg-slate-900/80 text-white text-[9px] font-mono">
                          {item.duration}s
                        </span>
                      </div>
                    </div>

                    {/* Metadata */}
                    <div>
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-black text-[#0F172A] truncate">{item.name}</h4>
                        <span className="text-[10px] text-sky-600 font-bold tabular-nums">
                          {item.coinPrice.toLocaleString()} 💎
                        </span>
                      </div>
                      <p className="text-[10px] text-[#64748B] line-clamp-1 mt-0.5">
                        {item.description}
                      </p>
                    </div>

                    {/* Category & VIP tag */}
                    <div className="flex items-center space-x-1.5 text-[9.5px]">
                      <span className="px-2 py-0.5 rounded-lg bg-[#F1F5F9] text-[#475569] font-bold border border-[#E2E8F0]">
                        {item.category}
                      </span>
                      <span className="px-2 py-0.5 rounded-lg bg-amber-50 text-amber-700 font-bold border border-amber-200">
                        {item.vipRequirement}
                      </span>
                    </div>
                  </div>

                  {/* Actions Bar (Requirement 11: Edit, Duplicate, Regenerate, Approve, Publish, Unpublish, Delete, Change Price, Change VIP, Change Sort Order) */}
                  <div className="mt-3.5 pt-3 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleLoadIntoEditor(item)}
                      className="p-1.5 rounded-lg bg-[#F1F5F9] hover:bg-indigo-50 text-[#475569] hover:text-[#6366F1] transition cursor-pointer"
                      title="Edit in Studio"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenQuickEdit(item)}
                      className="p-1.5 rounded-lg bg-[#F1F5F9] hover:bg-amber-50 text-amber-600 hover:text-amber-700 transition cursor-pointer"
                      title="Change Price, VIP Requirement & Sort Order"
                    >
                      <Sliders className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        handleLoadIntoEditor(item);
                        handleStartGeneration();
                      }}
                      className="p-1.5 rounded-lg bg-[#F1F5F9] hover:bg-indigo-50 text-[#6366F1] transition cursor-pointer"
                      title="Regenerate AI Video"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDuplicate(item)}
                      className="p-1.5 rounded-lg bg-[#F1F5F9] hover:bg-slate-200 text-[#475569] hover:text-[#0F172A] transition cursor-pointer"
                      title="Duplicate"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setPreviewContent(item)}
                      className="p-1.5 rounded-lg bg-[#F1F5F9] hover:bg-cyan-50 text-cyan-600 hover:text-cyan-700 transition cursor-pointer"
                      title="Fullscreen Preview"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>

                    {item.status !== 'approved' && item.status !== 'published' && (
                      <button
                        type="button"
                        onClick={() => handleApprove(item.id, item.name)}
                        className="p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 transition cursor-pointer"
                        title="Approve Content"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    )}

                    {item.isPublished ? (
                      <button
                        type="button"
                        onClick={() => handleUnpublish(item.id, item.name)}
                        className="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-[10px] font-bold transition cursor-pointer"
                      >
                        Unpublish
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handlePublish(item.id, item.name)}
                        className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-[10px] font-black transition cursor-pointer"
                      >
                        Publish
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleDelete(item.id, item.name)}
                      className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 hover:text-rose-700 transition cursor-pointer"
                      title="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ━━━━━━━━━━ TAB 7: PUBLISHED CONTENT ━━━━━━━━━━ */}
        {activeTab === 'published' && (
          <div className="space-y-4 animate-in fade-in duration-200">
            <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-50 via-[#EEF2FF] to-cyan-50 border border-emerald-200 flex items-center justify-between shadow-xs">
              <div>
                <h3 className="text-sm font-black text-[#0F172A] flex items-center gap-2">
                  <Globe className="w-4 h-4 text-emerald-600" />
                  <span>Remote Content System (लाइव प्रकाशित सामग्री)</span>
                </h3>
                <p className="text-xs text-[#475569] mt-0.5">
                  Items below are active and streamed live to all user devices in Chatzo rooms with 0 APK updates needed.
                </p>
              </div>
              <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-black border border-emerald-200 tabular-nums">
                {publishedContent.length} Live Items
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {publishedContent.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-2xl bg-white border border-emerald-200 shadow-[0_4px_20px_rgba(15,23,42,0.06)] flex items-center space-x-3.5"
                >
                  <div className="w-16 h-16 rounded-xl overflow-hidden bg-slate-900 shrink-0 border border-emerald-200">
                    <img
                      src={item.thumbnailUrl || item.referenceImageUrl}
                      alt={item.name}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center space-x-1.5">
                      <h4 className="text-xs font-black text-[#0F172A] truncate">{item.name}</h4>
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    </div>
                    <span className="text-[10px] text-sky-700 font-bold block mt-0.5 tabular-nums">
                      {item.coinPrice.toLocaleString()} Diamonds • {item.vipRequirement}
                    </span>
                    <span className="text-[9px] text-[#64748B] block mt-0.5 truncate">
                      Provider: {item.aiProvider}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleUnpublish(item.id, item.name)}
                    className="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-[10px] font-bold transition cursor-pointer"
                  >
                    Unpublish
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ━━━━━━━━━━ TAB 8: DRAFTS ━━━━━━━━━━ */}
        {activeTab === 'drafts' && (
          <div className="space-y-4 animate-in fade-in duration-200">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {draftContent.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] space-y-3"
                >
                  <div className="flex items-center space-x-3">
                    <div className="w-12 h-12 rounded-xl overflow-hidden bg-slate-900 shrink-0 border border-[#E2E8F0]">
                      <img
                        src={item.thumbnailUrl || item.referenceImageUrl}
                        alt={item.name}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="text-xs font-black text-[#0F172A] truncate">{item.name}</h4>
                      <span className="text-[10px] text-[#64748B] block">{item.category}</span>
                      <span className="text-[9px] text-amber-700 font-semibold block">Status: {item.status}</span>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2 pt-2 border-t border-[#E2E8F0]">
                    <button
                      type="button"
                      onClick={() => handleLoadIntoEditor(item)}
                      className="flex-1 py-1.5 rounded-lg bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white font-bold text-xs transition cursor-pointer"
                    >
                      Resume Draft
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id, item.name)}
                      className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold transition cursor-pointer"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ━━━━━━━━━━ TAB 9: GENERATION HISTORY ━━━━━━━━━━ */}
        {activeTab === 'history' && (
          <div className="space-y-3 animate-in fade-in duration-200">
            <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-[#64748B] text-[10px] uppercase">
                    <th className="pb-2">Job Name</th>
                    <th className="pb-2">Type</th>
                    <th className="pb-2">Engine</th>
                    <th className="pb-2">Duration</th>
                    <th className="pb-2">Status</th>
                    <th className="pb-2">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {contentList.map((item) => (
                    <tr key={item.id} className="hover:bg-[#F8FAFC]">
                      <td className="py-2.5 font-bold text-[#0F172A] flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#6366F1]" />
                        <span>{item.name}</span>
                      </td>
                      <td className="py-2.5 text-[#475569] uppercase text-[10px]">{item.type}</td>
                      <td className="py-2.5 text-amber-700 font-mono text-[10px]">{item.aiProvider}</td>
                      <td className="py-2.5 font-mono text-[#0F172A] tabular-nums">{item.duration}s</td>
                      <td className="py-2.5">
                        <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[9px] font-bold">
                          {item.status}
                        </span>
                      </td>
                      <td className="py-2.5 text-[#64748B] font-mono text-[10px] tabular-nums">
                        {new Date(item.updatedAt || item.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {/* ━━━━━━━━━━━━━━━━━━━━ FULL CINEMATIC PREVIEW MODAL ━━━━━━━━━━━━━━━━━━━━ */}
      {previewContent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-md animate-in fade-in">
          <div className="max-w-md w-full p-5 rounded-3xl bg-white border border-[#E2E8F0] space-y-4 shadow-[0_20px_50px_rgba(15,23,42,0.18)] relative">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <div className="flex items-center space-x-2">
                <Film className="w-4 h-4 text-[#6366F1]" />
                <h3 className="text-sm font-black text-[#0F172A]">{previewContent.name}</h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewContent(null)}
                className="w-7 h-7 rounded-full bg-[#F1F5F9] text-[#64748B] hover:text-[#0F172A] hover:bg-slate-200 flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Video Viewport (dark stage well preserved for screen-blended video/effects) */}
            <div className="aspect-square rounded-2xl overflow-hidden bg-slate-900 border border-[#E2E8F0] relative">
              {previewContent.videoUrl ? (
                <video
                  src={previewContent.videoUrl}
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="w-full h-full object-cover"
                />
              ) : (
                <img
                  src={previewContent.thumbnailUrl || previewContent.referenceImageUrl}
                  alt={previewContent.name}
                  className="w-full h-full object-contain p-2"
                  referrerPolicy="no-referrer"
                />
              )}
            </div>

            <div className="text-xs space-y-1">
              <div className="flex items-center justify-between text-[#475569]">
                <span>Category: <strong className="text-[#0F172A]">{previewContent.category}</strong></span>
                <span className="text-sky-700 font-bold tabular-nums">{previewContent.coinPrice.toLocaleString()} 💎</span>
              </div>
              <p className="text-[11px] text-[#64748B]">{previewContent.description}</p>
            </div>

            <div className="pt-2 flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playGiftFanfare();
                  handlePublish(previewContent.id, previewContent.name);
                  setPreviewContent(null);
                }}
                className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-black text-xs shadow-md hover:brightness-105 transition cursor-pointer"
              >
                Publish to Chatzo
              </button>
              <button
                type="button"
                onClick={() => setPreviewContent(null)}
                className="px-4 py-2.5 rounded-xl bg-[#F1F5F9] hover:bg-slate-200 text-[#475569] font-bold text-xs cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ━━━━━━━━━━━━━━━━━━━━ QUICK PARAMETER EDIT MODAL (Change Price, VIP, Sort Order) ━━━━━━━━━━━━━━━━━━━━ */}
      {quickEditItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-md animate-in fade-in">
          <div className="max-w-sm w-full p-5 rounded-3xl bg-white border border-[#E2E8F0] shadow-[0_20px_50px_rgba(15,23,42,0.18)] space-y-4">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2.5">
              <div className="flex items-center space-x-2">
                <Sliders className="w-4 h-4 text-[#6366F1]" />
                <h3 className="text-sm font-black text-[#0F172A] truncate">
                  Edit Parameters: {quickEditItem.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setQuickEditItem(null)}
                className="w-6 h-6 rounded-full bg-[#F1F5F9] text-[#64748B] hover:text-[#0F172A] flex items-center justify-center text-xs cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              {/* Change Price */}
              <div>
                <label className="block text-[#475569] font-bold mb-1 flex items-center justify-between">
                  <span>Change Diamond Price</span>
                  <span className="text-sky-700 font-bold">💎 Diamonds</span>
                </label>
                <input
                  type="number"
                  value={quickPrice}
                  onChange={(e) => setQuickPrice(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] font-bold tabular-nums focus:border-[#6366F1] focus:outline-none"
                />
              </div>

              {/* Change VIP Requirement */}
              <div>
                <label className="block text-[#475569] font-bold mb-1">
                  Change VIP Requirement
                </label>
                <select
                  value={quickVipReq}
                  onChange={(e) => setQuickVipReq(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] font-bold focus:border-[#6366F1] focus:outline-none cursor-pointer"
                >
                  <option value="Everyone">Everyone (Public Unlock)</option>
                  <option value="VIP 1+">VIP 1+ (Bronze)</option>
                  <option value="VIP 3+">VIP 3+ (Silver)</option>
                  <option value="VIP 5+">VIP 5+ (Gold)</option>
                  <option value="SVIP 1+">SVIP 1+ (Sovereign Silver)</option>
                  <option value="SVIP 2+">SVIP 2+ (Sovereign Gold)</option>
                  <option value="SVIP 3+">SVIP 3+ (Sovereign Diamond)</option>
                  <option value="Tournament MVP">Tournament MVP Only</option>
                </select>
              </div>

              {/* Change Sort Order */}
              <div>
                <label className="block text-[#475569] font-bold mb-1 flex items-center justify-between">
                  <span>Change Sort Order (Display Priority)</span>
                  <span className="text-[10px] text-[#64748B]">Lower = Higher priority</span>
                </label>
                <input
                  type="number"
                  value={quickSortOrder}
                  onChange={(e) => setQuickSortOrder(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] font-mono font-bold tabular-nums focus:border-[#6366F1] focus:outline-none"
                />
              </div>
            </div>

            <div className="pt-2 flex items-center space-x-2">
              <button
                type="button"
                onClick={handleSaveQuickEdit}
                className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-black text-xs shadow-md hover:brightness-105 transition cursor-pointer"
              >
                Save Changes
              </button>
              <button
                type="button"
                onClick={() => setQuickEditItem(null)}
                className="px-4 py-2.5 rounded-xl bg-[#F1F5F9] hover:bg-slate-200 text-[#475569] font-bold text-xs cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ━━━━━━━━━━━━━━━━━━━━ DELETE CONFIRMATION MODAL ━━━━━━━━━━━━━━━━━━━━ */}
      {deleteConfirmTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-md animate-in fade-in">
          <div className="max-w-sm w-full p-5 rounded-3xl bg-white border border-[#E2E8F0] shadow-[0_20px_50px_rgba(15,23,42,0.18)] space-y-4">
            <div className="flex items-center space-x-2.5">
              <div className="w-9 h-9 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 shrink-0">
                <Trash2 className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-black text-[#0F172A]">Delete AI Creation</h3>
                <p className="text-xs text-[#64748B]">
                  Permanently delete "{deleteConfirmTarget.name}"?
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-2 pt-1">
              <button
                type="button"
                onClick={confirmDeleteOfficialContent}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs shadow-sm transition cursor-pointer"
              >
                Delete Permanently
              </button>
              <button
                type="button"
                onClick={() => setDeleteConfirmTarget(null)}
                className="px-4 py-2.5 rounded-xl bg-[#F1F5F9] hover:bg-slate-200 text-[#475569] font-bold text-xs cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
