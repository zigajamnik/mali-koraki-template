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
  await p.locator(".overlay summary", { hasText: "Več podatkov" }).click();
  await p.getByLabel("Datum", { exact: true }).fill(yesterday);
  await click("Shrani");
  await p.locator(".overlay").waitFor({ state: "hidden" });
  await expand();
  await entry().getByText("Odlično!").waitFor();
  await entry().getByText("❤️ ti").nth(1).waitFor();
  await entry().getByText("Zgodovina").waitFor();
  // Neshranjen vnos ostane kot osnutek in ga je mogoče nadaljevati.
  await click("Nov zapis");
  await p.getByLabel("Naslov", { exact: true }).fill("Osnutek");
  await p.waitForTimeout(3500);
  await p.evaluate(() => (location.hash = "#/cilji"));
  await p.getByRole("heading", { name: /Cilji/ }).first().waitFor();
  p.once("dialog", (d) => d.accept());
  await p.getByLabel("Zapri", { exact: true }).click();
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
  await p.getByText("Nastavitve so shranjene").waitFor();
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
  const zip = p.locator("input[accept='.zip']");
  const compare = async () => {
    await click("Nastavitve");
    await tab("Podatki");
    await zip.setInputFiles(".local/demo.zip");
    await p.getByLabel("Geslo kopije").fill("test-geslo-12345");
    await click("Primerjaj");
    // Odšifriranje arhiva lahko traja dlje od privzetega roka.
    await p.locator(".compare").waitFor({ timeout: 20000 });
  };
  await compare();
  await p.locator(".compare li", { hasText: "Poskus" }).first().waitFor();
  await p.screenshot({ path: ".local/compare-add.png" });
  await p.getByRole("button", { name: /Obnovi izbrano/ }).click();
  await click("Potrdi obnovo");
  await p.getByText("Obnova je končana").waitFor();
  await p.getByRole("button", { name: "Zapri" }).last().click();
  await click("Dnevnik");
  await p.getByText("Poskus", { exact: true }).waitFor();
  await compare();
  await p.getByText("Vse iz kopije je že enako v aplikaciji.").waitFor();
  await p.getByRole("button", { name: "Zapri" }).last().click();
  // Spremenjen zapis pokaže stanje prej in potem, na računalniku in telefonu.
  await click("Dnevnik");
  await p.getByText("Poskus", { exact: true }).first().click();
  await p
    .getByText("Uredi", { exact: true })
    .filter({ visible: true })
    .first()
    .click();
  await p.getByLabel("Naslov", { exact: true }).fill("Poskus popravljen");
  await click("Shrani");
  await p.locator(".overlay").waitFor({ state: "hidden" });
  await compare();
  await p.locator(".compare td", { hasText: "Poskus popravljen" }).waitFor();
  for (const width of [390, 1366]) {
    await p.setViewportSize({ width, height: 850 });
    await p.waitForTimeout(500);
    await p.screenshot({ path: ".local/compare-" + width + ".png" });
  }
  await p.getByRole("button", { name: "Prekliči" }).click();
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
  // Po shranjevanju obrazec pokaže novo stanje in potrditev.
  await guest.locator("input[name=relation]").fill("Logoped");
  await guest.getByText("Shrani", { exact: true }).click();
  await p.getByText("Shranjeno: Guest").waitFor();
  await p.waitForTimeout(500);
  assert.equal(
    await guest.locator("input[name=relation]").inputValue(),
    "Logoped",
  );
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
  await p.locator(".goal-card header strong", { hasText: "70 %" }).waitFor();
  await click("Dnevnik");
  await click("Beremo");
  p.once("dialog", (d) => d.accept());
  await click("Izbriši");
  await p.getByText("Beremo", { exact: true }).waitFor({ state: "detached" });
  await click("Cilji");
  await p.locator(".goal-card header strong", { hasText: "65 %" }).waitFor();
  await click("Nov zapis");
  await p.getByLabel("Naslov", { exact: true }).fill("Skrito");
  await p.getByText("Vidijo: Ana Novak, Luka Kralj").waitFor();
  await p.getByLabel("Vidnost").selectOption("Družina");
  await p.locator(".overlay").getByText("Shrani", { exact: true }).click();
  await p.locator(".overlay").waitFor({ state: "hidden" });
  await click("Dnevnik");
  await p.getByText("🔒 Skrito").first().waitFor();
  // Administrator rezervira termin in ga dodeli osebi.
  await click("Termin");
  await p.getByLabel("Naslov", { exact: true }).fill("Obravnava");
  await p.getByRole("combobox", { name: "Dodeli osebi" }).fill("kral");
  await p.getByRole("option", { name: "Luka Kralj Mama" }).click();
  await p.locator(".overlay").getByText("Shrani", { exact: true }).click();
  await p.locator(".overlay").waitFor({ state: "hidden" });
  // Novo odgovorno osebo dodamo kar iz obrazca termina.
  await click("Termin");
  await p.getByLabel("Naslov", { exact: true }).fill("Fizioterapija");
  await p.getByRole("combobox", { name: "Dodeli osebi" }).fill("xyz");
  await p.getByRole("option", { name: "Nova oseba …" }).click();
  await p.getByLabel("Ime nove osebe").fill("Fizio");
  await p.getByLabel("Googlov e-naslov").fill("fizio@example.test");
  await p.locator(".overlay").getByText("Shrani", { exact: true }).click();
  await p.getByRole("dialog", { name: "Vabilo" }).waitFor();
  await p.getByRole("button", { name: "Zapri" }).click();
  // Koledar pokaže termin z uro na dnevu in ga na klik odpre.
  await click("Koledar");
  await p.locator(".calendar .event.planned").first().click();
  await p.locator("main details[open]").first().waitFor();
  await click("Koledar");
  await click("Uvozi iz Google koledarja");
  await click("Naloži dogodke");
  await p.getByRole("checkbox", { name: /Logoped/ }).check();
  await p.getByRole("checkbox", { name: /logoped@example/ }).check();
  await p.getByLabel("Ime za logoped@example.test").waitFor();
  await click("Uvozi (1)");
  await p.getByRole("dialog", { name: "Vabilo" }).waitFor();
  await p.getByRole("button", { name: "Zapri" }).click();
  await p.getByText("Uvoženih terminov: 1").waitFor();
  await click("Uvozi iz Google koledarja");
  await click("Naloži dogodke");
  await p.getByText(/že v dnevniku/).waitFor();
  await p.getByRole("button", { name: "Zapri" }).click();
  await click("Nastavitve");
  await tab("Navodila");
  await p.getByText("Kdo kaj vidi").click();
  await p.getByText(/O vidnosti odloča samo administrator/).waitFor();
  // Koš: izbris, razveljavitev in obnova.
  await click("Dnevnik");
  await click("Nov zapis");
  await p.getByLabel("Naslov", { exact: true }).fill("Za koš");
  p.once("dialog", (d) => d.accept("Vaja"));
  await click("Shrani kot predlogo");
  await p.locator(".overlay").getByText("Shrani", { exact: true }).click();
  await p.locator(".overlay").waitFor({ state: "hidden" });
  await click("Dnevnik");
  await click("Za koš");
  p.once("dialog", (d) => d.accept());
  await click("Izbriši");
  await click("Razveljavi");
  await p.getByText("Za koš", { exact: true }).first().waitFor();
  await click("Za koš");
  p.once("dialog", (d) => d.accept());
  await click("Izbriši");
  await click("Koš");
  await p
    .locator(".trash-row", { hasText: "Za koš" })
    .getByText("Obnovi")
    .click();
  await p
    .locator(".trash-row", { hasText: "Za koš" })
    .waitFor({ state: "detached" });
  await p.locator("main details summary", { hasText: "Za koš" }).waitFor();
  // Cilj: mejnik, brez ročnega napredka in potek.
  await click("Cilji");
  await click("Dodaj cilj");
  assert.equal(await p.getByLabel("Napredek (%)").count(), 0);
  await p.getByLabel("Kaj želimo doseči").fill("Nov korak");
  await click("Dodaj mejnik");
  await p.getByLabel("Mejnik", { exact: true }).fill("Prvi mejnik");
  await p.locator(".overlay").getByText("Shrani", { exact: true }).click();
  await p.locator(".overlay").waitFor({ state: "hidden" });
  await p.getByLabel("Prvi mejnik").check();
  await p.locator(".milestones .done", { hasText: "Prvi mejnik" }).waitFor();
  // Galerija, poročilo in novosti.
  await click("Galerija");
  await p.locator(".album figure button").first().click();
  await p.getByRole("button", { name: "Odpri zapis" }).click();
  await p.getByRole("heading", { name: /Dnevnik/ }).waitFor();
  await click("Statistika");
  await p.getByRole("heading", { name: /Poročilo o napredku/ }).waitFor();
  await p.locator("nav button", { hasText: "Pregled" }).click();
  await p.getByText("Novo od zadnjega obiska").waitFor();
  await click("Označi kot pregledano");
  await p.getByText("Novo od zadnjega obiska").waitFor({ state: "hidden" });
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
