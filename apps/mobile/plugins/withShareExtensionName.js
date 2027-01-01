const { withFinalizedMod } = require("expo/config-plugins");
const fs = require("fs");
const path = require("path");

/** The share menu shows the extension's own name, which Expo leaves as an internal one. */
module.exports = function withShareExtensionName(config) {
  return withFinalizedMod(config, [
    "ios",
    async (config) => {
      const folder = path.join(config.modRequest.platformProjectRoot, "expo-sharing-extension");
      const file = (await fs.promises.readdir(folder)).find((name) => name.endsWith("Info.plist"));
      if (!file) throw new Error("The share extension has no Info.plist.");
      const plist = path.join(folder, file);
      const contents = await fs.promises.readFile(plist, "utf8");
      const named = contents.replace(/(<key>CFBundleDisplayName<\/key>\s*<string>)[^<]*/, `$1${config.name}`);
      await fs.promises.writeFile(plist, named);
      return config;
    },
  ]);
};
