import { site } from '@/lib/site';
import { cn } from '@/lib/utils';

function AppleGlyph() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-6" fill="currentColor">
      <path d="M16.37 12.6c-.02-2.3 1.88-3.4 1.96-3.46-1.07-1.56-2.73-1.78-3.32-1.8-1.41-.14-2.76.83-3.48.83-.72 0-1.82-.81-3-.79-1.54.02-2.96.9-3.76 2.27-1.6 2.78-.41 6.9 1.15 9.16.76 1.1 1.67 2.34 2.86 2.3 1.15-.05 1.58-.74 2.97-.74 1.38 0 1.77.74 2.98.72 1.24-.02 2.02-1.12 2.77-2.23.87-1.28 1.23-2.52 1.25-2.58-.03-.01-2.4-.92-2.42-3.66ZM14.1 5.86c.63-.77 1.06-1.83.94-2.89-.91.04-2.01.61-2.66 1.37-.58.67-1.09 1.76-.95 2.79 1.01.08 2.04-.51 2.67-1.27Z" />
    </svg>
  );
}

function PlayGlyph() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-6">
      <path fill="#34A853" d="M3.6 2.2 13.4 12l-9.8 9.8c-.36-.2-.6-.6-.6-1.07V3.27c0-.47.24-.87.6-1.07Z" />
      <path fill="#FBBC04" d="m16.7 8.7-3.3 3.3 3.3 3.3 3.73-2.12c.76-.43.76-1.53 0-1.96L16.7 8.7Z" />
      <path fill="#4285F4" d="M3.6 2.2c.3-.17.68-.2 1.04-.01l12.06 6.5-3.3 3.3L3.6 2.2Z" />
      <path fill="#EA4335" d="M13.4 12l3.3 3.3-12.06 6.5c-.36.2-.74.16-1.04-.01L13.4 12Z" />
    </svg>
  );
}

/**
 * Store badges from APP_STORE_URL and PLAY_STORE_URL. A store without a
 * link shows as "coming soon" instead of a broken button.
 */
export function StoreButtons({
  tone = 'dark',
  className,
}: {
  tone?: 'dark' | 'light';
  className?: string;
}) {
  const stores = [
    { name: 'App Store', caption: 'Download on the', url: site.stores.appStore, Glyph: AppleGlyph },
    { name: 'Google Play', caption: 'Get it on', url: site.stores.playStore, Glyph: PlayGlyph },
  ];
  const base =
    'flex min-w-48 items-center gap-3 rounded-xl px-4 py-2.5 transition-[transform,background-color] duration-200';
  const colours =
    tone === 'dark'
      ? 'bg-noble-ink text-noble-paper'
      : 'bg-noble-paper text-noble-ink';
  return (
    <div className={cn('flex flex-wrap gap-3', className)}>
      {stores.map(({ name, caption, url, Glyph }) =>
        url ? (
          <a
            key={name}
            href={url}
            className={cn(base, colours, 'hover:-translate-y-0.5')}
            rel="noopener"
          >
            <Glyph />
            <span className="flex flex-col leading-tight">
              <span className="text-[0.7rem] opacity-80">{caption}</span>
              <span className="text-[1.05rem] font-semibold">{name}</span>
            </span>
          </a>
        ) : (
          <div
            key={name}
            aria-label={`${name}: coming soon`}
            className={cn(
              base,
              'border border-dashed',
              tone === 'dark'
                ? 'border-noble-ink/30 text-noble-ink/70'
                : 'border-noble-paper/40 text-noble-paper/80',
            )}
          >
            <Glyph />
            <span className="flex flex-col leading-tight">
              <span className="text-[0.7rem]">Coming soon to</span>
              <span className="text-[1.05rem] font-semibold">{name}</span>
            </span>
          </div>
        ),
      )}
    </div>
  );
}
