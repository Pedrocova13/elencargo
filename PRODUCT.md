# PRODUCT.md — Encargo

## Product
Encargo es una web gratuita que convierte un pedido corto ("quiero que una IA me ayude a…") en un prompt muy detallado de 1, 3, 5 u 8 páginas (unas 500 palabras por página; 3 por defecto, para que alcance el cupo gratis de IA).

## Platform
web

## Stack
HTML, CSS y JavaScript con módulos ES y sin framework. Se aloja en Cloudflare Pages con Pages Functions, Workers AI (`@cf/openai/gpt-oss-120b`), KV y Turnstile.

## Users
- Cualquier persona que use asistentes de IA y quiera mejores resultados. Los casos del encargo son estudios, trabajo, deporte, redes sociales, código y correos formales.
- (Inferido) Personas hispanohablantes con poca experiencia escribiendo prompts. Muchas entran desde el móvil.

## Product Purpose
El pedido pasa por 3 a 6 preguntas breves, que se pueden saltar. Después sale un prompt con 5 secciones fijas y en este orden: Rol, Contexto, Instrucción, Restricciones y ejemplos, y Formato de salida. El resultado se lee, se copia, se ajusta por sección y se descarga.

## Positioning
(Inferido) Una herramienta de escritura sobria, no un chat. El prompt es el producto y la interfaz se aparta para dejarlo leer.

## Operating Context
- Es una sola página con tres pasos: pedido, preguntas y resultado.
- La salida es larga y llega en streaming, así que se escanea y se navega por secciones: índice lateral en escritorio y pestañas pegajosas en móvil.

## Capabilities and Constraints
- Botones para copiar todo o por sección, regenerar una sección, alargar, acortar, cambiar el tono y descargar en .txt, .md o PDF (al imprimir).
- Historial con búsqueda, guardado en localStorage. El idioma de salida se elige y por defecto es español.
- Es gratis, con un cupo diario global de unos 20 prompts y un límite por persona. Cuando el cupo se agota, aparece un mensaje claro con la hora en que se repone.
- El servidor no guarda el texto del usuario, y la app lo dice.

## Brand Commitments
- Estilo "Papel cálido" (lo eligió el dueño): fondo crema, tinta cálida y acento bronce.
- Modo oscuro automático según el sistema (lo eligió el dueño): gris lunar con bronce.
- Tipografías: Newsreader para el prompt, Manrope para la interfaz y JetBrains Mono para el código.

## Evidence on Hand
No hay logo, fotos ni capturas previas. La app es nueva.

## Product Principles
1. Leer primero: medida de 65 a 72 caracteres y jerarquía clara entre secciones.
2. Cero relleno, tanto en la interfaz como en el prompt.
3. Honestidad: se muestra qué supuso la IA y qué falta completar.

## Accessibility & Inclusion
WCAG AA, uso completo con teclado, foco visible, `aria-live` polite para el estado y respeto a `prefers-reduced-motion`.
