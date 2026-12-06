import Image from 'next/image';
import Link from 'next/link';
import { cn } from '@/lib/utils';

/** The laurel monogram and the name, linking home. */
export function Wordmark({
  className,
  tone = 'ink',
  linked = true,
}: {
  className?: string;
  tone?: 'ink' | 'light';
  /** Off inside the app's sign-in browser, which shouldn't lead to the shop. */
  linked?: boolean;
}) {
  const Tag = linked ? Link : 'span';
  return (
    <Tag
      href="/"
      className={cn(
        'group inline-flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-md outline-offset-4',
        className,
      )}
    >
      <Image
        src="/brand-mark.svg"
        alt=""
        width={36}
        height={36}
        className="size-9 rounded-[10px] bg-noble p-0.5 transition-transform duration-300 group-hover:-rotate-6"
        priority
      />
      <span
        className={cn(
          'font-serif text-[1.35rem] font-semibold tracking-tight',
          tone === 'light' ? 'text-noble-paper' : 'text-noble-ink',
        )}
      >
        Exam Noble
      </span>
    </Tag>
  );
}
