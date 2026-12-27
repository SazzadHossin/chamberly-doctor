import { Activity } from 'lucide-react';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg';
  collapsed?: boolean; // sidebar collapsed state — shows icon only
}

const sizes = {
  sm: { icon: 'h-4 w-4', iconWrap: 'p-1.5', text: 'text-base' },
  md: { icon: 'h-5 w-5', iconWrap: 'p-2', text: 'text-lg' },
  lg: { icon: 'h-6 w-6', iconWrap: 'p-2.5', text: 'text-xl' },
};

export function Logo({ size = 'md', collapsed = false }: LogoProps) {
  const s = sizes[size];
  return (
    <div className="flex items-center space-x-2 min-w-0">
      <div className={`${s.iconWrap} bg-blue-600 rounded-lg shadow-md shadow-blue-500/30 shrink-0`}>
        <Activity className={`${s.icon} text-slate-900`} />
      </div>
      {!collapsed && (
        <span className={`${s.text} font-bold tracking-tight text-slate-900`}>
          Chamberly<span className="text-blue-500">Doctor</span>
        </span>
      )}
    </div>
  );
}
