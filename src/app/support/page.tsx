import type { Metadata } from "next";

import { ContactLink, LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = { title: "Support · Via-MX" };

export default function Page() {
  return (
    <LegalPage title="Support">
      <p>
        Email <ContactLink /> for help, a problem with the app, or to report content. We aim to reply within a few days,
        and review reports of abuse within 24 hours.
      </p>

      <h2>Delete your account</h2>
      <p>Open your profile and choose Delete account. It removes your account and every map you host.</p>

      <h2>Report or block someone</h2>
      <p>In the iPhone and Android apps, use Report or Block on a Discover map or on the People screen of a trip.</p>

      <h2>Stop sharing your location</h2>
      <p>Open People on the trip and set location sharing to Off.</p>
    </LegalPage>
  );
}
