import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Logo } from '@/components/radar/Nav';
import { cn } from '@/lib/utils';
import { sendPasswordLink } from '@/lib/passwords';
export const Route = createFileRoute('/auth')({
  head: () => ({ meta: [
    { title: 'Iniciar sesión · Radar Discover' },
    { name: 'description', content: 'Acceso privado al panel Radar Discover.' },
    { property: 'og:title', content: 'Iniciar sesión · Radar Discover' },
    { property: 'og:description', content: 'Acceso privado al equipo de Radar Discover.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' },
  ] }), component: Login,
});
function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [mode, setMode] = useState<'login' | 'setup' | 'forgot'>('login');
  const [sent, setSent] = useState(false);
  function changeMode(next: 'login' | 'setup' | 'forgot') { setMode(next); setError(''); setSent(false); setPassword(''); }
  const [ver, setVer] = useState(false);
  const campo = "h-11 w-full rounded-md border border-input bg-card px-3.5 text-[15px] placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-primary/20";
  const enlace = "min-h-9 py-1.5 text-[13px] font-medium text-primary hover:underline underline-offset-4";
  return <main className="relative grid min-h-screen place-items-center overflow-hidden bg-gradient-to-br from-card to-fondo px-4 py-8">
    {/* Círculos concéntricos tipo radar, solo decoración. */}
    <svg aria-hidden viewBox="0 0 800 800" className="pointer-events-none absolute bottom-0 left-0 h-auto w-[min(60vw,760px)]">
      <g fill="none" stroke="var(--primary)">
        {[140, 260, 380, 500, 620, 740].map((r, i) => <circle key={r} cx="0" cy="800" r={r} strokeOpacity={[0.16, 0.12, 0.09, 0.07, 0.05, 0.035][i]} />)}
      </g>
      <circle cx="196" cy="604" r="18" fill="var(--primary)" fillOpacity="0.15" />
      <circle cx="196" cy="604" r="7" fill="var(--primary)" fillOpacity="0.6" />
    </svg>
    <div className="relative w-full max-w-105">
      <div className="rounded-[10px] border border-caja bg-card p-9 pb-7 shadow-[0_24px_48px_-28px_rgba(20,30,60,0.35)]">
        <Logo className="h-8" />
        <h1 className="mt-6 text-[26px] font-semibold leading-tight tracking-tight">{mode === 'login' ? 'Iniciar sesión' : mode === 'setup' ? 'Establecer contraseña' : 'Recuperar contraseña'}</h1>
        <form className="mt-5 space-y-4" onSubmit={async e => {
          e.preventDefault(); setBusy(true); setError('');
          try {
            if (mode !== 'login') {
              await sendPasswordLink(email, window.location.origin);
              setSent(true); return;
            }
            const result = await supabase.auth.signInWithPassword({ email, password });
            if (result.error) { setError('No se pudo iniciar sesión. Comprueba el email y la contraseña.'); return; }
            await navigate({ to: '/' });
          } catch { setError('No se pudo conectar. Inténtalo de nuevo.'); }
          finally { setBusy(false); }
        }}>
          <label className="flex flex-col gap-1.5 text-[13px] font-medium">Email<input className={campo} type="email" autoComplete="username" required placeholder="nombre@ejemplo.es" value={email} onChange={e => setEmail(e.target.value)} /></label>
          {mode === 'login' && <label className="flex flex-col gap-1.5 text-[13px] font-medium">Contraseña
            <span className="relative block">
              <input className={cn(campo, 'pr-24')} type={ver ? 'text' : 'password'} autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} />
              <button type="button" onClick={() => setVer(v => !v)} aria-pressed={ver} className="absolute inset-y-1.5 right-1.5 rounded px-2.5 text-[13px] font-medium text-primary hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring">{ver ? 'Ocultar' : 'Mostrar'}</button>
            </span>
          </label>}
          {error && <p role="alert" className="rounded-r border-l-[3px] border-destructive bg-destructive/10 px-3 py-2 text-[13px] text-destructive">{error}</p>}
          {sent && <p role="status" className="rounded-r border-l-[3px] border-ok bg-ok/10 px-3 py-2 text-[13px]">Si hay una cuenta con ese email, recibirás un enlace para elegir tu contraseña.</p>}
          <Button type="submit" disabled={busy} className="mt-1 h-11 w-full text-[15px] font-semibold">{busy ? 'Enviando…' : mode === 'login' ? 'Iniciar sesión' : 'Enviar enlace seguro'}</Button>
        </form>
        <div className="mt-5 flex flex-wrap gap-x-5 gap-y-0.5 border-t pt-4">
          {mode === 'login' ? <>
            <button type="button" className={enlace} onClick={() => changeMode('setup')}>Establecer contraseña</button>
            <button type="button" className={enlace} onClick={() => changeMode('forgot')}>He olvidado mi contraseña</button>
          </> : <button type="button" className={enlace} onClick={() => changeMode('login')}>Volver al inicio de sesión</button>}
        </div>
      </div>
      <p className="mt-4 text-center text-xs text-muted-foreground">Acceso privado para el equipo · sin registro público</p>
    </div>
  </main>;
}
