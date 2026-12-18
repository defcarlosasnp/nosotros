import { useEffect } from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router';
import { Toaster } from 'sonner';
import { pendingInvite, keystore } from '@/lib/keystore';
import { parseDeviceLink } from '@/lib/couple';
import { AppProvider, useApp } from '@/state/app';
import { Spinner } from '@/components/ui';
import Shell from '@/components/Shell';
import Welcome from '@/pages/Welcome';
import Link from '@/pages/Link';
import Locked from '@/pages/Locked';
import Today from '@/pages/Today';
import History from '@/pages/History';
import Settings from '@/pages/Settings';
import Games from '@/pages/Games';
import Quiz from '@/pages/Quiz';
import Match from '@/pages/Match';
import Memories from '@/pages/Memories';
import MemoryEdit from '@/pages/MemoryEdit';

/** Captura enlaces de invitación (#/unirse/…) y de dispositivo (#/llave/…). */
function Incoming() {
  const loc = useLocation();
  const nav = useNavigate();
  const { phase, membership, unlock } = useApp();
  useEffect(() => {
    if (loc.pathname.startsWith('/unirse/')) {
      pendingInvite.set(loc.pathname);
      nav('/', { replace: true });
    } else if (loc.pathname.startsWith('/llave/')) {
      const d = parseDeviceLink(loc.pathname);
      if (d && membership?.couple.id === d.coupleId) void unlock(d.rawKey);
      else if (d) void keystore.setKey(d.coupleId, d.rawKey);
      nav('/', { replace: true });
    }
  }, [loc.pathname, nav, membership, unlock, phase]);
  return null;
}

function Router() {
  const { phase, error, refresh } = useApp();
  if (phase === 'loading') return <div className="grid min-h-dvh place-items-center"><Spinner className="size-8" /></div>;
  if (error && phase !== 'home')
    return (
      <div className="mx-auto grid min-h-dvh max-w-md place-items-center px-6 text-center">
        <div>
          <p className="font-serif text-2xl">No pudimos conectar</p>
          <p className="mt-2 text-sm text-muted">{error}</p>
          <button className="mt-4 text-primary underline" onClick={refresh}>Reintentar</button>
        </div>
      </div>
    );
  if (phase === 'welcome') return <Welcome />;
  if (phase === 'link') return <Link />;
  if (phase === 'locked') return <Locked />;
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route index element={<Today />} />
        <Route path="juegos" element={<Games />} />
        <Route path="juegos/conoces" element={<Quiz />} />
        <Route path="juegos/match/:deck" element={<Match />} />
        <Route path="recuerdos" element={<Memories />} />
        <Route path="recuerdos/:id" element={<MemoryEdit />} />
        <Route path="historial" element={<History />} />
        <Route path="ajustes" element={<Settings />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <HashRouter>
      <AppProvider>
        <Incoming />
        <Router />
        <Toaster theme="dark" position="top-center" toastOptions={{ style: { background: '#2f1d34', border: '1px solid #3d2843', color: '#f7ecf2' } }} />
      </AppProvider>
    </HashRouter>
  );
}
