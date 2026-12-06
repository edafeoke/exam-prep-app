/**
 * Public details shown on the website. Everything that can change without a
 * code change comes from the environment; the defaults are clearly marked
 * stand-ins until the real details are set (see .env.example).
 */
const env = (name: string) => process.env[name]?.trim() || undefined;

export const site = {
  name: 'Exam Noble',
  tagline: 'Study smart. Score high.',
  description:
    'Exam Noble helps Nigerian students prepare for Common Entrance, Junior WAEC and Senior WAEC with timed mocks, worked solutions, daily practice and streaks that keep them going.',
  url: env('WEBSITE_URL') ?? env('NEXT_PUBLIC_WEBSITE_URL'),
  legalName: env('COMPANY_LEGAL_NAME') ?? 'Exam Noble',
  supportEmail: env('SUPPORT_EMAIL') ?? 'support@examnoble.com',
  supportPhone: env('SUPPORT_PHONE'),
  stores: {
    appStore: env('APP_STORE_URL'),
    playStore: env('PLAY_STORE_URL'),
  },
  social: [
    { label: 'Instagram', url: env('SOCIAL_INSTAGRAM_URL') },
    { label: 'X', url: env('SOCIAL_X_URL') },
    { label: 'TikTok', url: env('SOCIAL_TIKTOK_URL') },
    { label: 'Facebook', url: env('SOCIAL_FACEBOOK_URL') },
  ].filter((link): link is { label: string; url: string } => Boolean(link.url)),
  /** Last change to the legal pages; update with their text. */
  policiesUpdated: '6 December 2026',
};
