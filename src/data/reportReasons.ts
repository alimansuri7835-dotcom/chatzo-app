import { ReportReasonOption } from '../types';

export const REPORT_REASON_OPTIONS: ReportReasonOption[] = [
  {
    id: 'inappropriate_language',
    label: 'Inappropriate / Vulgar Language',
    description: 'Profanity, verbal hostility, cursing, or offensive verbal attacks in room/chat.',
    icon: '💬',
  },
  {
    id: 'harassment_bullying',
    label: 'Harassment & Bullying',
    description: 'Targeted intimidation, stalking, repetitive insults, or personal threats.',
    icon: '🛡️',
  },
  {
    id: 'mic_abuse',
    label: 'Audio Disturbance & Mic Abuse',
    description: 'Screaming into mic, distorted soundboards, echo loops, or unauthorized music blasting.',
    icon: '🔊',
  },
  {
    id: 'spam_scam',
    label: 'Spam, External Links & Scams',
    description: 'Selling unauthorized coins, phishing links, repetitive promo, or bot spam.',
    icon: '📢',
  },
  {
    id: 'sexual_content',
    label: 'Sexual or Explicit Content',
    description: 'NSFW remarks, suggestive profile photos, sexual solicitation, or inappropriate audio.',
    icon: '🔞',
  },
  {
    id: 'hate_speech',
    label: 'Hate Speech & Discrimination',
    description: 'Racist, xenophobic, religious slurs, or discriminatory attacks against protected groups.',
    icon: '⚠️',
  },
  {
    id: 'underage_safety',
    label: 'Underage Safety Concern',
    description: 'Suspected underage user or behavior endangering minors.',
    icon: '🚸',
  },
  {
    id: 'other',
    label: 'Other Inappropriate Behavior',
    description: 'Any other behavior violating community guidelines or room harmony.',
    icon: '📝',
  },
];
