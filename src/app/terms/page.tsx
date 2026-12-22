import type { Metadata } from "next";

import { ContactLink, LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = { title: "Terms of use · Via-MX" };

export default function Page() {
  return (
    <LegalPage title="Terms of use" updated="22 December 2026">
      <p>
        By using Via-MX you agree to these terms. You must be at least 13, or the minimum age for online services where you
        live if that is higher.
      </p>

      <h2>Your content</h2>
      <p>
        Your maps and notes stay yours. You give us permission to store and display them so Via-MX can work, including to
        the people you share with and, for public maps, to everyone.
      </p>

      <h2>What is not allowed</h2>
      <p>
        There is no tolerance for objectionable content or abusive people. Do not post content that is hateful,
        harassing, sexually explicit, violent, illegal or misleading, or that exposes someone else&apos;s private
        information. Do not use Via-MX to stalk or threaten anyone, or to interfere with the service.
      </p>
      <p>
        You can report a map or a person and block them in the app. We review reports within 24 hours, remove content that
        breaks these terms and can remove the accounts of people who post it.
      </p>

      <h2>Places, routes and AI suggestions</h2>
      <p>
        Opening hours, ratings, routes and AI suggestions can be wrong or out of date. Check important details, including
        allergies and dietary claims, with the venue.
      </p>

      <h2>The service</h2>
      <p>
        Via-MX is provided as it is, and may change or stop. To the extent the law allows, we are not liable for indirect
        loss. Nothing here limits rights you have under consumer law.
      </p>
      <p>
        Questions: <ContactLink />.
      </p>
    </LegalPage>
  );
}
