import type { AvatarProps, BaseAvatarProps } from '../../../types';

export function AvatarFactory({
  BaseAvatar
}: {
  BaseAvatar: React.ComponentType<BaseAvatarProps>;
  }) {

  const sizeMap = { sm: 32, md: 40, lg: 48 };

  return function Avatar({ src, alt, initials, size = 'md', className = '' }: AvatarProps) {
    const sizeNum = sizeMap[size];
    const text = initials?.slice(0, 2).toUpperCase() ?? alt?.slice(0, 2).toUpperCase() ?? '?';

    return (
      <BaseAvatar
        src={src ?? undefined}
        alt={alt}
        className={className}
        sx={{ width: sizeNum, height: sizeNum, fontSize: size === 'sm' ? '0.75rem' : size === 'lg' ? '1rem' : '0.875rem' }}
      >
        {!src ? text : null}
      </BaseAvatar>
    );
  }
}
