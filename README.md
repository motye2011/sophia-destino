# SOPHIA — Una historia escrita por el destino

Una experiencia web cinematográfica de dark romance: escenas a pantalla completa, tres capítulos originales y una pregunta final que se responde con un **Sí** o un **No** reales.

No hay build, dependencias ni llamadas externas en tiempo de ejecución. Todo el contenido —fotos, tipografías, sonido, animaciones— vive dentro del proyecto.

## Cómo verla

Sirve la carpeta con cualquier servidor estático. Por ejemplo:

```bash
cd sophia-destino
python -m http.server 8000
```

Abre `http://localhost:8000`.

También funciona en GitHub Pages, Netlify, Vercel, Cloudflare Pages o cualquier hosting estático, siempre que se conserve la estructura de carpetas.

> El audio se genera con Web Audio y necesita una interacción del usuario. Por eso la primera pantalla ofrece **Comenzar la historia** (con sonido) o **Entrar en silencio**. El botón de sonido de la barra superior permite activarlo o silenciarlo en cualquier momento.

## Recorrido

1. **Inicio** — título, dedicatoria y elección de sonido.
2. **El destino** — dos manos de luz se acercan y se tocan; el encuentro abre el primer capítulo.
3. **Capítulo I · El principio de algo eterno**
4. **Capítulo II · Lo que despiertas en mí**
5. **Capítulo III · Si el destino me dejara elegir**
6. **El umbral** — la rosa se abre antes de la pregunta.
7. **La pregunta** — *Sophia, ¿quieres ser mi novia?*
8. **Final Sí** — pétalos, luz y celebración; *Que comience nuestra historia*.
9. **Final No** — una salida serena y respetuosa, con opción de volver a la pregunta o recorrer la historia de nuevo.

El botón **No** permanece visible, completo y disponible en todo momento. No se mueve, no se encoge, no desaparece y no presiona.

## Estructura

```
sophia-destino/
├── index.html
├── css/
│   └── styles.css          Dirección de arte, escenas, respuesta móvil y movimiento reducido
├── js/
│   ├── app.js              Director de escenas, foco, progreso y decisiones
│   ├── score.js            Banda sonora procedural con Web Audio
│   ├── particles.js        Polvo, pétalos, estallidos y celebración
│   ├── hands.js            Manos de luz construidas con partículas
│   └── hand-particles.js   Mapa de partículas generado desde la fotografía
├── assets/
│   ├── *.webp              Fotografías optimizadas
│   ├── *.svg               Favicon y rosa lineal
│   └── fonts/              Cormorant Garamond y Cinzel (WOFF2)
└── tools/
    ├── prepare-assets.py   Pipeline de imágenes y partículas
    ├── preview.html        Utilidad local para revisar dos anchos móviles
    └── source/             Fotografías originales de Pexels
```

## Detalles técnicos

- **Sin dependencias.** HTML, CSS y JavaScript modernos. No hay frameworks, CDN ni paso de compilación.
- **Escenas fijas** de `100dvh` con scroll interno cuando el texto lo necesita, `safe-area` para móviles con notch y tipografía fluida con `clamp()`. Si una escena supera la pantalla, aparece un discreto aviso **Desliza para leer** que se oculta en cuanto empiezas a bajar.
- **Foco y accesibilidad:** las escenas inactivas usan `inert` y `aria-hidden`; al cambiar de escena el foco se mueve al título correspondiente; hay un enlace de salto a la pregunta final; los cambios se anuncian con una región `aria-live`.
- **Movimiento reducido:** `prefers-reduced-motion` acorta transiciones, reduce partículas y desactiva las animaciones ambientales. Las escenas siguen siendo legibles y todos los botones funcionan.
- **Rendimiento:** imágenes WebP, sprites de partículas pre-renderizados, `devicePixelRatio` limitado y pausa de animaciones cuando la pestaña queda oculta.
- **Audio:** piano, cuerdas, viento, subgrave y latido sintetizados en tiempo real. La música cambia de tono según la escena y resuelve en modo mayor en el final Sí. No se usa ninguna grabación con derechos.
- **Impresión:** una versión sencilla de los capítulos, sin fondos ni controles.

## Créditos

### Fotografía

Fotografías de [Pexels](https://www.pexels.com/license/), libres para uso comercial y sin atribución obligatoria. Se acreditan aquí por transparencia:

- Manos acercándose: [Pexels #34512954](https://www.pexels.com/photo/34512954/)
- Rosa roja en flor: [Pexels #9965641](https://www.pexels.com/photo/9965641/)
- Capullo de rosa: [Pexels #34169839](https://www.pexels.com/photo/34169839/)

Las imágenes fueron recortadas, oscurecidas, desenfocadas y graduadas para la dirección de arte del proyecto.

### Tipografías

- **Cormorant Garamond** — Christian Thalmann, SIL Open Font License.
- **Cinzel** — Natanael Gama, SIL Open Font License.

Los archivos WOFF2 se sirven localmente desde `assets/fonts/`.

### Código y textos

Código, dirección de arte, textos y banda sonora originales, creados para esta experiencia.

## Regenerar los recursos

Requiere Python 3 y Pillow:

```bash
python -m pip install pillow
python tools/prepare-assets.py
```

El script lee las fotos originales de `tools/source/`, escribe los WebP en `assets/` y vuelve a generar `js/hand-particles.js` a partir de la fotografía de las manos.

## Nota sobre el contenido

La historia está escrita como una pieza literaria original. No reproduce ni reelabora poemas personales de terceros. La respuesta final pertenece siempre a Sophia.
