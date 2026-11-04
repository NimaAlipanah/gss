import MuiBottomNavigation from '@mui/material/BottomNavigation';
import MuiBottomNavigationAction from '@mui/material/BottomNavigationAction';

export interface BottomNavItem {
  id: string;
  label: string;
  icon: string;
  value?: string;
}

export interface BottomNavigationProps {
  items: BottomNavItem[];
  value: string;
  onChange: (id: string, item: BottomNavItem) => void;
  showLabels?: boolean;
  className?: string;
}

export function BottomNavigation({
  items,
  value,
  onChange,
  showLabels = true,
  className = '',
}: BottomNavigationProps) {
  const current = items.find((item) => value === item.id || (item.value != null && value === item.value))?.id ?? value;

  return (
    <MuiBottomNavigation
      value={current}
      onChange={(_, id) => {
        const item = items.find((i) => i.id === id);
        if (item) onChange(item.id, item);
      }}
      showLabels={showLabels}
      className={className}
      role="navigation"
    >
      {items.map((item) => (
        <MuiBottomNavigationAction
          key={item.id}
          value={item.id}
          label={showLabels ? item.label : undefined}
          icon={<span className="material-icons" style={{ fontSize: 28 }}>{item.icon}</span>}
        />
      ))}
    </MuiBottomNavigation>
  );
}
