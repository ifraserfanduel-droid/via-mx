const { withAppBuildGradle } = require("expo/config-plugins");

const MARKER = "// via-mx upload signing";

const SIGNING = `
${MARKER}
// Set by the release script. Without them, release builds keep the debug key and Google Play refuses them.
def viaMxUploadStore = System.getenv("VIAMX_UPLOAD_STORE_FILE")
if (viaMxUploadStore) {
    android.signingConfigs {
        upload {
            storeFile file(viaMxUploadStore)
            storePassword System.getenv("VIAMX_UPLOAD_STORE_PASSWORD")
            keyAlias "upload"
            keyPassword System.getenv("VIAMX_UPLOAD_STORE_PASSWORD")
        }
    }
    android.buildTypes.release.signingConfig android.signingConfigs.upload
}
`;

module.exports = function withAndroidUploadSigning(config) {
  return withAppBuildGradle(config, (config) => {
    if (!config.modResults.contents.includes(MARKER)) {
      config.modResults.contents = `${config.modResults.contents.trimEnd()}\n${SIGNING}`;
    }
    return config;
  });
};
