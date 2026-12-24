import type { Page } from "@playwright/test";
import { test, expect, MOCK_PRODUCTS } from "./fixtures";

// Intention de référence : intentions/session-persistante.md

const readSession = (page: Page) =>
  page.evaluate(() => localStorage.getItem("session"));

// Oracle 7 : à chaque chargement, lecture et écriture de localStorage
// lèvent une erreur. Les produits viennent du faux backend.
const bloquerStockage = async (page: Page) => {
  await page.addInitScript(() => {
    const bloque = () => {
      throw new DOMException("Stockage bloqué", "SecurityError");
    };
    Storage.prototype.getItem = bloque;
    Storage.prototype.setItem = bloque;
    Storage.prototype.removeItem = bloque;
  });
  await page.route("**/dummyjson.com/products**", (route) =>
    route.fulfill({ json: { products: MOCK_PRODUCTS } }),
  );
};

test.describe("Session persistante", () => {
  test("oracle 1 : connecté, après F5 l'URL reste /shop et le titre Boutique est visible", async ({
    loggedInPage: page,
  }) => {
    await page.reload();

    await expect(page).toHaveURL("/shop");
    await expect(page.getByRole("heading", { name: "Boutique" })).toBeVisible();
  });

  test("oracle 2 : après Déconnexion, /shop renvoie vers /login et la session est supprimée", async ({
    loggedInPage: page,
  }) => {
    await page.getByRole("button", { name: "Déconnexion" }).click();
    await expect(page).toHaveURL("/login");

    await page.goto("/shop");

    await expect(page).toHaveURL("/login");
    await expect.poll(() => readSession(page)).toBeNull();
  });

  test("oracle 3 : mauvais mot de passe, message d'erreur, URL /login et localStorage vide", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill("demo@shop.test");
    await page.getByLabel("Mot de passe").fill("mauvais");
    await page.getByRole("button", { name: "Se connecter" }).click();

    await expect(page.getByRole("alert")).toHaveText(
      "Email ou mot de passe incorrect",
    );
    await expect(page).toHaveURL("/login");
    // Lu après l'alerte : la réponse du faux backend est arrivée.
    const { length, contenu } = await page.evaluate(() => ({
      length: localStorage.length,
      contenu: JSON.stringify({ ...localStorage }),
    }));
    expect(length).toBe(0);
    expect(contenu).not.toContain("mauvais");
  });

  test("oracle 4 : après connexion, demo1234 n'apparaît nulle part dans localStorage", async ({
    loggedInPage: page,
  }) => {
    const storage = await page.evaluate(() => JSON.stringify({ ...localStorage }));

    expect(storage).not.toContain("demo1234");
  });

  const sessionsInvalides = [
    { cas: "valeur non JSON", valeur: "pas-du-json{" },
    { cas: "nom manquant", valeur: JSON.stringify({ email: "demo@shop.test" }) },
    { cas: "email manquant", valeur: JSON.stringify({ name: "Démo" }) },
    { cas: "JSON null", valeur: "null" },
    { cas: "JSON nombre", valeur: "42" },
    {
      cas: "JSON tableau",
      valeur: JSON.stringify([{ email: "demo@shop.test", name: "Démo" }]),
    },
    {
      cas: "email vide",
      valeur: JSON.stringify({ email: "", name: "Démo" }),
    },
    {
      cas: "nom vide",
      valeur: JSON.stringify({ email: "demo@shop.test", name: "" }),
    },
  ];

  for (const { cas, valeur } of sessionsInvalides) {
    test(`oracle 5 : session invalide (${cas}), /shop renvoie vers /login et la session est supprimée`, async ({
      page,
    }) => {
      await page.route("**/dummyjson.com/products**", (route) =>
        route.fulfill({ json: { products: MOCK_PRODUCTS } }),
      );
      await page.goto("/login");
      await page.evaluate((v) => localStorage.setItem("session", v), valeur);

      await page.goto("/shop");

      await expect(page).toHaveURL("/login");
      await expect.poll(() => readSession(page)).toBeNull();
    });
  }

  test("oracle 6 : après connexion, la clé session contient exactement email et nom", async ({
    loggedInPage: page,
  }) => {
    const raw = await readSession(page);

    expect(raw).not.toBeNull();
    expect(JSON.parse(raw as string)).toEqual({
      email: "demo@shop.test",
      name: "Démo",
    });
  });

  test("oracle 7 : localStorage inaccessible, /login s'affiche, la connexion mène à /shop sans erreur, puis F5 renvoie vers /login", async ({
    page,
  }) => {
    await bloquerStockage(page);

    await page.goto("/login");
    await expect(page.getByRole("heading", { name: "Connexion" })).toBeVisible();

    await page.getByLabel("Email").fill("demo@shop.test");
    await page.getByLabel("Mot de passe").fill("demo1234");
    await page.getByRole("button", { name: "Se connecter" }).click();

    await expect(page).toHaveURL("/shop");
    await expect(page.getByRole("heading", { name: "Boutique" })).toBeVisible();
    // Synchronisation : attendre la fin du chargement avant de vérifier
    // l'absence d'erreur, sinon l'assertion passerait trivialement.
    await expect(page.getByRole("list", { name: "Produits" })).toBeVisible();
    await expect(page.getByRole("alert")).toHaveCount(0);

    // F5 : le script d'init bloque à nouveau le stockage, la session
    // n'a pas pu être gardée.
    await page.reload();

    await expect(page).toHaveURL("/login");
  });

  test("oracle 7 (variante déconnexion) : localStorage inaccessible, après connexion, Déconnexion mène à /login sans erreur", async ({
    page,
  }) => {
    await bloquerStockage(page);

    await page.goto("/login");
    await page.getByLabel("Email").fill("demo@shop.test");
    await page.getByLabel("Mot de passe").fill("demo1234");
    await page.getByRole("button", { name: "Se connecter" }).click();
    await expect(page).toHaveURL("/shop");
    await expect(page.getByRole("heading", { name: "Boutique" })).toBeVisible();

    await page.getByRole("button", { name: "Déconnexion" }).click();

    await expect(page).toHaveURL("/login");
    // Synchronisation : attendre que la page /login soit rendue avant de
    // vérifier l'absence d'erreur, sinon l'assertion passerait trivialement.
    await expect(page.getByRole("heading", { name: "Connexion" })).toBeVisible();
    await expect(page.getByRole("alert")).toHaveCount(0);
  });
});
