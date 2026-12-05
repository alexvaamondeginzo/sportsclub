# Lanzamiento a producción

Guía paso a paso para abrir MAGMA al primer club real. Todo el código está listo. Lo que falta son cuentas, pagos y datos que solo puedes poner tú. **Las claves secretas se pegan solo en los paneles de Supabase, GitHub, Vercel, Resend y Sentry, nunca en un chat ni en el repositorio.**

El proyecto de Auria (`badminton` en Vercel) **no se toca** en ningún paso. MAGMA tiene su propio equipo de Vercel y su propia organización de Supabase.

## 0. Antes de empezar (decisiones)

- [x] Precio decidido: plan único de 49 €/mes con IVA incluido, todo incluido y sin límite de jugadores; sin la marca MAGMA, +25 €; 50 % el primer año para los 5 primeros clubes (en la factura). Ya está en la base de datos.
- [ ] Dominio comprado (p. ej. en Vercel → *Domains*, o en otro registrador).
- [ ] Datos del titular: nombre o razón social, NIF, domicilio y correo de contacto.
- [ ] Textos legales revisados por un abogado: `/legal/privacidad`, `/legal/terminos`, `/legal/aviso-legal` y el «Contrato de encargado del tratamiento (borrador)».
- [ ] Contrato de encargado firmado con el club.

Coste fijo aproximado: unos 45 $/mes (Supabase Pro 25 $ y Vercel Pro 20 $). Resend y Sentry, gratis al principio.

## 1. Supabase: proyecto de producción

1. Crea una **organización nueva** («MAGMA Producción») con el plan **Pro**. El plan se paga por organización: así `sportsclub-dev` sigue gratis en la suya.
2. **New project** → nombre `sportsclub-prod`, región **West EU (Ireland)** (`eu-west-1`), la misma que desarrollo y que las funciones de Vercel. Guarda la contraseña de la base de datos en tu gestor de contraseñas.
3. **Authentication → URL Configuration**: *Site URL* = `https://TU-DOMINIO`. En *Redirect URLs*, añade `https://TU-DOMINIO/**`.
4. **Authentication → Providers → Email**: deja activado *Confirm email*. Contraseña: mínimo 10 caracteres, con minúsculas, mayúsculas y números (lo mismo que pide la app). Activa **Leaked password protection** (solo en Pro).
5. **Authentication → Emails → SMTP Settings** (después del paso 4 de esta guía, Resend): activa *Custom SMTP*.
   - Host `smtp.resend.com`, puerto `465`, usuario `resend`, contraseña = la API key de Resend.
   - Remitente `no-responder@TU-DOMINIO`, nombre `MAGMA`.
   - Sube *Rate limit* de correos a 100 por hora.
6. **Authentication → Emails → Templates**: copia el HTML de `supabase/templates/` con estos asuntos:

   | Plantilla | Asunto | Archivo |
   | --- | --- | --- |
   | Confirm signup | Confirma tu correo | `confirmation.html` |
   | Reset password | Cambia tu contraseña | `recovery.html` |
   | Change email address | Confirma tu nuevo correo | `email_change.html` |
   | Magic link | Entra en MAGMA | `magic_link.html` |

   Mientras no estén pegadas, Supabase manda sus correos en inglés (por ejemplo, el de «He olvidado mi contraseña»). Las plantillas se pueden pegar ya; el SMTP propio (paso 5) espera al dominio verificado.
7. **Entrar con Google** (opcional, cuando quieras activarlo):
   - En [Google Cloud Console](https://console.cloud.google.com/) → crea un proyecto «MAGMA» → **APIs y servicios → Pantalla de consentimiento de OAuth**: tipo *Externo*, nombre «MAGMA», tu correo de soporte, dominio autorizado `TU-DOMINIO` y `supabase.co`; ámbitos `email`, `profile` y `openid`. Publica la app (no hace falta verificación para esos ámbitos).
   - **Credenciales → Crear credenciales → ID de cliente de OAuth** → *Aplicación web*. *URI de redireccionamiento autorizados*: `https://<ref-del-proyecto>.supabase.co/auth/v1/callback` (sale en Supabase, en la ficha del proveedor Google).
   - En Supabase → **Authentication → Providers → Google**: actívalo y pega el *Client ID* y el *Client secret* (solo ahí; nunca en el chat ni en git).
   - En Vercel → Environment Variables: `NEXT_PUBLIC_GOOGLE_SIGNIN` = `on` y vuelve a desplegar. Aparece «Continuar con Google» en Entrar y Crear cuenta.
   - Quien ya tenía cuenta con ese correo entra en la misma cuenta. Las invitaciones siguen pidiendo que el correo de Google sea el invitado.
8. **Avisos al móvil** (opcional, fase 3):
   - En tu ordenador, una sola vez: `npx web-push generate-vapid-keys`. Salen dos claves (*Public Key* y *Private Key*).
   - En Vercel → Environment Variables (*Production* y *Preview*): `NEXT_PUBLIC_VAPID_PUBLIC_KEY` = la pública y `VAPID_PRIVATE_KEY` = la privada (solo ahí; nunca en el chat ni en git). Vuelve a desplegar.
   - Aparece «Activar avisos» en Mi semana. En iPhone solo funciona con la app añadida a la pantalla de inicio (iOS 16.4 o posterior).
   - No cambies las claves después: los móviles ya suscritos dejarían de recibir avisos hasta volver a activarlos.
8. **Database → Backups**: en Pro hay copias diarias con 7 días de retención. No hace falta PITR (cuesta aparte) para empezar.
9. **Project Settings → API**: apunta la *Project URL*, la *Publishable key* y la *Secret key*. Las vas a pegar en Vercel.

## 2. GitHub: migraciones a producción

1. **Settings → Environments → New environment** → `production`.
   - *Required reviewers*: tú. Cada migración a producción espera tu aprobación.
   - *Deployment branches*: solo `main`.
   - *Environment secrets*: `SUPABASE_ACCESS_TOKEN` (Supabase → Account → Access Tokens, uno nuevo solo para esto), `SUPABASE_DB_PASSWORD` y `SUPABASE_PROJECT_REF` (el *ref* de `sportsclub-prod`).
   - *Environment variables*: `SUPABASE_ENV` = `production`. Sin esta variable, el flujo se niega a aplicar migraciones a producción.
2. **Actions → Apply database migrations → Run workflow**: *target* `production`, *confirm* `apply`. Apruébalo cuando te lo pida. Comprueba en el registro que se aplican todas, de `20261102000100` a la última.
3. Desarrollo sigue igual: *target* `development` usa los secretos del repositorio de siempre.

## 3. Vercel: equipo propio en Pro

1. **Crea un equipo nuevo** («MAGMA») en el plan Pro. No renombres ni cambies el equipo actual, porque ahí vive Auria.
2. En el equipo actual, proyecto `sportsclub` → **Settings → General → Transfer project** → al equipo nuevo. Solo ese proyecto, nunca `badminton`.
3. En el equipo nuevo → **Settings → Git**: da acceso al repositorio `sportsclub` en la integración de GitHub. No quites el de Auria.
4. **Settings → Environment Variables**. *Production* lleva los valores de producción; *Preview* sigue con los de desarrollo.

   | Variable | Production | Notas |
   | --- | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | URL de `sportsclub-prod` | |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key de prod | |
   | `SUPABASE_SECRET_KEY` | Secret key de prod | *Sensitive* |
   | `NEXT_PUBLIC_SITE_URL` | `https://TU-DOMINIO` | Enlaces de los correos |
   | `CRON_SECRET` | 32+ caracteres aleatorios nuevos | *Sensitive* |
   | `RESEND_API_KEY` | API key de Resend | *Sensitive* |
   | `EMAIL_FROM` | `MAGMA <avisos@TU-DOMINIO>` | Dominio verificado en Resend |
   | `SENTRY_DSN` | DSN de Sentry | |
   | `LEGAL_NAME`, `LEGAL_TAX_ID`, `LEGAL_ADDRESS`, `LEGAL_EMAIL` | Datos del titular | Salen en `/legal/*` |
   | `VOLCANO_DAILY_LIMIT` (opcional) | Mensajes de Volcano por persona y día | Por defecto 15 |
   | `VOLCANO_MODEL`, `VOLCANO_FALLBACK_MODELS`, `VOLCANO_WEB_SEARCH` (opcionales) | Modelo, modelos de reserva y búsqueda web | Ver `.env.example` |

5. **Settings → Domains** → añade `TU-DOMINIO` (y `www` con redirección) y sigue las instrucciones de DNS.
6. **Settings → Deployment Protection**: deja los *Preview* protegidos con *Vercel Authentication*, para que las versiones de prueba no sean públicas.
7. Haz *Redeploy* de producción y abre `https://TU-DOMINIO/status`: los tres puntos tienen que salir en verde.

## 3b. Volcano (asistente con IA)

1. En el equipo de Vercel → **AI Gateway**: actívalo **sin comprar créditos**. Vercel regala un crédito mensual (unos 5 $; compruébalo en el panel) y, mientras no compres créditos ni añadas pago, solo se gasta ese regalo: Volcano sale gratis. Si un mes se acaba, Volcano dice que ha agotado su cupo y vuelve cuando se renueva, sin cobrar nada. Si algún día compras créditos, pon antes un **límite de gasto** mensual.
   - Coste aproximado: Volcano usa Gemini 2.5 Flash-Lite y, si el plan gratuito no lo permite, el siguiente modelo barato de Google, OpenAI o Mistral que sí lo esté y la búsqueda web gratuita de Parallel. Cada pregunta manda unos 10.000–18.000 tokens (instrucciones, herramientas y datos consultados), unos 0,15 céntimos con Gemini 2.5 Flash-Lite: el crédito gratis da para más de mil preguntas al mes. Con 15 mensajes al día por persona como máximo (`VOLCANO_DAILY_LIMIT`).
2. En Vercel no hace falta ninguna clave: el proyecto se identifica solo (OIDC). Solo para probar en tu ordenador: **AI Gateway → API Keys → Create** y pégala en `.env.local` como `AI_GATEWAY_API_KEY` (nunca en el repositorio ni en un chat).
3. Aplica la migración `20261125000100_volcano.sql` (paso 2): activa el módulo en todos los clubes y crea la tabla de conversaciones.
4. Haz *Redeploy* y abre Volcano en un club: la primera pregunta debe responder. Si dice «todavía no está conectado», el AI Gateway no está activo en ese equipo.
5. Para apagarlo en un club: consola de la plataforma → el club → Módulos → Volcano → «Desactivar».
6. Antes de abrirlo a familias, avisa del cambio en la política de privacidad (sección «Volcano» y proveedores nuevos) y revísala con el abogado.

## 4. Resend: correo

1. Crea la cuenta y **Domains → Add domain** → `TU-DOMINIO` (región UE si la ofrece). Añade los registros DNS que te dé (SPF, DKIM y, recomendado, DMARC `v=DMARC1; p=none; rua=mailto:TU-CORREO`). Espera a que salga *Verified*.
2. **API Keys → Create**: permiso *Sending access*, limitado a ese dominio. Va en `RESEND_API_KEY` (Vercel) y como contraseña SMTP (Supabase).
3. Sin dominio, la app funciona igual: las invitaciones se copian a mano y los avisos solo se ven en la app.

## 4 bis. Stripe: pago online de recibos

MAGMA es la plataforma de Stripe Connect; cada club conecta su propia cuenta y el dinero le llega directo (MAGMA no cobra comisión ni toca el dinero).

1. Crea la cuenta de Stripe de MAGMA (empresa en España) y activa **Connect** (*Connect → Get started*, modelo *plataforma*). Prueba antes todo en un **sandbox** (*Developers → Sandboxes*), no en producción.
2. **Developers → API keys → Create restricted key**: permisos de escritura en *Connect* (cuentas v2 y Account Links) y *Checkout Sessions*. Cópiala en Vercel como `STRIPE_SECRET_KEY` (solo ahí; nunca en el chat ni en git).
3. **Developers → Webhooks → Add endpoint**: URL `https://TU-DOMINIO/api/stripe/webhook`, en *Events on Connected accounts*, con `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed` y `checkout.session.expired`. Copia el *Signing secret* (`whsec_…`) a Vercel como `STRIPE_WEBHOOK_SECRET`. Vuelve a desplegar.
4. **Settings → Payment methods** de la plataforma: deja activos tarjeta, Apple Pay y Google Pay (la app no fuerza métodos; los elige Stripe).
5. Cada club: **Pagos → Cobro online → Conectar con Stripe**, termina el alta y pulsa **Activar el pago online**. Las familias ven «Pagar con tarjeta» en sus recibos pendientes.
6. Prueba de punta a punta en el sandbox con la tarjeta `4242 4242 4242 4242`: el recibo pasa a *Pagado* solo y aparece el justificante.

## 4 ter. Stripe: suscripción de los clubes que se dan de alta solos

Los clubes que entran por `/alta` pagan a MAGMA con tarjeta (Stripe Billing, en la cuenta de MAGMA, no en la de los clubes). Los de una institución o «a medida» no pasan por aquí.

1. **Consola de la plataforma → Precio y alta directa**: precio al mes (IVA incluido), días de prueba y si el alta directa está abierta.
2. **Developers → Webhooks → Add destination**: URL `https://TU-DOMINIO/api/stripe/billing`, eventos de **tu cuenta** (*Your account*, no *Connected accounts*): `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated` y `customer.subscription.deleted`. Copia su *Signing secret* a Vercel como `STRIPE_BILLING_WEBHOOK_SECRET` y vuelve a desplegar.
3. **Settings → Billing → Customer portal**: pulsa *Save* una vez (activa el portal donde los clubes cambian la tarjeta, descargan facturas o cancelan).
4. La clave `STRIPE_SECRET_KEY` es la misma del pago online. Si es restringida (`rk_`), necesita además escritura en *Checkout Sessions*, *Customers*, *Subscriptions* y *Customer portal*.
5. Al acabar la prueba hay 7 días de gracia; luego, un club que no paga queda en solo lectura para su equipo hasta que añada la tarjeta.

## 5. Sentry: errores

1. Crea la organización en la **región UE** (`de.sentry.io`) y un proyecto *Next.js*. No hace falta instalar su asistente: la app envía los errores sola.
2. **Settings → Security & Privacy**: activa *Prevent storing of IP addresses* y deja *Data scrubber* activado.
3. **Project → Client Keys (DSN)** → copia el DSN a `SENTRY_DSN` en Vercel (*Production*).
4. **Alerts**: correo cuando aparezca un error nuevo.

Qué se envía: el tipo de error, el mensaje (sin correos, números largos, IBAN ni parámetros de la URL), la pila de llamadas, la ruta genérica (`/club/[club]/pagos`) y la versión. Nunca se envían cookies, cabeceras, formularios, usuarios ni la URL real.

## 6. Aviso si la web cae

Crea un monitor gratuito (Better Stack, UptimeRobot o similar) sobre `https://TU-DOMINIO/api/health`, cada 5 minutos, con aviso por correo. Responde 200 si todo está bien y 503 si falta configuración o Supabase no responde. Nunca muestra valores.

## 7. Primer arranque

1. Regístrate en `https://TU-DOMINIO/signup` con tu correo y confírmalo.
2. Hazte superadmin en *SQL Editor* de `sportsclub-prod`:
   ```sql
   insert into public.platform_admins (user_id)
   select id from auth.users where email = 'TU-CORREO';
   ```
3. En **Plataforma**, crea el club con estado *prueba* y el correo de su administración: le llega la invitación por correo.
4. Comprobación rápida (10 minutos):
   - [ ] La invitación llega y se acepta.
   - [ ] El correo para cambiar la contraseña llega y funciona.
   - [ ] Al crear un aviso, llega también por correo.
   - [ ] Se puede subir el logotipo del club.
   - [ ] El CSV de jugadores se descarga.
   - [ ] `/legal/*` muestra los datos del titular, sin el aviso rojo.
   - [ ] En Sentry aparece el proyecto; en Vercel → *Cron Jobs*, la tarea diaria.
5. Cuando el club pague, en Plataforma cámbialo de *prueba* a *activo*. Si deja de pagar después de avisarle, pásalo a *suspendido*.

## 8. Si algo sale mal

- **Un despliegue rompe algo:** Vercel → *Deployments* → el último que funcionaba → **Instant Rollback**. Tarda segundos y no toca la base de datos.
- **Una migración falla:** el flujo se para y esa migración no queda aplicada (cada archivo va en su propia transacción); las anteriores sí. Corrige, sube y vuelve a lanzar el flujo.
- **Una migración aplicada está mal:** no se edita. Se escribe una migración nueva que la corrija, probada antes en desarrollo.
- **Se han perdido o estropeado datos:** Supabase → *Database → Backups* → restaurar la copia del día anterior. Se pierde lo que se hizo desde esa copia, así que es el último recurso: avisa a los clubes antes.
- **Brecha de seguridad** (acceso indebido a datos personales):
  1. Corta el acceso (rota las claves en Supabase y Vercel, suspende la cuenta afectada).
  2. Avisa a los clubes afectados en menos de 48 horas, como dice el contrato de encargado.
  3. Cada club, como responsable, notifica a la AEPD en 72 horas si hay riesgo para las personas.

## 9. Mantenimiento

- Cada semana: mira Sentry y las alertas de CodeQL del CI.
- Cada mes: acepta las actualizaciones de Dependabot que pasen el CI. Revisa Supabase → *Advisors* (seguridad y rendimiento).
- Las 45 funciones que el asesor de Supabase marca como «ejecutables por usuarios con sesión» son intencionadas: cada una comprueba los permisos por dentro y las pruebas lo cubren.
- Cada migración nueva: primero en `development`, luego en `production` con tu aprobación.
