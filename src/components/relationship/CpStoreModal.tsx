import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { X, Gem, ShoppingBag, Check, Lock, ChevronLeft, Gift } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { CP_STORE_ITEMS } from '../../data/cpStoreData';
import { CpStoreCategory } from '../../types';
import {
  RELATIONSHIP_CARDS_CONFIG,
  RelationshipCardDefinition,
} from '../../config/relationshipSystemConfig';
import { SendRelationshipCardModal } from './SendRelationshipCardModal';
import { RelationshipCardArtwork } from './RelationshipCardArtwork';

export const CpStoreModal: React.FC = () => {
  const {
    isCpStoreOpen,
    setIsCpStoreOpen,
    user,
    cpLevel,
    ownedCpItemIds,
    equippedCpFrame,
    equippedCpEffect,
    buyCpStoreItem,
    equipCpItem,
  } = useApp();

  const [activeCategory, setActiveCategory] = useState<CpStoreCategory | 'cards'>('cards');
  const [selectedRelCard, setSelectedRelCard] = useState<RelationshipCardDefinition | null>(null);

  if (!isCpStoreOpen) return null;

  const filteredItems =
    activeCategory === 'cards'
      ? []
      : CP_STORE_ITEMS.filter((item) => item.category === activeCategory);

  const categories: { id: CpStoreCategory | 'cards'; label: string }[] = [
    { id: 'cards', label: '💌 Relationship Cards' },
    { id: 'frames', label: 'Couple Frames' },
    { id: 'effects', label: 'Couple Effects' },
    { id: 'hearts', label: 'Heart Effects' },
    { id: 'entries', label: 'Entry Effects' },
    { id: 'bubbles', label: 'Chat Effects' },
    { id: 'decorations', label: 'Decorations' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-md p-3 sm:p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="w-full max-w-md h-full max-h-[88vh] rounded-3xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] flex flex-col overflow-hidden shadow-2xl relative"
      >
        {/* Header */}
        <div
          className="px-4 py-3 border-b border-[#E2E8F0] flex items-center justify-between"
          style={{ background: 'linear-gradient(135deg, #FFF1F2 0%, #F5F3FF 50%, #EEF2FF 100%)' }}
        >
          <div className="flex items-center space-x-2">
            <button
              onClick={() => setIsCpStoreOpen(false)}
              className="w-8 h-8 rounded-full bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] flex items-center justify-center text-[#0F172A] transition-all cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div>
              <div className="text-sm font-black text-[#0F172A] flex items-center gap-1.5">
                <ShoppingBag className="w-4 h-4 text-[#F43F5E]" />
                COUPLE STORE
              </div>
              <div className="text-[10px] text-[#64748B]">
                Exclusive frames, animations & effects
              </div>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <div className="px-2.5 py-1 rounded-full bg-white border border-sky-200 flex items-center space-x-1 text-xs font-bold text-sky-700 shadow-xs tabular-nums">
              <Gem className="w-3.5 h-3.5 text-sky-500" />
              <span>{(user.diamonds ?? 0).toLocaleString()}</span>
            </div>
            <button
              onClick={() => setIsCpStoreOpen(false)}
              className="w-8 h-8 rounded-full bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] flex items-center justify-center text-[#64748B] hover:text-[#0F172A] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Category Tabs */}
        <div className="flex items-center space-x-1.5 overflow-x-auto no-scrollbar px-3 py-2 border-b border-[#E2E8F0] bg-white shrink-0">
          {categories.map((cat) => {
            const isActive = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => setActiveCategory(cat.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-black shadow-xs'
                    : 'bg-[#F1F5F9] text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Store Grid Items */}
        <div
          className={`flex-1 overflow-y-auto no-scrollbar p-3 ${
            activeCategory === 'cards' ? 'space-y-3' : 'grid grid-cols-2 gap-2.5 content-start'
          }`}
        >
          {activeCategory === 'cards'
            ? (() => {
                const topRowCards = RELATIONSHIP_CARDS_CONFIG.filter(
                  (c) => c.relationshipType === 'cp' || c.relationshipType === 'bestu'
                );
                const bottomRowCards = RELATIONSHIP_CARDS_CONFIG.filter(
                  (c) => c.relationshipType !== 'cp' && c.relationshipType !== 'bestu'
                );
                return (
                  <div className="space-y-2.5">
                    <div className="flex items-stretch justify-center gap-2.5">
                      {topRowCards.map((card) => (
                        <div
                          key={card.id}
                          onClick={() => setSelectedRelCard(card)}
                          className="w-[108px] rounded-xl p-1 border border-amber-300/90 bg-gradient-to-b from-[#2b0f2a] to-[#14081a] shadow-md flex flex-col justify-between cursor-pointer active:scale-95 transition group"
                        >
                          <div className="relative w-full aspect-[3/4] rounded-lg overflow-hidden bg-black/40 border border-amber-200/40">
                            <RelationshipCardArtwork
                              card={card}
                              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300 select-none"
                            />
                            <span className="absolute top-1 right-1 px-1 py-0.2 rounded-full bg-black/75 border border-amber-300/80 text-amber-200 text-[7.5px] font-black tabular-nums">
                              +{(card.cpPoints / 1000).toFixed(0)}K CP
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedRelCard(card);
                            }}
                            className={`mt-1 w-full py-1 rounded-lg bg-gradient-to-r ${card.gradient} text-white text-[9px] font-black flex items-center justify-center gap-0.5 shadow-xs cursor-pointer`}
                          >
                            <Gift className="w-2.5 h-2.5" />
                            <span>Send {card.shortTitle}</span>
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-3 gap-2 max-w-[332px] mx-auto">
                      {bottomRowCards.map((card) => (
                        <div
                          key={card.id}
                          onClick={() => setSelectedRelCard(card)}
                          className="rounded-xl p-1 border border-amber-300/80 bg-gradient-to-b from-[#1e1030] to-[#12091f] shadow-sm flex flex-col justify-between cursor-pointer active:scale-95 transition group"
                        >
                          <div className="relative w-full aspect-[3/4] rounded-lg overflow-hidden bg-black/40 border border-amber-200/35">
                            <RelationshipCardArtwork
                              card={card}
                              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300 select-none"
                            />
                            <span className="absolute top-1 right-1 px-1 py-0.2 rounded-full bg-black/75 border border-amber-300/70 text-amber-200 text-[7px] font-black tabular-nums">
                              +{(card.cpPoints / 1000).toFixed(0)}K CP
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedRelCard(card);
                            }}
                            className={`mt-1 w-full py-1 rounded-lg bg-gradient-to-r ${card.gradient} text-white text-[8.5px] font-black flex items-center justify-center gap-0.5 shadow-xs cursor-pointer`}
                          >
                            <Gift className="w-2.5 h-2.5" />
                            <span>Send</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()
            : filteredItems.map((item) => {
                const isOwned = ownedCpItemIds.includes(item.id);
                const isEquipped =
                  (item.category === 'frames' && equippedCpFrame === item.id) ||
                  (item.category === 'effects' && equippedCpEffect === item.id);
                const isLocked = cpLevel < item.requiredCpLevel;

                return (
                  <div
                    key={item.id}
                    className={`rounded-2xl p-3 border flex flex-col justify-between transition-all bg-white shadow-[0_4px_20px_rgba(15,23,42,0.06)] ${
                      isEquipped
                        ? 'border-[#F43F5E] ring-2 ring-rose-500/20'
                        : isOwned
                        ? 'border-indigo-200'
                        : 'border-[#E2E8F0] hover:border-rose-300'
                    }`}
                  >
                    <div className="text-center">
                      {/* Item Icon / Preview */}
                      <div className="w-14 h-14 mx-auto rounded-2xl bg-[#F1F5F9] border border-[#E2E8F0] flex items-center justify-center text-3xl my-1">
                        {item.icon}
                      </div>

                      <div className="text-xs font-black text-[#0F172A] truncate mt-1">
                        {item.name}
                      </div>
                      <div className="text-[10px] text-[#64748B] line-clamp-2 mt-0.5 min-h-[28px]">
                        {item.description}
                      </div>

                      {/* Unlock level requirement */}
                      <div className="mt-1 flex items-center justify-center">
                        {isLocked ? (
                          <span className="inline-flex items-center gap-1 text-[9px] font-bold text-amber-700 px-1.5 py-0.2 rounded bg-amber-50 border border-amber-200">
                            <Lock className="w-2.5 h-2.5" /> Requires CP LV.{item.requiredCpLevel}
                          </span>
                        ) : (
                          <span className="text-[9px] text-rose-600 font-semibold">
                            Unlocked for CP LV.{cpLevel}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Bottom Action */}
                    <div className="mt-3 pt-2 border-t border-[#E2E8F0]">
                      {isEquipped ? (
                        <button
                          disabled
                          className="w-full py-1.5 rounded-xl bg-rose-50 text-rose-600 border border-rose-200 text-xs font-bold flex items-center justify-center gap-1"
                        >
                          <Check className="w-3.5 h-3.5" /> Equipped
                        </button>
                      ) : isOwned ? (
                        <button
                          onClick={() => equipCpItem(item)}
                          className="w-full py-1.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white text-xs font-black transition-all active:scale-95 shadow-xs cursor-pointer"
                        >
                          Equip
                        </button>
                      ) : (
                        <button
                          onClick={() => buyCpStoreItem(item)}
                          disabled={isLocked}
                          className={`w-full py-1.5 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1 active:scale-95 tabular-nums ${
                            isLocked
                              ? 'bg-[#F1F5F9] text-[#64748B] cursor-not-allowed'
                              : 'bg-gradient-to-r from-sky-500 to-indigo-500 text-white hover:brightness-105 shadow-xs cursor-pointer'
                          }`}
                        >
                          <Gem className="w-3 h-3" />
                          <span>{item.price.toLocaleString()}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
        </div>
      </motion.div>

      <SendRelationshipCardModal
        card={selectedRelCard}
        onClose={() => setSelectedRelCard(null)}
      />
    </div>
  );
};
