import path from "node:path";
import { pathToFileURL } from "node:url";

const srcRoot = path.join(import.meta.dirname, "..", "src");

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith("@/")) {
    const abs = path.join(srcRoot, specifier.slice(2));
    const file = path.extname(abs) ? abs : `${abs}.ts`;
    return nextResolve(pathToFileURL(file).href, context);
  }
  const relative = specifier.startsWith("./") || specifier.startsWith("../");
  if (relative && !path.extname(specifier)) {
    return nextResolve(`${specifier}.ts`, context);
  }
  return nextResolve(specifier, context);
}
