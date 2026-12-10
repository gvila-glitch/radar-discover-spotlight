import { Link, useLocation } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { esAdmin } from "@/lib/configRepo";
import { APARTADOS } from "@/lib/configApartados";

// Cabecera común a todas las secciones: botón de menú (☰), logo y, a la derecha, lo que ponga cada página. El menú se
// abre ENCIMA del contenido (no lo empuja) y se cierra con ✕, con Esc, pulsando fuera o al elegir una sección.

/** Logo de Radar. El archivo tiene fondo blanco: «multiply» lo hace invisible sobre la cabecera; en modo oscuro va sobre una pastilla blanca. */
export function Logo({ className }: { className?: string }) {
  return (
    <img
      src="/logo-radar.png"
      alt="Radar Discover"
      className={cn(
        "h-5 w-auto mix-blend-multiply dark:rounded-sm dark:bg-white dark:px-1.5 dark:py-0.5 dark:mix-blend-normal",
        className,
      )}
    />
  );
}

export function CabeceraApp({ children }: { children?: ReactNode }) {
  return (
    <header className="editorial-masthead border-b-4 border-primary bg-editorial text-editorial-foreground">
      <div className="flex flex-wrap items-center gap-3 px-2 py-2 pr-4">
        <MenuHamburguesa />
        <h1 className="flex items-center bg-card px-2 py-1.5">
          <Logo className="bg-card px-2 py-1.5 h-8 mix-blend-normal" />
        </h1>
        <span className="text-xs text-muted-foreground">prototipo</span>
        {children}
      </div>
    </header>
  );
}

export function MenuHamburguesa() {
  const [abierto, setAbierto] = useState(false);
  const boton = useRef<HTMLButtonElement>(null);
  const yaAbierto = useRef(false);
  // Al cerrar, el foco vuelve al botón ☰.
  useEffect(() => {
    if (abierto) yaAbierto.current = true;
    else if (yaAbierto.current) boton.current?.focus();
  }, [abierto]);
  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        ref={boton}
        type="button"
        onClick={() => setAbierto(true)}
        aria-label="Abrir menú"
        aria-expanded={abierto}
        aria-controls="menu-principal"
        className="grid size-10 place-items-center rounded-md text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
      >
        <Menu aria-hidden className="size-5" />
      </Button>
      {abierto && <PanelMenu onCerrar={() => setAbierto(false)} />}
    </>
  );
}

function PanelMenu({ onCerrar }: { onCerrar: () => void }) {
  const { data: admin } = useQuery({ queryKey: ["es_admin"], queryFn: esAdmin });
  const enConfig = useLocation({ select: (l) => l.pathname.startsWith("/configuracion") });
  const cerrar = useRef<HTMLButtonElement>(null);
  // Al abrir, el foco va al ✕; Esc cierra.
  useEffect(() => {
    cerrar.current?.focus();
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCerrar();
    };
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  }, [onCerrar]);

  const item =
    "block border-l-2 border-transparent px-3 py-3 text-sm text-editorial-muted hover:bg-editorial-accent hover:text-editorial-foreground";
  const act = {
    className: "border-editorial-foreground bg-editorial-accent font-semibold text-editorial-foreground",
  };
  return (
    <>
      <div
        aria-hidden
        onClick={onCerrar}
        className="fixed inset-0 z-40 bg-black/40 animate-in fade-in duration-150"
      />
      <aside
        id="menu-principal"
        aria-label="Menú principal"
        className="fixed inset-y-0 left-0 z-50 flex w-72 max-w-[86vw] flex-col border-r border-editorial-accent bg-editorial text-editorial-foreground shadow-xl animate-in slide-in-from-left duration-200"
      >
        <div className="flex items-center gap-2 border-b border-editorial-accent p-3">
          <Logo className="bg-card px-2 py-1.5 h-8 mix-blend-normal" />
          <Button
            variant="ghost"
            size="icon"
            ref={cerrar}
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar menú"
            className="ml-auto grid size-10 place-items-center rounded-none text-editorial-muted hover:bg-editorial-accent hover:text-editorial-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            <X aria-hidden className="size-5" />
          </Button>
        </div>
        <nav aria-label="Secciones" className="flex flex-col gap-0.5 p-2">
          <Link to="/dashboard" onClick={onCerrar} className={item} activeProps={act}>
            Dashboard
          </Link>
          <Link
            to="/"
            onClick={onCerrar}
            className={item}
            activeProps={act}
            activeOptions={{ exact: true }}
          >
            Alertas
          </Link>
          <Link to="/discover-map" onClick={onCerrar} className={item} activeProps={act}>
            Discover ahora
          </Link>
          {admin && (
            <>
              <Link
                to="/configuracion"
                search={{ apartado: "perfil" }}
                onClick={onCerrar}
                className={cn(item, enConfig && "font-medium text-editorial-foreground")}
              >
                Configuración
              </Link>
              <div className="mb-1.5 ml-5 flex flex-col border-l border-editorial-accent">
                {APARTADOS.map((a) => (
                  <Link
                    key={a.id}
                    to="/configuracion"
                    search={{ apartado: a.id }}
                    onClick={onCerrar}
                    activeOptions={{ includeSearch: true }}
                    className="px-3 py-2 text-[13px] text-editorial-muted hover:bg-editorial-accent hover:text-editorial-foreground"
                    activeProps={{ className: "bg-editorial-accent font-medium text-editorial-foreground" }}
                  >
                    {a.label}
                  </Link>
                ))}
              </div>
            </>
          )}
        </nav>
        <p className="mt-auto border-t border-editorial-accent px-4 py-3 text-xs text-editorial-muted">
          Radar Discover · prototipo
        </p>
      </aside>
    </>
  );
}
