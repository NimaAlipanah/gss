import type { SkeletonProps, BaseSkeletonProps } from '../../../types';


export function SkeletonFactory({ BaseSkeleton }: { BaseSkeleton: React.ComponentType<BaseSkeletonProps> }) {
  return function Skeleton({
    variant = 'text',
    width,
    height,
    animation = 'pulse',
    className = '',
  }: SkeletonProps) {
    return (
      <BaseSkeleton
        variant={variant}
        width={width}
        height={height}
        animation={animation === 'none' ? false : animation}
        className={className}
        aria-hidden
      />
    );
  }
}
