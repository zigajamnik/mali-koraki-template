import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch();
try {
  const p = await b.newPage();
  p.setDefaultTimeout(12000);
  p.on("pageerror", console.error);
  await p.goto(process.env.TEST_URL || "http://127.0.0.1:5173/");
  const click = (name) =>
    p
      .getByText(name, { exact: true })
      .filter({ visible: true })
      .first()
      .click();
  await click("Odpri demonstracijo");
  await p.getByText("Pravljica o medvedku").first().waitFor();
  for (const width of [390, 820, 1366]) {
    await p.setViewportSize({ width, height: 850 });
    await p.waitForTimeout(600);
    await p.screenshot({ path: ".local/" + width + ".png" });
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  await click("Nov zapis");
  await p.getByLabel("Naslov").fill("Poskus");
  await click("Shrani");
  await p.locator(".overlay").waitFor({ state: "hidden" });
  await click("Dnevnik");
  await click("Poskus");
  await click("Komentiraj");
  await p.locator(".overlay input").first().fill("Odlično!");
  await click("Shrani");
  await p.locator(".overlay").waitFor({ state: "hidden" });
  for (const n of ["Koledar", "Galerija", "Cilji", "Statistika"])
    await click(n);
  await p.getByLabel("Vključi fotografije").check();
  await p.locator(".report img").first().waitFor();
  await p
    .locator(".report img")
    .first()
    .evaluate((i) => i.decode());
  assert((await p.pdf({ format: "A4" })).length > 5000);
  await click("Nastavitve");
  const profile = p
    .locator("form")
    .filter({ has: p.locator("input[name=avatar]") })
    .first();
  await profile.locator("input[name=avatar]").setInputFiles(".local/390.png");
  await profile.getByRole("button", { name: "Shrani", exact: true }).click();
  await p.locator("img.avatar").waitFor();
  const pass = () =>
    p.getByLabel("Geslo za ZIP (vsaj 12 znakov)").fill("test-geslo-12345");
  await pass();
  const download = p.waitForEvent("download");
  await click("Prenesi ZIP");
  await (await download).saveAs(".local/demo.zip");
  await p.getByText("Končano").waitFor();
  await click("Dnevnik");
  await click("Poskus");
  p.once("dialog", (d) => d.accept());
  await p
    .getByText("Izbriši", { exact: true })
    .filter({ visible: true })
    .first()
    .click();
  await p.getByText("Poskus", { exact: true }).waitFor({ state: "hidden" });
  await click("Nastavitve");
  await pass();
  p.once("dialog", (d) => d.accept());
  await p.locator("input[accept='.zip']").setInputFiles(".local/demo.zip");
  await p.getByText("Končano").waitFor();
  await click("Dnevnik");
  await p.getByText("Poskus", { exact: true }).waitFor();
  await click("Nastavitve");
  await pass();
  let checked = false;
  p.once("dialog", async (d) => {
    checked = d.message().includes("že obstajajo");
    await d.accept();
  });
  await p.locator("input[accept='.zip']").setInputFiles(".local/demo.zip");
  await p.waitForTimeout(1000);
  assert(checked);
  const person = p
    .locator("form")
    .filter({ has: p.locator("input[name=email]") })
    .last();
  await person.locator("input[name=email]").fill("guest+1@example.test");
  await person.locator("input[name=name]").fill("Guest");
  await person.getByText("Dodaj osebo").click();
  const href = await p.getByText("Odpri v e-pošti").getAttribute("href");
  assert(decodeURIComponent(href).startsWith("mailto:guest+1@example.test?"));
  assert(decodeURIComponent(href).includes(new URL("./", p.url()).href));
  await p.getByLabel("Zapri", { exact: true }).click();
  const guest = p
    .locator("form")
    .filter({ has: p.locator('input[value="guest+1@example.test"]') });
  const removeGuest = guest.getByText("Odstrani uporabnika");
  p.once("dialog", (d) => d.dismiss());
  await removeGuest.click();
  assert.equal(await guest.count(), 1);
  p.once("dialog", (d) => d.accept());
  await removeGuest.click();
  await guest.waitFor({ state: "detached" });
  const remove = p.getByText("Izbriši profil", { exact: true }).first();
  p.once("dialog", (d) => d.accept("Wrong"));
  await remove.click();
  await p.getByText(/Vzdevek se ne ujema/).waitFor();
  p.once("dialog", (d) => d.accept("Mia"));
  await remove.click();
  await p.waitForFunction(
    () => document.querySelector('select[aria-label="Otrok"]').value === "lan",
  );
  assert.equal(await p.getByText("Izbriši profil", { exact: true }).count(), 1);
  console.log("OK");
} finally {
  await b.close();
}
