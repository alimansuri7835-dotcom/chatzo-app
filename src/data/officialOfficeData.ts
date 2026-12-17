import { User } from '../types';

export interface HelpdeskTopic {
  id: string;
  icon: string;
  title: string;
  description: string;
  adminName: string;
  adminTitle: string;
  quickResolution: string;
}

export const OFFICIAL_HELPDESK_TOPICS: HelpdeskTopic[] = [
  {
    id: 'diamonds-recharge',
    icon: '💎',
    title: 'Diamonds & Recharge Support',
    description: 'Diamond not credited, UPI/Payment failed, or wallet recharge issues',
    adminName: 'Rohan Mehra',
    adminTitle: 'Diamonds & Billing Supervisor',
    quickResolution: 'Our billing desk directly verifies bank UTRs and adds missing Diamonds within 2-5 minutes.',
  },
  {
    id: 'mic-audio-issues',
    icon: '🎙️',
    title: 'Mic, Audio & Sound Glitches',
    description: 'Mic mute stuck, echo issues, robotic sound or room voice delay',
    adminName: 'Vikramaditya Roy',
    adminTitle: 'Audio Systems & Tech Lead',
    quickResolution: 'Check browser microphone permissions or tap the mic toggle twice to re-initialize the audio pipeline.',
  },
  {
    id: 'newbie-guidance',
    icon: '🌟',
    title: 'New User & Room Guidance',
    description: 'How to create rooms, level up, send gifts, or invite friends',
    adminName: 'Ananya Deshmukh',
    adminTitle: 'Community & Newbie Care Lead',
    quickResolution: 'Welcome to Chatzo! Complete Daily Missions under Profile/Room to earn free EXP, badges, and gifts.',
  },
  {
    id: 'report-misconduct',
    icon: '🛡️',
    title: 'Report User or Harassment',
    description: 'Report toxic speech, room rule violations, harassment or spamming',
    adminName: 'Priya Sen',
    adminTitle: 'Head of Trust, Safety & Ethics',
    quickResolution: 'Our Trust & Safety team monitors this room 24/7. Immediate seat locks & account bans are enforced.',
  },
  {
    id: 'vip-perks',
    icon: '👑',
    title: 'VIP Tiers & Subscription Query',
    description: 'Bronze, Silver, Gold, Platinum badges, entrance animation & frames',
    adminName: 'Simran Kaur',
    adminTitle: 'Host Onboarding & VIP Specialist',
    quickResolution: 'VIP badges update instantly on your Profile. High-tier VIPs get automatic glowing border room entrances!',
  },
  {
    id: 'tournament-teams',
    icon: '🏆',
    title: 'State Tournament & Teams',
    description: 'Team points, leaderboard ranks, Gujarat/Maharashtra team queries',
    adminName: 'Arjun Singhania',
    adminTitle: 'Tournament & Events Moderator',
    quickResolution: 'Check Tournament under Party tab to view your state team standing and contribute tournament points.',
  },
  {
    id: 'account-security',
    icon: '🔒',
    title: 'Account, Login & Vanity ID',
    description: 'Password reset, Unique ID change, profile verification badge',
    adminName: 'Kavita Verma',
    adminTitle: 'Anti-Fraud & Account Security',
    quickResolution: 'Chatzo will never ask for your password. Official verification badges are granted exclusively by our desk.',
  },
];

export const chatzoOfficialAdmins: User[] = [];
