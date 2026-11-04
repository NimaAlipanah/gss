import type { BottomNavigationProps } from '../../../types';


export function BottomNavigationFactory({
  BaseBottomNavigation,
  BaseBottomNavigationAction,
}: {
  BaseBottomNavigation: React.ComponentType<any>;
  BaseBottomNavigationAction: React.ComponentType<any>;
}) {
  return function BottomNavigation({
    items,
    value,
    onChange,
    showLabels = true,
    className = '',
  }: BottomNavigationProps) {
    const current = items.find((item) => value === item.id || (item.value != null && value === item.value))?.id ?? value;
    return (
      <BaseBottomNavigation
        value={current}
        onChange={(_: unknown, id: string) => {
          const item = items.find((i) => i.id === id);
          if (item) onChange(item.id, item);
        }}
        showLabels={showLabels}
        className={className}
        role="navigation"
      >
        {items.map((item) => (
          <BaseBottomNavigationAction
            key={item.id}
            value={item.id}
            label={showLabels ? item.label : undefined}
            icon={<span className="material-icons" style={{ fontSize: 28 }}>{item.icon}</span>}
          />
        ))}
      </BaseBottomNavigation>
    );
  };
}
