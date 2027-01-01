import { cpSync } from "node:fs";
for (const dir of ["cmaps", "standard_fonts"])
  cpSync("node_modules/pdfjs-dist/" + dir, "public/" + dir, {
    recursive: true,
  });
export default {
  worker: { format: "es" },
  base: "./",
  build: { target: "esnext" },
};
