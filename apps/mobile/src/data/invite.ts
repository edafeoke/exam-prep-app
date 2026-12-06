/**
 * Invite links open the public join page on the website, which explains the
 * app and links to the stores. No personal details go in the link.
 */
export function inviteUrl(websiteUrl: string | undefined, streak?: number) {
  if (!websiteUrl) return null;
  const url = new URL('/join', websiteUrl);
  if (streak && streak > 0) url.searchParams.set('streak', String(streak));
  return url.toString();
}

export function inviteMessage({
  appName,
  examName,
  streak,
  link,
}: {
  appName: string;
  examName?: string;
  streak?: number;
  link: string | null;
}) {
  const lead =
    streak && streak > 0
      ? `I'm on a ${streak}-day study streak on ${appName} 🔥`
      : `I'm preparing with ${appName} 📚`;
  const exam = examName ? ` for ${examName}` : '';
  const ask = `Join me${exam} and let's keep each other going.`;
  return [lead, ask, link].filter(Boolean).join('\n');
}
