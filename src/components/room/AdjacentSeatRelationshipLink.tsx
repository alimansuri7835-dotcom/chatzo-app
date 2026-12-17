import React, { useMemo } from 'react';

export type RelationshipCardType = 'cp' | 'bestu' | 'sister' | 'brother' | 'homie';

interface RelationshipVisualTheme {
  type: RelationshipCardType;
  primaryColor: string;
  secondaryColor: string;
  glowColor: string;
  badgeBg: string;
  badgeBorder: string;
  textColor: string;
  centerIconSymbol: string;
  particleColor: string;
}

const THEME_MAP: Record<RelationshipCardType, RelationshipVisualTheme> = {
  cp: {
    type: 'cp',
    primaryColor: '#FF2E93',
    secondaryColor: '#FF65B2',
    glowColor: 'rgba(255, 46, 147, 0.65)',
    badgeBg: 'rgba(42, 10, 28, 0.88)',
    badgeBorder: '#FF65B2',
    textColor: '#FFD1EA',
    centerIconSymbol: '♥',
    particleColor: '#FF65B2',
  },
  bestu: {
    type: 'bestu',
    primaryColor: '#FFD700',
    secondaryColor: '#FFA500',
    glowColor: 'rgba(255, 215, 0, 0.65)',
    badgeBg: 'rgba(40, 30, 10, 0.88)',
    badgeBorder: '#FFD700',
    textColor: '#FFF4CC',
    centerIconSymbol: '★',
    particleColor: '#FFD700',
  },
  sister: {
    type: 'sister',
    primaryColor: '#D699FF',
    secondaryColor: '#C084FC',
    glowColor: 'rgba(214, 153, 255, 0.65)',
    badgeBg: 'rgba(35, 15, 45, 0.88)',
    badgeBorder: '#D699FF',
    textColor: '#F3E8FF',
    centerIconSymbol: '🦋',
    particleColor: '#D699FF',
  },
  brother: {
    type: 'brother',
    primaryColor: '#00D2FF',
    secondaryColor: '#1E88E5',
    glowColor: 'rgba(0, 210, 255, 0.65)',
    badgeBg: 'rgba(10, 30, 48, 0.88)',
    badgeBorder: '#00D2FF',
    textColor: '#E0F2FE',
    centerIconSymbol: '🛡',
    particleColor: '#00D2FF',
  },
  homie: {
    type: 'homie',
    primaryColor: '#00FF87',
    secondaryColor: '#00E5FF',
    glowColor: 'rgba(0, 255, 135, 0.65)',
    badgeBg: 'rgba(10, 40, 30, 0.88)',
    badgeBorder: '#00FF87',
    textColor: '#D1FAE5',
    centerIconSymbol: '⚡',
    particleColor: '#00FF87',
  },
};

interface AdjacentSeatRelationshipLinkProps {
  userAId?: string;
  userBId?: string;
  userARelationships?: any;
  userBRelationships?: any;
  userAUniqueId?: string;
  userBUniqueId?: string;
  seatWidthPx?: number;
}

/**
 * Normalizes user relationship entries into a Set of partner user IDs / uniqueIds.
 */
function extractUserRelationships(userObj: any): Map<string, RelationshipCardType> {
  const map = new Map<string, RelationshipCardType>();
  if (!userObj) return map;

  const rels = userObj.relationships || userObj.relation || userObj.bondedUsers;
  if (Array.isArray(rels)) {
    rels.forEach((r: any) => {
      if (!r) return;
      const pid = String(r.partnerId || r.userId || r.id || '').trim();
      const punique = String(r.partnerUniqueId || r.uniqueId || '').trim();
      const type = String(r.type || r.relationType || 'cp').toLowerCase().trim() as RelationshipCardType;
      const validTypes: RelationshipCardType[] = ['cp', 'bestu', 'sister', 'brother', 'homie'];
      const resolvedType = validTypes.includes(type) ? type : 'cp';

      if (pid) map.set(pid, resolvedType);
      if (punique) map.set(punique, resolvedType);
    });
  }

  // Also check direct object keys like cpPartnerId, bestuPartnerId, etc.
  if (userObj.cpPartnerId) map.set(String(userObj.cpPartnerId), 'cp');
  if (userObj.bestuPartnerId) map.set(String(userObj.bestuPartnerId), 'bestu');
  if (userObj.sisterPartnerId) map.set(String(userObj.sisterPartnerId), 'sister');
  if (userObj.brotherPartnerId) map.set(String(userObj.brotherPartnerId), 'brother');
  if (userObj.homiePartnerId) map.set(String(userObj.homiePartnerId), 'homie');

  return map;
}

export function detectRelationshipBetweenUsers(userA: any, userB: any): RelationshipCardType | null {
  if (!userA || !userB) return null;
  const idA = String(userA.id || '').trim();
  const uniqueA = String(userA.uniqueId || '').trim();
  const idB = String(userB.id || '').trim();
  const uniqueB = String(userB.uniqueId || '').trim();

  if (!idA || !idB || idA === idB) return null;

  const mapA = extractUserRelationships(userA);
  const mapB = extractUserRelationships(userB);

  // Check if B is in A's relationship list or A in B's relationship list
  if (idB && mapA.has(idB)) return mapA.get(idB)!;
  if (uniqueB && mapA.has(uniqueB)) return mapA.get(uniqueB)!;
  if (idA && mapB.has(idA)) return mapB.get(idA)!;
  if (uniqueA && mapB.has(uniqueA)) return mapB.get(uniqueA)!;

  return null;
}

export const AdjacentSeatRelationshipLink: React.FC<AdjacentSeatRelationshipLinkProps> = React.memo(({
  userAId,
  userBId,
  userARelationships,
  userBRelationships,
  userAUniqueId,
  userBUniqueId,
}) => {
  const relType = useMemo(() => {
    const userA = { id: userAId, uniqueId: userAUniqueId, relationships: userARelationships };
    const userB = { id: userBId, uniqueId: userBUniqueId, relationships: userBRelationships };
    return detectRelationshipBetweenUsers(userA, userB);
  }, [userAId, userBId, userARelationships, userBRelationships, userAUniqueId, userBUniqueId]);

  if (!relType) return null;

  const theme = THEME_MAP[relType] || THEME_MAP.cp;

  return (
    <div
      className="absolute top-1/2 -translate-y-1/2 -left-8 -right-8 h-10 pointer-events-none z-20 flex items-center justify-center overflow-visible select-none"
      style={{
        '--link-primary': theme.primaryColor,
        '--link-secondary': theme.secondaryColor,
        willChange: 'transform, opacity',
      } as React.CSSProperties}
    >
      {/* Animated Glowing Connection Line */}
      <div className="absolute inset-x-2 h-1 rounded-full overflow-hidden flex items-center justify-center">
        <div
          className="w-full h-full animate-pulse"
          style={{
            background: `linear-gradient(90deg, transparent, ${theme.primaryColor}, ${theme.secondaryColor}, ${theme.primaryColor}, transparent)`,
            boxShadow: `0 0 12px ${theme.glowColor}, 0 0 4px ${theme.secondaryColor}`,
          }}
        />
        {/* EKG / Pulse Beam Traveling Across */}
        <div
          className="absolute inset-0 w-1/3 h-full animate-[shimmerSlide_2s_infinite_linear]"
          style={{
            background: `linear-gradient(90deg, transparent, #FFFFFF, transparent)`,
            opacity: 0.85,
          }}
        />
      </div>

      {/* Floating Particles */}
      <div className="absolute inset-0 flex items-center justify-around pointer-events-none overflow-visible">
        <span
          className="absolute -top-3 left-1/4 text-xs animate-[floatUpParticle_2.2s_infinite_ease-in-out]"
          style={{ color: theme.particleColor, textShadow: `0 0 8px ${theme.glowColor}` }}
        >
          {theme.centerIconSymbol}
        </span>
        <span
          className="absolute top-4 right-1/4 text-[10px] animate-[floatUpParticle_1.8s_infinite_ease-in-out_0.4s]"
          style={{ color: theme.particleColor, textShadow: `0 0 8px ${theme.glowColor}` }}
        >
          ✦
        </span>
        <span
          className="absolute -top-2 right-1/3 text-[11px] animate-[floatUpParticle_2.5s_infinite_ease-in-out_0.9s]"
          style={{ color: theme.particleColor, textShadow: `0 0 8px ${theme.glowColor}` }}
        >
          {theme.centerIconSymbol}
        </span>
      </div>

      {/* Center 3D Glowing Badge / Icon */}
      <div
        className="relative z-30 px-2.5 py-1 rounded-full flex items-center justify-center gap-1 shadow-lg backdrop-blur-md animate-bounce duration-1000"
        style={{
          background: theme.badgeBg,
          border: `1.5px solid ${theme.badgeBorder}`,
          boxShadow: `0 0 16px ${theme.glowColor}, inset 0 0 6px ${theme.glowColor}`,
        }}
      >
        <span
          className="text-xs font-black animate-pulse"
          style={{ color: theme.primaryColor, filter: `drop-shadow(0 0 6px ${theme.glowColor})` }}
        >
          {theme.centerIconSymbol}
        </span>
        <span
          className="text-[9.5px] font-black uppercase tracking-widest"
          style={{ color: theme.textColor }}
        >
          {relType}
        </span>
      </div>

      {/* Embedded Keyframe Styles */}
      <style>{`
        @keyframes shimmerSlide {
          0% { transform: translateX(-150%); }
          100% { transform: translateX(250%); }
        }
        @keyframes floatUpParticle {
          0% { transform: translateY(6px) scale(0.8); opacity: 0; }
          50% { opacity: 1; transform: translateY(-8px) scale(1.2); }
          100% { transform: translateY(-20px) scale(0.7); opacity: 0; }
        }
      `}</style>
    </div>
  );
});

