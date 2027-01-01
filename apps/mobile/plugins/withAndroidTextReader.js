const { withAppBuildGradle } = require("expo/config-plugins");

const MARKER = "// Via-MX: text reader built into the app";

/**
 * expo-text-extractor uses a reader that Play services downloads later. This adds Google's
 * built-in one, which is used instead, so the first screenshot works straight away and without a connection.
 */
module.exports = function withAndroidTextReader(config) {
  return withAppBuildGradle(config, (config) => {
    if (config.modResults.contents.includes(MARKER)) return config;
    config.modResults.contents += `
${MARKER}
dependencies {
    implementation("com.google.mlkit:text-recognition:16.0.1")
}
`;
    return config;
  });
};
