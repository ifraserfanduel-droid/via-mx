import { Redirect } from "expo-router";

/** Android also delivers the Apple sign-in link here. The sign-in itself finishes in openAppleWebSession. */
export default function AuthCallback() {
  return <Redirect href="/" />;
}
