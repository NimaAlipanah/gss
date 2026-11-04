import { useState } from 'react';
import type { SpeedDialProps } from '../../../types';


const positionMap = {
  'bottom-end': { bottom: 16, right: 16, left: 'auto', top: 'auto' },
  'bottom-start': { bottom: 16, left: 16, right: 'auto', top: 'auto' },
  'top-end': { top: 16, right: 16, left: 'auto', bottom: 'auto' },
  'top-start': { top: 16, left: 16, right: 'auto', bottom: 'auto' },
};

export function SpeedDialFactory({
  BaseSpeedDial,
  BaseSpeedDialAction,
}: {
  BaseSpeedDial: React.ComponentType<any>;
  BaseSpeedDialAction: React.ComponentType<any>;
}) {
  return function SpeedDial({
    actions,
    mainIcon = 'add',
    position = 'bottom-end',
    direction = 'up',
    className = '',
  }: SpeedDialProps) {
    const [open, setOpen] = useState(false);
    return (
      <BaseSpeedDial
        ariaLabel="منوی عملیات"
        icon={<span className="material-icons" style={{ fontSize: 28 }}>{mainIcon}</span>}
        onClose={() => setOpen(false)}
        onOpen={() => setOpen(true)}
        open={open}
        direction={direction}
        className={className}
        sx={{ position: 'fixed', zIndex: 1200, ...positionMap[position] }}
      >
        {actions.map((action) => (
          <BaseSpeedDialAction
            key={action.id}
            icon={<span className="material-icons">{action.icon}</span>}
            tooltipTitle={action.label}
            onClick={() => {
              action.onClick();
              setOpen(false);
            }}
          />
        ))}
      </BaseSpeedDial>
    );
  };
}
