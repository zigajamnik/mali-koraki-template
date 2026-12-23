import { chromium } from "playwright";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Sprout } from "lucide-react";
import { writeFileSync, copyFileSync } from "node:fs";
copyFileSync("node_modules/lucide-react/LICENSE", "public/icons/LICENSE.txt");
function icon(size, square = false) {
  const small = size <= 32,
    inset = small ? 3 : 6;
  const logo = renderToStaticMarkup(
    createElement(Sprout, {
      size: 36 - 2 * inset,
      color: "white",
      strokeWidth: small ? 2.6 : 2,
    }),
  );
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 36 36"><rect width="36" height="36" rx="' +
    (square ? 0 : 10) +
    '" fill="#245742"/><g transform="translate(' +
    inset +
    " " +
    inset +
    ')">' +
    logo +
    "</g></svg>"
  );
}
writeFileSync("public/icons/favicon.svg", icon(32));
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  async function render(size, square = false) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent("<style>body{margin:0}</style>" + icon(size, square));
    return page.screenshot({ omitBackground: true });
  }
  for (const [name, size, square] of [
    ["apple-touch-icon", 180, true],
    ["icon-192", 192, false],
    ["icon-512", 512, false],
    ["maskable-512", 512, true],
  ])
    writeFileSync("public/icons/" + name + ".png", await render(size, square));
  const sizes = [16, 32, 48, 64, 256],
    header = Buffer.alloc(6 + 16 * sizes.length),
    imgs = [];
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(sizes.length, 4);
  let offset = header.length;
  for (const [i, n] of sizes.entries()) {
    const png = await render(n),
      p = 6 + i * 16;
    header[p] = header[p + 1] = n % 256;
    header.writeUInt16LE(1, p + 4);
    header.writeUInt16LE(32, p + 6);
    header.writeUInt32LE(png.length, p + 8);
    header.writeUInt32LE(offset, p + 12);
    offset += png.length;
    imgs.push(png);
  }
  writeFileSync("public/favicon.ico", Buffer.concat([header, ...imgs]));
} finally {
  await browser.close();
}
