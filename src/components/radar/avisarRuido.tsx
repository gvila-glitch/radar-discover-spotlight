import { toast } from "sonner";
import { AvisoRuido, type PropsAvisoRuido } from "./AvisoRuido";

/** Enseña el aviso unos segundos (no se cierra mientras el ratón está encima); «Deshacer» y «Añadir a lo que no cubrimos» también lo cierran. */
export function avisarRuido(props: PropsAvisoRuido) {
  return toast.custom(
    (id) => (
      <AvisoRuido
        {...props}
        onDeshacer={() => {
          toast.dismiss(id);
          props.onDeshacer();
        }}
        onNoCubrimos={
          props.onNoCubrimos &&
          (() => {
            // Se cierra el aviso y se abre un diálogo que no desaparece solo mientras se escribe.
            toast.dismiss(id);
            props.onNoCubrimos?.();
          })
        }
      />
    ),
    { duration: 8000 },
  );
}
