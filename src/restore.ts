/**
 * Razdeli dokumente v svežnje za obnovo.
 *
 * Pravila Firestore pri zapisu preverijo že shranjen profil otroka, pri sliki
 * pa nastavitve in zapis. Zato morajo iti nastavitve in profili pred zapisi,
 * zapisi pred slike. Slike so v manjših svežnjih, ker vsaka bere svoj zapis,
 * Firestore pa omejuje število takih branj na transakcijo.
 */
export function restoreGroups<T>(rows: Record<string, T>): [string, T][][] {
  const phases: { size: number; rows: [string, T][] }[] = [
    { size: 10, rows: [] },
    { size: 10, rows: [] },
    { size: 8, rows: [] },
  ];
  for (const row of Object.entries(rows))
    phases[
      row[0].includes("/images/") ? 2 : row[0].includes("/items/") ? 1 : 0
    ].rows.push(row);
  return phases.flatMap(({ size, rows }) =>
    Array.from({ length: Math.ceil(rows.length / size) }, (_, i) =>
      rows.slice(i * size, (i + 1) * size),
    ),
  );
}
