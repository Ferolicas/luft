import { expect, test, type Page } from "@playwright/test";

const json = (body: unknown, status = 200) => ({
  status,
  contentType: "application/json",
  body: JSON.stringify(body),
});

const seniorUser = {
  id: "u-senior",
  fullName: "Camila Andrea Rojas",
  username: "camila",
  role: "USER",
  phoneVerified: true,
  emailVerified: true,
};

const baseSeniorDashboard = {
  user: seniorUser,
  profile: {
    currentScore: null,
    archetype: "CONSTRUCTOR",
    completionPercent: 40,
    existingHistory: false,
  },
  streak: { currentDays: 2, longestDays: 4 },
  goals: [],
  learning: [
    {
      id: "m1",
      slug: "domina-tu-caja-diaria",
      title: "Domina tu caja diaria",
      description: "Tu flujo mensual",
      durationMin: 15,
      lessons: [{ key: "1.1", title: "Tu flujo real" }],
      completedLessons: 0,
    },
  ],
  scoreHistory: [],
  credit: null,
  householdSeat: null,
  openPqr: 0,
  route: {
    id: "r1",
    categoryCode: "ADULTO",
    categoryBrand: "LUFT Avanza",
    categoryLabel: "Adulto",
    archetype: { code: "CONSTRUCTOR", name: "Reinicio financiero" },
    stage: "CONOCETE",
    stageLabel: "Conócete",
    visibleStage: { key: "CONOCETE", title: "Conócete" },
    progressPercent: 60,
    nextStep: {
      key: "docs",
      stage: "CONOCETE",
      title: "Carga los soportes de tu categoría",
      description: "Sube tus documentos",
      href: "/app/perfil/financiero/documentos",
    },
    evidenceVerified: 0,
  },
  notificationsUnread: 1,
  integrations: {},
  journey: {
    classification: {
      goal: "IMPROVE_SCORE",
      creditExperience: "NONE",
      answeredAt: "2026-12-01T10:00:00.000Z",
    },
    dreamCreditGoal: "VIVIENDA",
    limitedAccessChosenAt: "2026-12-01T10:05:00.000Z",
    ageYears: 34,
    youthEligible: false,
    sections: {},
    documents: [],
    blocks: { work: false, wealth: false, habits: false, documents: false },
    completed: 0,
    total: 4,
    percent: 0,
    taxReturn: null,
  },
  progress: {
    xp: 120,
    level: 1,
    floorXp: 0,
    nextLevelXp: 200,
    toNext: 80,
    title: "Inicio",
    streakDays: 2,
    paymentStreak: 0,
    installmentsPaid: 0,
    installmentsTotal: 6,
    badgesEarned: 1,
    badges: [],
    missions: [],
  },
};

async function mockSeniorSession(page: Page, overrides: Record<string, unknown> = {}) {
  const dash = { ...baseSeniorDashboard, ...overrides };
  await page.route("**/api/auth/me", (route) => route.fulfill(json({ user: seniorUser })));
  await page.route("**/api/luft/dashboard", (route) => route.fulfill(json(dash)));
  await page.route("**/api/luft/notifications**", (route) =>
    route.fulfill(json({ unread: 1, items: [] })),
  );
  await page.route("**/socket.io/**", (route) => route.abort());
}

test("validación de edad en LUFT Jóvenes: bloquea menores de 18 y redirige > 25 años automáticamente a LUFT Senior", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.route("**/api/auth/registration-settings", (route) => route.fulfill(json({ mode: "public" })));

  await page.goto("/empezar");
  await page.getByRole("button", { name: /Empecemos/i }).click();
  await page.getByRole("radio", { name: /Empezar mi vida financiera/i }).click();
  await page.getByRole("radio", { name: /Estoy estudiando/i }).click();
  await page.getByRole("link", { name: "Saltar" }).click();

  await expect(page).toHaveURL(/\/registro$/);
  await expect(page.getByText("Paso 1 de 4")).toBeVisible();

  await page.getByLabel("Nombre completo").fill("Usuario Mayor");
  await page.getByLabel("Número de documento").fill("1020304050");

  // Menor de 18 años -> bloqueado
  await page.getByLabel("Fecha de nacimiento").fill("01/01/2012");
  await expect(page.getByText(/Debes tener al menos 18 años/i)).toBeVisible();
  await page.getByRole("button", { name: /Continuar/i }).click();
  await expect(page.getByText("Paso 1 de 4")).toBeVisible();

  // Mayor de 25 años (34 años) -> redirige automáticamente a LUFT Senior (Paso 2 de 3, saltando Estudios)
  await page.getByLabel("Fecha de nacimiento").fill("14/03/1992");
  await page.getByRole("button", { name: /Continuar/i }).click();

  await expect(page.getByText("Paso 2 de 3")).toBeVisible();
  await expect(page.getByRole("heading", { name: /Cómo te contactamos/i })).toBeVisible();
  await expect(page.getByText(/Te redirigimos automáticamente a LUFT Senior/i)).toBeVisible();

  const storedGoal = await page.evaluate(() => {
    const raw = window.localStorage.getItem("luft_classification");
    return raw ? (JSON.parse(raw) as { goal?: string }).goal : null;
  });
  expect(storedGoal).toBe("IMPROVE_SCORE");
});

test("restricciones durante la prueba gratuita: Inicio muestra Tu prueba gratis y variantes A, B y C de desbloqueo", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await mockSeniorSession(page);
  await page.route("**/api/matching**", (route) =>
    route.fulfill(json({ run: null, results: [], disclaimer: "", readiness: { ready: false, missing: [], declared: { birthDate: null, city: null, department: null, activityStartDate: null, updatedAt: null } } })),
  );

  // 1. Home Acceso limitado (156_5001-66558)
  await page.goto("/app");
  await expect(page.getByText("Tu prueba gratis")).toBeVisible();
  await expect(page.getByText("Activa tu plan y construye tu historial")).toBeVisible();
  await expect(page.getByRole("link", { name: "Activar plan" })).toHaveAttribute("href", "/app/credito");

  // 2. Variante C (159_5001-66773) en Pagar e Historial
  await page.getByRole("link", { name: "Pagar" }).click();
  await expect(page).toHaveURL(/\/app\/pagar$/);
  await expect(page.getByText("Función del plan completo")).toBeVisible();
  await expect(page.getByRole("heading", { name: /Tu historial,\s*cuota a cuota/i })).toBeVisible();
  await expect(page.getByText("Empiezas aquí")).toBeVisible();
  await expect(page.getByRole("link", { name: /Subir mi primer escalón/i })).toHaveAttribute("href", "/app/credito");

  // 3. Variante A (157_5001-66675) en Oportunidades
  await page.goto("/app/oportunidades");
  await expect(page.getByText("TU CRÉDITO SOÑADO · VIVIENDA")).toBeVisible();
  await expect(page.getByText("Tu hogar propio")).toBeVisible();
  await expect(page.getByRole("heading", { name: "¿Recuerdas tu crédito soñado?" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Empezar a construirlo/i })).toHaveAttribute("href", "/app/credito");

  // 4. Variante B (158_5001-66716) en Aprender (Módulo 2+)
  await page.goto("/app/aprender");
  await page.getByRole("button", { name: /MÓDULO 2/i }).first().click();
  await expect(page.getByRole("heading", { name: "Esto es solo el comienzo" })).toBeVisible();
  await expect(page.getByText("+7 módulos")).toBeVisible();
  await expect(page.getByRole("link", { name: /Desbloquear mi ruta/i })).toHaveAttribute("href", "/app/credito");
});

test("visualización del crédito Senior: 6 pasos con sueño financiero, plan con Startif y acceso limitado", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await mockSeniorSession(page);
  let savedDreamGoal = "";
  let limitedChosen = false;

  await page.route("**/api/startif/quote", (route) =>
    route.fulfill(
      json({
        product: { code: "BUILDER_1", name: "Plan LUFT", purpose: "Construcción de historial" },
        amountCOP: 1_000_000,
        termMonths: 6,
        monthlyRate: 0.018,
        geometricDecrease: 0.08,
        firstInstallmentCOP: 240_000,
        lastInstallmentCOP: 140_000,
        totalCOP: 1_140_000,
        totalInterestCOP: 140_000,
        installments: [
          { sequence: 1, amountCOP: 240_000, principalCOP: 190_000, interestCOP: 50_000, openingBalanceCOP: 1_000_000, closingBalanceCOP: 810_000, dueDate: "2026-12-15T00:00:00.000Z" },
          { sequence: 2, amountCOP: 220_000, principalCOP: 180_000, interestCOP: 40_000, openingBalanceCOP: 810_000, closingBalanceCOP: 630_000, dueDate: "2027-01-15T00:00:00.000Z" },
          { sequence: 3, amountCOP: 200_000, principalCOP: 175_000, interestCOP: 25_000, openingBalanceCOP: 630_000, closingBalanceCOP: 455_000, dueDate: "2027-02-15T00:00:00.000Z" },
          { sequence: 4, amountCOP: 180_000, principalCOP: 165_000, interestCOP: 15_000, openingBalanceCOP: 455_000, closingBalanceCOP: 290_000, dueDate: "2027-03-15T00:00:00.000Z" },
          { sequence: 5, amountCOP: 160_000, principalCOP: 153_000, interestCOP: 7_000, openingBalanceCOP: 290_000, closingBalanceCOP: 137_000, dueDate: "2027-04-15T00:00:00.000Z" },
          { sequence: 6, amountCOP: 140_000, principalCOP: 137_000, interestCOP: 3_000, openingBalanceCOP: 137_000, closingBalanceCOP: 0, dueDate: "2027-05-15T00:00:00.000Z" },
        ],
        note: "Valores de ejemplo.",
      }),
    ),
  );
  await page.route("**/api/luft/dream-credit", (route) => {
    savedDreamGoal = (route.request().postDataJSON() as { dreamCreditGoal: string }).dreamCreditGoal;
    return route.fulfill(json({ ok: true }));
  });
  await page.route("**/api/luft/limited-access", (route) => {
    limitedChosen = true;
    return route.fulfill(json({ ok: true }));
  });

  await page.goto("/app/credito");
  await expect(page.getByText("Paso 1 de 6")).toBeVisible();
  await page.getByRole("button", { name: /Empezar a construirlo/i }).click();

  // Paso 2 de 6: ¿Qué te gustaría financiar?
  await expect(page.getByText("Paso 2 de 6")).toBeVisible();
  await expect(page.getByRole("heading", { name: /Qué te gustaría\s*financiar/i })).toBeVisible();
  await page.getByRole("radio", { name: /Negocio propio/i }).click();
  await page.getByRole("button", { name: /Continuar/i }).click();
  expect(savedDreamGoal).toBe("NEGOCIO_PROPIO");

  // Paso 3 de 6: Tu plan de 6 cuotas con Startif + botón Continuar con acceso limitado
  await expect(page.getByText("Paso 3 de 6")).toBeVisible();
  await expect(page.getByText("Tu plan con Startif")).toBeVisible();
  await expect(page.getByRole("button", { name: "Continuar con acceso limitado" })).toBeVisible();
  await page.getByRole("button", { name: /Ver mi plan de pago/i }).click();

  // Paso 4 de 6: 6 cuotas decrecientes
  await expect(page.getByText("Paso 4 de 6")).toBeVisible();
  await expect(page.getByText("6 cuotas decrecientes")).toBeVisible();
  await page.getByRole("button", { name: /Continuar/i }).click();

  // Paso 5 de 6: Construye tu historial (escalones + chips Medalla / Racha)
  await expect(page.getByText("Paso 5 de 6")).toBeVisible();
  await expect(page.getByText("Cuota 4 · Racha de 4 meses")).toBeVisible();
  await page.getByRole("button", { name: /Continuar/i }).click();

  // Paso 6 de 6: Antes de aceptar
  await expect(page.getByText("Paso 6 de 6")).toBeVisible();
  await expect(page.getByText("Es una financiación real de Startif")).toBeVisible();
  await expect(page.getByRole("button", { name: "Aceptar mi plan" })).toBeDisabled();
  await page.getByText("Entiendo que debo pagar cada cuota a tiempo.").click();
  await expect(page.getByRole("button", { name: "Aceptar mi plan" })).toBeEnabled();

  // Verificar también el botón "Continuar con acceso limitado" en Paso 3
  await page.getByRole("button", { name: "Volver" }).click();
  await page.getByRole("button", { name: "Volver" }).click();
  await page.getByRole("button", { name: "Volver" }).click();
  await page.getByRole("button", { name: "Continuar con acceso limitado" }).click();
  expect(limitedChosen).toBe(true);
  await expect(page).toHaveURL(/\/app$/);
});

test("flujo completo de LUFT Family: Creador configura 3 rutas (con validación <=25 en ruta Joven) y paga el hogar", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.route("**/api/auth/registration-settings", (route) => route.fulfill(json({ mode: "public" })));
  await page.route("**/api/luft/plans", (route) =>
    route.fulfill(
      json({
        plans: [
          { code: "FAMILIA", name: "Familia", description: "Hogar", minSeats: 2, maxSeats: 5, basePriceCOP: 600_000, discountPercent: 0, pricePerSeatCOP: 600_000 },
        ],
      }),
    ),
  );

  // Onboarding Familiar en /empezar
  await page.goto("/empezar");
  await page.getByRole("button", { name: /Empecemos/i }).click();
  await page.getByRole("radio", { name: /Crear un plan familiar/i }).click();
  await expect(page.getByRole("heading", { name: /A quién quieres\s*acompañar/i })).toBeVisible();
  await page.getByRole("radio", { name: /Mis hijos o hijas/i }).click();

  await expect(page.getByRole("heading", { name: /Un hogar, cada quien con su ruta/i })).toBeVisible();
  await page.getByRole("button", { name: "Siguiente" }).click();
  await expect(page.getByRole("heading", { name: /Metas que logran juntos/i })).toBeVisible();
  await page.getByRole("button", { name: "Siguiente" }).click();
  await expect(page.getByRole("heading", { name: /Tú decides qué se comparte/i })).toBeVisible();
  await page.getByRole("button", { name: "Empezar" }).click();

  await expect(page).toHaveURL(/\/registro$/);
  await expect(page.getByText("Paso 1 de 7")).toBeVisible();

  // Simular continuación en Paso 4 de 7 tras verificar el celular del creador (34 años)
  const invitedPayloads: Array<Record<string, unknown>> = [];
  await mockSeniorSession(page);
  await page.route("**/api/luft/classification", (route) => route.fulfill(json({ ok: true })));
  await page.route("**/api/luft/subscription", (route) => route.fulfill(json({ ok: true })));
  await page.route("**/api/luft/household", (route) => route.fulfill(json({ household: { id: "h1", name: "Familia Oliveros", isOwner: true } }, 201)));
  await page.route("**/api/luft/household/invitations", (route) => {
    invitedPayloads.push(route.request().postDataJSON() as Record<string, unknown>);
    return route.fulfill(json({ invitation: { id: `inv-${invitedPayloads.length}` }, link: "https://luft.com.co/invitacion/tok", delivery: [] }, 201));
  });

  await page.evaluate(() => {
    window.sessionStorage.setItem(
      "luft_family_signup",
      JSON.stringify({
        fullName: "Camila Oliveros",
        birthDate: "1992-03-14",
        documentType: "CC",
        document: "1107523468",
      }),
    );
  });
  await page.goto("/registro?paso=4");

  // Paso 4 de 7: Rutas (3 rutas = $1.800.000)
  await expect(page.getByText("Paso 4 de 7")).toBeVisible();
  await expect(page.getByText("$1.800.000")).toBeVisible();
  await page.getByRole("button", { name: "Continuar" }).click();

  // Paso 5 de 7 · Cupo 1 de 3 (Titular de 34 años -> ruta Joven deshabilitada)
  await expect(page.getByText("Paso 5 de 7")).toBeVisible();
  await expect(page.getByText("Cupo 1 de 3 · Empecemos por ti")).toBeVisible();
  await expect(page.getByText(/Solo hasta 25 años\. Tienes 34\./)).toBeVisible();
  await page.getByRole("button", { name: "Siguiente cupo" }).click();

  // Cupo 2 de 3: Andrés (23 años -> elegible para ruta Joven)
  await expect(page.getByText("Cupo 2 de 3 · ¿Quién usará esta ruta?")).toBeVisible();
  await page.getByLabel("Nombre completo").fill("Andrés Oliveros");
  await page.getByLabel("Fecha de nacimiento").fill("14/03/2003");
  await page.getByLabel("Número de documento").fill("1023456789");
  await page.getByLabel("Celular o correo").fill("andres.oliveros@correo.com");
  await expect(page.getByText(/Tiene 23 años\. Le enviaremos la invitación/)).toBeVisible();
  await page.getByRole("button", { name: "Siguiente cupo" }).click();

  // Cupo 3 de 3: Gloria (52 años -> ruta Joven deshabilitada, auto-selecciona Mejorar mi puntaje)
  await expect(page.getByText("Cupo 3 de 3 · ¿Quién usará esta ruta?")).toBeVisible();
  await page.getByLabel("Nombre completo").fill("Gloria Ramírez");
  await page.getByLabel("Fecha de nacimiento").fill("02/08/1974");
  await page.getByLabel("Número de documento").fill("41789012");
  await page.getByLabel("Celular o correo").fill("3105550192");
  await expect(page.getByText(/Solo hasta 25 años\. Gloria tiene 52\./)).toBeVisible();
  await page.getByRole("button", { name: "Continuar" }).click();

  // Paso 6 de 7: Nombre y autorización (verifica estado de error y luego éxito)
  await expect(page.getByText("Paso 6 de 7")).toBeVisible();
  await page.getByLabel("Nombre del hogar").fill("");
  await page.getByRole("button", { name: "Continuar al pago" }).click();
  await expect(page.getByText("Escribe un nombre para tu hogar.")).toBeVisible();
  await expect(page.getByText("Para crear tu hogar, escribe un nombre y acepta la autorización.")).toBeVisible();

  await page.getByLabel("Nombre del hogar").fill("Familia Oliveros");
  await page.getByText("Acepto participar en este hogar").click();
  await page.getByRole("button", { name: "Continuar al pago" }).click();

  // Paso 7 de 7: Paga tu hogar
  await expect(page.getByText("Paso 7 de 7")).toBeVisible();
  await expect(page.getByText("Tu familia no tendrá que pagar nada.")).toBeVisible();
  await page.getByRole("button", { name: "Pagar $1.800.000" }).click();

  // Pantalla final: ¡Tu hogar está listo!
  await expect(page.getByRole("heading", { name: "¡Tu hogar está listo!" })).toBeVisible();
  await expect(page.getByText(/Andrés y Gloria recibirán un enlace para unirse/)).toBeVisible();
  expect(invitedPayloads).toHaveLength(2);
  expect((invitedPayloads[0].prefill as { chosenGoal: string }).chosenGoal).toBe("START");
  expect((invitedPayloads[1].prefill as { chosenGoal: string }).chosenGoal).toBe("IMPROVE_SCORE");
});

test("flujo de Invitado en LUFT Family: recibe invitación con datos prellenados, firma pagaré pagado ($0) y entra al hogar", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  let acceptPayload: Record<string, unknown> | null = null;

  await page.route("**/api/auth/registration-settings", (route) => route.fulfill(json({ mode: "public" })));
  await page.route("**/api/auth/me", (route) =>
    route.fulfill(json({ user: { id: "u-inv", fullName: "Andrés Oliveros", username: "andres", role: "USER" } })),
  );
  await page.route("**/api/luft/invitations/tok-familia-1234567890", (route) =>
    route.fulfill(
      json({
        status: "PENDING",
        householdName: "Familia Oliveros",
        inviterFirstName: "Camila",
        inviterFullName: "Camila Oliveros",
        role: "BENEFICIARY",
        seatAssigned: true,
        expiresAt: "2030-01-10T12:00:00.000Z",
        pricePerSeatCOP: 600_000,
        termMonths: 6,
        monthlyInstallmentCOP: 100_000,
        prefill: {
          fullName: "Andrés Oliveros",
          birthDate: "2003-03-14",
          documentType: "CC",
          document: "1023456789",
          chosenGoal: "START",
          email: "andres.oliveros@correo.com",
          phone: null,
        },
        consent: {
          kind: "HOUSEHOLD_SHARING",
          version: "2026-11-22",
          text: "Acepto participar en este hogar LUFT.",
        },
        metricLabels: {
          routeProgress: "Avance",
          archetype: "Categoría",
          learning: "Escuela",
          credit: "Crédito",
          score: "Puntaje",
        },
        shareLevels: ["NONE", "BENEFICIARIES", "ALL"],
      }),
    ),
  );
  await page.route("**/api/luft/invitations/tok-familia-1234567890/accept", (route) => {
    acceptPayload = route.request().postDataJSON() as Record<string, unknown>;
    return route.fulfill(json({ household: { id: "h1", name: "Familia Oliveros" } }, 201));
  });

  await page.goto("/invitacion/tok-familia-1234567890");
  await expect(page.getByRole("heading", { name: "Camila te invitó a su hogar" })).toBeVisible();
  await expect(page.getByText("Tu ruta ya está pagada")).toBeVisible();
  await page.getByRole("button", { name: "Aceptar invitación" }).click();

  // Láminas de onboarding del invitado -> Saltar o recorrer
  await expect(page.getByRole("heading", { name: /Un hogar,\s*cada quien con su ruta/i })).toBeVisible();
  await page.getByRole("button", { name: "Saltar" }).click();

  // Con sesión activa va directo a Paso 3 de 4: Tu pagaré con Startif
  await expect(page.getByText("Paso 3 de 4")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Tu pagaré con Startif" })).toBeVisible();
  await expect(page.getByText("$100 mil")).toBeVisible();
  await page.getByRole("button", { name: /Revisar y firmar/i }).click();

  // Paso 4 de 4: Antes de firmar
  await expect(page.getByText("Paso 4 de 4")).toBeVisible();
  await expect(page.getByText("Lo que pagas tú")).toBeVisible();
  await expect(page.getByText("$0")).toBeVisible();
  await page.getByText("Entiendo que firmo un pagaré y que sus cuotas ya están pagadas.").click();
  await page.getByRole("button", { name: "Firmar mi pagaré" }).click();

  // Celebración de bienvenida (19_3065-50266)
  await expect(page.getByRole("heading", { name: "¡Bienvenido, Andrés!" })).toBeVisible();
  await expect(page.getByText("Insignia desbloqueada: Primer paso")).toBeVisible();
  await expect(page.getByRole("link", { name: /Ir a mi hogar/i })).toHaveAttribute("href", "/app/familia");
  expect(acceptPayload).toMatchObject({
    accepted: true,
    version: "2026-11-22",
    promissoryAccepted: true,
    chosenGoal: "START",
  });
});
