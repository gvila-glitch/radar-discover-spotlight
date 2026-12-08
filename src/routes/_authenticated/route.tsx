import { createFileRoute, Outlet, redirect, useRouter } from '@tanstack/react-router';
import { supabase } from '@/integrations/supabase/client';
import { PanelIdentity } from '@/lib/panelAuth';
import { Button } from '@/components/ui/button';
import { checkTeamAccess } from '@/lib/teamAccess';
export const Route = createFileRoute('/_authenticated')({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user?.email) throw redirect({ to: '/auth' });
    return { email: data.user.email };
  },
  loader: () => checkTeamAccess(() => supabase.rpc('es_equipo')),
  errorComponent: TeamAccessError,
  component: TeamLayout,
});
function TeamAccessError() {
  const router = useRouter();
  return <main className="mx-auto max-w-lg px-4 py-16">
    <h1 className="text-3xl font-semibold">Radar Discover</h1>
    <p role="alert" className="my-6">No se pudo comprobar el acceso al equipo. Vuelve a intentarlo.</p>
    <div className="flex flex-wrap gap-3">
      <Button onClick={() => void router.invalidate()}>Reintentar</Button>
      <Button variant="outline" onClick={() => void supabase.auth.signOut()}>Cerrar sesión</Button>
    </div>
  </main>;
}
function TeamLayout() {
  const { email } = Route.useRouteContext();
  const { allowed } = Route.useLoaderData();
  if (!allowed) return <main className="mx-auto max-w-lg px-4 py-16">
    <h1 className="tracking-tight text-3xl font-semibold">Radar Discover</h1>
    <p role="alert" className="my-6">Tu cuenta no tiene acceso a este panel</p>
    <Button variant="outline" onClick={() => supabase.auth.signOut()}>Cerrar sesión</Button>
  </main>;
  return <PanelIdentity.Provider value={email}><Outlet /></PanelIdentity.Provider>;
}
