const { withDangerousMod } = require("expo/config-plugins");
const fs = require("fs");
const path = require("path");

const KEEP_RULES = [
  "# Keep Room and WorkManager constructors that R8 would otherwise strip.",
  "-keep class * extends androidx.room.RoomDatabase { <init>(); }",
  "-keep class * extends androidx.work.InputMerger { <init>(); }",
  "# Google's text reader is found by name, so R8 cannot see that it is used.",
  "-keep class * implements com.google.firebase.components.ComponentRegistrar { <init>(); }",
];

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
      const missing = KEEP_RULES.filter((rule) => !contents.includes(rule));
      if (missing.length > 0) {
        const nextContents = `${contents.trimEnd()}\n\n${missing.join("\n")}\n`;
        await fs.promises.writeFile(proguardRulesFile, nextContents);
      }
      return config;
    },
  ]);
}

module.exports = withAndroidReleaseKeepRules;
