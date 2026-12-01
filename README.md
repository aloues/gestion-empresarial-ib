# Gestión Empresarial IB | Pruebas 1 y 3

Plataforma web de estudio **no oficial** para las Pruebas 1 y 3 de Gestión Empresarial del Programa del Diploma del Bachillerato Internacional (Nivel Superior). Es un sitio estático (HTML + CSS + JavaScript sin dependencias ni proceso de compilación) que funciona sin conexión una vez cargado, sin cuentas, sin analítica y sin servicios de IA.

> **Aviso.** Este proyecto no está afiliado, respaldado ni aprobado por el Bachillerato Internacional (IB). No es un sistema de calificación oficial: no asigna notas IB ni convierte puntos a la escala 1–7. Los casos, preguntas, modelos y vídeos son material de entrenamiento **original**; todos los nombres de empresas y personas son ficticios.

## Qué incluye

- **Teoría por bloques** (11 bloques: 6 de Prueba 1 y 5 de Prueba 3) con lecciones progresivas, diagramas SVG, errores típicos, respuestas insuficientes frente a mejoradas y tarjetas de memoria.
- **Glosario inteligente**: fichas de los términos de instrucción del glosario oficial (con su OE), conceptos empresariales, «Descifra la pregunta», ejercicios de «cuál cumple el verbo» y emparejamiento.
- **Cómo resolver**: escuela de examen para Prueba 1 (lectura del caso, 2/4/6/10 puntos, taller de respuesta y comparador de niveles) y Prueba 3 (mapa de recursos, necesidad humana, desafíos, plan de cinco años y criterios A–D), con constructor de planes.
- **Herramientas y cálculos**: ejercicios guiados (FODA, STEEPLE, Ansoff, Porter genéricas [NS], 4P, partes interesadas, financiación…), generadores de cálculo verificados (flujo de caja, cuota y crecimiento del mercado, costo medio y escala, beneficio vs. liquidez) y calculadora de flujo de caja editable.
- **Práctica**: opción múltiple con filtros y reintento de fallos; preguntas abiertas con esquema, modelo y autoevaluación.
- **Simulacros** de Prueba 1 y Prueba 3 en modo examen cronometrado (lectura previa + escritura, sin pistas, el tiempo no se reinicia al recargar) o en práctica libre.
- **Vídeos con voz en off** (14 lecciones cortas; se ven en la plataforma o se descargan como MP4) y **repaso rápido** con repetición espaciada local, panel de progreso y exportación/importación de progreso en JSON.

## Corrección honesta

Solo se autocorrigen las respuestas **objetivas** (opción múltiple, cálculos, clasificaciones y emparejamientos). Las respuestas abiertas se **autoevalúan** con el esquema de calificación, los modelos y las rúbricas (bandas de la Sección B de la Prueba 1; criterios A–D de la pregunta de 17 puntos de la Prueba 3). Las «sugerencias diagnósticas» se basan en reglas simples de texto y no evalúan el significado ni son una calificación. Las respuestas abiertas sin evaluar se muestran como **pendientes**, nunca como cero.

## Ejecutar en local

Cualquier servidor estático sirve (los módulos ES no funcionan desde `file://`):

```bash
cd web
python -m http.server 8000
# abre http://localhost:8000/
```

## Estructura

```text
index.html · manifest.webmanifest · sw.js · .nojekyll
css/styles.css
js/        app.js (router) · storage.js · data.js · grading.js · timer.js · srs.js · generators.js
           diagrams.js · ui.js · openq.js · progress.js · util.js · views/*.js
data/      topics-*.json · command-terms.json · glossary.json · mcq-*.json · term-exercises.json
           tool-exercises.json · minicases-*.json · cases-paper1-*.json · cases-paper3-*.json · videos.json
assets/    icons/ · audio/ (voz en off de los vídeos)
tests/     test-core.mjs · validate-data.mjs
```

## Pruebas

```bash
node tests/test-core.mjs      # corrección objetiva, temporizador, SRS, migración y generadores (300 semillas × 3 niveles × 4 tipos)
node tests/validate-data.mjs  # esquema de los JSON, IDs únicos, sumas de puntos y referencias cruzadas
```

## PWA (instalar en el móvil)

La plataforma es instalable. **iPhone/iPad:** abre la web en Safari → Compartir → *Añadir a pantalla de inicio*. **Android/Chrome:** menú ⋮ → *Instalar aplicación*. Tras la primera carga con conexión, la teoría, los bancos, los casos y las rúbricas funcionan sin internet. Los audios de los vídeos se guardan al reproducirlos (o con el botón «Guardar vídeos para uso sin conexión» en *Repaso y progreso → Ajustes*). Safari puede limpiar los datos de los sitios que no se usan durante semanas: exporta tu progreso de vez en cuando.

El service worker usa una caché versionada y la estrategia *stale-while-revalidate*: los cambios se ven en la siguiente carga y el aviso «hay una versión nueva» aparece al detectarlos.

## Actualizar el banco de contenido

Los contenidos son archivos JSON en `data/`. Tras editarlos: ejecuta `node tests/validate-data.mjs`, regenera la lista de precaché y la versión del service worker (en el repositorio de trabajo, `_work/build_sw.py`) y publica. Si cambias la narración de un vídeo, regenera su audio.

## Fuentes y metodología

El temario priorizado, el formato de las pruebas, el glosario de términos de instrucción y los criterios de calificación se basan en los materiales de la clase y en las guías del programa de Gestión Empresarial del IB (formato de Prueba 1: 90 min, Sección A 20 puntos y Sección B 10 puntos con bandas; Prueba 3 solo NS: 75 min, 25 puntos, criterios A–D). Los complementos que no proceden del material de clase se marcan como externos (`ext:`) en las referencias. Las estrategias genéricas de Porter son contenido de ampliación NS; las «cinco fuerzas» no se trabajan.

## Licencia

El **código** se publica bajo licencia MIT. Los contenidos educativos propios (casos, preguntas, modelos, guiones y audios) se ofrecen para uso de estudio personal; no se incluyen materiales de terceros ni exámenes protegidos.
