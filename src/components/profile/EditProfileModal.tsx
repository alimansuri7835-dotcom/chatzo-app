import React, { useState, useRef, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { soundEngine } from '../../utils/soundEffects';
import {
  X,
  Camera,
  Check,
  User as UserIcon,
  Smile,
  Calendar,
  Sparkles,
  MapPin,
  Tag,
  Plus,
  Trash2,
  Upload,
  Globe,
  Image as ImageIcon,
  Crop,
} from 'lucide-react';
import { DEFAULT_AVATAR_DATA_URI, PRESET_AVATAR_DATA_URIS } from '../../utils/freshPlaceholders';
import { AvatarCropModal } from './AvatarCropModal';

const INDIAN_STATES = [
  'Gujarat',
  'Maharashtra',
  'Delhi',
  'Rajasthan',
  'Punjab',
  'Uttar Pradesh',
  'Karnataka',
  'West Bengal',
  'Tamil Nadu',
  'Kerala',
  'Madhya Pradesh',
  'Bihar',
  'Haryana',
  'Telangana',
  'Assam',
  'Goa',
  'Odisha',
  'Andhra Pradesh',
  'Himachal Pradesh',
  'Jammu & Kashmir',
  'Uttarakhand',
  'Jharkhand',
  'Chhattisgarh',
];

const ZODIAC_SIGNS = [
  { name: 'Aries', symbol: '♈' },
  { name: 'Taurus', symbol: '♉' },
  { name: 'Gemini', symbol: '♊' },
  { name: 'Cancer', symbol: '♋' },
  { name: 'Leo', symbol: '♌' },
  { name: 'Virgo', symbol: '♍' },
  { name: 'Libra', symbol: '♎' },
  { name: 'Scorpio', symbol: '♏' },
  { name: 'Sagittarius', symbol: '♐' },
  { name: 'Capricorn', symbol: '♑' },
  { name: 'Aquarius', symbol: '♒' },
  { name: 'Pisces', symbol: '♓' },
];

const PRESET_AVATARS = [
  { name: 'DJ Host', url: PRESET_AVATAR_DATA_URIS[0], gender: 'female' },
  { name: 'Party Guy', url: PRESET_AVATAR_DATA_URIS[1], gender: 'male' },
  { name: 'Rockstar', url: PRESET_AVATAR_DATA_URIS[2], gender: 'male' },
  { name: 'Pop Diva', url: PRESET_AVATAR_DATA_URIS[3], gender: 'female' },
  { name: 'Singer Star', url: PRESET_AVATAR_DATA_URIS[4], gender: 'female' },
  { name: 'Gamer Pro', url: PRESET_AVATAR_DATA_URIS[5], gender: 'male' },
  { name: 'Acoustic Guitarist', url: PRESET_AVATAR_DATA_URIS[6], gender: 'male' },
  { name: 'Fashion Host', url: PRESET_AVATAR_DATA_URIS[7], gender: 'female' },
  { name: 'Club DJ', url: PRESET_AVATAR_DATA_URIS[8], gender: 'male' },
];

const SUGGESTED_TAGS = [
  'Music',
  'Singing',
  'DJ Host',
  'Party',
  'Gaming',
  'Shayari',
  'Poetry',
  'Late Night Talk',
  'Guitar',
  'Bollywood',
  'EDM',
  'Cricket',
  'Foodie',
  'Travel',
  'Comedy',
];

interface EditProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const EditProfileModal: React.FC<EditProfileModalProps> = ({ isOpen, onClose }) => {
  const { user, updateUser, showToast } = useApp();

  // Controlled form states
  const [name, setName] = useState(user.name || '');
  const [username, setUsername] = useState(user.username || '');
  const [avatar, setAvatar] = useState(user.avatar || '');
  const [gender, setGender] = useState<'male' | 'female' | 'other'>(user.gender || 'male');
  const [age, setAge] = useState<number>(user.age || 26);
  const [state, setState] = useState(user.state || 'Gujarat');
  const [bio, setBio] = useState(user.bio || '');
  const [birthday, setBirthday] = useState(user.birthday || '01/01/2000');
  const [zodiac, setZodiac] = useState(user.zodiac || 'Capricorn');
  const [tags, setTags] = useState<string[]>(() => {
    if (user.tags && user.tags.length > 0) return user.tags;
    if (user.tag) return [user.tag];
    return ['Music'];
  });
  const [newTagInput, setNewTagInput] = useState('');
  const [showAvatarPresets, setShowAvatarPresets] = useState(false);
  const [customAvatarUrl, setCustomAvatarUrl] = useState('');
  const [showCustomUrlInput, setShowCustomUrlInput] = useState(false);
  const [cropImageSrc, setCropImageSrc] = useState<string | null>(null);
  const [rawSelectedAvatar, setRawSelectedAvatar] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Sync state whenever modal opens or user updates
  useEffect(() => {
    if (isOpen) {
      setName(user.name || '');
      setUsername(user.username || '');
      setAvatar(user.avatar || '');
      setGender(user.gender || 'male');
      setAge(user.age || 26);
      setState(user.state || 'Gujarat');
      setBio(user.bio || '');
      setBirthday(user.birthday || '01/01/2000');
      setZodiac(user.zodiac || 'Capricorn');
      setTags(user.tags && user.tags.length > 0 ? user.tags : [user.tag || 'Music']);
      setShowAvatarPresets(false);
      setShowCustomUrlInput(false);
      setCropImageSrc(null);
      setRawSelectedAvatar(null);
    }
  }, [isOpen, user]);

  if (!isOpen) return null;

  const handleAvatarFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      showToast('Image size should be less than 10MB', 'error');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      if (!result) return;
      // Open zoom/crop modal so user can zoom in, zoom out & frame DP before setting it
      setCropImageSrc(result);
    };
    reader.onerror = () => {
      showToast('Could not read selected image', 'error');
    };
    reader.readAsDataURL(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleCropConfirm = (croppedDataUrl: string) => {
    if (cropImageSrc) {
      setRawSelectedAvatar(cropImageSrc);
    }
    setAvatar(croppedDataUrl);
    setCropImageSrc(null);
    showToast('Photo adjusted! Tap Save to keep changes.', 'success');
  };

  const handleAddTag = (tagToAdd: string) => {
    const trimmed = tagToAdd.trim();
    if (!trimmed) return;
    if (tags.includes(trimmed)) {
      showToast('Tag already added', 'info');
      return;
    }
    if (tags.length >= 6) {
      showToast('Maximum 6 tags allowed', 'info');
      return;
    }
    setTags((prev) => [...prev, trimmed]);
    setNewTagInput('');
    soundEngine.playClick();
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags((prev) => prev.filter((t) => t !== tagToRemove));
    soundEngine.playClick();
  };

  const handleSave = () => {
    if (!name.trim()) {
      showToast('Display name cannot be empty', 'error');
      return;
    }

    soundEngine.playSuccess();

    // ONLY the logged-in user can edit THEIR OWN profile
    updateUser({
      name: name.trim(),
      username: username.trim() || user.username,
      avatar,
      gender,
      age: Number(age) || 26,
      state,
      bio: bio.trim(),
      birthday: birthday.trim() || '01/01/2000',
      zodiac,
      tag: tags[0] || 'Music',
      tags,
    });

    showToast('Profile updated successfully! ✨', 'success');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/45 backdrop-blur-xs p-0 sm:p-4">
      {/* Hidden image input for local upload */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleAvatarFileSelect}
      />

      <div
        className="w-full max-w-md bg-[#FFFFFF] border border-[#E2E8F0] rounded-t-3xl sm:rounded-3xl shadow-[0_20px_50px_rgba(15,23,42,0.18)] flex flex-col max-h-[92vh] overflow-hidden animate-in slide-in-from-bottom-5 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Header */}
        <div className="sticky top-0 z-20 bg-white/95 backdrop-blur-md px-4 py-3.5 border-b border-[#E2E8F0] flex items-center justify-between">
          <button
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            className="w-8 h-8 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] active:scale-95 transition cursor-pointer"
            aria-label="Cancel"
          >
            <X className="w-4 h-4" />
          </button>

          <h2 className="text-base font-black text-[#0F172A] tracking-tight">
            Edit Profile
          </h2>

          <button
            onClick={handleSave}
            className="px-4 py-1.5 rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white text-xs font-bold shadow-md shadow-indigo-500/25 hover:brightness-110 active:scale-95 transition flex items-center space-x-1 cursor-pointer"
          >
            <Check className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Save</span>
          </button>
        </div>

        {/* Scrollable Form Content */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 bg-[#F8FAFC]">
          {/* Avatar Section */}
          <div
            style={{ background: 'linear-gradient(135deg, #EEF2FF 0%, #F5F3FF 50%, #ECFEFF 100%)' }}
            className="rounded-2xl p-4 border border-[#E2E8F0] flex flex-col items-center"
          >
            <div className="relative group">
              <div className="w-24 h-24 rounded-full p-1 ring-4 ring-[#6366F1]/30 overflow-hidden bg-white shadow-md">
                <img
                  src={avatar || DEFAULT_AVATAR_DATA_URI}
                  alt={name}
                  className="w-full h-full object-cover rounded-full"
                  referrerPolicy="no-referrer"
                />
              </div>

              {/* Camera Icon Overlay */}
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  fileInputRef.current?.click();
                }}
                className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white flex items-center justify-center shadow-md border-2 border-white hover:scale-105 active:scale-95 transition cursor-pointer"
                title="Upload Photo from Device"
              >
                <Camera className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  fileInputRef.current?.click();
                }}
                className="px-3 py-1 rounded-full bg-white border border-gray-200 shadow-2xs text-xs font-semibold text-gray-700 hover:bg-gray-50 flex items-center space-x-1.5 active:scale-95 transition cursor-pointer"
              >
                <Upload className="w-3 h-3 text-pink-500" />
                <span>Upload Photo</span>
              </button>

              {avatar && avatar.startsWith('data:image/') && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setCropImageSrc(rawSelectedAvatar || avatar);
                  }}
                  className="px-3 py-1 rounded-full bg-indigo-100/80 text-indigo-700 text-xs font-semibold hover:bg-indigo-200/80 flex items-center space-x-1.5 active:scale-95 transition cursor-pointer"
                >
                  <Crop className="w-3 h-3" />
                  <span>Zoom / Crop</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setShowAvatarPresets(!showAvatarPresets);
                }}
                className="px-3 py-1 rounded-full bg-pink-100/80 text-pink-700 text-xs font-semibold hover:bg-pink-200/80 flex items-center space-x-1.5 active:scale-95 transition cursor-pointer"
              >
                <Sparkles className="w-3 h-3" />
                <span>Presets</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setShowCustomUrlInput(!showCustomUrlInput);
                }}
                className="px-3 py-1 rounded-full bg-white border border-gray-200 shadow-2xs text-xs font-semibold text-gray-700 hover:bg-gray-50 flex items-center space-x-1.5 active:scale-95 transition cursor-pointer"
              >
                <Globe className="w-3 h-3 text-purple-500" />
                <span>URL</span>
              </button>
            </div>

            {/* URL input drawer */}
            {showCustomUrlInput && (
              <div className="w-full mt-3 flex items-center space-x-2 animate-in fade-in">
                <input
                  type="url"
                  placeholder="Paste direct image URL..."
                  value={customAvatarUrl}
                  onChange={(e) => setCustomAvatarUrl(e.target.value)}
                  className="flex-1 text-xs px-3 py-1.5 rounded-xl border border-gray-200 bg-white focus:outline-hidden focus:ring-2 focus:ring-pink-500"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (customAvatarUrl.trim()) {
                      setAvatar(customAvatarUrl.trim());
                      setCustomAvatarUrl('');
                      setShowCustomUrlInput(false);
                      showToast('Photo URL applied!', 'success');
                    }
                  }}
                  className="px-3 py-1.5 rounded-xl bg-pink-600 text-white text-xs font-bold active:scale-95"
                >
                  Apply
                </button>
              </div>
            )}

            {/* Presets Grid */}
            {showAvatarPresets && (
              <div className="w-full mt-3 pt-3 border-t border-pink-200/50">
                <div className="text-[11px] font-bold text-gray-500 mb-2">Select from Popular Avatars:</div>
                <div className="grid grid-cols-5 gap-2">
                  {PRESET_AVATARS.map((p, idx) => (
                    <div
                      key={idx}
                      onClick={() => {
                        soundEngine.playClick();
                        setAvatar(p.url);
                        setShowAvatarPresets(false);
                      }}
                      className={`relative aspect-square rounded-xl overflow-hidden cursor-pointer border-2 transition active:scale-90 ${
                        avatar === p.url ? 'border-pink-500 ring-2 ring-pink-400' : 'border-transparent hover:border-gray-300'
                      }`}
                      title={p.name}
                    >
                      <img src={p.url} alt={p.name} className="w-full h-full object-cover" />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Nickname & Username Fields */}
          <div className="bg-white rounded-2xl p-3.5 border border-gray-100 shadow-[0_2px_10px_rgba(0,0,0,0.02)] space-y-3">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Display Name (Nickname) <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={30}
                placeholder="Enter display name"
                className="w-full text-sm font-semibold px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-pink-500 text-gray-900"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Username / Handle
              </label>
              <div className="relative flex items-center">
                <span className="absolute left-3 text-xs font-bold text-gray-400">@</span>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value.replace(/[^a-zA-Z0-9_]/g, ''))}
                  maxLength={24}
                  placeholder="username"
                  className="w-full text-sm font-semibold pl-7 pr-3 py-2 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-pink-500 text-gray-900"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Permanent Chatzo ID Number
              </label>
              <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-purple-50 border border-purple-200 text-purple-900 font-mono text-xs font-bold">
                <span>ID: {user.uniqueId || user.id.replace('u-', '')}</span>
                <span className="text-[10px] text-purple-600 bg-purple-200/60 px-2 py-0.5 rounded-full font-sans">
                  Fixed Identity
                </span>
              </div>
            </div>
          </div>

          {/* Gender & Age Pill Selection */}
          <div className="bg-white rounded-2xl p-3.5 border border-gray-100 shadow-[0_2px_10px_rgba(0,0,0,0.02)] space-y-3">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5">Gender</label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setGender('male');
                  }}
                  className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center space-x-1.5 border transition active:scale-95 ${
                    gender === 'male'
                      ? 'bg-blue-500 text-white border-blue-500 shadow-sm shadow-blue-500/25'
                      : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                  }`}
                >
                  <span>♂</span>
                  <span>Male</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setGender('female');
                  }}
                  className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center space-x-1.5 border transition active:scale-95 ${
                    gender === 'female'
                      ? 'bg-[#ff2f7d] text-white border-[#ff2f7d] shadow-sm shadow-pink-500/25'
                      : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                  }`}
                >
                  <span>♀</span>
                  <span>Female</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setGender('other');
                  }}
                  className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center space-x-1.5 border transition active:scale-95 ${
                    gender === 'other'
                      ? 'bg-purple-600 text-white border-purple-600 shadow-sm shadow-purple-500/25'
                      : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                  }`}
                >
                  <span>⚧</span>
                  <span>Other</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Age</label>
                <input
                  type="number"
                  min={13}
                  max={99}
                  value={age}
                  onChange={(e) => setAge(Math.max(13, Math.min(99, parseInt(e.target.value) || 18)))}
                  className="w-full text-sm font-semibold px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-pink-500 text-gray-900"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">State / Region</label>
                <select
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  className="w-full text-sm font-semibold px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-pink-500 text-gray-900"
                >
                  {INDIAN_STATES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Introduce Yourself / Bio */}
          <div className="bg-white rounded-2xl p-3.5 border border-gray-100 shadow-[0_2px_10px_rgba(0,0,0,0.02)] space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold text-gray-700 flex items-center space-x-1.5">
                <Smile className="w-3.5 h-3.5 text-pink-500" />
                <span>Introduce Yourself (Bio)</span>
              </label>
              <span className="text-[10px] text-gray-400 font-medium">{bio.length}/150</span>
            </div>
            <textarea
              rows={3}
              maxLength={150}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Tell others what you love, your audio vibe, favorite gifts..."
              className="w-full text-xs font-medium px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-pink-500 text-gray-900 resize-none"
            />
          </div>

          {/* Birthday & Zodiac Sign */}
          <div className="bg-white rounded-2xl p-3.5 border border-gray-100 shadow-[0_2px_10px_rgba(0,0,0,0.02)] space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1 flex items-center space-x-1.5">
                  <Calendar className="w-3.5 h-3.5 text-blue-500" />
                  <span>Birthday</span>
                </label>
                <input
                  type="text"
                  placeholder="DD/MM/YYYY"
                  value={birthday}
                  onChange={(e) => setBirthday(e.target.value)}
                  className="w-full text-xs font-semibold px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-pink-500 text-gray-900"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1 flex items-center space-x-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  <span>Zodiac</span>
                </label>
                <select
                  value={zodiac}
                  onChange={(e) => setZodiac(e.target.value)}
                  className="w-full text-xs font-semibold px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-pink-500 text-gray-900"
                >
                  {ZODIAC_SIGNS.map((z) => (
                    <option key={z.name} value={z.name}>
                      {z.symbol} {z.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Interests / Tags */}
          <div className="bg-white rounded-2xl p-3.5 border border-gray-100 shadow-[0_2px_10px_rgba(0,0,0,0.02)] space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold text-gray-700 flex items-center space-x-1.5">
                <Tag className="w-3.5 h-3.5 text-emerald-500" />
                <span>Interests & Tags</span>
              </label>
              <span className="text-[10px] text-gray-400 font-medium">{tags.length}/6</span>
            </div>

            {/* Selected Tags */}
            <div className="flex flex-wrap gap-1.5">
              {tags.map((t) => (
                <span
                  key={t}
                  className="inline-flex items-center space-x-1 bg-gradient-to-r from-pink-50 to-purple-50 border border-pink-200 text-pink-700 text-xs font-semibold px-2.5 py-1 rounded-full"
                >
                  <span>{t}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveTag(t)}
                    className="hover:text-red-500 transition"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>

            {/* Custom Tag Input */}
            <div className="flex items-center space-x-2 pt-1">
              <input
                type="text"
                placeholder="Add custom tag..."
                value={newTagInput}
                onChange={(e) => setNewTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddTag(newTagInput);
                  }
                }}
                maxLength={20}
                className="flex-1 text-xs px-3 py-1.5 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-pink-500 text-gray-900"
              />
              <button
                type="button"
                onClick={() => handleAddTag(newTagInput)}
                className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white text-xs font-bold hover:brightness-110 active:scale-95 transition flex items-center space-x-1 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Add</span>
              </button>
            </div>

            {/* Suggested Tags Quick-Select */}
            <div className="pt-2">
              <div className="text-[10px] font-bold text-gray-400 mb-1.5">Tap to Add Suggested:</div>
              <div className="flex flex-wrap gap-1">
                {SUGGESTED_TAGS.filter((s) => !tags.includes(s)).slice(0, 8).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => handleAddTag(s)}
                    className="text-[11px] px-2 py-0.5 rounded-full bg-gray-100 hover:bg-pink-100 text-gray-600 hover:text-pink-700 transition active:scale-95"
                  >
                    + {s}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Footer with Save / Cancel */}
        <div className="p-4 bg-[#FFFFFF] border-t border-[#E2E8F0] flex items-center justify-end space-x-3">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            className="px-4 py-2 rounded-xl text-xs font-bold text-[#64748B] bg-[#F8FAFC] border border-[#E2E8F0] hover:bg-[#F1F5F9] active:scale-95 transition cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="px-6 py-2 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white text-xs font-bold shadow-md shadow-indigo-500/25 hover:brightness-110 active:scale-95 transition cursor-pointer"
          >
            Save Changes
          </button>
        </div>
      </div>

      {/* Interactive Zoom / Crop DP Modal */}
      <AvatarCropModal
        isOpen={Boolean(cropImageSrc)}
        imageSrc={cropImageSrc}
        onCancel={() => setCropImageSrc(null)}
        onConfirm={handleCropConfirm}
      />
    </div>
  );
};
