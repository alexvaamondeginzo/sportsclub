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
  await s.shot("La portada del club", [
    [inMain(page).getByRole("link", { name: /Invitar al equipo/i }), "Invita a entrenadores y directivos a la app del club."],
    [page.getByRole("button", { name: "Menú" }), "El menú: todos los apartados, tu cuenta y los ajustes del club."],
  ]);
  await s.shot(
    "Cómo está el club hoy",
    [
      [page.locator(".figures > *").filter({ hasText: "Entrenamientos" }), "Cuántos entrenamientos hay hoy y cuántos faltan por pasar lista."],
      [page.locator(".figures > *").filter({ hasText: "Recibos atrasados" }), "Lo que se debe al club y cuántos jugadores tienen recibos atrasados."],
    ],
    () => s.top(H(page, "Hoy")),
  );
  await s.shot(
    "En el campo hoy",
    [
      [inMain(page).getByRole("link", { name: /Pasar lista/i }), "Toca «Pasar lista» para marcar quién ha venido a entrenar."],
      [inMain(page).getByText(/Lista pasada/i), "Los entrenamientos que ya tienen la lista pasada."],
    ],
    () => s.top(H(page, /En el campo hoy/i)),
  );
  await s.shot(
    "Tu club",
    [[inMain(page).getByRole("link", { name: /^Jugadores/ }).last(), "Cada apartado del club, con lo que encontrarás dentro. Tócalo para entrar."]],
    () => s.top(H(page, "Tu club")),
  );
  await s.shot(
    "El menú",
    [
      [page.getByRole("dialog").getByRole("link", { name: "Jugadores" }), "Todos los apartados del club, siempre a un toque."],
      [page.getByRole("dialog").getByRole("link", { name: /Panel del club/ }), "Tu cuenta, el panel del club, la suscripción y los ajustes."],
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
  await s.shot("Todos los jugadores", [
    [main(page, "Nuevo jugador"), "Da de alta a un jugador rellenando su ficha."],
    [chips(page), "Importa todos tus jugadores desde Excel o recibe inscripciones online."],
    [page.getByRole("searchbox"), "Busca por nombre o apellidos."],
  ]);
  await s.shot(
    "Filtra la lista",
    [
      [page.getByRole("combobox").first(), "Filtra por categoría, nivel, equipo o estado."],
      [inMain(page).locator('a[href*="/gestion/jugadores/"]').first(), "Cada jugador con su edad, categoría, equipo y familia. Tócalo para abrir su ficha."],
    ],
    () => s.top(page.getByRole("combobox").first(), 140),
  );
  const firstPlayer = inMain(page).getByRole("link", { name: /Torres Medina/ }).first();
  await s.shot(
    "Su ficha",
    [
      [page.locator("main h1").first(), "Su nombre, edad, fecha de nacimiento y desde cuándo está en el club."],
      [H(page, "Datos"), "Sus datos personales. Toca un campo para cambiarlo y guarda."],
    ],
    async () => {
      await page.getByRole("searchbox").fill("Torres");
      await page.getByRole("searchbox").press("Enter");
      await s.settle(800);
      await firstPlayer.click();
      await page.waitForURL(/\/gestion\/jugadores\/[0-9a-f-]{36}/);
    },
  );
  await s.shot("Emergencia y salud", [[H(page, /Emergencia/), "Contacto de emergencia, alergias, enfermedades y medicación."]], () => s.top(H(page, /Emergencia/)));
  await s.shot("Documentos", [[H(page, "Documentos"), "Sube el reconocimiento médico, la licencia o el seguro, con su fecha de caducidad."]], () => s.top(H(page, "Documentos")));
  await s.shot("Equipo y cuota", [[H(page, /Tipo de cuota/), "En qué equipo juega, quién le entrena y qué cuota paga. Cámbialo aquí."]], () => s.top(H(page, /Equipos?$/), 110));
  await s.shot(
    "Observaciones",
    [[page.getByRole("textbox", { name: "Nueva observación" }), "Notas del equipo técnico sobre el jugador. La familia nunca las ve."]],
    () => s.top(H(page, /Observaciones/)),
  );
  await s.shot(
    "Invita a la familia",
    [
      [H(page, /Invitar a la familia/), "Escribe el correo de su madre, padre o tutor y se le envía la invitación."],
      [page.getByText(/Puede gestionar/).first(), "Con «Puede gestionar», la familia firma consentimientos y responde a convocatorias. Sin marcarlo, solo consulta."],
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
  await s.shot("La semana de todos los equipos", [
    [page.getByRole("link", { name: "Semana siguiente" }), "Cambia de semana con las flechas."],
    [page.getByRole("navigation", { name: "Filtrar por grupo" }), "Toca un equipo para ver solo sus entrenamientos."],
    [inMain(page).locator(`a[href*="/entrenamientos/${sessionId}"]`), "Cada entrenamiento con su hora, campo, entrenador y cuántos van. Tócalo para abrirlo."],
  ]);
  await s.shot(
    "Todas las herramientas",
    [
      [main(page, "Sesión extra"), "Añade un entrenamiento fuera del horario: un refuerzo, un amistoso o una recuperación."],
      [chips(page), "Equipos, asistencia, horas, festivos, ejercicios, evaluaciones, lesiones y pizarra."],
    ],
    () => page.evaluate(() => window.scrollTo(0, 0)).then(() => {}),
  );
  await s.go(`${base}/entrenamientos/${sessionId}`);
  await s.shot(
    "Pasa lista",
    [
      [page.getByRole("group", { name: /^Asistencia de / }).first(), "Marca a cada jugador: presente, tarde, justificado o ausente."],
      [page.locator("li").filter({ hasText: "La familia avisó" }).first(), "Si la familia avisó de que no venía, ya sale marcado."],
    ],
    () => s.top(H(page, "Pasar lista"), 70),
  );
  await s.shot(
    "Guarda la lista",
    [[page.getByRole("button", { name: /Guardar (lista|cambios)/ }), "Al guardar, la asistencia y las horas del entrenador quedan apuntadas."]],
    () => s.top(page.getByRole("button", { name: /Guardar (lista|cambios)/ }), 560),
  );
  for (const [name, title, text] of [
    ["Equipos", "Equipos", "Crea los equipos, elige su entrenador y su horario. Los entrenamientos de cada semana salen solos."],
    ["Asistencia", "Asistencia", "Quién vino a entrenar, por equipo y por jugador. Descárgala si la necesitas."],
    ["Horas", "Horas", "Las horas de cada entrenador se apuntan solas al pasar lista."],
    ["Días sin entrenamiento", "Días sin entrenamiento", "Festivos, vacaciones o cierres: los entrenamientos de esos días se cancelan solos."],
    ["Evaluaciones", "Evaluaciones", "Puntúa a cada jugador del 1 al 5 cada trimestre y publícalo cuando quieras que lo vea su familia."],
    ["Lesiones", "Lesiones", "Un lesionado sale como no disponible al pasar lista y al convocar, hasta que le des el alta."],
  ] as const) {
    await s.shot(title, [[page.locator("main h1").first(), text]], async () => {
      await page.goto(`${base}/entrenamientos`);
      await chip(page, name).click();
      await page.waitForURL(/entrenamientos\/.+/);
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
  await s.shot("La temporada", [
    [main(page, "Nuevo partido"), "Crea un partido: rival, en casa o fuera, día, hora, equipo y competición."],
    [page.locator(".figures").first(), "Partidos jugados, goles a favor y en contra y la racha."],
    [chips(page), "Estadísticas de la temporada y tarjetas y sanciones."],
  ]);
  await s.shot(
    "Todos los partidos",
    [[inMain(page).locator('a[href*="/partido/"]').first(), "Los que esperan resultado, los próximos y los jugados. Toca uno para abrirlo."]],
    () => s.top(inMain(page).locator('a[href*="/partido/"]').first(), 200),
  );
  await s.go(`${base}/competicion/partido/${playedGameId}`);
  await s.shot("La convocatoria", [[H(page, "Convocatoria"), "Marca quién va convocado y quién sale de titular, y guarda."]], () => s.top(H(page, "Convocatoria")));
  await s.shot(
    "Resultado y estadísticas",
    [[H(page, /Resultado/), "Apunta el marcador y, con la convocatoria hecha, las estadísticas de cada jugador."]],
    () => s.top(H(page, /Resultado/)),
  );
  await s.go(`${base}/competicion/partido/${liveGameId}`);
  await s.shot("Partido en directo", [[page.getByRole("link", { name: /en directo/i }).first(), "Lleva el partido desde el campo: goles, tarjetas, cambios y notas, minuto a minuto."]]);
  await s.shot("Tarjetas y sanciones", [[page.locator("main h1").first(), "Cuántas amarillas son un partido de sanción, quién está sancionado y las tarjetas acumuladas."]], async () => {
    await page.goto(`${base}/competicion`);
    await chip(page, "Tarjetas y sanciones").click();
    await page.waitForURL(/sanciones/);
  });
  s.done();
  await ctx.close();
});

test("cap-admin-pagos", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.admin.email);
  const s = new Shots(page, "cap-admin-pagos");
  await s.go(`${base}/pagos`);
  await s.shot("El dinero del mes", [
    [page.getByRole("link", { name: "Mes anterior" }), "Cambia de mes con las flechas."],
    [page.locator(".figures").first(), "Lo que hay que cobrar, lo cobrado y lo vencido sin pagar."],
    [main(page, "Nuevo recibo"), "Un cobro suelto a uno o varios jugadores: una licencia, un torneo, material…"],
  ]);
  await s.shot("Pagos vencidos", [[H(page, /Pagos vencidos/), "Quién debe, cuánto y desde qué día."]], () => s.top(H(page, /Pagos vencidos/)));
  await s.shot("Pagos del mes", [[H(page, /Pagos de/), "Quién ha pagado, qué y cómo: transferencia o efectivo."]], () => s.top(H(page, /Pagos de/)));
  for (const [name, text] of [
    ["Recibos", "Todos los recibos del mes. Busca y filtra los que están sin pagar o pagados en parte."],
    ["Tipos de cuota", "Lo que el club cobra cada mes. Se asigna a cada jugador desde su ficha."],
    ["Remesas", "Cobra los recibos por domiciliación: la app prepara el fichero SEPA para tu banco."],
    ["Gastos", "Lo que paga el club, con su factura. El saldo de la temporada, siempre al día."],
    ["Ajustes", "Recibos automáticos cada mes, recordatorios por correo a las familias y los datos de los justificantes."],
  ] as const) {
    await s.shot(name, [[page.locator("main h1").first(), text]], async () => {
      await page.goto(`${base}/pagos`);
      await chip(page, name).click();
      await page.waitForURL(/pagos\/.+/);
    });
  }
  s.done();
  await ctx.close();
});

test("cap-admin-avisos", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.admin.email);
  const s = new Shots(page, "cap-admin-avisos");
  await s.go(`${base}/avisos/new`);
  await s.shot("Escribe un aviso", [[page.getByRole("textbox", { name: "Título" }), "Un título corto y el mensaje."]], async () => {
    await page.getByRole("textbox", { name: "Título" }).fill("Cambio de horario el viernes");
    await page.getByRole("textbox", { name: "Aviso" }).fill("El entrenamiento del viernes pasa a las 18:30 por el partido del primer equipo. ¡Nos vemos en el campo!");
  });
  await s.shot(
    "Elige a quién llega",
    [[page.getByText("Para quién").first(), "A todo el club, por rol, por equipo o a jugadores concretos. Llega a sus familias y entrenadores."]],
    async () => {
      await page.getByText("Elegir destinatarios", { exact: true }).click();
      await page.getByRole("checkbox", { name: "Alevín A" }).check();
      await s.top(page.getByText("Para quién").first(), 110);
    },
  );
  await s.shot(
    "Añade una encuesta",
    [[page.getByRole("textbox", { name: "Pregunta" }), "Quien lo reciba podrá votar: qué día hacemos la cena, quién lleva coche…"]],
    async () => {
      await page.getByRole("checkbox", { name: /Añadir una encuesta/ }).check();
      await page.getByRole("textbox", { name: "Pregunta" }).fill("¿Podéis venir a las 18:30?");
      await page.getByRole("textbox", { name: "Opción 1" }).fill("Sí");
      await page.getByRole("textbox", { name: "Opción 2" }).fill("No");
      await s.top(page.getByRole("textbox", { name: "Pregunta" }), 260);
    },
  );
  await s.shot(
    "Enviado",
    [[H(page, /Quién lo ha leído/), "Ves quién lo ha leído y cómo va la encuesta."]],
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
  await s.shot("Crea un álbum", [[page.getByRole("button", { name: "Crear álbum" }), "Ponle título, fecha y el equipo al que pertenece, y créalo."]], async () => {
    await page.getByText("Nuevo álbum", { exact: true }).click();
    await page.getByRole("textbox", { name: "Título" }).fill("Partido contra el Atlético Faro");
    await page.getByRole("combobox", { name: "Equipo" }).selectOption({ label: "Alevín A" });
  });
  await s.shot("Sube las fotos", [[page.getByRole("button", { name: "Subir fotos" }), "Elige varias desde el móvil y se suben de una vez, sin los datos de ubicación."]], async () => {
    await page.getByRole("button", { name: "Crear álbum" }).click();
    await page.getByRole("button", { name: "Subir fotos" }).waitFor();
    const chooser = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Subir fotos" }).click();
    await (await chooser).setFiles([1, 2, 3, 4].map((i) => `${ASSETS}/album-${i}.jpg`));
    await page.getByRole("status").filter({ hasText: /subid/ }).waitFor({ timeout: 60_000 });
    await s.settle(1200);
  });
  await s.shot(
    "El álbum",
    [
      [page.getByRole("textbox", { name: /enlace|vídeo/i }).first(), "Los vídeos se añaden con un enlace de YouTube o Vimeo."],
      [H(page, "Fotos"), "Las fotos del álbum. Las familias las ven en la app."],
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
  await s.shot("La tienda del club", [[H(page, "Prendas"), "Las prendas que las familias pueden pedir desde la app."]], () => s.top(H(page, "Prendas")));
  await s.shot(
    "Añade una prenda",
    [
      [page.getByRole("textbox", { name: /Tallas/ }), "Nombre, precio y tallas separadas por comas."],
      [page.getByRole("checkbox", { name: /personalizar/ }), "Márcalo si se puede personalizar con nombre y dorsal."],
    ],
    async () => {
      await page.getByRole("textbox", { name: "Prenda" }).fill("Camiseta oficial");
      await page.getByRole("textbox", { name: "Precio (€)" }).fill("25");
      await page.getByRole("textbox", { name: /Tallas/ }).fill("8, 10, 12, S, M, L");
      await page.getByRole("checkbox", { name: /personalizar/ }).check();
      await s.top(H(page, "Nueva prenda"));
    },
  );
  await s.shot("Pedidos", [[H(page, /proveedor/i), "Los pedidos nuevos, para encargarlos al proveedor (en CSV), y los que están en curso."]], () => s.top(H(page, /proveedor/i)));
  s.done();
  await ctx.close();
});

test("cap-admin-reservas", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.admin.email);
  const s = new Shots(page, "cap-admin-reservas");
  await s.go(`${base}/reservas`);
  await s.shot(
    "El cuadro de reservas",
    [
      [page.getByRole("link", { name: "Día siguiente" }), "Cambia de día con las flechas o tocando el día de la semana."],
      [page.getByRole("link", { name: /^Libre: reservar/ }).first(), "Cada campo, hora a hora. Toca una hora libre para reservarla."],
    ],
    async () => {
      await page.getByRole("link", { name: "Día siguiente" }).click();
      await s.settle(800);
    },
  );
  await s.shot("Reserva un hueco", [[page.getByRole("combobox", { name: "Tipo" }), "Como club, también puedes reservar para un partido o bloquear el campo."]], async () => {
    await page.getByRole("link", { name: /Libre: reservar Campo 1 a las 18/ }).first().click();
    await page.getByRole("combobox", { name: "Tipo" }).selectOption("club");
    await page.getByRole("textbox", { name: "Para qué es" }).fill("Amistoso Alevín A");
  });
  await s.shot("Normas de reserva", [[page.locator("main h1").first(), "Horario, duración de las franjas, días de antelación y cuántas reservas puede tener cada persona."]], async () => {
    await page.goto(`${base}/reservas`);
    await chip(page, "Normas de reserva").click();
    await page.waitForURL(/reservas\/.+/);
  });
  s.done();
  await ctx.close();
});

test("cap-admin-equipo", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.admin.email);
  const s = new Shots(page, "cap-admin-equipo");
  await s.go(`${base}/gestion/miembros`);
  await s.shot(
    "Invita a alguien",
    [
      [page.getByRole("textbox", { name: "Correo electrónico" }), "Escribe su correo."],
      [page.getByRole("combobox", { name: "Rol" }), "Elige su rol: entrenador, directivo…"],
    ],
    async () => {
      await page.getByRole("textbox", { name: "Correo electrónico" }).fill("lucia.ramos@ejemplo.com");
      await s.top(page.getByRole("textbox", { name: "Correo electrónico" }), 220);
    },
  );
  await s.shot("Envíale el enlace", [[page.getByRole("textbox", { name: "Enlace de invitación" }), "Mándale este enlace por WhatsApp o correo. Caduca en 7 días."]], async () => {
    await page.getByRole("button", { name: "Invitar" }).click();
    await page.getByRole("textbox", { name: "Enlace de invitación" }).waitFor();
    await s.top(page.getByRole("textbox", { name: "Enlace de invitación" }), 300);
  });
  await s.shot("Con acceso", [[H(page, /Con acceso/), "Todas las personas con acceso, con su rol y desde cuándo."]], () => s.top(H(page, /Con acceso/)));
  await s.shot("Actividad", [[page.locator("main h1").first(), "Quién invitó, cambió roles o quitó a alguien, y cuándo. No se puede editar ni borrar."]], async () => {
    await page.goto(`${base}/gestion/miembros`);
    await chip(page, "Actividad").click();
    await page.waitForURL(/miembros\/.+/);
  });
  s.done();
  await ctx.close();
});

test("cap-admin-panel", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.admin.email);
  const s = new Shots(page, "cap-admin-panel");
  await s.go(`${base}/gestion/panel`);
  await s.shot("Cómo va el club", [[page.locator(".figures").first(), "Jugadores activos, altas y bajas de la temporada y la deuda de más de 30 días."]]);
  await s.shot(
    "Lo que conviene mirar",
    [
      [H(page, /Han dejado de venir/), "Quién lleva semanas sin venir a entrenar."],
      [H(page, /Documentos que caducan/), "Los documentos que caducan pronto. Todo se calcula solo."],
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
    [tabs, "Nombre y colores, escudo y portada, y deporte: cada pestaña, una parte."],
    [chips(page), "Catálogos, inscripción online, memoria de la temporada y protección de menores."],
  ]);
  await s.shot("Escudo y portada", [[page.locator("main form").first(), "Sube el escudo y la foto de portada del club."]], async () => {
    await tabs.getByRole("link", { name: "Escudo y portada" }).click();
    await s.settle(800);
  });
  await s.shot("Deporte", [[page.locator("main form").first(), "El deporte del club adapta las palabras de la app: campos, equipos, partidos."]], async () => {
    await tabs.getByRole("link", { name: "Deporte" }).click();
    await s.settle(800);
  });
  for (const [name, text] of [
    ["Catálogos", "Las categorías con sus edades, los niveles y las sedes y campos del club."],
    ["Inscripción online", "El enlace y el QR del formulario de inscripción. Ábrela cuando quieras recibir solicitudes."],
    ["Memoria de temporada", "Los números de la temporada por categoría, sexo y municipio. Imprímela o guárdala en PDF."],
    ["Protección de menores", "Quién es el delegado de protección y un canal para pedir ayuda, como pide la ley."],
  ] as const) {
    await s.shot(name, [[page.locator("main h1").first(), text]], async () => {
      await page.goto(`${base}/gestion/ajustes`);
      await chip(page, name).click();
      await page.waitForURL(/ajustes\/.+|memoria|proteccion|inscrip/);
    });
  }
  s.done();
  await ctx.close();
});
