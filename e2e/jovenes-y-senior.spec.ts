import { expect, test, type Page } from "@playwright/test";

const json = (body: unknown, status = 200) => ({ status, contentType: "application/json", body: JSON.stringify(body) });

const youthUser = {
  id: "u-youth",
  fullName: "Camila Jóvenes",
  username: "camila",
  role: "USER",
  phoneVerified: true,
  emailVerified: true,
};

const youthDashboard = {
  profile: {
    classificationGoal: "START",
    creditExperience: "NONE",
    lifeMoment: "STUDYING",
    archetype: { code: "EXPLORER", name: "Explorador", summary: "Estás empezando tu ruta." },
    currentScore: null,
  },
  journey: {
    classification: { goal: "START", experience: "NONE", lifeMoment: "STUDYING" },
    percent: 0,
    completedSections: [],
    totalSections: 4,
  },
  progress: {
    level: 1,
    title: "Inicio",
    xp: 40,
    floorXp: 0,
    nextLevelXp: 100,
    toNext: 60,
    streakDays: 2,
    badgesEarned: 1,
    missions: [],
  },
  credit: null,
  learning: [
    { slug: "primeros-pasos", title: "Primeros pasos", completedLessons: 1, totalLessons: 3 },
  ],
};

async function mockAuthAndDashboard(page: Page, dashboard = youthDashboard) {
  await page.route("**/api/auth/me", (route) => route.fulfill(json({ user: youthUser })));
  await page.route("**/api/luft/dashboard", (route) => route.fulfill(json(dashboard)));
  await page.route("**/api/luft/notifications**", (route) =>
    route.fulfill(json({ unreadCount: 1, items: [{ id: "n1", title: "Bienvenida a LUFT", body: "Tu cuenta está lista.", kind: "INFO", readAt: null, createdAt: "2026-12-01T10:00:00.000Z" }] })),
  );
}

test("LUFT Jóvenes: inicio muestra resumen inicial y accesos rápidos", async ({ page }) => {
  await mockAuthAndDashboard(page);
  await page.route("**/api/luft/money", (route) =>
    route.fulfill(json({ plan: null, entries: [], summary: { month: "2026-12", incomeCOP: 0, expenseCOP: 0, todayExpenseCOP: 0, todayCount: 0, byCategory: [] } })),
  );

  await page.goto("/app");
  await expect(page.getByText("Iniciemos tu primer resumen")).toBeVisible();
  await expect(page.getByRole("link", { name: "Armar mi resumen" })).toHaveAttribute("href", "/app/plata");
  await expect(page.getByRole("link", { name: "Ingresos" }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Gastos" }).first()).toBeVisible();
});

test("LUFT Jóvenes: /app/plata arma el plan mensual y 3 gastos", async ({ page }) => {
  await mockAuthAndDashboard(page);
  await page.route("**/api/luft/money/plan", (route) => route.fulfill(json({ ok: true })));
  await page.route("**/api/luft/money/entries", (route) =>
    route.fulfill(json({ plan: { monthlyIncomeCOP: 900000, incomeCategory: "Mesada", cashOnHandCOP: 0, updatedAt: "2026-12-01T10:00:00.000Z" }, entries: [], summary: { month: "2026-12", incomeCOP: 900000, expenseCOP: 30000, todayExpenseCOP: 30000, todayCount: 3, byCategory: [] } }, 201)),
  );

  await page.goto("/app/plata");
  await expect(page.getByRole("heading", { name: "Tu plata del mes" })).toBeVisible();
  await page.getByLabel("¿Cuánto te entra al mes?").fill("900000");
  await page.getByRole("button", { name: /Guardar y seguir/i }).click();

  for (const label of ["Almuerzo", "Bus", "Café"]) {
    await expect(page.getByRole("heading", { name: "Nuevo gasto" })).toBeVisible();
    await page.getByLabel("¿Cuánto gastaste?").fill("10000");
    await page.getByLabel("¿Qué fue?").fill(label);
    await page.getByRole("button", { name: /Agregar gasto|Guardar y ver mi resumen/i }).click();
  }

  await expect(page.getByText("Tu primer resumen está listo")).toBeVisible();
  await expect(page.getByRole("heading", { name: /Te quedan/ })).toBeVisible();
});

test("LUFT Jóvenes: /app/credito/recibir guarda preferencia sin simular giro", async ({ page }) => {
  await mockAuthAndDashboard(page);
  await page.route("**/api/luft/payout", (route) => {
    if (route.request().method() === "GET") return route.fulfill(json({ payout: null }));
    return route.fulfill(json({ message: "Preferencia guardada. Este producto financia tu servicio LUFT." }));
  });

  await page.goto("/app/credito/recibir");
  await expect(page.getByRole("heading", { name: "Recibe tu dinero" })).toBeVisible();
  await page.getByLabel("Celular de la billetera").fill("3001234567");
  await page.getByRole("button", { name: /Guardar y seguir/i }).click();
  await expect(page.getByText("Preferencia guardada")).toBeVisible();
});

test("LUFT Jóvenes: /app/recorrido navega las 6 láminas", async ({ page }) => {
  await mockAuthAndDashboard(page);
  await page.goto("/app/recorrido");
  await expect(page.getByRole("heading", { name: /Camila, esto es lo que llevas/ })).toBeVisible();
  for (let i = 0; i < 5; i += 1) {
    await page.getByRole("button", { name: "Siguiente" }).click();
  }
  await expect(page.getByRole("link", { name: "Ver oportunidades" })).toHaveAttribute("href", "/app/oportunidades");
});

test("LUFT Senior: pantallas rediseñadas cargan sin errores con sesión", async ({ page }) => {
  const seniorDashboard = {
    ...youthDashboard,
    profile: { ...youthDashboard.profile, classificationGoal: "IMPROVE_SCORE", lifeMoment: null },
    journey: { ...youthDashboard.journey, classification: { goal: "IMPROVE_SCORE", experience: "NONE", lifeMoment: null } },
  };
  await mockAuthAndDashboard(page, seniorDashboard);
  await page.route("**/api/luft/household**", (route) => route.fulfill(json({ household: null, invitations: [] })));
  await page.route("**/api/luft/projects**", (route) => route.fulfill(json({ projects: [] })));
  await page.route("**/api/luft/finances**", (route) => route.fulfill(json({ cards: [], credits: [], connections: [] })));
  await page.route("**/api/luft/cards**", (route) => route.fulfill(json({ cards: [] })));
  await page.route("**/api/luft/credits**", (route) => route.fulfill(json({ credits: [] })));
  await page.route("**/api/luft/connections**", (route) => route.fulfill(json({ connections: [] })));
  await page.route("**/api/luft/opportunities**", (route) => route.fulfill(json({ opportunities: [], consents: [] })));
  await page.route("**/api/luft/privacy**", (route) => route.fulfill(json({ consents: [] })));

  for (const path of ["/app/familia", "/app/proyectos", "/app/oportunidades", "/app/finanzas", "/app/finanzas/tarjetas", "/app/finanzas/creditos", "/app/finanzas/conexiones", "/app/perfil/privacidad", "/app/notificaciones"]) {
    await page.goto(path);
    await expect(page.locator("body")).not.toContainText("Application error");
    await expect(page).toHaveURL(new RegExp(`${path.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`));
  }
});

test("LUFT Senior: inicio muestra tarjeta Mi ruta rediseñada (5 segmentos)", async ({ page }) => {
  const seniorDashboard = {
    ...youthDashboard,
    profile: { ...youthDashboard.profile, classificationGoal: "IMPROVE_SCORE", lifeMoment: null },
    journey: { ...youthDashboard.journey, classification: { goal: "IMPROVE_SCORE", experience: "NONE", lifeMoment: null } },
    route: {
      categoryCode: "AVANZA",
      categoryBrand: "LUFT Avanza",
      archetype: { name: "Reinicio financiero" },
      visibleStage: { key: "CONOCETE", title: "Conócete" },
      progressPercent: 60,
      nextStep: { title: "Carga los soportes de tu categoría", href: "/app/perfil/financiero/documentos" },
    },
  };
  await mockAuthAndDashboard(page, seniorDashboard);
  await page.goto("/app");
  await expect(page.getByText("Etapa 1 de 5")).toBeVisible();
  await expect(page.getByText("Siguiente etapa: Formalízate · LUFT Avanza · Reinicio financiero")).toBeVisible();
  await expect(page.locator(".v2-route-segs .seg")).toHaveCount(5);
  await expect(page.getByText("Carga los soportes de tu categoría")).toBeVisible();
});
