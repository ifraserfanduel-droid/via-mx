const { withFinalizedMod } = require("expo/config-plugins");
const fs = require("fs");
const path = require("path");
const xcode = require("xcode");

const TARGET = "expo-sharing-extension";
const FILE = `${TARGET}/PrivacyInfo.xcprivacy`;

/** Apple checks an extension's privacy file apart from the app's, and Expo does not add one. */
const PRIVACY = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>NSPrivacyTracking</key>
  <false/>
  <key>NSPrivacyTrackingDomains</key>
  <array/>
  <key>NSPrivacyCollectedDataTypes</key>
  <array/>
  <key>NSPrivacyAccessedAPITypes</key>
  <array>
    <dict>
      <key>NSPrivacyAccessedAPIType</key>
      <string>NSPrivacyAccessedAPICategoryUserDefaults</string>
      <key>NSPrivacyAccessedAPITypeReasons</key>
      <array><string>1C8F.1</string></array>
    </dict>
    <dict>
      <key>NSPrivacyAccessedAPIType</key>
      <string>NSPrivacyAccessedAPICategoryFileTimestamp</string>
      <key>NSPrivacyAccessedAPITypeReasons</key>
      <array><string>C617.1</string></array>
    </dict>
  </array>
</dict>
</plist>
`;

async function addPrivacyFile(iosRoot) {
  await fs.promises.writeFile(path.join(iosRoot, FILE), PRIVACY);
  const folder = (await fs.promises.readdir(iosRoot)).find((name) => name.endsWith(".xcodeproj"));
  const file = path.join(iosRoot, folder, "project.pbxproj");
  const project = xcode.project(file).parseSync();
  if (project.hasFile(FILE)) return;
  const target = project.findTargetKey(TARGET) ?? project.findTargetKey(`"${TARGET}"`);
  if (!target) throw new Error("The share extension has no target.");
  if (project.pbxResourcesBuildPhaseObj(target)) {
    project.addResourceFile(FILE, { target }, project.getFirstProject().firstProject.mainGroup);
  } else {
    project.addBuildPhase([FILE], "PBXResourcesBuildPhase", "Resources", target);
  }
  await fs.promises.writeFile(file, project.writeSync());
}

module.exports = function withShareExtensionPrivacy(config) {
  return withFinalizedMod(config, [
    "ios",
    async (config) => {
      await addPrivacyFile(config.modRequest.platformProjectRoot);
      return config;
    },
  ]);
};
module.exports.addPrivacyFile = addPrivacyFile;
