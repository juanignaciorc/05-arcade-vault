# SPEC 03 — Acerca de y formulario de contacto con Resend

> **Status:** Implemented
> **Depends on:** SPEC 01, SPEC 02
> **Date:** 2026-11-29
> **Objective:** Portar `references/templates/home-about/home-about/about.jsx` a `/about` y hacer que su formulario de contacto envíe un correo real al equipo mediante Resend.

## Por qué existe esta spec

SPEC 02 dejó fuera la página Acerca de y su link en el Nav. El formulario del template es una simulación: muestra el éxito sin enviar nada. Esta spec conserva su diseño y agrega lo necesario para un envío real: ejecución en el servidor, estado pendiente y manejo de errores.

**Prerrequisito:** el código de SPEC 02 debe estar en la rama base antes de ejecutar `/spec-impl`. Al 2026-11-29 solo está en `02-home-impl`, no en `master` ni en `03-about-emails`. En esta rama, el archivo de SPEC 02 figura como `Draft`. En `02-home-impl` figura como `Implemented`. `git merge-tree` entre `03-about-emails` y `02-home-impl` no detectó conflictos. La integración de esa rama no forma parte del plan de implementación.

## Scope

**In:**

- Página `/about` con el mismo contenido, orden y diseño que el template:
  - Hero: kicker `▸ ACERCA DE`, título `ACERCA DE ARCADE VAULT`, misión y 3 highlights con íconos pixel (`HEART`, `BROWSER`, `PLANT`).
  - Divisor con 24 píxeles animados.
  - Contacto: kicker `▸ CONTACTO`, título `CONTÁCTANOS`, texto, 3 tips y formulario.
  - Formulario con `NOMBRE`, `CORREO ELECTRÓNICO`, `MENSAJE` y botón `▶  ENVIAR MENSAJE`, con los placeholders del template.
  - Terminal de éxito `VAULT-OS // TERMINAL` con el nombre en mayúsculas y el botón `ENVIAR OTRO MENSAJE`.
- Link `Acerca de` después de `Salón de la Fama` en el Nav de escritorio y el panel móvil, activo en `/about`.
- Envío de un correo de texto plano a `CONTACT_TO_EMAIL` con el SDK `resend`, desde una Server Action.
- Estado pendiente: botón deshabilitado con el texto `▶  ENVIANDO…`.
- Estado de error: shake, línea inline encima del botón y datos conservados para reintentar.
- Validación de campos vacíos en el cliente, como en el template, y validación completa en el servidor.
- Honeypot contra bots simples.
- Reinicio del formulario al salir de `/about` y volver con los links del sitio.
- Configuración por variables de entorno, documentada en `.env.example`.
- Bloque CSS `ABOUT PAGE` del template y las clases `.contact-error` y `.contact-honeypot`.

**Out of scope (para specs futuras):**

- Correo de confirmación al visitante.
- Alta y verificación de un dominio en Resend.
- Rate limiting y CAPTCHA.
- Plantilla HTML o React para el correo.
- Guardar mensajes, panel de administración y webhooks de Resend.
- Cola de envíos, reintentos automáticos y claves de idempotencia.
- Errores por campo.
- Envío del formulario sin JavaScript.
- Bloques CSS `GAMEPAD` y `Theme variants`.
- `prefers-reduced-motion` para el shake y los píxeles del divisor.
- Tests automatizados.

## Data model

No hay persistencia en la aplicación. El mensaje solo se transmite a Resend.

```ts
// lib/about.ts
export type HighlightIconKind = "HEART" | "BROWSER" | "PLANT";

export interface Highlight {
  icon: HighlightIconKind;
  text: string;
  color: "magenta" | "cyan" | "green";
}

export const HIGHLIGHTS: Highlight[]; // 3 items, mismos textos y orden que about.jsx
```

```ts
// lib/contact.ts
export interface ContactInput {
  name: string;
  email: string;
  message: string;
}

export type ContactState =
  | { status: "idle" }
  | { status: "success"; name: string }
  | { status: "error"; reason: "validation" | "send" };

export const CONTACT_LIMITS = { name: 80, email: 254, message: 2000 } as const;
export const INITIAL_CONTACT_STATE: ContactState; // { status: "idle" }
export function parseContact(formData: FormData): ContactInput | null; // null = inválido
```

```ts
// app/about/actions.ts ("use server")
export async function sendContactMessage(
  prevState: ContactState,
  formData: FormData,
): Promise<ContactState>;
```

Variables de entorno, todas obligatorias para enviar y leídas solo en el servidor:

| Variable             | Valor en `.env.example`                  | Uso                                                      |
| -------------------- | ---------------------------------------- | -------------------------------------------------------- |
| `RESEND_API_KEY`     | vacío                                    | Clave de la API de Resend                                |
| `CONTACT_FROM_EMAIL` | `"Arcade Vault <onboarding@resend.dev>"` | Remitente sandbox                                        |
| `CONTACT_TO_EMAIL`   | vacío                                    | Correo de la cuenta de Resend mientras se use el sandbox |

Convenciones:

- Los campos del `FormData` son `name`, `email`, `message` y `website` (honeypot).
- `parseContact` exige que los tres campos sean strings, aplica `trim()` y después comprueba que no estén vacíos, el formato del correo y `CONTACT_LIMITS`. No trunca valores.
- El correo debe cumplir `/^[^\s@]+@[^\s@]+\.[^\s@]+$/`.
- El honeypot se revisa antes de validar. Si `website` no está vacío, la acción devuelve `success` con el nombre recibido, o `""` si no es un string. No llama a Resend.
- El correo usa estos campos del SDK: `from`, `to`, `replyTo`, `subject` y `text`. `replyTo` es el correo del visitante, que nunca se usa como `from` ni como `to`.
- El asunto es `[Arcade Vault] Nuevo mensaje de <nombre>`. En el asunto, los saltos de línea y demás caracteres de control del nombre se reemplazan por espacios.
- El cuerpo contiene `Nombre: <nombre>`, `Correo: <correo>`, una línea vacía y el mensaje con sus saltos de línea.
- `success` significa que Resend aceptó la solicitud (`error` es `null`). No garantiza la entrega en la bandeja de entrada. La excepción es el honeypot, que simula el éxito.
- Si falta una variable, Resend devuelve `error` o la llamada lanza una excepción, el resultado es `{ status: "error", reason: "send" }`.
- Los logs del servidor indican qué variable falta o el nombre del error. No incluyen la API key, los datos del formulario ni el objeto de error completo.
- Textos de error:
  - `validation`: `▸ ERROR: REVISA LOS DATOS E INTÉNTALO DE NUEVO.`
  - `send`: `▸ ERROR: NO SE PUDO ENVIAR EL MENSAJE. INTÉNTALO DE NUEVO.`

## Estructura de archivos

```
lib/about.ts                  (nuevo: datos de los highlights)
lib/contact.ts                (nuevo: tipos, límites y validación)
components/HighlightIcon.tsx  (nuevo: 3 SVG de about.jsx)
components/ContactForm.tsx    (nuevo, client: formulario, estados y terminal)
app/about/page.tsx            (nuevo: Server Component)
app/about/actions.ts          (nuevo: Server Action y llamada a Resend)
app/globals.css               (modificado: ABOUT PAGE, error, honeypot y breakpoint del Nav)
components/Nav.tsx            (modificado: sección about y links)
.env.example                  (nuevo: variables sin secretos)
.gitignore                    (modificado: excepción !.env.example)
package.json                  (modificado: dependencia resend)
package-lock.json             (modificado por npm)
```

`.env.local` se crea a mano en cada entorno local y no se commitea. `components/RevealObserver.tsx` se reutiliza de SPEC 02 sin cambios.

## Implementation plan

1. Confirmar que existen `components/RevealObserver.tsx`, `app/games/page.tsx` y la regla `.reveal` en `app/globals.css`. Si falta alguno, detenerse y pedir que se integre SPEC 02. Leer `forms.md`, `server-actions.md` y `preserving-ui-state.md` en `node_modules/next/dist/docs/01-app/02-guides/`. Cargar `/frontend-design` antes de tocar la UI, como pide `CLAUDE.md`. El template prevalece sobre cualquier propuesta visual de esa skill. `npm run build` pasa.
2. Portar a `app/globals.css` el bloque `ABOUT PAGE` (líneas 1071–1146 de `references/templates/home-about/home-about/styles.css`). No duplicar `.divider` ni `@keyframes blink`, que ya existen. Las pantallas existentes no cambian.
3. Crear `lib/about.ts` y `components/HighlightIcon.tsx` con los textos y los SVG de `about.jsx`. Los SVG son decorativos y llevan `aria-hidden="true"`. `npm run lint` pasa.
4. Crear `app/about/page.tsx` con el hero, el divisor y la introducción de contacto. Mantener el markup, las clases y los retrasos inline del template. Poner `<RevealObserver />` al final. `/about` ya muestra el contenido estático; el formulario llega en el paso 8.
5. Agregar la sección `"about"` y los dos links `Acerca de` a `components/Nav.tsx`. Mantener el fallback con `pathname === null`. Prueba manual: los links de escritorio y móvil abren `/about`.
6. Instalar el SDK con `npm install resend`. Crear `.env.example` con las tres variables y agregar `!.env.example` después de `.env*` en `.gitignore`. Para las pruebas de envío, el usuario completa `.env.local` con sus valores y reinicia el servidor. `npm run build` pasa sin esas variables.
7. Crear `lib/contact.ts` y `app/about/actions.ts` según las convenciones. Orden de la acción: honeypot, validación, variables de entorno y envío. Crear el cliente `Resend` dentro de la acción, después de comprobar las variables. Comprobar `error` en la respuesta y capturar también las excepciones. `actions.ts` solo exporta la función async. `npm run build` pasa.
8. Crear `components/ContactForm.tsx` con los tres campos controlados, el honeypot y la validación de campos vacíos. Integrarlo en `.contact-grid`.
   - `onSubmit` evita el envío y activa el shake durante 400 ms si algún campo queda vacío después de `trim()`.
   - No agregar `required`, `maxLength` ni `noValidate`. El correo mantiene `type="email"`.
   - Asociar cada label con su campo mediante `htmlFor` e `id`.
   - Usar `useActionState` con una función cliente que llama a `sendContactMessage`. Si la llamada se rechaza, por ejemplo por un corte de red, esa función devuelve `error` con `reason: "send"`. Si el resultado es un error, también activa el shake.
   - El honeypot usa `name="website"`, `tabIndex={-1}` y `autoComplete="off"`. Su contenedor usa `.contact-honeypot` y `aria-hidden="true"`. La clase lo saca de la vista sin ocupar espacio ni usar `display: none`.
   - Con un resultado `success`, mostrar la terminal del template con `state.name.toUpperCase()`.
9. Agregar a `ContactForm` el estado pendiente y la línea de error. Mientras `pending` sea `true`, el botón queda deshabilitado y se oculta el error anterior. La línea usa `role="alert"` y `.contact-error`, con `var(--mono)` y `var(--magenta)`. Los campos conservan sus valores después de un error.
10. Separar en `ContactForm` un contenedor y un componente interno identificado por una `key`. Todo el estado del formulario vive en el componente interno. `ENVIAR OTRO MENSAJE` cambia la `key`. La limpieza de un `useLayoutEffect` del contenedor también la cambia cuando Activity oculta la ruta. Un envío en curso al salir puede terminar en el servidor, pero su resultado no se muestra al volver.
11. Comparar `/about` con la vista Acerca de de `references/templates/home-about/home-about/arcade-vault-standalone.html` a 1440 px y 375 px, tanto en reposo como con la terminal de éxito. Corregir las diferencias de CSS. Guardar las capturas de Playwright en `.playwright/screenshots/`.

## Acceptance criteria

Build y página:

- [ ] `npm run build` termina sin errores sin las tres variables de entorno.
- [ ] `npm run lint` termina sin errores.
- [ ] `/about` muestra el hero, 3 highlights, el divisor con 24 píxeles y la sección de contacto, en ese orden.
- [ ] Los textos, placeholders e íconos en reposo coinciden con `about.jsx`.
- [ ] A 1440 px y 375 px, la disposición, los colores, la tipografía y los espacios de `/about` coinciden con los del template, en reposo y en éxito. El contenido y el ancho del Nav y del footer quedan fuera de esta comparación.
- [ ] A 375 px, `/about` no tiene scroll horizontal.
- [ ] El divisor y la sección de contacto aparecen al hacer scroll. Con `prefers-reduced-motion: reduce` son visibles sin hacer scroll.
- [ ] El Nav de escritorio y el panel móvil muestran `Acerca de` después de `Salón de la Fama`. El link navega a `/about` y queda activo allí.
- [ ] Recargar `/about` no produce warnings de hidratación en la consola.

Envío correcto:

- [ ] Con las variables sandbox válidas, un envío válido llega a `CONTACT_TO_EMAIL` o figura como entregado (`Delivered`) en el panel de Resend.
- [ ] El remitente es `CONTACT_FROM_EMAIL`, `Reply-To` es el correo del visitante y el asunto es `[Arcade Vault] Nuevo mensaje de <nombre>`.
- [ ] El cuerpo contiene el nombre, el correo y el mensaje con sus saltos de línea. Un mensaje con `<b>hola</b>` conserva esas etiquetas como texto en el cuerpo de texto plano.
- [ ] El visitante no recibe ningún correo de confirmación.
- [ ] Durante el envío, el botón está deshabilitado y muestra `▶  ENVIANDO…`.
- [ ] La terminal de éxito solo aparece después de la respuesta del servidor y muestra el nombre en mayúsculas.
- [ ] `ENVIAR OTRO MENSAJE` muestra el formulario vacío y permite un segundo envío.

Validación y errores:

- [ ] Enviar con un campo vacío o solo con espacios activa el shake y no genera una petición. Para esta prueba, si el correo tiene contenido, su formato es válido.
- [ ] Un correo `abc` activa la validación nativa del navegador y no genera una petición.
- [ ] Un mensaje de 2001 caracteres produce shake y el texto de error `validation`. Los tres campos conservan sus valores y Resend no registra un envío.
- [ ] Si se cambia el campo de correo a `type="text"` con DevTools y se envía `abc`, el resultado es el error `validation` y Resend no registra un envío.
- [ ] Si falta cualquiera de las tres variables, un envío válido produce shake y el texto de error `send`. Los tres campos conservan sus valores y el log indica qué variable falta.
- [ ] Con una API key inválida, un envío válido produce el texto de error `send` y no muestra la terminal de éxito.
- [ ] Con la red desconectada, un envío válido produce el texto de error `send` y conserva los datos. Al reconectar, se puede reintentar sin recargar la página.
- [ ] Al reintentar, el error anterior desaparece mientras el envío está pendiente.

Seguridad y estado:

- [ ] Si se completa `website` con DevTools, el envío muestra la terminal de éxito y Resend no registra un envío.
- [ ] El honeypot no se ve, no ocupa espacio y no recibe foco con `Tab`.
- [ ] Al salir de `/about` con un link y volver, el formulario está vacío y no muestra errores ni la terminal. Se cumple después de escribir un borrador, recibir un error y completar un envío.
- [ ] Si se sale durante un envío y se vuelve después de que termine, el formulario está vacío y no muestra el resultado anterior.
- [ ] El valor de `RESEND_API_KEY` no aparece en `.next/static` después de compilar con la clave configurada.
- [ ] Los logs de los casos de error probados no contienen la API key ni los datos del formulario.
- [ ] `git check-ignore .env.local` muestra la ruta. `git check-ignore .env.example` no muestra nada.
- [ ] `.env.example` no contiene una API key ni un correo personal.

## Decisions

- **Yes:** integrar SPEC 02 como prerrequisito. Así se reutilizan `RevealObserver`, `.reveal` y los cambios del Nav.
- **No:** hacer un About independiente. Duplicaría código y generaría conflictos al integrar SPEC 02.
- **Yes:** usar `/about`. Sigue la convención de rutas en inglés de SPEC 01, y la UI sigue en español.
- **Yes:** seguir el template en reposo y en éxito. Los estados pendiente y de error son agregados mínimos para el envío real.
- **No:** usar una terminal roja de error. Agregaría una pantalla y CSS que no están en el template.
- **Yes:** usar una Server Action con `useActionState`. La clave queda en el servidor y no hace falta un endpoint dedicado. Next compara `Origin` con `Host` (o `X-Forwarded-Host`), pero eso no sustituye la validación ni la protección contra spam.
- **No:** usar un Route Handler. Ningún otro cliente necesita la API.
- **Yes:** envolver la acción en una función cliente. Permite mostrar los errores de red en el formulario. A cambio, el formulario requiere JavaScript.
- **Yes:** usar el sandbox de Resend y variables de entorno. Al verificar un dominio solo cambian los valores.
- **Yes:** enviar un único correo al equipo con `replyTo` del visitante. Permite responder directamente.
- **No:** enviar una confirmación al visitante. Requiere un dominio verificado y permitiría hacer enviar correos a direcciones ajenas.
- **Yes:** enviar texto plano. Evita la inyección de HTML y el mantenimiento de una plantilla.
- **No:** usar una plantilla React para un correo interno. Habría que mantenerla y probarla en clientes de correo.
- **Yes:** validar a mano en el servidor. Son tres campos y no hace falta otra dependencia.
- **No:** usar Zod o errores por campo. Zod agrega una dependencia y los errores por campo se apartan del template.
- **Yes:** usar un honeypot. No requiere servicios externos ni cambia el diseño visible.
- **No:** usar rate limiting en memoria. El contador se pierde al reiniciar y no se comparte entre instancias.
- **Yes:** reiniciar el formulario al salir y volver, como en el template. `cacheComponents` puede conservar el estado con Activity, por eso el reinicio es explícito.
- **No:** conservar borradores o resultados al navegar. Se aparta del comportamiento del template.
- **Yes:** subir el breakpoint del Nav de `840px` a `960px`. Con el link `Acerca de`, el Nav de escritorio necesita unos 919 px y desbordaba entre 841 y 918 px. Entre 841 y 960 px ahora se muestra el menú hamburguesa.
- **No:** ocultar `CRÉDITOS · 03` en esos anchos. Agregaría una regla y quitaría el contador.
- **No:** normalizar los saltos de línea del mensaje. El navegador los envía como `\r\n`, por lo que cada uno cuenta como 2 caracteres para el límite de 2000.
- **Yes:** commitear `.env.example` sin secretos. Muestra qué configurar al clonar el repo.
- **No:** documentar las variables solo en el README. `.env.example` sirve además como base para crear `.env.local`.

## Risks

| Risk                                                                                                                             | Mitigation                                                                                                                                                    |
| -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SPEC 02 no está en la rama base                                                                                                  | El paso 1 comprueba sus archivos y detiene la implementación si faltan.                                                                                       |
| El sandbox rechaza el envío porque `CONTACT_TO_EMAIL` no es el correo de la cuenta de Resend                                     | Usar ese correo en desarrollo. Antes de enviar a otro destinatario, verificar un dominio y actualizar `CONTACT_FROM_EMAIL`.                                   |
| Un bot evita el honeypot y agota la cuota de Resend                                                                              | Riesgo aceptado por ahora. Agregar rate limiting en otra spec antes de abrir el sitio al público.                                                             |
| Un autocompletado rellena el honeypot y se descarta un mensaje legítimo                                                          | `autoComplete="off"`, `tabIndex={-1}` y `aria-hidden` reducen el riesgo, pero no lo eliminan. Si ocurre, cambiar el nombre del campo.                         |
| La conexión se corta después de que Resend acepta el correo, y un reintento lo duplica                                           | Riesgo aceptado. Las claves de idempotencia quedan fuera de esta spec.                                                                                        |
| Durante un envío, los links del sitio no cambian de página hasta que llega la respuesta. Con una API lenta, parecen no responder | Riesgo aceptado. Con respuestas rápidas casi no se nota. Si se vuelve un problema, aislar la causa y evaluar una alternativa a `useActionState` en otra spec. |
| React reinicia el formulario al terminar la acción y se pierden los datos tras un error                                          | Usar campos controlados y comprobar los valores en las pruebas de error.                                                                                      |
| Resend acepta el correo, pero no llega a la bandeja de entrada                                                                   | El éxito solo confirma que Resend aceptó la solicitud. Revisar el estado en su panel.                                                                         |
| Los datos de contacto quedan en Resend                                                                                           | La aplicación no los guarda ni los registra. Antes de abrir el sitio al público, revisar la retención de Resend y los avisos de privacidad necesarios.        |

## What is **not** in this spec

- Integración de la rama de SPEC 02, que es un prerrequisito.
- Confirmación al visitante y plantilla HTML o React.
- Alta y verificación de un dominio en Resend.
- Rate limiting y CAPTCHA.
- Persistencia de mensajes, panel de administración y webhooks.
- Cola de envíos, reintentos automáticos e idempotencia.
- Errores por campo y envío sin JavaScript.
- CSS de `GAMEPAD` y `Theme variants`.
- `prefers-reduced-motion` para el shake y los píxeles del divisor.
- Tests automatizados.

Excepto el prerrequisito, cada uno de estos puntos, si llega, va en su propia spec.
