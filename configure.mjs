import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
const [project, app] = process.argv.slice(2);
if (!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(project || "")) {
  console.error(
    "Uporaba: npm run configure -- ID_PROJEKTA [ID_SPLETNE_APLIKACIJE]",
  );
  process.exit(1);
}
try {
  const cli = "./node_modules/firebase-tools/lib/bin/firebase.js";
  const output = execFileSync(
    process.execPath,
    [
      cli,
      "apps:sdkconfig",
      "WEB",
      ...(app ? [app] : []),
      "--project",
      project,
      "--json",
    ],
    { encoding: "utf8" },
  );
  const config = JSON.parse(output).result.sdkConfig;
  if (
    config.projectId !== project ||
    !config.appId?.includes(":web:") ||
    !config.authDomain ||
    !config.apiKey
  )
    throw Error();
  const { projectId, appId, authDomain, apiKey } = config;
  const value = JSON.stringify({ projectId, appId, authDomain, apiKey });
  writeFileSync(
    ".env.local",
    "VITE_FIREBASE_CONFIG=" + value + "\nVITE_DEMO=false\n",
    { flag: "wx", mode: 0o600 },
  );
  console.log(
    "Ustvarjena je .env.local. V GitHub Variables za VITE_FIREBASE_CONFIG kopirajte samo JSON iz prve vrstice.",
  );
} catch (err) {
  console.error(
    err.code === "EEXIST"
      ? "Datoteka .env.local že obstaja. Ohranili smo jo."
      : "Preverite prijavo Firebase, ID projekta in registracijo spletne aplikacije. Če jih je več, navedite še ID aplikacije.",
  );
  process.exitCode = 1;
}
