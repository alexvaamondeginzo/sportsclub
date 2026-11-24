# Puesta en marcha (fase 3)

Tres cuentas, todas gratuitas mientras se desarrolla: **GitHub** (código), **Supabase** (base de datos y usuarios) y **Vercel** (la web). Ninguna se mezcla con las de Auria: todo es nuevo y con otro nombre.

Regla para todo lo que sigue: las claves secretas solo se pegan en los paneles de Supabase, GitHub o Vercel. Nunca en el chat, en un archivo que se suba a git ni en capturas de pantalla.

## 1. GitHub: repositorio privado

1. En github.com → **New repository**.
2. Nombre: `sportsclub`. Visibilidad: **Private**. No marques README, .gitignore ni licencia (el repositorio debe estar vacío).
3. **Create repository**.

El código se sube a ese repositorio (lo hace Claude o tú con `git push`).

## 2. Supabase: proyecto de desarrollo en la UE

1. En supabase.com → **New project**. Si te pide organización, crea una nueva (p. ej. "SportsClub"), separada de la de Auria.
2. Nombre: `sportsclub-dev`. Región: una de la UE (el proyecto actual está en **West EU (Ireland)**, `eu-west-1`).
3. En **Security**: deja *Enable Data API* marcado, **desmarca** *Automatically expose new tables* y **marca** *Enable automatic RLS*. La región se elige en *Need a specific region?*.
4. **Database password**: pulsa *Generate*, cópiala y guárdala en tu gestor de contraseñas. Hará falta en el paso 4.
4. Espera a que el proyecto termine de crearse (1–2 minutos).
5. **Authentication → Sign In / Providers → Email**: comprueba que **Confirm email** está activado. Las invitaciones dependen de ello.
6. **Authentication → Policies (o Password security)**: longitud mínima **10** y exigir mayúsculas, minúsculas y números.
7. **Authentication → URL Configuration**: *Site URL* = `http://localhost:3000` por ahora (en el paso 5 se añade la de Vercel).

Datos que necesitarás (en **Project Settings**):

| Dato | Dónde | Es secreto |
| --- | --- | --- |
| Project URL | Settings → API / Data API | No |
| Publishable key (`sb_publishable_…`) | Settings → API Keys | No |
| Secret key (`sb_secret_…`) | Settings → API Keys | **Sí** |
| Project ref (la parte `xxxx` de `https://xxxx.supabase.co`) | Settings → General | No |
| Database password | La del punto 4 | **Sí** |
| Access token | supabase.com → Account → Access Tokens → *Generate* (nombre: `github-sportsclub`) | **Sí** |

## 3. GitHub: secretos para aplicar las migraciones

En el repositorio → **Settings → Secrets and variables → Actions → New repository secret**. Crea estos tres (uno cada vez):

| Nombre | Valor |
| --- | --- |
| `SUPABASE_ACCESS_TOKEN` | El access token |
| `SUPABASE_DB_PASSWORD` | La contraseña de la base de datos |
| `SUPABASE_PROJECT_REF` | El project ref |

(Se usan secretos de repositorio y no "Environments" porque estos últimos requieren un plan de pago en repositorios privados.)

## 4. Aplicar las migraciones

1. Repositorio → **Actions → Apply database migrations → Run workflow**.
2. Escribe `apply` y pulsa **Run workflow**.
3. Cuando termine en verde, en Supabase → **Table Editor** deberían aparecer `clubs`, `players`, `charges`…

Solo se aplica cuando lo lanzas a mano, y solo desde la rama `main`.

## 5. Vercel: la web

1. En vercel.com → **Add New → Project** → importa el repositorio `sportsclub` (dale acceso a ese repositorio, no a todos).
2. Framework: Next.js (lo detecta solo). No cambies los comandos.
3. **Environment Variables** (para *Production* y *Preview*):

   | Nombre | Valor |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | Project URL |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key |
   | `SUPABASE_SECRET_KEY` | Secret key (márcala como *Sensitive*) |
   | `NEXT_PUBLIC_SITE_URL` | La URL que te dé Vercel, p. ej. `https://sportsclub-xxxx.vercel.app` |

4. **Deploy**. Abre la URL: los tres puntos de "Estado de este despliegue" deben salir en verde. También puedes abrir `/api/health`.
5. Vuelve a Supabase → **Authentication → URL Configuration** y añade la URL de Vercel en *Redirect URLs* como `https://sportsclub-xxxx.vercel.app/**`.

Las funciones de Vercel están fijadas en Dublín (`dub1`, en `vercel.json`), junto a la base de datos de Irlanda. Si algún día cambia la región de Supabase, hay que cambiar también esta.

## 6. En tu ordenador (opcional en esta fase)

Necesitas Node.js 22 o superior.

```bash
git clone https://github.com/TU-USUARIO/sportsclub.git
cd sportsclub
npm ci
copy .env.example .env.local      # en Windows; en macOS/Linux: cp
# rellena .env.local con los mismos valores que en Vercel
npm run dev                       # http://localhost:3000
```

Si `npm install` falla con `Cannot read properties of null (reading 'edgesOut')`, es un fallo conocido de npm 10: usa `npm ci` (instala desde el lockfile) o `npx npm@11 install`.

## 7. Fase 4: tu cuenta de superadmin y cuentas de prueba

1. **Aplica las migraciones nuevas**: Actions → *Apply database migrations* → `apply` (cada vez que haya migraciones nuevas).
2. **Supabase → Authentication → URL Configuration**: *Site URL* = `https://sportsclub-swart.vercel.app`; en *Redirect URLs* deben estar `https://sportsclub-swart.vercel.app/**` y `http://localhost:3000/**`.
3. **Regístrate** en `/signup` con tu correo (el de tu cuenta de Supabase: el correo de pruebas de Supabase solo envía a los miembros del equipo del proyecto). Confirma desde el correo, en el mismo navegador.
4. **Hazte superadmin**: Supabase → *SQL Editor* → *New query*:
   ```sql
   insert into public.platform_admins (user_id)
   select id from auth.users where email = 'TU-CORREO';
   ```
5. **Cuentas de prueba** (no reciben correos): Supabase → *Authentication → Users → Add user → Create new user*, marcando **Auto Confirm User**. Puedes usar alias de tu correo, por ejemplo `tucorreo+admin@gmail.com`.

## 8. Fase 5

Aplica la migración nueva: Actions → *Apply database migrations* → `apply`. Copia los permisos por defecto a los clubes que ya existen; no cambia nada de lo que ya veían.

## 9. Fase 6

Aplica la migración nueva (Actions → *Apply database migrations* → `apply`). Añade columnas y funciones; no cambia datos existentes.

## 10. Fase 7

1. Aplica la migración nueva (Actions → *Apply database migrations* → `apply`). Añade tablas y funciones; los horarios que ya existan generarán sus sesiones la próxima vez que se guarden o cuando pase el trabajo diario.
2. **`CRON_SECRET` en Vercel** (para el trabajo diario que mantiene 8 semanas de sesiones): Vercel → proyecto → *Settings → Environment Variables* → *Add* → nombre `CRON_SECRET`, valor una cadena aleatoria de **al menos 32 caracteres** (por ejemplo, la que genera un gestor de contraseñas), entorno *Production* (y *Preview* si quieres). Guarda y vuelve a desplegar. No hace falta que me la pases: Vercel la envía sola al llamar al trabajo.
3. Comprobación: en Vercel → *Settings → Cron Jobs* aparece `/api/cron/daily` a las 03:00 UTC; puedes pulsar *Run* para probarlo.

## 13. Fase 10

1. Aplica las tres migraciones nuevas (Actions → *Apply database migrations* → `apply`). Una sola ejecución las aplica todas, en orden.
2. **Avisos** ya están en todos los clubes (van en el plan base): menú → Avisos.
3. **Reservas y torneos** son premium: Plataforma → el club → Módulos → *Activar* «Reservas de pistas» y/o «Torneos y competiciones».
4. Reservas: el club necesita sedes y pistas (Ajustes → Catálogos) y, si quiere, ajustar las normas (Reservas → Normas de reserva).
5. Los permisos nuevos (gestionar reservas, gestionar torneos, apuntar resultados) aparecen en Miembros → Roles y permisos; por defecto los entrenadores pueden apuntar resultados.

## 12. Fase 9

1. Aplica la migración nueva (Actions → *Apply database migrations* → `apply`). Crea el bucket `club-assets` y sus permisos. No hace falta crear nada a mano en Storage.
2. En la app, con la cuenta de administración del club: Ajustes → Logotipo → *Subir logotipo*. Después, *Ver la página pública*: ese es el enlace para compartir con las familias (`/club/<nombre-del-club>`).
3. En el móvil, desde esa página o desde la app del club: menú del navegador → «Añadir a pantalla de inicio».
4. Para quitar «Con MAGMA» a un club (ventaja premium): Plataforma → el club → *Quitar «Con MAGMA»*.

## 11. Fase 8

1. Aplica la migración nueva (Actions → *Apply database migrations* → `apply`). Crea los ajustes de tesorería de cada club; no cambia cargos ni pagos existentes (los pagos antiguos reciben número de recibo por orden).
2. El trabajo diario ahora es `/api/cron/daily` (sesiones y cargos). Usa el mismo `CRON_SECRET`; no hay que añadir nada.
3. En la app, con la cuenta de administración del club: Tesorería → Ajustes (IBAN, razón social, día de vencimiento), Tesorería → Cuotas, y asignar cuotas desde la ficha económica de cada jugador.

## 14. Fase 11

1. Aplica las dos migraciones nuevas (Actions → *Apply database migrations* → `apply`). Añaden los límites de uso, «descargar mis datos», «borrar mi cuenta» y las correcciones de la revisión de seguridad. Si algún club tuviera un logotipo con una ruta antigua o extraña, se quita (se vuelve a subir desde Ajustes).
2. No hay variables nuevas. Sentry queda para la fase 12.
3. En GitHub → *Security → Code scanning* aparecerán los análisis de CodeQL tras la primera subida.
4. Para probar: Mi cuenta → *Descargar mis datos*; y con una cuenta de prueba sin clubes, *Quiero borrar mi cuenta*.

## 15. Fase 12

1. Aplica las migraciones nuevas (Actions → *Apply database migrations* → *target* `development`, `apply`): la lista de destinatarios de los avisos por correo y el precio (plan único de 49 € con IVA, con reservas y torneos incluidos, también en los clubes que ya existen).
2. Sin variables nuevas, todo sigue como antes. Las nuevas (`RESEND_API_KEY`, `EMAIL_FROM`, `LEADS_EMAIL`, `SENTRY_DSN`, `LEGAL_*`) están en `.env.example` y se ponen al lanzar.
3. El lanzamiento a producción, paso a paso, está en [LAUNCH.md](LAUNCH.md).

## 16. Fase W2: la web de cada club

1. Aplica la migración nueva (Actions → *Apply database migrations* → *target* `development`, `apply`): `20261118000100_club_site`. Cada club existente recibe su web **sin publicar**; nada cambia hasta que su administración la publique en *Web del club*.
2. Sin variables nuevas. Después aplica también `20261119000100_site_hero` (foto de portada de la web); sin ella todo funciona salvo guardar esa foto.
3. Opcional, para ver tres webs de ejemplo en desarrollo: en el editor SQL del proyecto **de desarrollo**, pega `set sportsclub.allow_demo = 'yes';` y debajo el contenido de `supabase/seed-demo.sql`. Quedan en `/club/demo-atlantico`, `/club/demo-malpais` y `/club/demo-jable`. Para entrar en su panel, invítate como administrador desde la consola de plataforma.

## Qué queda para más adelante

- Lanzamiento: [LAUNCH.md](LAUNCH.md) (producción en Pro, dominio, Resend, Sentry, textos legales), cuando haya un primer club.

## Entorno actual (desarrollo)

| | |
| --- | --- |
| Repositorio | `github.com/alexvaamondeginzo/sportsclub` (privado) |
| Supabase | proyecto `sportsclub-dev`, ref `lfjfxghadombegwwvagh`, región `eu-west-1` (Irlanda), organización `SportsClub` |
| Vercel | proyecto `sportsclub` en el team Hobby existente, funciones en `dub1`; URL `https://sportsclub-swart.vercel.app` |
| Migraciones aplicadas | De `20261102000100` a `20261118000100` (fase W2), con el workflow manual (17 nov 2026). `20261119000100_site_hero` aplicada (19 nov 2026). Pendiente: `20261120000100_brand_gnz` (el plan pasa a llamarse MAGMA) |

El proyecto de Vercel comparte team con otro proyecto ajeno a MAGMA. Son independientes (variables, dominios y despliegues propios); solo comparten los límites del plan Hobby. Antes del primer club de pago: team Pro propio y transferir el proyecto.
