import { NavLink, Outlet } from 'react-router';
import { CalendarHeart, Gamepad2, History, MessageCircleHeart, Settings } from 'lucide-react';
import { cn } from '@/lib/utils';

const NAV = [
  { to: '/', label: 'Hoy', icon: MessageCircleHeart },
  { to: '/juegos', label: 'Juegos', icon: Gamepad2 },
  { to: '/recuerdos', label: 'Recuerdos', icon: CalendarHeart },
  { to: '/historial', label: 'Historial', icon: History },
  { to: '/ajustes', label: 'Ajustes', icon: Settings },
];

export default function Shell() {
  return (
    <div className="mx-auto min-h-dvh max-w-md">
      <main className="px-5 pt-safe pb-28">
        <div className="pt-6">
          <Outlet />
        </div>
      </main>
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-10 border-t border-border/60 bg-bg/85 backdrop-blur-lg">
        <div className="mx-auto grid max-w-md grid-cols-5">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => cn('flex flex-col items-center gap-1 py-3 text-[10.5px] transition', isActive ? 'text-primary' : 'text-muted hover:text-text')}>
              <Icon className="size-5" />
              {label}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
