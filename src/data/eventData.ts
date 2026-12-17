import { makePosterSvgDataUri } from '../utils/freshPlaceholders';

export interface ChatzoLiveEvent {
  id: string;
  title: string;
  type: 'tournament' | 'festival' | 'vip-rush' | 'state-war' | 'singing-war' | 'rocket-future';
  bannerImage: string;
  description: string;
  prizePool: string;
  startDate: string;
  endDate: string;
  stateScope: string;
  tag: string;
  status: 'active' | 'upcoming' | 'ended';
  participantsCount: number;
  entryRequirement: string;
  createdAt: string;
}

export const INITIAL_CHATZO_EVENTS: ChatzoLiveEvent[] = [
  {
    id: 'evt-season-4-mega',
    title: 'Chatzo All-India State War: Season 4',
    type: 'state-war',
    bannerImage: makePosterSvgDataUri('STATE WAR S4', '#4F46E5', '#7C3AED', '#F59E0B'),
    description: '15 States clash for the Supreme Crown! Send event gifts to propel your State to #1 on the national leaderboard.',
    prizePool: '15,000,000 💎 + State Champion Badge',
    startDate: '2026-09-20',
    endDate: '2026-10-05',
    stateScope: 'All India 🇮🇳',
    tag: 'OFFICIAL MEGA EVENT',
    status: 'active',
    participantsCount: 4820,
    entryRequirement: 'Open to All Users',
    createdAt: '2026-09-20T10:00:00Z',
  },
  {
    id: 'evt-rocket-rush',
    title: 'Rocket Future: Cosmic Jackpot War',
    type: 'rocket-future',
    bannerImage: makePosterSvgDataUri('ROCKET JACKPOT', '#0EA5E9', '#6366F1', '#FDE047'),
    description: 'Launch space rockets in chatrooms! Top room hosts and fuel contributors share the 50x jackpot pool.',
    prizePool: '5,000,000 💎 + Cosmic Halo Frame',
    startDate: '2026-09-22',
    endDate: '2026-09-30',
    stateScope: 'All India 🇮🇳',
    tag: 'HIGH ROLLER',
    status: 'active',
    participantsCount: 1940,
    entryRequirement: 'Level 5+',
    createdAt: '2026-09-22T08:00:00Z',
  },
  {
    id: 'evt-singing-star',
    title: 'Voice of Chatzo: Live Mic Battle',
    type: 'singing-war',
    bannerImage: makePosterSvgDataUri('MIC BATTLE', '#EC4899', '#8B5CF6', '#38BDF8'),
    description: 'Showcase your vocal talent on Party Room mic seats. Community votes determine the Golden Mic Winner.',
    prizePool: '2,500,000 💎 + Golden Mic Medal',
    startDate: '2026-09-24',
    endDate: '2026-10-02',
    stateScope: 'All India 🇮🇳',
    tag: 'VOICE BATTLE',
    status: 'active',
    participantsCount: 860,
    entryRequirement: 'Mic Enabled',
    createdAt: '2026-09-24T12:00:00Z',
  },
];

const CUSTOM_EVENTS_KEY = 'chatzo_custom_events';

export const getLiveEvents = (): ChatzoLiveEvent[] => {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = localStorage.getItem(CUSTOM_EVENTS_KEY);
      if (saved) {
        const parsed: ChatzoLiveEvent[] = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Merge custom with default, avoiding duplicate IDs
          const combined = [...parsed];
          INITIAL_CHATZO_EVENTS.forEach((e) => {
            if (!combined.some((item) => item.id === e.id)) {
              combined.push(e);
            }
          });
          return combined;
        }
      }
    }
  } catch {
    // fallback
  }
  return [...INITIAL_CHATZO_EVENTS];
};

export const addCustomEvent = (event: ChatzoLiveEvent): void => {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const current = getLiveEvents();
      const existingIdx = current.findIndex((e) => e.id === event.id);
      if (existingIdx >= 0) {
        current[existingIdx] = event;
      } else {
        current.unshift(event);
      }
      localStorage.setItem(CUSTOM_EVENTS_KEY, JSON.stringify(current));
    }
  } catch (err) {
    console.error('Failed to save custom event:', err);
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('chatzo-events-updated', { detail: event }));
  }
};
