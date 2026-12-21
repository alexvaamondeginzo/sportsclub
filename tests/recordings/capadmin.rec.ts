import { test, type Page } from "@playwright/test";
import { signIn } from "./camera";
import { DEMO, readIds } from "./demo";
import { Shots } from "./shots";

/** Captures for the club admin's tutorials (CD Arenales, fútbol). */
test.setTimeout(600_000);
const base = `/club/${DEMO.slug}`;
const ASSETS = "tests/recordings/assets";

const H = (p: Page, name: string | RegExp) => p.getByRole("heading", { name }).first();
const chips = (p: Page) => p.locator("header .page-actions").first();
const chip = (p: Page, name: string) => p.locator("header .page-actions").getByRole("link", { name, exact: true });
const main = (p: Page, name: string) => p.locator("header").getByRole("link", { name, exact: true }).first();
const inMain = (p: Page) => p.getByRole("main");

test("cap-admin-inicio", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.admin.email);
  const s = new Shots(page, "cap-admin-inicio");
  await s.go(`${base}/mi-zona`);
  await s.shot("Inicio", [
    [inMain(page).getByRole("link", { name: /Invitar al equipo/i }), "Abre la invitación para dar acceso a la app a entrenadores y directivos del club."],
    [page.getByRole("button", { name: "Menú" }), "Menú principal: acceso a todos los apartados del club, a tu cuenta y a los ajustes."],
  ]);
  await s.shot(
    "Resumen del día",
    [
      [inMain(page).getByText("Entrenamientos hoy").locator("xpath=.."), "Número de entrenamientos programados hoy y cuántos están pendientes de pasar lista."],
      [inMain(page).getByText("Recibos atrasados").locator("xpath=.."), "Importe pendiente de cobro y número de jugadores con recibos vencidos."],
    ],
    () => s.top(H(page, "Hoy")),
  );
  await s.shot(
    "En el campo hoy",
    [
      [inMain(page).getByText(/^Pasar lista$/i), "«Pasar lista» abre la lista del entrenamiento para registrar la asistencia de cada jugador."],
      [inMain(page).getByRole("link", { name: /Lista pasada/i }), "«Lista pasada» indica que la asistencia de ese entrenamiento ya está registrada."],
    ],
    () => s.top(H(page, /En el campo hoy/i)),
  );
  await s.shot(
    "Apartados del club",
    [[inMain(page).getByRole("link", { name: /^Jugadores/ }).last(), "Acceso a cada apartado del club, con un resumen de su contenido."]],
    () => s.top(H(page, "Tu club")),
  );
  await s.shot(
    "Menú",
    [
      [page.getByRole("dialog").getByRole("link", { name: "Jugadores" }), "Lista de los apartados disponibles para tu perfil."],
      [page.getByRole("dialog").getByRole("link", { name: /Panel del club/ }), "Acceso a tu cuenta, al panel del club, a la suscripción y a los ajustes."],
    ],
    async () => {
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.getByRole("button", { name: "Menú" }).click();
    },
  );
  s.done();
  await ctx.close();
});

test("cap-admin-jugadores", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.admin.email);
  const s = new Shots(page, "cap-admin-jugadores");
  await s.go(`${base}/gestion/jugadores`);
  await s.shot("Jugadores", [
    [main(page, "Nuevo jugador"), "Abre el formulario de alta de un jugador nuevo."],
    [chips(page), "Opciones para importar jugadores desde un archivo Excel y gestionar las inscripciones online."],
    [page.getByRole("searchbox"), "Busca jugadores por nombre o apellidos."],
  ]);
  await s.shot(
    "Filtros",
    [
      [page.getByRole("combobox").first(), "Filtra la lista por categoría, nivel, equipo o estado."],
      [inMain(page).locator('a[href*="/gestion/jugadores/"]'), "Cada fila muestra la edad, la categoría, el equipo y la familia del jugador. Al pulsarla se abre su ficha."],
    ],
    () => s.top(page.getByRole("combobox").first(), 140),
  );
  const firstPlayer = inMain(page).getByRole("link", { name: /Torres Medina/ }).first();
  await s.shot(
    "Ficha del jugador",
    [
      [page.locator("main h1").first(), "Datos básicos del jugador: edad, fecha de nacimiento y fecha de alta en el club."],
      [H(page, "Datos"), "Datos personales del jugador. Los cambios se aplican al pulsar «Guardar»."],
    ],
    async () => {
      await page.getByRole("searchbox").fill("Torres");
      await page.getByRole("searchbox").press("Enter");
      await s.settle(800);
      await firstPlayer.click();
      await page.waitForURL(/\/gestion\/jugadores\/[0-9a-f-]{36}/);
    },
  );
  await s.shot("Emergencia y salud", [[H(page, /Emergencia/), "Contacto de emergencia e información médica: alergias, enfermedades y medicación."]], () => s.top(H(page, /Emergencia/)));
  await s.shot("Documentos", [[H(page, "Documentos"), "Documentos del jugador (reconocimiento médico, licencia o seguro) con su fecha de caducidad."]], () => s.top(H(page, "Documentos")));
  await s.shot("Equipo y cuota", [[H(page, /Tipo de cuota/), "Equipo asignado, entrenador y cuota que paga el jugador."]], () => s.top(H(page, /Tipo de cuota/), 380));
  await s.shot(
    "Observaciones",
    [[page.getByRole("textbox", { name: "Nueva observación" }), "Notas internas del equipo técnico sobre el jugador. No son visibles para la familia."]],
    () => s.top(H(page, /Observaciones/)),
  );
  await s.shot(
    "Invitar a la familia",
    [
      [H(page, /Invitar a la familia/), "Correo del padre, madre o tutor. Al enviarlo, recibe una invitación para acceder a la app."],
      [page.getByText(/Puede gestionar/).first(), "«Puede gestionar» permite a la familia firmar consentimientos y responder a convocatorias. Sin esta opción, solo puede consultar."],
    ],
    () => s.top(H(page, /Invitar a la familia/)),
  );
  s.done();
  await ctx.close();
});

test("cap-admin-entrenamientos", async ({ browser }) => {
  const { sessionId } = readIds();
  const { ctx, page } = await signIn(browser, DEMO.admin.email);
  const s = new Shots(page, "cap-admin-entrenamientos");
  await s.go(`${base}/entrenamientos`);
  await s.shot("Calendario semanal", [
    [page.getByRole("link", { name: "Semana siguiente" }), "Las flechas cambian la semana que se muestra."],
    [page.getByRole("navigation", { name: "Filtrar por grupo" }), "Filtra los entrenamientos por equipo."],
    [inMain(page).locator('a[href*="/entrenamientos/"]').filter({ hasText: /\d{1,2}:\d{2}/ }), "Cada entrenamiento muestra la hora, el campo, el entrenador y los asistentes previstos. Al pulsarlo se abre el detalle."],
  ]);
  await s.shot(
    "Herramientas",
    [
      [main(page, "Sesión extra"), "Crea un entrenamiento puntual fuera del horario habitual, como un refuerzo o una recuperación."],
      [chips(page), "Accesos a equipos, asistencia, horas, festivos, ejercicios, evaluaciones, lesiones y pizarra."],
    ],
    () => page.evaluate(() => window.scrollTo(0, 0)).then(() => {}),
  );
  await s.go(`${base}/entrenamientos/${sessionId}`);
  await s.shot(
    "Pasar lista",
    [
      [page.getByRole("group", { name: /^Asistencia de / }).first(), "Estado de asistencia de cada jugador: presente, tarde, justificado o ausente."],
      [page.locator("li").filter({ hasText: "La familia avisó" }).first(), "Los jugadores cuya familia ha avisado de que no asistirán aparecen ya marcados."],
    ],
    () => s.top(H(page, "Pasar lista"), 70),
  );
  await s.shot(
    "Guardar la lista",
    [[page.getByRole("button", { name: /Guardar (lista|cambios)/ }), "«Guardar» registra la asistencia y suma automáticamente las horas del entrenador."]],
    () => s.top(page.getByRole("button", { name: /Guardar (lista|cambios)/ }), 560),
  );
  for (const [name, title, text] of [
    ["Equipos", "Equipos", "Equipos del club con su entrenador y su horario. Los entrenamientos de cada semana se generan a partir de ese horario."],
    ["Asistencia", "Asistencia", "Informe de asistencia por equipo y por jugador, que se puede descargar."],
    ["Horas", "Horas", "Registro de horas de cada entrenador. Se suman automáticamente al pasar lista."],
    ["Días sin entrenamiento", "Días sin entrenamiento", "Festivos, vacaciones y cierres. Los entrenamientos de esos días se cancelan automáticamente."],
    ["Evaluaciones", "Evaluaciones", "Evaluaciones trimestrales de cada jugador, puntuadas del 1 al 5. La familia las ve cuando se publican."],
    ["Lesiones", "Lesiones", "Registro de lesiones. El jugador lesionado figura como no disponible al pasar lista y al convocar hasta que recibe el alta."],
  ] as const) {
    await s.shot(title, [[page.locator("main h1").first(), text]], async () => {
      await page.goto(`${base}/entrenamientos`);
      await s.open(chip(page, name));
    });
  }
  s.done();
  await ctx.close();
});

test("cap-admin-partidos", async ({ browser }) => {
  const { liveGameId, playedGameId } = readIds();
  const { ctx, page } = await signIn(browser, DEMO.admin.email);
  const s = new Shots(page, "cap-admin-partidos");
  await s.go(`${base}/competicion`);
  await s.shot("Resumen de la temporada", [
    [main(page, "Nuevo partido"), "Crea un partido indicando rival, si se juega en casa o fuera, fecha, hora, equipo y competición."],
    [page.locator(".figures").first(), "Resumen de la temporada: partidos jugados, goles a favor y en contra y últimos resultados."],
    [chips(page), "Accesos a las estadísticas de la temporada y a las tarjetas y sanciones."],
  ]);
  await s.shot(
    "Partidos",
    [[inMain(page).locator('a[href*="/partido/"]').first(), "Partidos pendientes de resultado, próximos y jugados. Al pulsar uno se abre su ficha."]],
    () => s.top(inMain(page).locator('a[href*="/partido/"]').first(), 200),
  );
  await s.go(`${base}/competicion/partido/${playedGameId}`);
  await s.shot("Convocatoria", [[H(page, "Convocatoria"), "Convocatoria del partido: se marcan los convocados y los titulares y se pulsa «Guardar»."]], () => s.top(H(page, "Convocatoria")));
  await s.shot(
    "Resultado y estadísticas",
    [[H(page, /Resultado/), "Registro del resultado y, si hay convocatoria, de las estadísticas de cada jugador."]],
    () => s.top(H(page, /Resultado/)),
  );
  await s.go(`${base}/competicion/partido/${liveGameId}`);
  await s.shot("Partido en directo", [[page.getByRole("link", { name: /en directo/i }).first(), "Modo directo: registra goles, tarjetas, cambios y notas con su minuto durante el partido."]]);
  await s.shot("Tarjetas y sanciones", [[page.locator("main h1").first(), "Número de amarillas que suponen un partido de sanción, jugadores sancionados y tarjetas acumuladas."]], async () => {
    await page.goto(`${base}/competicion`);
    await s.open(chip(page, "Tarjetas y sanciones"));
  });
  s.done();
  await ctx.close();
});

test("cap-admin-pagos", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.admin.email);
  const s = new Shots(page, "cap-admin-pagos");
  await s.go(`${base}/pagos`);
  await s.shot("Resumen del mes", [
    [page.getByRole("link", { name: "Mes anterior" }), "Las flechas cambian el mes que se muestra."],
    [page.locator(".figures").first(), "Resumen del mes: importe a cobrar, importe cobrado e importe vencido sin pagar."],
    [main(page, "Nuevo recibo"), "Crea un cobro puntual a uno o varios jugadores, por ejemplo una licencia, un torneo o material."],
  ]);
  await s.shot("Pagos vencidos", [[H(page, /Pagos vencidos/), "Recibos vencidos: jugador, importe y fecha de vencimiento."]], () => s.top(H(page, /Pagos vencidos/)));
  await s.shot("Pagos del mes", [[H(page, /Pagos de/), "Cobros registrados: jugador, concepto y método de pago (transferencia o efectivo)."]], () => s.top(H(page, /Pagos de/)));
  for (const [name, text] of [
    ["Recibos", "Recibos del mes, con búsqueda y filtro por estado: pendiente, pagado o pago parcial."],
    ["Tipos de cuota", "Cuotas del club. A cada jugador se le asigna la suya desde su ficha."],
    ["Remesas", "Remesas de domiciliación: generan el fichero SEPA que se envía al banco para cobrar los recibos."],
    ["Gastos", "Gastos del club con su factura y saldo de la temporada."],
    ["Ajustes", "Configuración de cobros: recibos mensuales automáticos, recordatorios por correo y datos de los justificantes."],
  ] as const) {
    await s.shot(name, [[page.locator("main h1").first(), text]], async () => {
      await page.goto(`${base}/pagos`);
      await s.open(chip(page, name));
    });
  }
  s.done();
  await ctx.close();
});

test("cap-admin-avisos", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.admin.email);
  const s = new Shots(page, "cap-admin-avisos");
  await s.go(`${base}/avisos/new`);
  await s.shot("Nuevo aviso", [[page.getByRole("textbox", { name: "Título" }), "Título y texto del aviso."]], async () => {
    await page.getByRole("textbox", { name: "Título" }).fill("Cambio de horario el viernes");
    await page.getByRole("textbox", { name: "Aviso" }).fill("El entrenamiento del viernes pasa a las 18:30 por el partido del primer equipo. ¡Nos vemos en el campo!");
  });
  await s.shot(
    "Destinatarios",
    [[page.getByText("Para quién").first(), "Destinatarios: todo el club, un rol, un equipo o jugadores concretos. El aviso llega también a sus familias y entrenadores."]],
    async () => {
      await page.getByText("Elegir destinatarios", { exact: true }).click();
      await page.getByRole("checkbox", { name: "Alevín A" }).check();
      await s.top(page.getByText("Para quién").first(), 110);
    },
  );
  await s.shot(
    "Encuesta",
    [[page.getByRole("textbox", { name: "Pregunta" }), "Encuesta opcional: los destinatarios responden eligiendo una de las opciones."]],
    async () => {
      await page.getByRole("checkbox", { name: /Añadir una encuesta/ }).check();
      await page.getByRole("textbox", { name: "Pregunta" }).fill("¿Podéis venir a las 18:30?");
      await page.getByRole("textbox", { name: "Opción 1" }).fill("Sí");
      await page.getByRole("textbox", { name: "Opción 2" }).fill("No");
      await s.top(page.getByRole("textbox", { name: "Pregunta" }), 260);
    },
  );
  await s.shot(
    "Aviso enviado",
    [[H(page, /Quién lo ha leído/), "Estado del aviso enviado: quién lo ha leído y resultados de la encuesta."]],
    async () => {
      await page.getByRole("button", { name: "Enviar aviso" }).click();
      await page.waitForURL(/\/avisos\/[0-9a-f-]{36}/);
      await s.settle(800);
      await s.top(H(page, /Quién lo ha leído/), 300);
    },
  );
  s.done();
  await ctx.close();
});

test("cap-admin-fotos", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.admin.email);
  const s = new Shots(page, "cap-admin-fotos");
  await s.go(`${base}/fotos`);
  await s.shot("Nuevo álbum", [[page.getByRole("button", { name: "Crear álbum" }), "Crea un álbum indicando título, fecha y equipo."]], async () => {
    await page.getByText("Nuevo álbum", { exact: true }).click();
    await page.getByRole("textbox", { name: "Título" }).fill("Partido contra el Atlético Faro");
    await page.getByRole("combobox", { name: "Equipo" }).selectOption({ label: "Alevín A" });
  });
  await s.shot("Subir fotos", [[page.getByRole("button", { name: "Subir fotos" }), "Subida de fotos: permite seleccionar varias a la vez. Se eliminan los datos de ubicación de cada foto."]], async () => {
    await page.getByRole("button", { name: "Crear álbum" }).click();
    await page.getByRole("button", { name: "Subir fotos" }).waitFor();
    const chooser = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Subir fotos" }).click();
    await (await chooser).setFiles([1, 2, 3, 4].map((i) => `${ASSETS}/album-${i}.jpg`));
    await page.getByRole("status").filter({ hasText: /subid/ }).waitFor({ timeout: 60_000 });
    await s.settle(1200);
  });
  await s.shot(
    "Álbum",
    [
      [page.getByRole("textbox", { name: /enlace|vídeo/i }).first(), "Los vídeos se añaden mediante un enlace de YouTube o Vimeo."],
      [H(page, "Fotos"), "Fotos del álbum, visibles para las familias en la app."],
    ],
    () => s.top(page.getByRole("textbox", { name: /enlace|vídeo/i }).first(), 260),
  );
  s.done();
  await ctx.close();
});

test("cap-admin-tienda", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.admin.email);
  const s = new Shots(page, "cap-admin-tienda");
  await s.go(`${base}/tienda`);
  await s.shot("Tienda del club", [[H(page, "Prendas"), "Catálogo de prendas que las familias pueden pedir desde la app."]], () => s.top(H(page, "Prendas")));
  await s.shot(
    "Nueva prenda",
    [
      [page.getByRole("textbox", { name: /Tallas/ }), "Nombre de la prenda, precio y tallas disponibles, separadas por comas."],
      [page.getByRole("checkbox", { name: /personalizar/ }), "Indica si la prenda admite personalización con nombre y dorsal."],
    ],
    async () => {
      await page.getByRole("textbox", { name: "Prenda" }).fill("Camiseta oficial");
      await page.getByRole("textbox", { name: "Precio (€)" }).fill("25");
      await page.getByRole("textbox", { name: /Tallas/ }).fill("8, 10, 12, S, M, L");
      await page.getByRole("checkbox", { name: /personalizar/ }).check();
      await s.top(H(page, "Nueva prenda"));
    },
  );
  await s.shot("Pedidos", [[H(page, /proveedor/i), "Pedidos nuevos, exportables en CSV para enviarlos al proveedor, y pedidos en curso."]], () => s.top(H(page, /proveedor/i)));
  s.done();
  await ctx.close();
});

test("cap-admin-reservas", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.admin.email);
  const s = new Shots(page, "cap-admin-reservas");
  await s.go(`${base}/reservas`);
  await s.shot(
    "Cuadro de reservas",
    [
      [page.getByRole("link", { name: "Día siguiente" }), "El día se cambia con las flechas o desde la barra de días de la semana."],
      [page.getByRole("link", { name: /^Libre: reservar/ }).first(), "Ocupación de cada campo por horas. Al pulsar una hora libre se inicia la reserva."],
    ],
    async () => {
      await page.getByRole("link", { name: "Día siguiente" }).click();
      await s.settle(800);
    },
  );
  await s.shot("Reserva del club", [[page.getByRole("combobox", { name: "Tipo" }), "El club puede reservar un campo para un partido o bloquearlo."]], async () => {
    await page.getByRole("link", { name: /Libre: reservar Campo 1 a las 18/ }).first().click();
    await page.getByRole("combobox", { name: "Tipo" }).selectOption("club");
    await page.getByRole("textbox", { name: "Para qué es" }).fill("Amistoso Alevín A");
  });
  await s.shot("Normas de reserva", [[page.locator("main h1").first(), "Configuración de reservas: horario, duración de las franjas, antelación máxima y límite de reservas por persona."]], async () => {
    await page.goto(`${base}/reservas`);
    await s.open(chip(page, "Normas de reserva"));
  });
  s.done();
  await ctx.close();
});

test("cap-admin-equipo", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.admin.email);
  const s = new Shots(page, "cap-admin-equipo");
  await s.go(`${base}/gestion/miembros`);
  await s.shot(
    "Invitar a una persona",
    [
      [page.getByRole("textbox", { name: "Correo electrónico" }), "Correo de la persona a la que se invita."],
      [page.getByRole("combobox", { name: "Rol" }), "Rol de la persona invitada, que determina a qué apartados accede."],
    ],
    async () => {
      await page.getByRole("textbox", { name: "Correo electrónico" }).fill("lucia.ramos@ejemplo.com");
      await s.top(page.getByRole("textbox", { name: "Correo electrónico" }), 220);
    },
  );
  await s.shot("Enlace de invitación", [[page.getByRole("textbox", { name: "Enlace de invitación" }), "Enlace de invitación para enviar por WhatsApp o correo. Caduca a los 7 días."]], async () => {
    await page.getByRole("button", { name: "Invitar" }).click();
    await page.getByRole("textbox", { name: "Enlace de invitación" }).waitFor();
    await s.top(page.getByRole("textbox", { name: "Enlace de invitación" }), 300);
  });
  await s.shot("Personas con acceso", [[H(page, /Con acceso/), "Personas con acceso al club, con su rol y su fecha de alta."]], () => s.top(H(page, /Con acceso/)));
  await s.shot("Actividad", [[page.locator("main h1").first(), "Registro de cambios: invitaciones, cambios de rol y bajas, con su fecha. No se puede editar ni borrar."]], async () => {
    await page.goto(`${base}/gestion/miembros`);
    await s.open(chip(page, "Actividad"));
  });
  s.done();
  await ctx.close();
});

test("cap-admin-panel", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.admin.email);
  const s = new Shots(page, "cap-admin-panel");
  await s.go(`${base}/gestion/panel`);
  await s.shot("Indicadores", [[page.locator(".figures").first(), "Indicadores de la temporada: jugadores activos, altas, bajas y deuda con más de 30 días."]]);
  await s.shot(
    "Alertas",
    [
      [H(page, /Han dejado de venir/), "Jugadores que llevan varias semanas sin asistir a los entrenamientos."],
      [H(page, /Documentos que caducan/), "Documentos próximos a caducar. Los datos del panel se calculan automáticamente."],
    ],
    () => s.top(H(page, /Han dejado de venir/)),
  );
  s.done();
  await ctx.close();
});

test("cap-admin-ajustes", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.admin.email);
  const s = new Shots(page, "cap-admin-ajustes");
  await s.go(`${base}/gestion/ajustes`);
  const tabs = page.getByRole("navigation", { name: "Apartados de los ajustes" });
  await s.shot("Nombre y colores", [
    [tabs, "Pestañas de configuración: nombre y colores, escudo y portada, y deporte."],
    [chips(page), "Accesos a catálogos, inscripción online, memoria de la temporada y protección de menores."],
  ]);
  await s.shot("Escudo y portada", [[H(page, "Escudo"), "Escudo y foto de portada del club, que se muestran en toda la app."]], async () => {
    await tabs.getByRole("link", { name: "Escudo y portada" }).click();
    await s.settle(800);
  });
  await s.shot("Deporte", [[page.locator("main form").first(), "Deporte del club. Determina la terminología de la app: campos, equipos y partidos."]], async () => {
    await tabs.getByRole("link", { name: "Deporte" }).click();
    await s.settle(800);
  });
  for (const [name, text] of [
    ["Catálogos", "Categorías con sus edades, niveles, y sedes y campos del club."],
    ["Inscripción online", "Enlace y código QR del formulario de inscripción online, que se puede abrir y cerrar."],
    ["Memoria de temporada", "Memoria de la temporada: datos por categoría, sexo y municipio, que se puede imprimir o guardar en PDF."],
    ["Protección de menores", "Delegado de protección y canal para pedir ayuda, según exige la ley."],
  ] as const) {
    await s.shot(name, [[page.locator("main h1").first(), text]], async () => {
      await page.goto(`${base}/gestion/ajustes`);
      await s.open(chip(page, name));
    });
  }
  s.done();
  await ctx.close();
});
