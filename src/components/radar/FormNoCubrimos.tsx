import { useState } from "react";
import { sugerenciaNoCubrimos } from "@/lib/ruido";

export type GuardarNoCubrimos = (tipo: "criterio" | "nombre", texto: string) => Promise<boolean>;

/**
 * «Añadir a lo que no cubrimos» (solo administradores): un criterio para la IA (en Excepciones) o el nombre en las
 * reglas de «no». Lo usan la ficha y el diálogo que se abre desde el aviso de «Es ruido».
 */
export function FormNoCubrimos({ nombre, grupo, onGuardar, onCancelar }: {
  nombre: string;
  /** Nombre del grupo de opciones (único en la página). */
  grupo: string;
  onGuardar: GuardarNoCubrimos;
  onCancelar: () => void;
}) {
  const [tipo, setTipo] = useState<"criterio" | "nombre">("criterio");
  const [texto, setTexto] = useState(() => sugerenciaNoCubrimos(nombre));
  const [ocupado, setOcupado] = useState(false);
  async function guardar() {
    setOcupado(true);
    try { if (await onGuardar(tipo, texto)) onCancelar(); } finally { setOcupado(false); }
  }
  return (
    <>
      <div className="mt-2 space-y-2">
        <label className="flex items-start gap-2">
          <input type="radio" name={grupo} checked={tipo === "criterio"} onChange={() => setTipo("criterio")} className="mt-1" />
          <span><span className="font-medium">Añadir un criterio para la IA</span> <span className="text-xs text-muted-foreground">(recomendado: lo aplica también a casos parecidos)</span></span>
        </label>
        {tipo === "criterio" && (
          <textarea rows={2} maxLength={300} value={texto} onChange={(e) => setTexto(e.target.value)} aria-label="Criterio de lo que no cubrimos"
            className="w-full rounded-md border border-input bg-card px-3 py-1.5 text-sm focus-visible:outline-2 focus-visible:outline-ring" />
        )}
        <label className="flex items-start gap-2">
          <input type="radio" name={grupo} checked={tipo === "nombre"} onChange={() => setTipo("nombre")} className="mt-1" />
          <span><span className="font-medium">No avisar nunca de «{nombre}»</span> <span className="text-xs text-muted-foreground">(regla de «no»: descarta también cualquier noticia futura con este nombre)</span></span>
        </label>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" disabled={ocupado} onClick={guardar} className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground disabled:opacity-50">Guardar</button>
        <button type="button" onClick={onCancelar} className="rounded-md border px-3 py-1.5 text-sm hover:bg-muted">Ahora no</button>
        <span className="text-xs text-muted-foreground">Se aplica desde la próxima tanda; queda registrado quién lo añadió.</span>
      </div>
    </>
  );
}
