# Sistema de diseño

Tema oscuro único, inspirado en la estética de los grandes clubes: negro de estadio, tipografía pesada en mayúsculas y el color del club como único acento.

## Colores

| Token | Valor | Uso |
| --- | --- | --- |
| `--rail` | `#000000` | Barra de navegación, cabeceras, fondo de los héroes |
| `--background` | `#121212` | Fondo de la aplicación |
| `--card` | `#1a1a1a` | Paneles (`.panel`: degradado sutil y borde de luz, sin líneas duras) |
| `--input` | `#1e1e1e` | Campos de formulario (`.field`); al enfocar se iluminan con el color del club |
| `--foreground` | `#f4f4f4` | Texto principal |
| `--muted-foreground` | `#a3a3a3` | Texto de apoyo (7,6:1 sobre el fondo) |
| `--destructive` | `#ff6369` | Errores y acciones destructivas |

## Color del club sobre fondo oscuro

El club elige dos colores en Ajustes. `src/core/branding/theme.ts` (`brandPalette`) deriva lo que se pinta:

- `--brand-primary` (acento: textos, iconos, foco, brillos): el color del club con la luminosidad justa para llegar a **4,5:1** sobre `#121212`, manteniendo tono y saturación.
- `--brand-fill` (botones, insignias): el color original si llega a **3:1** sobre el fondo; si no, aclarado lo mínimo. El texto encima es blanco o negro, el que mejor se lea.
- `--brand-secondary`: tal cual, para los degradados de los héroes.

La pantalla de Ajustes avisa cuando el color se aclara y muestra el resultado.

## Tipografía

- **Montserrat** (variable): títulos (`h1` en mayúsculas, peso 800), nombre del club (`.display`, peso 900) y cifras (`.figure`).
- **Inter** (variable): todo lo demás.

Ambas se sirven desde el propio proyecto (`@fontsource-variable/*`), sin depender de Google Fonts.

## Navegación

- Escritorio: barra lateral estrecha (76 px) de iconos sobre negro puro; el nombre de cada sección aparece en un tooltip al pasar el ratón o con el teclado. El enlace activo lleva una marca en el color del club.
- Móvil: barra superior con menú desplegable con los nombres completos.

## Listas y tablas

Las tablas no tienen bordes de celda: filas separadas por espacio, cabecera discreta y fila iluminada al pasar el ratón (`src/components/ui/table.tsx`).
