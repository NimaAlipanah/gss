import MuiAvatar from '@mui/material/Avatar';

export interface AvatarProps {
  src?: string | null;
  alt?: string;
  initials?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const sizeMap = { sm: 32, md: 40, lg: 48 };

export function Avatar({ src, alt, initials, size = 'md', className = '' }: AvatarProps) {
  const sizeNum = sizeMap[size];
  const text = initials?.slice(0, 2).toUpperCase() ?? alt?.slice(0, 2).toUpperCase() ?? '?';

  return (
    <MuiAvatar
      src={src ?? undefined}
      alt={alt}
      className={className}
      sx={{ width: sizeNum, height: sizeNum, fontSize: size === 'sm' ? '0.75rem' : size === 'lg' ? '1rem' : '0.875rem' }}
    >
      {!src ? text : null}
    </MuiAvatar>
  );
}
