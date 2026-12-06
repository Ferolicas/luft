import { expect, test, type Page } from "@playwright/test";

const json = (body: unknown, status = 200) => ({
  status,
  contentType: "application/json",
  body: JSON.stringify(body),
});

const user = { id: "u-academia", fullName: "Daniela Prueba", username: "daniela", role: "USER" };

const dashboard = {
  user,
  profile: { currentScore: null, archetype: "IMPULSO_INICIAL", completionPercent: 40, existingHistory: false },
  streak: { currentDays: 2, longestDays: 4 },
  goals: [],
  learning: [],
  scoreHistory: [],
  credit: null,
  openPqr: 0,
  route: null,
  notificationsUnread: 0,
  integrations: {},
  journey: {
    classification: { goal: "START", experience: "NONE" },
    sections: { work: false, wealth: false, habits: false, documents: false },
    completedCount: 0,
    totalCount: 4,
    documentsCount: 0,
    taxReturnRequested: false,
  },
  progress: {
    xp: 20,
    level: 1,
    levelTitle: "Despegue",
    nextLevelXp: 100,
    badges: [],
    missions: [],
  },
};

async function mockAuthenticatedLearner(page: Page) {
  await page.route("**/api/auth/me", (route) => route.fulfill(json({ user })));
  await page.route("**/api/luft/dashboard", (route) => route.fulfill(json(dashboard)));
  await page.route("**/socket.io/**", (route) => route.abort());
}

test("reproduce el video real desde el CDN del VPS en las lecciones de Academia (1.1 a 10.5) y abre las actividades", async ({ page }) => {
  await mockAuthenticatedLearner(page);
  await page.goto("/app/aprender/domina-tu-caja-diaria/1.1");

  await expect(page.getByText("Módulo 1 · Lección 1.1")).toBeVisible();

  const video = page.locator("video.ac-video-el");
  await expect(video).toBeVisible();
  await expect(video).toHaveAttribute("src", "https://luft.com.co/cdn/academia/videos/1.1.mp4");
  await expect(video).toHaveAttribute("poster", "https://luft.com.co/cdn/academia/posters/1.1.webp");
  await expect(video).toHaveAttribute("preload", "metadata");

  const speedBtn = page.getByRole("button", { name: /Velocidad de reproducción/ });
  await expect(speedBtn).toHaveText("1x");
  await speedBtn.click();
  await expect(speedBtn).toHaveText("1.25x");
  await speedBtn.click();
  await expect(speedBtn).toHaveText("1.5x");

  await page.getByRole("button", { name: "Terminar video y practicar" }).click();
  const dialog = page.getByRole("dialog", { name: "Video completado" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("¡Video completado!")).toBeVisible();

  await dialog.getByRole("button", { name: /Empezar las 3 actividades/ }).click();
  await expect(page.getByText("LECCIÓN 1.1 · 1 DE 3")).toBeVisible();
});

test("mantiene la escena ilustrada de respaldo para las ramas opcionales sin video (Módulo 11)", async ({ page }) => {
  await mockAuthenticatedLearner(page);
  await page.goto("/app/aprender/ramas-de-maestria/11.1");

  await expect(page.getByText("Módulo 11 · Lección 11.1")).toBeVisible();
  await expect(page.locator("video.ac-video-el")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Continuar a practicar" })).toBeVisible();
});
