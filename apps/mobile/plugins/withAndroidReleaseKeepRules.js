const { withDangerousMod } = require("expo/config-plugins");
const fs = require("fs");
const path = require("path");

const KEEP_RULES = [
  "# Keep Room and WorkManager constructors that R8 would otherwise strip.",
  "-keep class * extends androidx.room.RoomDatabase { <init>(); }",
  "-keep class * extends androidx.work.InputMerger { <init>(); }",
  "",
].join("\n");

function withAndroidReleaseKeepRules(config) {
  return withDangerousMod(config, [
    "android",
    async (config) => {
      const proguardRulesFile = path.join(
        config.modRequest.platformProjectRoot,
        "app",
        "proguard-rules.pro",
      );
      const contents = await fs.promises.readFile(proguardRulesFile, "utf8");
      if (!contents.includes("androidx.room.RoomDatabase")) {
        const nextContents = `${contents.trimEnd()}\n\n${KEEP_RULES}`;
        await fs.promises.writeFile(proguardRulesFile, nextContents);
      }
      return config;
    },
  ]);
}

module.exports = withAndroidReleaseKeepRules;
