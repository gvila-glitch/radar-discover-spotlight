# Reducir el consumo de Radar Discover

## Objetivo
Reducir trabajo innecesario sin cambiar los datos, los permisos ni la interfaz. No modificar horarios, cobertura editorial ni recursos sin aprobación específica.

## Evidencia revisada
- Del 4 de diciembre al 10 de diciembre de 2026, a las 19:53 UTC: 124,97 horas de instancia y 9,68 créditos de base de datos, tanto solicitados como descontados. Son datos del conjunto del proyecto, no del cruce Snoop aislado.
- La tarifa consultada estima 55,74 créditos solicitados por una instancia pico activa durante 720 horas; no representa un coste añadido ni un importe en euros.
- Snoop y sitemap tienen tareas activas cada 15 minutos. El receptor Snoop ya guarda los artículos recibidos; el sitemap ejecuta una limpieza en cada lectura y existe además una tarea diaria de limpieza.
- La lectura actual de salud muestra 62 % de memoria y conexiones bajas, sin alertas recientes de agotamiento. No acredita capacidad sostenida ni justifica cambiar de tamaño.
- Las estadísticas de consultas muestran actividad de inserción en Snoop, pero no proporcionan una ventana comparable ni una medición del coste del cruce.

## Plan propuesto
1. **Completar la medición.** Examinar la actividad disponible del cruce, sitemap y recepción de Snoop, las horas activas y las consultas relevantes. Identificar qué registros faltan; no interpretar horarios configurados como ejecuciones exitosas.
2. **Diseñar el cruce por llegada de datos.** Proponer procesamiento agrupado al recibir nuevos artículos, con exclusividad, recuperación de fallos y resultados equivalentes. Comprobar también las alertas creadas después de la llegada de artículos para no perder cruces. Mantener el horario actual hasta aprobar y verificar la sustitución.
3. **Evaluar la limpieza del sitemap.** Comprobar si la limpieza diaria permite retirar la limpieza repetida sin alterar la conservación de datos. No eliminar artículos ni cambiar su retención durante la investigación.
4. **Presentar los cambios concretos para aprobación.** Separar mejoras sin pérdida de actualidad de opciones que reduzcan frecuencia u horario. No modificar tareas ni publicar durante esta revisión.
5. **Verificar el ahorro después de una implementación autorizada.** Comparar periodos equivalentes de horas activas, trabajo realizado y créditos registrados, considerando el retraso de registro y las demás fuentes de actividad.

## Detalles técnicos
- Revisar `supabase/cruce-snoop-v4.sql`, el receptor Snoop y sus reglas de guardado, la ingesta de sitemap y las funciones de limpieza vigentes.
- Mantener autenticación, RLS, deduplicación y bloqueos. Un procesamiento por eventos debe recuperar trabajo pendiente sin una comprobación permanente de cola vacía.
- No reducir la instancia ni pausar Lovable Cloud. Consultas más rápidas o menos ejecuciones no garantizan menos créditos si las horas activas no disminuyen.

## Resultado de esta fase
Una propuesta acotada con evidencia, riesgos y comprobaciones, sin cambios de funcionamiento; el ahorro económico seguirá sin cuantificarse hasta disponer de mediciones comparables.