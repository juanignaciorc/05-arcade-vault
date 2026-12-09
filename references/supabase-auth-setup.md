# Configuración de Supabase Auth (SPEC 18)

Checklist manual del dashboard de Supabase. Nada de esto vive en migraciones: se hace a mano, una vez **por proyecto**: dev (`vhppaupcvsmnxayomhxg`) y prod. Los valores de prod (Site URL, Redirect URLs, apps OAuth propias, SMTP) están en `references/production-deploy.md`, fase 3. Claude no tiene acceso a prod: ese proyecto lo configura una persona.

URL de callback de Supabase (la usan Google y GitHub), una por proyecto:

```
https://<project-ref>.supabase.co/auth/v1/callback
```

- dev: `https://vhppaupcvsmnxayomhxg.supabase.co/auth/v1/callback`
- prod: `https://<prod-ref>.supabase.co/auth/v1/callback`

## 1. Variables de entorno

En `.env.local` (y en el hosting de producción):

```
SITE_URL=http://localhost:3000
```

Sin barra final. En producción, el dominio público (`https://…`). La app arma con ella los enlaces de confirmación, recuperación y OAuth.

## 2. URL Configuration

**Authentication → URL Configuration**

- [ ] **Site URL:** el dominio de producción (o `http://localhost:3000` mientras no haya uno).
- [ ] **Redirect URLs:**
  - dev: `http://localhost:3000/**`
  - prod: solo `https://<dominio-de-produccion>/**` (sin localhost)

Si una URL de redirección no está en esta lista, Supabase usa la Site URL en su lugar y los enlaces de los emails se rompen (pierden `/auth/confirm?next=…`).

## 3. Proveedor Email

**Authentication → Sign In / Providers → Email**

- [ ] **Enable Email provider:** activado.
- [ ] **Confirm email:** activado.
- [x] **Minimum password length:** `8` (2026-12-07).
- [ ] **Password requirements:** `Lowercase, uppercase letters, digits and symbols`. La app aplica la misma regla en `validatePassword` (`lib/auth.ts`); si se cambia acá, cambiarla también allá.
- [ ] **Prevent use of leaked passwords** (diferido por decisión del usuario, 2026-12-07)**:** activado (chequea contra HaveIBeenPwned; requiere plan Pro). Si queda desactivado, el Security Advisor lo marca como warning `auth_leaked_password_protection`.

## 4. SMTP de Resend

Requisito: un dominio verificado en Resend (**Resend → Domains**). Con el remitente sandbox `onboarding@resend.dev` solo llegan correos al email dueño de la cuenta de Resend.

**Authentication → Emails → SMTP Settings** → **Enable Custom SMTP**

- [ ] **Sender email:** `no-reply@<dominio-verificado>`
- [ ] **Sender name:** `Arcade Vault`
- [ ] **Host:** `smtp.resend.com`
- [ ] **Port:** `465`
- [ ] **Username:** `resend`
- [ ] **Password:** una API key de Resend (puede ser una distinta de `RESEND_API_KEY`, con permiso solo de envío).

**Authentication → Rate Limits**

- [ ] Con SMTP propio, subir **Rate limit for sending emails** a un valor razonable (p. ej. 30 por hora).
- [ ] **Rate limit for sign-ups and sign-ins:** **no bajarlo**: dejar el default (30 cada 5 minutos) o subirlo. La app llama a Auth desde el servidor con la publishable key, así que Supabase ve la IP del servidor Next para todos los jugadores (reenviar la IP real con `Sb-Forwarded-For` exige una secret key, que el proyecto no usa): este límite es un techo global para todo el sitio. El límite por jugador lo pone la app (SPEC 19, `lib/rate-limit.ts`, requiere `RATE_LIMIT_SECRET`).

## 5. Plantillas de email

**Authentication → Emails → Templates**. La app envía `{{ .RedirectTo }}` ya con `?next=…`, por eso los parámetros se agregan con `&`.

### Confirm signup

- [ ] **Subject:** `Activa tu cuenta de Arcade Vault`
- [ ] **Body:**

```html
<h2>ARCADE VAULT</h2>
<p>Hola, jugador. Confirma tu email para activar tu cuenta:</p>
<p><a href="{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=email">ACTIVAR CUENTA</a></p>
<p>Si no creaste una cuenta en Arcade Vault, ignora este correo.</p>
```

### Reset password

- [ ] **Subject:** `Recupera tu contraseña de Arcade Vault`
- [ ] **Body:**

```html
<h2>ARCADE VAULT</h2>
<p>Pediste recuperar tu contraseña. Usa este enlace para elegir una nueva:</p>
<p><a href="{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=recovery">ELEGIR NUEVA CONTRASEÑA</a></p>
<p>Si no lo pediste, ignora este correo: tu contraseña no cambia.</p>
```

## 6. Google

**Google Cloud Console → APIs & Services**

- [ ] **OAuth consent screen:** tipo External, nombre `Arcade Vault`, scopes `openid`, `email`, `profile`.
- [ ] **Credentials → Create credentials → OAuth client ID** → tipo **Web application**:
  - **Authorized JavaScript origins:** `http://localhost:3000` y el dominio de producción.
  - **Authorized redirect URIs:** la URL de callback de Supabase (arriba).
- [ ] Copiar **Client ID** y **Client secret**.

**Supabase → Authentication → Sign In / Providers → Google**

- [ ] Activar y pegar Client ID y Client secret.

## 7. GitHub

**GitHub → Settings → Developer settings → OAuth Apps → New OAuth App**

- [ ] **Application name:** `Arcade Vault`
- [ ] **Homepage URL:** la Site URL.
- [ ] **Authorization callback URL:** la URL de callback de Supabase (arriba).
- [ ] Copiar **Client ID** y generar un **Client secret**.

**Supabase → Authentication → Sign In / Providers → GitHub**

- [ ] Activar y pegar Client ID y Client secret.

## 8. Vinculación de identidades

Supabase vincula automáticamente una identidad OAuth a un usuario existente con el mismo email verificado (comportamiento por defecto). No hace falta configurar nada: quien se registró con contraseña y luego entra con Google con el mismo email sigue siendo el mismo usuario, con el mismo alias.

## Verificación rápida

- [ ] Registrarse en `/auth` → llega el email desde el remitente de Resend, en español.
- [ ] El enlace abre `…/auth/confirm?next=…&token_hash=…&type=email`, que lleva a `/auth/activate`; al pulsar `ACTIVAR CUENTA` aparece `¡CUENTA ACTIVADA! YA PUEDES JUGAR` y la sesión queda iniciada.
- [ ] `¿OLVIDASTE TU CONTRASEÑA?` → el enlace del email abre `/auth/reset?token_hash=…`; al pulsar `CONTINUAR` aparece el formulario de nueva contraseña.
- [ ] `◆ GOOGLE` y `▣ GITHUB` abren la pantalla del proveedor y vuelven a la app.
