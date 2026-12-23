import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const base = "http://127.0.0.1:5173";
  const user = {
    localId: "mock",
    email: "mock@example.test",
    emailVerified: true,
  };
  await page.route("https://**/*", (route) => {
    const url = route.request().url();
    if (url.includes("accounts:lookup"))
      return route.fulfill({ json: { users: [user] } });
    return route.abort();
  });
  await page.route(base + "/fixture", (route) =>
    route.fulfill({ contentType: "text/html", body: "<html></html>" }),
  );
  await page.route("**/src/service.ts", async (route) => {
    const response = await route.fetch();
    const source = (await response.text()).replace(
      "import.meta.env.VITE_FIREBASE_CONFIG",
      JSON.stringify(
        JSON.stringify({ apiKey: "fixture", projectId: "demo-fixture" }),
      ),
    );
    await route.fulfill({ response, body: source });
  });
  await page.goto(base + "/fixture");
  await page.evaluate(() => {
    sessionStorage.setItem(
      "firebase:authUser:fixture:[DEFAULT]",
      JSON.stringify({
        uid: "mock",
        email: "mock@example.test",
        emailVerified: true,
        isAnonymous: false,
        providerData: [],
        stsTokenManager: {
          refreshToken: "test",
          accessToken: "test",
          expirationTime: Date.now() + 3600000,
        },
        apiKey: "fixture",
        appName: "[DEFAULT]",
      }),
    );
    sessionStorage.setItem("mali-koraki:activity", String(Date.now()));
  });
  const restore = () =>
    page.evaluate(async () => {
      const api = await import("/src/service.ts");
      return (await api.restoreSession())?.uid;
    });
  assert.equal(await restore(), "mock");
  await page.reload();
  assert.equal(await restore(), "mock");
  const stored = await page.evaluate(() =>
    sessionStorage.getItem("firebase:authUser:fixture:[DEFAULT]"),
  );
  async function expectLogout(expired) {
    const reload = page.waitForEvent("load", { timeout: 5000 });
    await page
      .evaluate(async (expired) => {
        const api = await import("/src/service.ts");
        if (expired) {
          sessionStorage.setItem("mali-koraki:activity", "1");
          await api.restoreSession();
        } else await api.logout();
      }, expired)
      .catch((e) => {
        if (!e.message.includes("destroyed")) throw e;
      });
    await reload;
    assert.equal(await restore(), undefined);
  }
  await expectLogout(false);
  await page.evaluate(
    (value) =>
      sessionStorage.setItem("firebase:authUser:fixture:[DEFAULT]", value),
    stored,
  );
  await page.reload();
  await expectLogout(true);
  console.log("Reload, logout and idle expiry OK");
} finally {
  await browser.close();
}
