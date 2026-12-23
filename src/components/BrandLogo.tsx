import { clsx } from 'clsx';

export function BrandLogo({
  size = 'md',
  showName = true,
  inverse = false,
  className,
}: {
  size?: 'sm' | 'md' | 'lg';
  showName?: boolean;
  inverse?: boolean;
  className?: string;
}) {
  const imageSize = {
    sm: 'h-9 w-9 rounded-xl',
    md: 'h-11 w-11 rounded-2xl',
    lg: 'h-14 w-14 rounded-[18px]',
  }[size];

  const nameSize = {
    sm: 'text-lg',
    md: 'text-lg',
    lg: 'text-xl',
  }[size];

  return (
    <div className={clsx('flex items-center gap-3', className)}>
      <img
        src="/icons/icon-192.png?v=4"
        alt=""
        className={clsx(imageSize, 'shrink-0 object-cover shadow-[0_5px_16px_rgba(0,35,55,0.28)]')}
      />
      {showName ? <span className={clsx('app-wordmark', nameSize, inverse ? 'text-white' : 'text-ink')}>SaveX</span> : null}
    </div>
  );
}
