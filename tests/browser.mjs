import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch();
try {
  const p = await b.newPage();
  p.setDefaultTimeout(6000);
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
  await p.getByLabel("Naslov", { exact: true }).fill("Poskus");
  await click("Shrani");
  await p.locator(".overlay").waitFor({ state: "hidden" });
  await click("Dnevnik");
  await click("Poskus");
  await click("Komentiraj");
  await p.getByRole("textbox", { name: "Komentar" }).fill("Odlično!\nBravo.");
  await click("Shrani");
  await p.locator(".overlay").waitFor({ state: "hidden" });
  const entry = () =>
    p
      .locator("main details")
      .filter({ has: p.getByText("Poskus", { exact: true }) })
      .first();
  const expand = async () => {
    await entry().waitFor();
    await p.waitForTimeout(200);
    if (!(await entry().evaluate((e) => e.open))) await click("Poskus");
  };
  await expand();
  // Odziv na zapis in na komentar, preklop in odstranitev.
  const like = () => entry().getByLabel("Všeč mi je");
  await like().first().click();
  await like().nth(1).click();
  await entry().getByText("❤️ ti").nth(1).waitFor();
  await entry().getByLabel("Izberi drug odziv").first().click();
  await entry().getByLabel("Bravo").first().click();
  await entry().getByText("👏 ti").waitFor();
  await entry().getByLabel("Bravo").first().click();
  await entry().getByText("👏 ti").waitFor({ state: "detached" });
  await like().first().click();
  await entry().getByText("❤️ ti").nth(1).waitFor();
  // Komentar ostane viden tudi po spremembi datuma zapisa.
  await entry().getByText("Uredi", { exact: true }).first().click();
  await p.getByLabel("Opis", { exact: true }).fill("Prva vrstica\nDruga");
  p.once("dialog", (d) => d.dismiss());
  await p.getByLabel("Zapri", { exact: true }).click();
  const yesterday = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
  await p.getByLabel("Datum", { exact: true }).fill(yesterday);
  await click("Shrani");
  await p.locator(".overlay").waitFor({ state: "hidden" });
  await expand();
  await entry().getByText("Odlično!").waitFor();
  await entry().getByText("❤️ ti").nth(1).waitFor();
  await entry().getByText("Zgodovina").waitFor();
  // Gumb Nazaj in osvežitev ohranita stran.
  await click("Cilji");
  await p.goBack();
  await p.getByRole("heading", { name: "Dnevnik · Mia" }).waitFor();
  assert(p.url().endsWith("#/dnevnik"));
  // Preimenovanje kategorije ohrani povezavo s starimi zapisi.
  await click("Nastavitve");
  const tab = (name) => p.getByRole("tab", { name }).click();
  await tab("Podatki");
  await click("Preveri prostor");
  await p.getByText(/Prosto še približno/).waitFor();
  await tab("Kategorije");
  await p.locator('input[aria-label="Ime"][value="Branje"]').fill("Knjige");
  await click("Shrani nastavitve");
  await p.getByText("Končano").waitFor();
  await click("Dnevnik");
  await p.getByText("Knjige · ").first().waitFor();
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
  await tab("Otroci");
  await p.locator("summary", { hasText: "Mia" }).click();
  const profile = p
    .locator("form")
    .filter({ has: p.locator("input[name=avatar]") })
    .first();
  await profile.locator("input[name=avatar]").setInputFiles(".local/390.png");
  await profile.getByRole("button", { name: "Shrani", exact: true }).click();
  await p.locator("header img.avatar").waitFor();
  const pass = () =>
    p.getByLabel("Geslo za ZIP (vsaj 12 znakov)").fill("test-geslo-12345");
  await tab("Podatki");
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
  await tab("Podatki");
  await pass();
  p.once("dialog", (d) => d.accept());
  await p.locator("input[accept='.zip']").setInputFiles(".local/demo.zip");
  await p.getByText("Končano").waitFor();
  await click("Dnevnik");
  await p.getByText("Poskus", { exact: true }).waitFor();
  await click("Nastavitve");
  await tab("Podatki");
  await pass();
  let checked = false;
  p.once("dialog", async (d) => {
    checked = d.message().includes("že obstajajo");
    await d.accept();
  });
  await p.locator("input[accept='.zip']").setInputFiles(".local/demo.zip");
  await p.waitForTimeout(1000);
  assert(checked);
  await tab("Osebe");
  await p.locator("summary", { hasText: "Nova oseba" }).click();
  const person = p
    .locator("form")
    .filter({ has: p.locator("input[name=email]") })
    .last();
  await person.locator("input[name=email]").fill("guest+1@example.test");
  await person.locator("input[name=name]").fill("Guest");
  await person.getByText("Dodaj osebo").click();
  await p.getByText(/Izberite kategorije/).waitFor();
  await person.getByLabel("Terapija").check();
  await person.getByText("Dodaj osebo").click();
  const href = await p.getByText("Odpri v e-pošti").getAttribute("href");
  assert(decodeURIComponent(href).startsWith("mailto:guest+1@example.test?"));
  assert(decodeURIComponent(href).includes(new URL("./", p.url()).href));
  await p.getByLabel("Zapri", { exact: true }).click();
  const guest = p
    .locator("form")
    .filter({ has: p.locator('input[value="guest+1@example.test"]') });
  await p.locator("summary", { hasText: "Guest" }).click();
  const removeGuest = guest.getByText("Odstrani uporabnika");
  p.once("dialog", (d) => d.dismiss());
  await removeGuest.click();
  assert.equal(await guest.count(), 1);
  p.once("dialog", (d) => d.accept());
  await removeGuest.click();
  await guest.waitFor({ state: "detached" });
  // Zapis premakne cilj, izbris zapisa pa premik razveljavi.
  await click("Nov zapis");
  await p.getByLabel("Naslov", { exact: true }).fill("Beremo");
  await p.getByLabel("Cilj", { exact: true }).selectOption("goal");
  const progress = p.getByLabel("Napredek cilja", { exact: true });
  await progress.getByText("65 %").first().waitFor();
  await progress.getByText("+5 %").click();
  await progress.getByText("70 %").waitFor();
  await p.locator(".overlay").getByText("Shrani", { exact: true }).click();
  await p.locator(".overlay").waitFor({ state: "hidden" });
  await click("Cilji");
  await p.locator("main summary", { hasText: "70 %" }).waitFor();
  await click("Dnevnik");
  await click("Beremo");
  p.once("dialog", (d) => d.accept());
  await click("Izbriši");
  await p.getByText("Beremo", { exact: true }).waitFor({ state: "detached" });
  await click("Cilji");
  await p.locator("main summary", { hasText: "65 %" }).waitFor();
  await click("Nov zapis");
  await p.getByLabel("Naslov", { exact: true }).fill("Skrito");
  await p.getByText("Vidijo: Ana Novak, Luka Kralj").waitFor();
  await p.getByLabel("Vidnost").selectOption("Družina");
  await p.locator(".overlay").getByText("Shrani", { exact: true }).click();
  await p.locator(".overlay").waitFor({ state: "hidden" });
  await click("Dnevnik");
  await p.getByText("🔒 Skrito").first().waitFor();
  await click("Nastavitve");
  await tab("Osebe");
  await click("Preveri starejše zapise");
  await p.getByText("Vsi zapisi imajo oznako.").waitFor();
  await tab("Otroci");
  await p.locator("summary", { hasText: "Mia" }).click();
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
  // Osvežitev ohrani sejo in stran, odjava jo konča.
  await p.reload();
  await p.getByRole("heading", { name: "Nastavitve · Mia" }).waitFor();
  await click("Odjava");
  await p.getByText("Odpri demonstracijo").waitFor();
  console.log("OK");
} finally {
  await b.close();
}
