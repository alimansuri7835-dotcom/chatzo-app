import React from 'react';

interface GiftVisualIconProps {
  id?: string;
  name?: string;
  icon?: string;
  size?: number | string;
  className?: string;
}

export const GiftVisualIcon: React.FC<GiftVisualIconProps> = ({
  id = '',
  name = '',
  icon = '',
  size = 56,
  className = '',
}) => {
  const [imgFailed, setImgFailed] = React.useState(false);

  React.useEffect(() => {
    setImgFailed(false);
  }, [icon]);

  const normalizedName = (name || '').toLowerCase();
  const normalizedId = (id || '').toLowerCase();

  // ----------------------------------------------------
  // TARGET GIFTS ARTWORK (From Reference Design)
  // ----------------------------------------------------

  // 1. Rose
  if (normalizedName === 'rose' || normalizedId === 'gift-rose' || normalizedName.includes('crystal rose')) {
    return (
      <div className={`relative flex items-center justify-center select-none ${className}`} style={{ width: size, height: size }}>
        <svg viewBox="0 0 100 100" className="w-full h-full filter drop-shadow-[0_0_12px_rgba(244,63,94,0.8)]">
          <defs>
            <radialGradient id="roseCore" cx="50%" cy="40%" r="50%">
              <stop offset="0%" stopColor="#fda4af" />
              <stop offset="40%" stopColor="#e11d48" />
              <stop offset="85%" stopColor="#9f1239" />
              <stop offset="100%" stopColor="#4c0519" />
            </radialGradient>
            <linearGradient id="roseStem" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#4ade80" />
              <stop offset="100%" stopColor="#15803d" />
            </linearGradient>
          </defs>
          {/* Stem & Leaves */}
          <path d="M 50 65 Q 46 80 44 94" stroke="url(#roseStem)" strokeWidth="4" strokeLinecap="round" fill="none" />
          <path d="M 48 76 Q 32 72 30 64 Q 42 66 48 76 Z" fill="#22c55e" stroke="#15803d" strokeWidth="0.8" />
          <path d="M 46 82 Q 62 80 64 72 Q 52 74 46 82 Z" fill="#22c55e" stroke="#15803d" strokeWidth="0.8" />
          {/* Outer Petals */}
          <path d="M 24 45 C 20 28, 42 20, 50 26 C 58 20, 80 28, 76 45 C 72 65, 28 65, 24 45 Z" fill="#be123c" />
          <path d="M 28 42 C 24 30, 42 24, 50 29 C 58 24, 76 30, 72 42 C 68 58, 32 58, 28 42 Z" fill="url(#roseCore)" />
          {/* Middle Petal Folds */}
          <path d="M 34 38 C 34 26, 66 26, 66 38 C 64 50, 36 50, 34 38 Z" fill="#f43f5e" />
          <path d="M 38 34 C 42 26, 58 26, 62 34 C 60 44, 40 44, 38 34 Z" fill="#fb7185" />
          {/* Center Rose Spiral */}
          <path d="M 44 32 C 46 28, 54 28, 56 32 C 54 38, 46 38, 44 32 Z" fill="#ffe4e6" />
          {/* Sparkles */}
          <circle cx="34" cy="28" r="1.5" fill="#fff" />
          <circle cx="68" cy="30" r="1.2" fill="#fef08a" />
        </svg>
      </div>
    );
  }

  // 2. Heart
  if (normalizedName === 'heart' || normalizedId === 'gift-heart') {
    return (
      <div className={`relative flex items-center justify-center select-none ${className}`} style={{ width: size, height: size }}>
        <svg viewBox="0 0 100 100" className="w-full h-full filter drop-shadow-[0_0_15px_rgba(236,72,153,0.9)]">
          <defs>
            <radialGradient id="heartPink" cx="40%" cy="35%" r="60%">
              <stop offset="0%" stopColor="#fdf2f8" />
              <stop offset="30%" stopColor="#f472b6" />
              <stop offset="70%" stopColor="#db2777" />
              <stop offset="100%" stopColor="#831843" />
            </radialGradient>
          </defs>
          {/* Soft outer glow */}
          <path d="M 50 82 C 18 60, 12 30, 30 18 C 42 10, 50 24, 50 24 C 50 24, 58 10, 70 18 C 88 30, 82 60, 50 82 Z" fill="#f43f5e" opacity="0.3" transform="scale(1.08) translate(-4, -4)" />
          {/* Main 3D Heart */}
          <path d="M 50 82 C 18 60, 12 30, 30 18 C 42 10, 50 24, 50 24 C 50 24, 58 10, 70 18 C 88 30, 82 60, 50 82 Z" fill="url(#heartPink)" stroke="#fbcfe8" strokeWidth="1.5" />
          {/* Specular curved highlights */}
          <path d="M 28 26 C 24 34, 26 44, 30 50" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" fill="none" opacity="0.8" />
          <circle cx="34" cy="24" r="2.5" fill="#ffffff" />
          <polygon points="72,26 73,29 76,29 74,31 75,34 72,32 69,34 70,31 68,29 71,29" fill="#fef08a" />
        </svg>
      </div>
    );
  }

  // 3. Chocolate
  if (normalizedName === 'chocolate' || normalizedId === 'gift-chocolate') {
    return (
      <div className={`relative flex items-center justify-center select-none ${className}`} style={{ width: size, height: size }}>
        <svg viewBox="0 0 100 100" className="w-full h-full filter drop-shadow-[0_0_12px_rgba(245,158,11,0.7)]">
          <defs>
            <linearGradient id="chocBox" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#f43f5e" />
              <stop offset="60%" stopColor="#be123c" />
              <stop offset="100%" stopColor="#4c0519" />
            </linearGradient>
            <linearGradient id="chocGold" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="50%" stopColor="#eab308" />
              <stop offset="100%" stopColor="#854d0e" />
            </linearGradient>
          </defs>
          {/* Heart shaped box bottom & lid */}
          <path d="M 50 80 C 22 62, 16 36, 32 24 C 42 16, 50 28, 50 28 C 50 28, 58 16, 68 24 C 84 36, 78 62, 50 80 Z" fill="url(#chocBox)" stroke="url(#chocGold)" strokeWidth="2.5" />
          {/* Inner dark chocolate bed */}
          <path d="M 50 74 C 28 58, 24 38, 36 28 C 44 22, 50 32, 50 32 C 50 32, 56 22, 64 28 C 76 38, 72 58, 50 74 Z" fill="#2e1065" opacity="0.6" />
          {/* Individual truffles / pralines */}
          <circle cx="38" cy="40" r="5" fill="#451a03" stroke="#d97706" strokeWidth="1" />
          <rect x="46" y="36" width="8" height="8" rx="2" fill="#78350f" stroke="#fef08a" strokeWidth="0.8" />
          <circle cx="62" cy="42" r="5" fill="#451a03" stroke="#f43f5e" strokeWidth="1" />
          <circle cx="44" cy="54" r="5.5" fill="#78350f" stroke="#d97706" strokeWidth="1" />
          <circle cx="56" cy="54" r="5" fill="#451a03" stroke="#fef08a" strokeWidth="1" />
          {/* Golden Ribbon Bow */}
          <path d="M 28 26 Q 50 48 72 70" stroke="url(#chocGold)" strokeWidth="3" fill="none" />
          <path d="M 72 26 Q 50 48 28 70" stroke="url(#chocGold)" strokeWidth="3" fill="none" />
          <circle cx="50" cy="48" r="4.5" fill="url(#chocGold)" stroke="#fff" strokeWidth="1" />
        </svg>
      </div>
    );
  }

  // 4. Kiss
  if (normalizedName === 'kiss' || normalizedId === 'gift-kiss') {
    return (
      <div className={`relative flex items-center justify-center select-none ${className}`} style={{ width: size, height: size }}>
        <svg viewBox="0 0 100 100" className="w-full h-full filter drop-shadow-[0_0_15px_rgba(244,63,94,0.9)]">
          <defs>
            <linearGradient id="kissGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#f43f5e" />
              <stop offset="40%" stopColor="#e11d48" />
              <stop offset="80%" stopColor="#9f1239" />
              <stop offset="100%" stopColor="#4c0519" />
            </linearGradient>
          </defs>
          {/* Upper Lip */}
          <path d="M 16 52 C 24 38, 38 32, 50 40 C 62 32, 76 38, 84 52 C 70 48, 58 54, 50 48 C 42 54, 30 48, 16 52 Z" fill="url(#kissGrad)" stroke="#fecdd3" strokeWidth="1" />
          {/* Lower Lip */}
          <path d="M 18 53 C 28 50, 40 54, 50 54 C 60 54, 72 50, 82 53 C 78 72, 64 76, 50 76 C 36 76, 22 72, 18 53 Z" fill="url(#kissGrad)" stroke="#fecdd3" strokeWidth="1" />
          {/* Wet specular highlights */}
          <path d="M 38 60 Q 50 64 62 60" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" fill="none" opacity="0.75" />
          <path d="M 32 42 Q 38 38 44 42" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" fill="none" opacity="0.8" />
          <path d="M 56 42 Q 62 38 68 42" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" fill="none" opacity="0.8" />
          <circle cx="50" cy="62" r="1.5" fill="#fff" />
        </svg>
      </div>
    );
  }

  // 5. Cake
  if (normalizedName === 'cake' || normalizedId === 'gift-cake') {
    return (
      <div className={`relative flex items-center justify-center select-none ${className}`} style={{ width: size, height: size }}>
        <svg viewBox="0 0 100 100" className="w-full h-full filter drop-shadow-[0_0_12px_rgba(251,191,36,0.8)]">
          <defs>
            <linearGradient id="cakeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fff1f2" />
              <stop offset="40%" stopColor="#fbcfe8" />
              <stop offset="100%" stopColor="#f43f5e" />
            </linearGradient>
            <linearGradient id="flameGrad" x1="0%" y1="100%" x2="0%" y2="0%">
              <stop offset="0%" stopColor="#f97316" />
              <stop offset="60%" stopColor="#eab308" />
              <stop offset="100%" stopColor="#fef08a" />
            </linearGradient>
          </defs>
          {/* Stand / Plate */}
          <ellipse cx="50" cy="84" rx="42" ry="7" fill="#64748b" opacity="0.5" />
          <ellipse cx="50" cy="82" rx="38" ry="6" fill="#f8fafc" stroke="#e2e8f0" strokeWidth="1.5" />
          {/* Bottom Cake Tier */}
          <path d="M 20 62 L 20 76 C 20 82, 80 82, 80 76 L 80 62 Z" fill="url(#cakeGrad)" stroke="#f472b6" strokeWidth="1" />
          <ellipse cx="50" cy="62" rx="30" ry="7" fill="#fdf2f8" stroke="#f472b6" strokeWidth="1" />
          {/* Frosting drips */}
          <path d="M 20 62 Q 25 68 30 62 Q 35 70 40 62 Q 45 68 50 62 Q 55 70 60 62 Q 65 68 70 62 Q 75 70 80 62" stroke="#fff" strokeWidth="2.5" fill="none" />
          {/* Top Tier */}
          <path d="M 30 46 L 30 56 C 30 62, 70 62, 70 56 L 70 46 Z" fill="url(#cakeGrad)" stroke="#f472b6" strokeWidth="1" />
          <ellipse cx="50" cy="46" rx="20" ry="5.5" fill="#fdf2f8" stroke="#f472b6" strokeWidth="1" />
          {/* Strawberries */}
          <circle cx="40" cy="44" r="3.5" fill="#e11d48" stroke="#881337" strokeWidth="0.5" />
          <circle cx="50" cy="43" r="4" fill="#e11d48" stroke="#881337" strokeWidth="0.5" />
          <circle cx="60" cy="44" r="3.5" fill="#e11d48" stroke="#881337" strokeWidth="0.5" />
          {/* Birthday Candle */}
          <rect x="48.5" y="24" width="3" height="15" fill="#38bdf8" rx="1.5" />
          {/* Candle Flame */}
          <path d="M 50 14 C 47 19, 47 23, 50 24 C 53 23, 53 19, 50 14 Z" fill="url(#flameGrad)" />
          <circle cx="50" cy="21" r="1.5" fill="#ffffff" />
        </svg>
      </div>
    );
  }

  // 6. Diamond
  if (normalizedName === 'diamond' || normalizedId === 'gift-diamond' || normalizedName.includes('celestial diamond')) {
    return (
      <div className={`relative flex items-center justify-center select-none ${className}`} style={{ width: size, height: size }}>
        <svg viewBox="0 0 100 100" className="w-full h-full filter drop-shadow-[0_0_15px_rgba(56,189,248,0.9)]">
          <defs>
            <linearGradient id="diaBody" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#bae6fd" />
              <stop offset="35%" stopColor="#38bdf8" />
              <stop offset="70%" stopColor="#0284c7" />
              <stop offset="100%" stopColor="#0c4a6e" />
            </linearGradient>
          </defs>
          {/* Diamond Polygon Outer */}
          <polygon points="50,15 82,38 50,85 18,38" fill="url(#diaBody)" stroke="#f0f9ff" strokeWidth="2" strokeLinejoin="round" />
          {/* Table / Top Facets */}
          <polygon points="32,38 50,15 68,38" fill="#e0f2fe" opacity="0.8" />
          <polygon points="18,38 32,38 50,15" fill="#38bdf8" opacity="0.6" />
          <polygon points="82,38 68,38 50,15" fill="#38bdf8" opacity="0.6" />
          {/* Pavilion / Bottom Facets */}
          <polygon points="50,85 32,38 50,38" fill="#0369a1" opacity="0.7" />
          <polygon points="50,85 68,38 50,38" fill="#0284c7" opacity="0.85" />
          <polygon points="50,85 18,38 32,38" fill="#0c4a6e" opacity="0.9" />
          <polygon points="50,85 82,38 68,38" fill="#0c4a6e" opacity="0.9" />
          {/* Starburst glint */}
          <polygon points="32,38 34,42 38,42 35,44 36,48 32,45 28,48 29,44 26,42 30,42" fill="#ffffff" />
          <circle cx="68" cy="38" r="2.5" fill="#ffffff" />
        </svg>
      </div>
    );
  }

  // 7. Rocket
  if (normalizedName === 'rocket' || normalizedId === 'gift-rocket' || normalizedName.includes('space rocket')) {
    return (
      <div className={`relative flex items-center justify-center select-none ${className}`} style={{ width: size, height: size }}>
        <svg viewBox="0 0 100 100" className="w-full h-full filter drop-shadow-[0_0_15px_rgba(249,115,22,0.85)]">
          <defs>
            <linearGradient id="rocketBody" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="40%" stopColor="#e2e8f0" />
              <stop offset="100%" stopColor="#94a3b8" />
            </linearGradient>
            <linearGradient id="jetFire" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="40%" stopColor="#f97316" />
              <stop offset="100%" stopColor="#dc2626" stopOpacity="0" />
            </linearGradient>
          </defs>
          {/* Exhaust Flames */}
          <path d="M 44 65 Q 40 82 48 94 Q 52 86 52 94 Q 60 82 56 65 Z" fill="url(#jetFire)" />
          <path d="M 47 66 Q 46 76 50 84 Q 54 76 53 66 Z" fill="#fef08a" />
          {/* Left / Right Thruster Fins */}
          <path d="M 36 50 L 22 68 L 38 66 Z" fill="#e11d48" stroke="#be123c" strokeWidth="1" />
          <path d="M 64 50 L 78 68 L 62 66 Z" fill="#e11d48" stroke="#be123c" strokeWidth="1" />
          {/* Main Fuselage */}
          <path d="M 50 14 C 40 28, 38 52, 40 66 L 60 66 C 62 52, 60 28, 50 14 Z" fill="url(#rocketBody)" stroke="#cbd5e1" strokeWidth="1.5" />
          {/* Nosecone tip */}
          <path d="M 50 14 C 44 24, 43 30, 43 32 L 57 32 C 57 30, 56 24, 50 14 Z" fill="#e11d48" />
          {/* Porthole window */}
          <circle cx="50" cy="42" r="7" fill="#0284c7" stroke="#38bdf8" strokeWidth="2" />
          <circle cx="48" cy="40" r="2.5" fill="#ffffff" opacity="0.8" />
          {/* Center stripe */}
          <rect x="48" y="52" width="4" height="12" fill="#e11d48" rx="1" />
        </svg>
      </div>
    );
  }

  // 8. Crown
  if (normalizedName === 'crown' || normalizedId === 'gift-crown' || normalizedName.includes('imperial crown')) {
    return (
      <div className={`relative flex items-center justify-center select-none ${className}`} style={{ width: size, height: size }}>
        <svg viewBox="0 0 100 100" className="w-full h-full filter drop-shadow-[0_0_15px_rgba(251,191,36,0.9)]">
          <defs>
            <linearGradient id="goldCrown" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="40%" stopColor="#eab308" />
              <stop offset="70%" stopColor="#ca8a04" />
              <stop offset="100%" stopColor="#854d0e" />
            </linearGradient>
          </defs>
          {/* Base band */}
          <path d="M 18 70 C 18 68, 82 68, 82 70 L 80 78 C 80 80, 20 80, 20 78 Z" fill="url(#goldCrown)" stroke="#fef08a" strokeWidth="1.2" />
          {/* Crown Peaks */}
          <path d="M 18 70 L 14 36 L 34 50 L 50 24 L 66 50 L 86 36 L 82 70 Z" fill="url(#goldCrown)" stroke="#fef08a" strokeWidth="1.5" strokeLinejoin="round" />
          {/* Velvet cushion inside */}
          <path d="M 22 68 C 24 50, 76 50, 78 68 Z" fill="#9f1239" opacity="0.4" />
          {/* Jewels on peaks */}
          <circle cx="14" cy="36" r="3.5" fill="#f8fafc" stroke="#eab308" strokeWidth="1" />
          <circle cx="50" cy="24" r="5" fill="#ef4444" stroke="#fef08a" strokeWidth="1.5" />
          <circle cx="86" cy="36" r="3.5" fill="#f8fafc" stroke="#eab308" strokeWidth="1" />
          {/* Band Rubies & Sapphires */}
          <circle cx="28" cy="74" r="3" fill="#38bdf8" />
          <circle cx="50" cy="74" r="3.5" fill="#ef4444" />
          <circle cx="72" cy="74" r="3" fill="#38bdf8" />
          {/* Sparkles */}
          <polygon points="50,38 52,43 56,43 53,46 54,50 50,47 46,50 47,46 44,43 48,43" fill="#ffffff" />
        </svg>
      </div>
    );
  }

  // 9. Super Car / Luxury Car / Racing Car / Motorcycle
  if (
    normalizedName.includes('super car') ||
    normalizedName.includes('supercar') ||
    normalizedId.includes('super-car') ||
    normalizedId.includes('luxury-car') ||
    normalizedName.includes('racing car') ||
    normalizedName.includes('motorcycle')
  ) {
    const isNeon = normalizedName.includes('neon') || normalizedId.includes('neon');
    const isRacing = normalizedName.includes('racing') || normalizedId.includes('racing');
    const isBike = normalizedName.includes('motorcycle') || normalizedId.includes('motorcycle');

    if (isBike) {
      return (
        <div className={`relative flex items-center justify-center select-none ${className}`} style={{ width: size, height: size }}>
          <svg viewBox="0 0 100 100" className="w-full h-full filter drop-shadow-[0_0_12px_rgba(239,68,68,0.8)]">
            {/* Motorcycle Wheels */}
            <circle cx="26" cy="66" r="14" fill="#0f172a" stroke="#ef4444" strokeWidth="3" />
            <circle cx="26" cy="66" r="8" fill="#1e293b" stroke="#64748b" strokeWidth="1" />
            <circle cx="74" cy="66" r="14" fill="#0f172a" stroke="#ef4444" strokeWidth="3" />
            <circle cx="74" cy="66" r="8" fill="#1e293b" stroke="#64748b" strokeWidth="1" />
            {/* Body Frame */}
            <path d="M 26 66 L 46 50 L 66 50 L 74 66" stroke="#e2e8f0" strokeWidth="3" fill="none" />
            <path d="M 40 44 L 56 44 L 64 36 L 50 36 Z" fill="#ef4444" stroke="#fca5a5" strokeWidth="1" />
            <path d="M 52 36 L 68 36 L 76 48 L 62 48 Z" fill="#b91c1c" />
            {/* Handlebar & Windscreen */}
            <path d="M 66 36 L 68 28 L 74 34" stroke="#38bdf8" strokeWidth="2.5" fill="none" />
            {/* Headlight beam */}
            <polygon points="76,46 94,40 94,52" fill="#fef08a" opacity="0.6" />
          </svg>
        </div>
      );
    }

    const primaryColor = isNeon ? '#06b6d4' : isRacing ? '#6366f1' : '#dc2626';
    const accentColor = isNeon ? '#38bdf8' : isRacing ? '#a855f7' : '#f87171';

    return (
      <div className={`relative flex items-center justify-center select-none ${className}`} style={{ width: size, height: size }}>
        <svg viewBox="0 0 100 100" className="w-full h-full filter drop-shadow-[0_0_15px_rgba(239,68,68,0.85)]">
          <defs>
            <linearGradient id="carBodyGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={accentColor} />
              <stop offset="60%" stopColor={primaryColor} />
              <stop offset="100%" stopColor="#0f172a" />
            </linearGradient>
          </defs>
          {/* Ground Neon Glow */}
          <ellipse cx="50" cy="74" rx="42" ry="6" fill={primaryColor} opacity="0.4" />
          {/* Wheels */}
          <ellipse cx="28" cy="68" rx="9" ry="9" fill="#090d16" stroke="#94a3b8" strokeWidth="2" />
          <circle cx="28" cy="68" r="4" fill="#cbd5e1" />
          <ellipse cx="72" cy="68" rx="9" ry="9" fill="#090d16" stroke="#94a3b8" strokeWidth="2" />
          <circle cx="72" cy="68" r="4" fill="#cbd5e1" />
          {/* Lower Chassis */}
          <path d="M 12 66 L 22 66 C 24 60, 32 60, 34 66 L 66 66 C 68 60, 76 60, 78 66 L 88 66 C 92 64, 90 56, 82 54 L 68 50 L 56 38 L 40 38 L 26 50 L 14 56 C 10 60, 10 64, 12 66 Z" fill="url(#carBodyGrad)" stroke="#fecaca" strokeWidth="1" />
          {/* Windshield & Cabin */}
          <path d="M 38 40 L 54 40 L 64 50 L 30 50 Z" fill="#0f172a" stroke="#38bdf8" strokeWidth="1" />
          {/* Headlights */}
          <polygon points="12,56 16,56 15,60 11,60" fill="#fef08a" />
          <polygon points="86,56 88,56 90,60 86,60" fill="#fef08a" />
        </svg>
      </div>
    );
  }

  // 10. Castle
  if (normalizedName === 'castle' || normalizedId === 'gift-castle') {
    return (
      <div className={`relative flex items-center justify-center select-none ${className}`} style={{ width: size, height: size }}>
        <svg viewBox="0 0 100 100" className="w-full h-full filter drop-shadow-[0_0_15px_rgba(192,132,252,0.9)]">
          <defs>
            <linearGradient id="castleArtGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fbcfe8" />
              <stop offset="35%" stopColor="#c084fc" />
              <stop offset="70%" stopColor="#6366f1" />
              <stop offset="100%" stopColor="#0f172a" />
            </linearGradient>
          </defs>
          {/* Base Wall */}
          <rect x="24" y="52" width="52" height="32" rx="3" fill="url(#castleArtGrad)" stroke="#fdf4ff" strokeWidth="1" />
          {/* Battlements */}
          <rect x="24" y="48" width="6" height="6" fill="#c084fc" />
          <rect x="36" y="48" width="6" height="6" fill="#c084fc" />
          <rect x="58" y="48" width="6" height="6" fill="#c084fc" />
          <rect x="70" y="48" width="6" height="6" fill="#c084fc" />
          {/* Main Tower & Spire */}
          <rect x="42" y="34" width="16" height="32" fill="url(#castleArtGrad)" stroke="#fdf4ff" strokeWidth="0.8" />
          <polygon points="50,14 38,34 62,34" fill="#ec4899" stroke="#fef08a" strokeWidth="1" />
          {/* Left Tower */}
          <rect x="18" y="42" width="12" height="30" fill="url(#castleArtGrad)" />
          <polygon points="24,24 16,42 32,42" fill="#38bdf8" />
          {/* Right Tower */}
          <rect x="70" y="42" width="12" height="30" fill="url(#castleArtGrad)" />
          <polygon points="76,24 68,42 84,42" fill="#38bdf8" />
          {/* Gate */}
          <path d="M 44 84 C 44 68, 56 68, 56 84 Z" fill="#090514" stroke="#fef08a" strokeWidth="1.2" />
          {/* Flags */}
          <path d="M 50 14 L 50 8 L 56 11 Z" fill="#fef08a" />
          {/* Fireworks Sparks */}
          <circle cx="28" cy="18" r="1.5" fill="#fef08a" />
          <circle cx="72" cy="18" r="1.5" fill="#f472b6" />
        </svg>
      </div>
    );
  }

  // 11. Galaxy
  if (normalizedName === 'galaxy' || normalizedId === 'gift-galaxy') {
    return (
      <div className={`relative flex items-center justify-center select-none ${className}`} style={{ width: size, height: size }}>
        <svg viewBox="0 0 100 100" className="w-full h-full filter drop-shadow-[0_0_16px_rgba(168,85,247,0.95)]">
          <defs>
            <radialGradient id="galCore" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="30%" stopColor="#c084fc" />
              <stop offset="70%" stopColor="#7c3aed" />
              <stop offset="100%" stopColor="#090514" stopOpacity="0" />
            </radialGradient>
          </defs>
          {/* Cosmic Glow */}
          <circle cx="50" cy="50" r="42" fill="url(#galCore)" opacity="0.8" />
          {/* Spiral Arms */}
          <ellipse cx="50" cy="50" rx="38" ry="14" fill="none" stroke="#a855f7" strokeWidth="5" transform="rotate(-30 50 50)" opacity="0.8" />
          <ellipse cx="50" cy="50" rx="32" ry="10" fill="none" stroke="#38bdf8" strokeWidth="3" transform="rotate(-30 50 50)" opacity="0.9" />
          <ellipse cx="50" cy="50" rx="22" ry="6" fill="none" stroke="#f472b6" strokeWidth="2.5" transform="rotate(-30 50 50)" />
          {/* Supernova Nucleus */}
          <circle cx="50" cy="50" r="8" fill="#ffffff" />
          <circle cx="50" cy="50" r="14" fill="#e9d5ff" opacity="0.6" />
          {/* Stars */}
          <circle cx="28" cy="36" r="1.5" fill="#fff" />
          <circle cx="68" cy="62" r="1.8" fill="#fef08a" />
          <circle cx="76" cy="38" r="1.2" fill="#38bdf8" />
          <circle cx="22" cy="60" r="1.2" fill="#f472b6" />
        </svg>
      </div>
    );
  }

  // 12. Universe
  if (normalizedName === 'universe' || normalizedId === 'gift-universe') {
    return (
      <div className={`relative flex items-center justify-center select-none ${className}`} style={{ width: size, height: size }}>
        <svg viewBox="0 0 100 100" className="w-full h-full filter drop-shadow-[0_0_16px_rgba(56,189,248,0.95)]">
          <defs>
            <linearGradient id="planetGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="40%" stopColor="#6366f1" />
              <stop offset="80%" stopColor="#4338ca" />
              <stop offset="100%" stopColor="#1e1b4b" />
            </linearGradient>
            <linearGradient id="ringGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="50%" stopColor="#ec4899" />
              <stop offset="100%" stopColor="#38bdf8" />
            </linearGradient>
          </defs>
          {/* Back half of ring */}
          <path d="M 12 50 C 12 36, 88 36, 88 50" stroke="url(#ringGrad)" strokeWidth="6" fill="none" opacity="0.6" transform="rotate(-22 50 50)" />
          {/* Planet Sphere */}
          <circle cx="50" cy="50" r="26" fill="url(#planetGrad)" stroke="#c7d2fe" strokeWidth="1" />
          {/* Atmosphere bands */}
          <path d="M 28 44 Q 50 36 72 44" stroke="#818cf8" strokeWidth="2.5" fill="none" opacity="0.6" />
          <path d="M 26 56 Q 50 48 74 56" stroke="#c084fc" strokeWidth="2.5" fill="none" opacity="0.6" />
          {/* Front half of ring */}
          <path d="M 88 50 C 88 64, 12 64, 12 50" stroke="url(#ringGrad)" strokeWidth="6" fill="none" transform="rotate(-22 50 50)" />
          {/* Satellite moon */}
          <circle cx="76" cy="30" r="4.5" fill="#fef08a" stroke="#ca8a04" strokeWidth="0.8" />
          <circle cx="24" cy="68" r="3" fill="#f472b6" />
        </svg>
      </div>
    );
  }

  // 13. Private Jet
  if (normalizedName.includes('jet') || normalizedId.includes('jet')) {
    return (
      <div className={`relative flex items-center justify-center select-none ${className}`} style={{ width: size, height: size }}>
        <svg viewBox="0 0 100 100" className="w-full h-full filter drop-shadow-[0_0_12px_rgba(168,85,247,0.7)]">
          <path d="M 14 74 L 84 24 L 78 20 L 46 44 L 28 34 L 20 40 L 34 52 L 20 62 Z" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.5" />
          {/* Wing */}
          <polygon points="46,44 70,68 62,70 38,52" fill="#c084fc" stroke="#a855f7" strokeWidth="1" />
          {/* Windows */}
          <circle cx="50" cy="40" r="1.8" fill="#0284c7" />
          <circle cx="56" cy="36" r="1.8" fill="#0284c7" />
          <circle cx="62" cy="32" r="1.8" fill="#0284c7" />
        </svg>
      </div>
    );
  }

  // 14. Bronze Steed / Bright Riser
  if (normalizedName.includes('steed') || normalizedName.includes('riser') || normalizedId.includes('steed') || normalizedId.includes('riser')) {
    const isGold = normalizedName.includes('riser');
    return (
      <div className={`relative flex items-center justify-center select-none ${className}`} style={{ width: size, height: size }}>
        <svg viewBox="0 0 100 100" className="w-full h-full filter drop-shadow-[0_0_15px_rgba(245,158,11,0.85)]">
          <defs>
            <linearGradient id="steedGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={isGold ? '#fef08a' : '#fed7aa'} />
              <stop offset="50%" stopColor={isGold ? '#eab308' : '#d97706'} />
              <stop offset="100%" stopColor={isGold ? '#854d0e' : '#7c2d12'} />
            </linearGradient>
          </defs>
          {/* Rearing Stallion Silhouette with Golden Glow */}
          <path d="M 34 82 L 38 68 Q 42 54 48 48 Q 50 34 44 26 Q 52 22 60 28 Q 66 32 64 42 Q 62 48 68 56 Q 74 66 70 82 Q 64 74 58 72 Q 46 72 34 82 Z" fill="url(#steedGrad)" stroke="#fef08a" strokeWidth="1.2" />
          {isGold && (
            /* Pegasus Wings */
            <path d="M 52 46 Q 34 22 20 28 Q 32 44 48 52" fill="#fde047" stroke="#ca8a04" strokeWidth="1" />
          )}
          {/* Mane */}
          <path d="M 44 26 Q 38 34 42 42" stroke="#fef08a" strokeWidth="3" fill="none" />
        </svg>
      </div>
    );
  }

  // 15. Cruise Date
  if (normalizedName.includes('cruise') || normalizedId.includes('cruise')) {
    return (
      <div className={`relative flex items-center justify-center select-none ${className}`} style={{ width: size, height: size }}>
        <svg viewBox="0 0 100 100" className="w-full h-full filter drop-shadow-[0_0_14px_rgba(56,189,248,0.8)]">
          {/* Waves */}
          <path d="M 12 78 Q 30 72 50 78 Q 70 84 88 78" stroke="#38bdf8" strokeWidth="3" fill="none" />
          {/* Hull */}
          <path d="M 18 64 L 82 64 L 76 74 L 26 74 Z" fill="#0f172a" stroke="#e2e8f0" strokeWidth="1.5" />
          {/* Decks */}
          <rect x="28" y="52" width="46" height="12" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1" />
          <rect x="36" y="42" width="30" height="10" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1" />
          {/* Porthole lights */}
          <circle cx="34" cy="58" r="1.5" fill="#fef08a" />
          <circle cx="42" cy="58" r="1.5" fill="#fef08a" />
          <circle cx="50" cy="58" r="1.5" fill="#fef08a" />
          <circle cx="58" cy="58" r="1.5" fill="#fef08a" />
          <circle cx="66" cy="58" r="1.5" fill="#fef08a" />
          {/* Smokestack */}
          <rect x="42" y="34" width="6" height="8" fill="#ef4444" />
        </svg>
      </div>
    );
  }

  // 16. Romantic Helicopter / Official Helicopter
  if (normalizedName.includes('helicopter') || normalizedId.includes('helicopter')) {
    return (
      <div className={`relative flex items-center justify-center select-none ${className}`} style={{ width: size, height: size }}>
        <svg viewBox="0 0 100 100" className="w-full h-full filter drop-shadow-[0_0_15px_rgba(244,63,94,0.9)]">
          <defs>
            <linearGradient id="heliBodyGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#f43f5e" />
              <stop offset="40%" stopColor="#831843" />
              <stop offset="100%" stopColor="#eab308" />
            </linearGradient>
          </defs>
          {/* Rotor disc */}
          <ellipse cx="48" cy="24" rx="36" ry="4" fill="none" stroke="#fef08a" strokeWidth="1.8" opacity="0.8" />
          {/* Mast */}
          <rect x="46" y="24" width="4" height="8" fill="#eab308" />
          {/* Fuselage */}
          <ellipse cx="46" cy="46" rx="22" ry="14" fill="url(#heliBodyGrad)" stroke="#fef08a" strokeWidth="1.5" />
          {/* Windshield */}
          <path d="M 52 38 Q 66 42 66 50 L 52 50 Z" fill="#38bdf8" opacity="0.8" />
          {/* Tail boom */}
          <path d="M 26 44 L 10 38 L 10 32 L 14 36 Z" fill="#eab308" />
          {/* Landing Skids */}
          <path d="M 32 64 L 62 64" stroke="#fef08a" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="38" y1="56" x2="36" y2="64" stroke="#eab308" strokeWidth="1.5" />
          <line x1="56" y1="56" x2="54" y2="64" stroke="#eab308" strokeWidth="1.5" />
        </svg>
      </div>
    );
  }

  // 1. Moonlight Shell (Legacy)
  if (normalizedName.includes('shell') || normalizedId.includes('shell')) {
    return (
      <div
        className={`relative flex items-center justify-center select-none ${className}`}
        style={{ width: size, height: size }}
      >
        <svg viewBox="0 0 100 100" className="w-full h-full filter drop-shadow-[0_0_12px_rgba(251,191,36,0.65)]">
          <defs>
            <radialGradient id="shellGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#fef08a" stopOpacity="1" />
              <stop offset="40%" stopColor="#f59e0b" stopOpacity="0.8" />
              <stop offset="100%" stopColor="#d97706" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="shellBack" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="40%" stopColor="#0284c7" />
              <stop offset="100%" stopColor="#0f172a" />
            </linearGradient>
            <linearGradient id="pearlGrad" x1="20%" y1="20%" x2="80%" y2="80%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="30%" stopColor="#fef08a" />
              <stop offset="70%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
          </defs>
          {/* Shell outer base */}
          <ellipse cx="50" cy="72" rx="38" ry="16" fill="#0369a1" opacity="0.4" />
          {/* Back shell fan */}
          <path
            d="M 20 62 C 14 36, 32 16, 50 14 C 68 16, 86 36, 80 62 C 70 70, 30 70, 20 62 Z"
            fill="url(#shellBack)"
            stroke="#7dd3fc"
            strokeWidth="1.5"
          />
          {/* Shell ridges */}
          <path d="M 50 14 Q 50 42 50 64" stroke="#bae6fd" strokeWidth="1.2" fill="none" opacity="0.8" />
          <path d="M 36 18 Q 42 42 45 64" stroke="#38bdf8" strokeWidth="1" fill="none" opacity="0.7" />
          <path d="M 64 18 Q 58 42 55 64" stroke="#38bdf8" strokeWidth="1" fill="none" opacity="0.7" />
          <path d="M 26 28 Q 36 46 40 64" stroke="#0284c7" strokeWidth="1" fill="none" opacity="0.6" />
          <path d="M 74 28 Q 64 46 60 64" stroke="#0284c7" strokeWidth="1" fill="none" opacity="0.6" />
          {/* Front shell lip */}
          <path
            d="M 16 64 C 20 80, 80 80, 84 64 C 80 60, 20 60, 16 64 Z"
            fill="url(#shellBack)"
            stroke="#e0f2fe"
            strokeWidth="1.5"
          />
          {/* Glowing Pearl */}
          <circle cx="50" cy="58" r="18" fill="url(#shellGlow)" />
          <circle cx="50" cy="58" r="11" fill="url(#pearlGrad)" stroke="#fef9c3" strokeWidth="1" />
          <circle cx="47" cy="54" r="3.5" fill="#ffffff" opacity="0.9" />
          {/* Sparkles */}
          <polygon points="50,34 52,40 58,40 53,44 55,50 50,46 45,50 47,44 42,40 48,40" fill="#fef08a" />
          <polygon points="68,46 69,49 72,49 70,51 71,54 68,52 65,54 66,51 64,49 67,49" fill="#ffffff" />
          <polygon points="32,48 33,51 36,51 34,53 35,56 32,54 29,56 30,53 28,51 31,51" fill="#ffffff" />
        </svg>
      </div>
    );
  }

  // 2. Autumn Tide Coral
  if (normalizedName.includes('coral') || normalizedId.includes('coral')) {
    return (
      <div
        className={`relative flex items-center justify-center select-none ${className}`}
        style={{ width: size, height: size }}
      >
        <svg viewBox="0 0 100 100" className="w-full h-full filter drop-shadow-[0_0_12px_rgba(56,189,248,0.7)]">
          <defs>
            <linearGradient id="coralGrad" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#1e1b4b" />
              <stop offset="35%" stopColor="#4338ca" />
              <stop offset="70%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#c084fc" />
            </linearGradient>
            <linearGradient id="tipGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#f472b6" />
              <stop offset="100%" stopColor="#e879f9" />
            </linearGradient>
          </defs>
          {/* Base */}
          <ellipse cx="50" cy="84" rx="26" ry="7" fill="#1e1b4b" opacity="0.6" />
          {/* Center branch */}
          <path
            d="M 48 84 Q 50 60 48 44 Q 46 28 50 16 Q 54 28 52 44 Q 54 62 52 84 Z"
            fill="url(#coralGrad)"
          />
          {/* Left branches */}
          <path
            d="M 49 68 Q 38 60 32 46 Q 28 34 32 24 Q 36 34 38 48 Q 44 58 49 68 Z"
            fill="url(#coralGrad)"
          />
          <path
            d="M 36 50 Q 24 46 18 36 Q 16 28 20 22 Q 24 30 28 40 Q 32 46 36 50 Z"
            fill="url(#coralGrad)"
          />
          {/* Right branches */}
          <path
            d="M 51 68 Q 62 60 68 46 Q 72 34 68 24 Q 64 34 62 48 Q 56 58 51 68 Z"
            fill="url(#coralGrad)"
          />
          <path
            d="M 64 50 Q 76 46 82 36 Q 84 28 80 22 Q 76 30 72 40 Q 68 46 64 50 Z"
            fill="url(#coralGrad)"
          />
          {/* Glowing bulb tips */}
          <circle cx="50" cy="16" r="4.5" fill="url(#tipGrad)" />
          <circle cx="32" cy="24" r="3.8" fill="url(#tipGrad)" />
          <circle cx="68" cy="24" r="3.8" fill="url(#tipGrad)" />
          <circle cx="20" cy="22" r="3.2" fill="url(#tipGrad)" />
          <circle cx="80" cy="22" r="3.2" fill="url(#tipGrad)" />
          {/* Sea bubbles */}
          <circle cx="38" cy="38" r="2" fill="#bae6fd" opacity="0.8" />
          <circle cx="62" cy="36" r="2" fill="#bae6fd" opacity="0.8" />
          <circle cx="48" cy="28" r="1.5" fill="#fbcfe8" opacity="0.8" />
        </svg>
      </div>
    );
  }

  // 3. Star Wave Conch
  if (normalizedName.includes('conch') || normalizedId.includes('conch')) {
    return (
      <div
        className={`relative flex items-center justify-center select-none ${className}`}
        style={{ width: size, height: size }}
      >
        <svg viewBox="0 0 100 100" className="w-full h-full filter drop-shadow-[0_0_12px_rgba(217,119,6,0.65)]">
          <defs>
            <linearGradient id="conchGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="30%" stopColor="#fbbf24" />
              <stop offset="70%" stopColor="#b45309" />
              <stop offset="100%" stopColor="#1e3a8a" />
            </linearGradient>
            <linearGradient id="waveRing" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#c084fc" />
            </linearGradient>
          </defs>
          {/* Cosmic water swirl ring */}
          <path
            d="M 18 52 C 16 28, 76 18, 84 46 C 90 70, 32 84, 18 52 Z"
            fill="none"
            stroke="url(#waveRing)"
            strokeWidth="3.5"
            strokeDasharray="4 2"
            opacity="0.85"
          />
          {/* Spiral conch shell body */}
          <path
            d="M 68 24 C 82 38, 78 72, 54 82 C 34 88, 22 76, 26 58 C 30 42, 50 32, 68 24 Z"
            fill="url(#conchGrad)"
            stroke="#fef08a"
            strokeWidth="1.5"
          />
          {/* Conch spiral folds */}
          <path d="M 64 28 C 50 36, 38 48, 36 62" stroke="#fef9c3" strokeWidth="1.8" fill="none" />
          <path d="M 56 34 C 44 42, 38 52, 40 68" stroke="#fef08a" strokeWidth="1.4" fill="none" />
          <path d="M 48 42 C 40 50, 42 60, 46 72" stroke="#fbbf24" strokeWidth="1.2" fill="none" />
          {/* Conch spire tip */}
          <polygon points="68,24 82,14 74,28" fill="#fef08a" stroke="#d97706" strokeWidth="1" />
          {/* Stars on wave */}
          <polygon points="26,34 27.5,38 31.5,38 28.5,40.5 29.5,44.5 26,42 22.5,44.5 23.5,40.5 20.5,38 24.5,38" fill="#fef08a" />
          <polygon points="76,68 77.5,71 80.5,71 78,73 79,76 76,74 73,76 74,73 71.5,71 74.5,71" fill="#bae6fd" />
        </svg>
      </div>
    );
  }

  // 4. Golden Wave Moon
  if (normalizedName.includes('wave moon') || normalizedId.includes('golden-moon') || normalizedName.includes('golden wave')) {
    return (
      <div
        className={`relative flex items-center justify-center select-none ${className}`}
        style={{ width: size, height: size }}
      >
        <svg viewBox="0 0 100 100" className="w-full h-full filter drop-shadow-[0_0_14px_rgba(251,191,36,0.75)]">
          <defs>
            <linearGradient id="moonGold" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="30%" stopColor="#fef08a" />
              <stop offset="70%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
            <linearGradient id="splashWave" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#0284c7" />
              <stop offset="45%" stopColor="#38bdf8" />
              <stop offset="85%" stopColor="#fef08a" />
              <stop offset="100%" stopColor="#ffffff" />
            </linearGradient>
          </defs>
          {/* Crescent Moon */}
          <path
            d="M 52 14 C 74 14, 86 36, 82 58 C 78 80, 56 86, 42 84 C 64 80, 72 58, 62 38 C 56 28, 44 20, 52 14 Z"
            fill="url(#moonGold)"
            stroke="#fef9c3"
            strokeWidth="1.2"
          />
          {/* Swirling tidal wave cradling the moon */}
          <path
            d="M 16 72 C 22 52, 44 48, 54 58 C 62 66, 56 78, 44 80 C 30 82, 18 84, 16 72 Z"
            fill="url(#splashWave)"
            opacity="0.85"
          />
          <path
            d="M 12 76 C 24 64, 46 62, 58 72 C 68 80, 52 88, 38 88 C 22 88, 12 84, 12 76 Z"
            fill="url(#splashWave)"
            opacity="0.9"
          />
          {/* Water droplets & splash pearls */}
          <circle cx="28" cy="50" r="3" fill="#bae6fd" />
          <circle cx="38" cy="42" r="2.5" fill="#fef08a" />
          <circle cx="58" cy="50" r="2" fill="#ffffff" />
          <circle cx="70" cy="30" r="2.5" fill="#fef08a" />
          {/* Sparkles */}
          <polygon points="54,22 55.5,26 59.5,26 56.5,28.5 57.5,32.5 54,30 50.5,32.5 51.5,28.5 48.5,26 52.5,26" fill="#ffffff" />
        </svg>
      </div>
    );
  }

  // 5. Azure Heart Chest
  if (normalizedName.includes('chest') || normalizedId.includes('chest') || normalizedName.includes('azure heart')) {
    return (
      <div
        className={`relative flex items-center justify-center select-none ${className}`}
        style={{ width: size, height: size }}
      >
        <svg viewBox="0 0 100 100" className="w-full h-full filter drop-shadow-[0_0_14px_rgba(56,189,248,0.8)]">
          <defs>
            <linearGradient id="chestBody" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="40%" stopColor="#0369a1" />
              <stop offset="100%" stopColor="#082f49" />
            </linearGradient>
            <linearGradient id="goldTrims" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="50%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
            <linearGradient id="heartJewel" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="30%" stopColor="#67e8f9" />
              <stop offset="80%" stopColor="#0284c7" />
              <stop offset="100%" stopColor="#1e3a8a" />
            </linearGradient>
          </defs>
          {/* Chest Base */}
          <rect x="20" y="46" width="60" height="36" rx="6" fill="url(#chestBody)" stroke="url(#goldTrims)" strokeWidth="2.5" />
          {/* Chest Lid */}
          <path
            d="M 18 46 C 18 30, 82 30, 82 46 Z"
            fill="url(#chestBody)"
            stroke="url(#goldTrims)"
            strokeWidth="2.5"
          />
          {/* Gold Ribs */}
          <line x1="36" y1="36" x2="36" y2="82" stroke="url(#goldTrims)" strokeWidth="2.2" />
          <line x1="64" y1="36" x2="64" y2="82" stroke="url(#goldTrims)" strokeWidth="2.2" />
          {/* Glowing Heart Diamond Gem Lock */}
          <path
            d="M 50 64 L 40 54 A 7 7 0 0 1 50 48 A 7 7 0 0 1 60 54 Z"
            fill="url(#heartJewel)"
            stroke="#fef08a"
            strokeWidth="1.5"
          />
          {/* Diamond sparkle */}
          <circle cx="48" cy="52" r="2" fill="#ffffff" />
          <polygon points="50,42 51.5,45 54.5,45 52,47 53,50 50,48 47,50 48,47 45.5,45 48.5,45" fill="#fef08a" />
        </svg>
      </div>
    );
  }

  // 6. Moon Boat of Stars
  if (normalizedName.includes('boat') || normalizedId.includes('boat') || normalizedName.includes('stars')) {
    return (
      <div
        className={`relative flex items-center justify-center select-none ${className}`}
        style={{ width: size, height: size }}
      >
        <svg viewBox="0 0 100 100" className="w-full h-full filter drop-shadow-[0_0_14px_rgba(192,132,252,0.8)]">
          <defs>
            <linearGradient id="boatMoon" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="50%" stopColor="#e879f9" />
              <stop offset="100%" stopColor="#6366f1" />
            </linearGradient>
            <linearGradient id="cloudStars" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#312e81" />
              <stop offset="50%" stopColor="#818cf8" />
              <stop offset="100%" stopColor="#c084fc" />
            </linearGradient>
          </defs>
          {/* Cloud cushion */}
          <path
            d="M 22 74 C 18 68, 30 58, 42 62 C 50 56, 68 56, 74 64 C 84 64, 88 74, 80 80 C 66 84, 30 84, 22 74 Z"
            fill="url(#cloudStars)"
            opacity="0.85"
          />
          {/* Moon boat body */}
          <path
            d="M 16 34 C 20 68, 78 72, 84 38 C 76 60, 32 58, 24 38 Z"
            fill="url(#boatMoon)"
            stroke="#fef9c3"
            strokeWidth="1.5"
          />
          {/* Mast and sail banner */}
          <line x1="50" y1="20" x2="50" y2="56" stroke="#fef08a" strokeWidth="2" />
          <path d="M 50 22 Q 68 30 50 44 Z" fill="#e879f9" opacity="0.9" stroke="#fef08a" strokeWidth="1" />
          {/* Glowing lantern */}
          <circle cx="18" cy="38" r="4" fill="#fef08a" />
          <circle cx="82" cy="40" r="4" fill="#fef08a" />
          {/* Stars */}
          <polygon points="50,14 51.5,17 54.5,17 52,19 53,22 50,20 47,22 48,19 45.5,17 48.5,17" fill="#ffffff" />
          <polygon points="70,26 71,28 73,28 71.5,29.5 72,31.5 70,30 68,31.5 68.5,29.5 67,28 69,28" fill="#fef08a" />
        </svg>
      </div>
    );
  }

  // 7. Pearl Dolphin
  if (normalizedName.includes('dolphin') || normalizedId.includes('dolphin')) {
    return (
      <div
        className={`relative flex items-center justify-center select-none ${className}`}
        style={{ width: size, height: size }}
      >
        <svg viewBox="0 0 100 100" className="w-full h-full filter drop-shadow-[0_0_15px_rgba(244,114,182,0.85)]">
          <defs>
            <linearGradient id="dolphinBody" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fdf4ff" />
              <stop offset="35%" stopColor="#f472b6" />
              <stop offset="75%" stopColor="#c084fc" />
              <stop offset="100%" stopColor="#38bdf8" />
            </linearGradient>
            <linearGradient id="starRing" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="100%" stopColor="#ec4899" />
            </linearGradient>
          </defs>
          {/* Cosmic jumping hoop ring */}
          <ellipse cx="50" cy="50" rx="36" ry="18" fill="none" stroke="url(#starRing)" strokeWidth="3" transform="rotate(-25 50 50)" />
          {/* Dolphin Body Leaping Upward */}
          <path
            d="M 24 74 C 20 62, 34 44, 48 30 C 58 20, 74 16, 80 24 C 84 30, 78 40, 68 48 C 54 58, 40 68, 32 78 C 26 80, 24 76, 24 74 Z"
            fill="url(#dolphinBody)"
            stroke="#fbcfe8"
            strokeWidth="1.5"
          />
          {/* Dorsal Fin */}
          <path d="M 56 26 C 60 16, 68 20, 64 30 Z" fill="#ec4899" />
          {/* Pectoral Fin */}
          <path d="M 58 40 C 66 48, 62 56, 52 46 Z" fill="#c084fc" />
          {/* Flukes / Tail */}
          <path d="M 26 76 C 18 72, 14 80, 16 86 C 22 84, 26 80, 26 76 Z" fill="#f472b6" />
          <path d="M 28 78 C 24 84, 26 92, 32 90 C 32 84, 30 80, 28 78 Z" fill="#38bdf8" />
          {/* Snout & Eye */}
          <circle cx="76" cy="24" r="1.8" fill="#1e1b4b" />
          <circle cx="76.5" cy="23.5" r="0.6" fill="#ffffff" />
          {/* Star sparkles */}
          <polygon points="76,12 77.5,15 80.5,15 78,17 79,20 76,18 73,20 74,17 71.5,15 74.5,15" fill="#fef08a" />
          <polygon points="36,28 37,30 39,30 37.5,31.5 38,33.5 36,32 34,33.5 34.5,31.5 33,30 35,30" fill="#ffffff" />
        </svg>
      </div>
    );
  }

  // 8. Jellyfish Fairy Castle
  if (
    normalizedName.includes('jellyfish') ||
    normalizedId.includes('jellyfish') ||
    normalizedName.includes('fairy castle')
  ) {
    return (
      <div
        className={`relative flex items-center justify-center select-none ${className}`}
        style={{ width: size, height: size }}
      >
        <svg viewBox="0 0 100 100" className="w-full h-full filter drop-shadow-[0_0_15px_rgba(168,85,247,0.85)]">
          <defs>
            <linearGradient id="castleGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fbcfe8" />
              <stop offset="35%" stopColor="#c084fc" />
              <stop offset="70%" stopColor="#6366f1" />
              <stop offset="100%" stopColor="#0f172a" />
            </linearGradient>
            <linearGradient id="jellyDome" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#67e8f9" />
              <stop offset="100%" stopColor="#ec4899" />
            </linearGradient>
          </defs>
          {/* Castle Base Walls */}
          <rect x="28" y="52" width="44" height="32" rx="4" fill="url(#castleGrad)" stroke="#e9d5ff" strokeWidth="1.2" />
          {/* Main Center Tower */}
          <rect x="42" y="36" width="16" height="28" fill="url(#castleGrad)" stroke="#e9d5ff" strokeWidth="1" />
          <polygon points="50,18 40,36 60,36" fill="#ec4899" stroke="#fbcfe8" strokeWidth="1" />
          {/* Left Spire */}
          <rect x="24" y="44" width="12" height="24" fill="url(#castleGrad)" />
          <polygon points="30,28 22,44 38,44" fill="#38bdf8" />
          {/* Right Spire */}
          <rect x="64" y="44" width="12" height="24" fill="url(#castleGrad)" />
          <polygon points="70,28 62,44 78,44" fill="#38bdf8" />
          {/* Castle Arch Gate */}
          <path d="M 46 84 C 46 72, 54 72, 54 84 Z" fill="#090514" stroke="#fbcfe8" strokeWidth="1" />
          {/* Floating Jellyfish Left */}
          <path d="M 14 30 C 14 22, 26 22, 26 30 Z" fill="url(#jellyDome)" opacity="0.9" />
          <path d="M 16 30 Q 18 38 17 44 M 20 30 Q 20 38 21 44 M 24 30 Q 22 38 24 44" stroke="#67e8f9" strokeWidth="0.8" fill="none" />
          {/* Floating Jellyfish Right */}
          <path d="M 74 24 C 74 16, 86 16, 86 24 Z" fill="url(#jellyDome)" opacity="0.9" />
          <path d="M 76 24 Q 78 32 77 38 M 80 24 Q 80 32 81 38 M 84 24 Q 82 32 84 38" stroke="#f472b6" strokeWidth="0.8" fill="none" />
          {/* Sparkles */}
          <polygon points="50,12 51.5,15 54.5,15 52,17 53,20 50,18 47,20 48,17 45.5,15 48.5,15" fill="#fef08a" />
        </svg>
      </div>
    );
  }

  // 8.5. If gift has custom image/URL icon
  if (
    !imgFailed &&
    icon &&
    typeof icon === 'string' &&
    (icon.startsWith('http') || icon.startsWith('data:') || icon.startsWith('/') || icon.startsWith('blob:'))
  ) {
    return (
      <div
        className={`relative flex items-center justify-center select-none overflow-hidden ${className}`}
        style={{ width: size, height: size }}
      >
        <img
          src={icon}
          alt={name}
          onError={() => setImgFailed(true)}
          className="w-full h-full object-contain filter drop-shadow-[0_2px_8px_rgba(0,0,0,0.6)]"
          referrerPolicy="no-referrer"
        />
      </div>
    );
  }

  // Fallback icon when image path fails to load cleanly
  if (imgFailed) {
    const emojiFallback =
      normalizedName.includes('kiss') ? '💋' :
      normalizedName.includes('rose') ? '🌹' :
      normalizedName.includes('heart') ? '💖' :
      normalizedName.includes('crown') ? '👑' :
      normalizedName.includes('car') ? '🏎️' :
      '🎁';
    if (emojiFallback !== '🎁') {
      return (
        <div
          className={`relative flex items-center justify-center select-none ${className}`}
          style={{ width: size, height: size }}
        >
          <span
            className="filter drop-shadow-[0_2px_8px_rgba(0,0,0,0.6)] select-none leading-none"
            style={{ fontSize: typeof size === 'number' ? `${Math.round(size * 0.65)}px` : '32px' }}
          >
            {emojiFallback}
          </span>
        </div>
      );
    }
  }

  // 9. If gift has custom emoji icon
  if (icon && icon !== '🎁') {
    return (
      <div
        className={`relative flex items-center justify-center select-none ${className}`}
        style={{ width: size, height: size }}
      >
        <span
          className="filter drop-shadow-[0_2px_8px_rgba(0,0,0,0.6)] select-none leading-none"
          style={{ fontSize: typeof size === 'number' ? `${Math.round(size * 0.65)}px` : '32px' }}
        >
          {icon}
        </span>
      </div>
    );
  }

  // 10. Universal Fallback: 3D Royal Mystery Gift Box
  return (
    <div
      className={`relative flex items-center justify-center select-none ${className}`}
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 100 100" className="w-full h-full filter drop-shadow-[0_0_15px_rgba(236,72,153,0.85)]">
        <defs>
          <linearGradient id="boxGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#f43f5e" />
            <stop offset="50%" stopColor="#c026d3" />
            <stop offset="100%" stopColor="#4f46e5" />
          </linearGradient>
          <linearGradient id="goldRibbon" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="50%" stopColor="#eab308" />
            <stop offset="100%" stopColor="#a16207" />
          </linearGradient>
        </defs>
        {/* Box Body */}
        <rect x="22" y="44" width="56" height="42" rx="6" fill="url(#boxGrad)" stroke="#fbcfe8" strokeWidth="1.5" />
        {/* Box Lid */}
        <rect x="18" y="32" width="64" height="14" rx="4" fill="url(#boxGrad)" stroke="#fbcfe8" strokeWidth="1.5" />
        {/* Vertical Gold Ribbon */}
        <rect x="45" y="32" width="10" height="54" fill="url(#goldRibbon)" />
        {/* Horizontal Gold Ribbon */}
        <rect x="18" y="36" width="64" height="6" fill="url(#goldRibbon)" />
        {/* Ribbon Bow Left */}
        <ellipse cx="40" cy="24" rx="12" ry="7" transform="rotate(-25 40 24)" fill="url(#goldRibbon)" stroke="#fef08a" strokeWidth="1" />
        {/* Ribbon Bow Right */}
        <ellipse cx="60" cy="24" rx="12" ry="7" transform="rotate(25 60 24)" fill="url(#goldRibbon)" stroke="#fef08a" strokeWidth="1" />
        {/* Center Ribbon Knot */}
        <circle cx="50" cy="26" r="4.5" fill="#fef08a" stroke="#ca8a04" strokeWidth="1" />
        {/* Sparkles */}
        <polygon points="76,20 77.5,23 80.5,23 78,25 79,28 76,26 73,28 74,25 71.5,23 74.5,23" fill="#fef08a" />
        <polygon points="26,62 27,64 29,64 27.5,65.5 28,67.5 26,66 24,67.5 24.5,65.5 23,64 25,64" fill="#ffffff" />
      </svg>
    </div>
  );
};
