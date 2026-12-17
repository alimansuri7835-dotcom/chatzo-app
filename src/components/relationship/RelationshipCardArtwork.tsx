import React, { useEffect, useState } from 'react';
import { RelationshipCardDefinition } from '../../config/relationshipSystemConfig';

interface RelationshipCardArtworkProps {
  card: RelationshipCardDefinition;
  className?: string;
  loading?: 'lazy' | 'eager';
}

/**
 * Renders a Relationship / CP Card image with `referrerPolicy="no-referrer"`
 * and a rich ornate gradient + emblem SVG fallback if the image ever fails to load.
 */
export const RelationshipCardArtwork: React.FC<RelationshipCardArtworkProps> = ({
  card,
  className = 'w-full h-full object-cover select-none',
  loading = 'lazy',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [card.imageUrl]);

  if (!card.imageUrl || imgFailed) {
    return (
      <div
        className={`w-full h-full flex flex-col items-center justify-center p-2 text-center bg-gradient-to-br ${card.gradient} relative overflow-hidden select-none`}
      >
        <div className="absolute inset-1 rounded-lg border border-amber-200/70 pointer-events-none" />
        <span className="text-2xl sm:text-3xl drop-shadow-[0_2px_8px_rgba(0,0,0,0.45)]">
          {card.icon}
        </span>
        <span className="mt-1 text-[9px] font-black uppercase tracking-wider text-amber-100 drop-shadow-xs">
          {card.label}
        </span>
        <span className="text-[7.5px] font-bold text-white/90 truncate max-w-full px-1">
          {card.cardName}
        </span>
      </div>
    );
  }

  return (
    <img
      src={card.imageUrl}
      alt={card.cardName}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      className={className}
    />
  );
};
