import type { FloatingActionButtonProps } from '@integrated-systems/shared-ui-base';


export const FloatingActionButtonFactory = ({ BaseFab }: any) => {

  const positionSx = {
    'bottom-end': { bottom: 24, right: 24, left: 'auto', top: 'auto' },
    'bottom-start': { bottom: 24, left: 24, right: 'auto', top: 'auto' },
    'top-end': { top: 24, right: 24, left: 'auto', bottom: 'auto' },
    'top-start': { top: 24, left: 24, right: 'auto', bottom: 'auto' },
  };

  return function FloatingActionButton({
    icon,
    onClick,
    position = 'bottom-end',
    variant = 'primary',
    label,
    className = '',
  }: FloatingActionButtonProps) {
    return (
      <BaseFab
        color={variant === 'primary' ? 'primary' : 'default'}
        onClick={onClick}
        title={label}
        aria-label={label ?? undefined}
        className={className}
        sx={{
          position: 'fixed',
          zIndex: 1200,
          ...positionSx[position],
        }}
      >
        <span className="material-icons" style={{ fontSize: 28 }}>{icon}</span>
      </BaseFab>
    );
  }

}


