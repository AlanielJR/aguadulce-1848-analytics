# Aguadulce 1848 Analytics

Web de estadísticas y análisis con IA de los partidos de **Aguadulce 1848** (EA SPORTS FC · Clubes Pro).

- **Inicio**: balance, forma reciente, indicadores, gráficos de tendencia y líderes del equipo.
- **Partidos**: historial completo con filtros. Cada partido tiene marcador, comparativa contra el rival, estadísticas por jugador y el análisis de la IA.
- **Jugadores**: tabla acumulada que se puede ordenar, con la evolución de la nota de cada jugador.
- **Admin** (`/admin`, con contraseña): importar el JSON de EA, generar los análisis con IA y probar la sincronización directa.

Hecho con Next.js 16, Tailwind CSS 4, Recharts, Motion, Supabase y la API de Claude.

## Cómo llegan los datos

EA solo devuelve los **últimos 10 partidos de cada modalidad** (liga, playoffs, amistosos). Por eso cada partido se guarda para siempre la primera vez que aparece y nunca se borra.

Hay tres formas de cargar partidos:

1. **Sincronización automática** (`/api/cron/sync`): el servidor descarga los partidos de EA. Desde un PC de casa funcionó; **falta comprobarlo desde los servidores de Vercel**. Usa el botón «Probar sincronización» en `/admin` después de desplegar.
2. **Importación manual** en `/admin`: abres el enlace de EA en tu navegador, copias el JSON y lo pegas.
3. **Línea de comandos** (sin base de datos): `node scripts/import-json.mjs archivo.json playoffMatch` guarda los partidos en `src/data/seed-matches.json`.

El repositorio ya incluye los 24 partidos descargados el 2 de diciembre de 2026.

## Desarrollo local

```bash
npm install
cp .env.example .env.local   # y rellena ADMIN_PASSWORD (y ANTHROPIC_API_KEY si quieres IA)
npm run dev                  # http://localhost:3000
```

Sin Supabase, en modo desarrollo, lo que importes y los análisis que generes se guardan en `src/data/*.json`. Puedes hacer commit de esos archivos.

Prueba de aceptación (el partido 227172228240146 debe dar 3-2, 96/117 pases, 14/40 entradas, 8 disparos y nota 7,93):

```bash
npx tsx scripts/check-acceptance.ts
```

## Despliegue en Vercel

1. **Sube el proyecto a GitHub**: crea un repositorio y haz push de esta carpeta.
2. **Supabase** (gratis):
   - Crea un proyecto en https://supabase.com.
   - En *SQL Editor*, ejecuta [`supabase/schema.sql`](supabase/schema.sql).
   - En *Project Settings → API*, copia la URL y la clave **secreta** (service_role / `sb_secret_…`).
3. **Vercel**:
   - Entra en https://vercel.com, pulsa *Add New → Project* e importa el repositorio.
   - En *Environment Variables*, añade:

   | Variable | Valor |
   |---|---|
   | `ADMIN_PASSWORD` | una contraseña larga para `/admin` |
   | `ANTHROPIC_API_KEY` | tu clave de https://console.anthropic.com |
   | `SUPABASE_URL` | URL del proyecto de Supabase |
   | `SUPABASE_SERVICE_ROLE_KEY` | clave secreta de Supabase (solo servidor) |
   | `CRON_SECRET` | una cadena aleatoria larga |
   | `AUTO_ANALYZE_PER_RUN` | `3` (análisis IA por sincronización; `0` para desactivar) |

   - Pulsa *Deploy*.
4. **Después del despliegue**:
   - Entra en `/admin` y pulsa «Probar sincronización».
   - Si EA responde, los partidos se guardan en Supabase. Después pulsa «Generar 5 pendientes» para crear los análisis con IA.
   - Si EA bloquea a Vercel, usa la importación manual.
5. **Sincronización frecuente (opcional)**:
   - El plan gratuito de Vercel solo permite un cron al día (`vercel.json`).
   - Para sincronizar cada 30 minutos está [`.github/workflows/sync-ea.yml`](.github/workflows/sync-ea.yml). Añade en GitHub los secretos `SITE_URL` y `CRON_SECRET`.

### Costes

- **Vercel y Supabase**: el plan gratuito sobra para este uso.
- **Análisis con IA**: usa el modelo `claude-opus-5-5`, a 4 $ por millón de tokens de entrada y 20 $ por millón de salida. Cada análisis cuesta del orden de céntimos y solo se genera una vez por partido. Puedes cambiar el modelo con `ANTHROPIC_MODEL`.

## Notas sobre los datos

- Las estadísticas solo cuentan a los **jugadores humanos registrados**, no a los controlados por la IA del juego. Si el rival tiene menos jugadores registrados, sus totales son parciales.
- El marcador oficial sale de `clubs`, nunca de sumar los goles individuales.
- Se guarda el JSON original completo de cada partido, incluidos los `match_event_aggregate` sin interpretar, para poder analizarlos más adelante.
- La API de EA no es oficial ni está documentada. Este proyecto no está afiliado con EA.
