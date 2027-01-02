import type { Metadata } from "next";

import { ContactLink, LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = { title: "Privacy policy · Via-MX" };

export default function Page() {
  return (
    <LegalPage title="Privacy policy" updated="28 December 2026">
      <p>
        Via-MX is a trip map and city guide app, on the web and on phones. This policy says what it keeps about you, why,
        and who else handles it. Contact: <ContactLink />.
      </p>

      <h2>What we keep</h2>
      <ul>
        <li>Account: your email address, display name and the sign-in provider you used (Apple, Google or email).</li>
        <li>Usage: how many place searches and look-ups you make each month, to apply the free limit.</li>
        <li>Your content: maps, places, lists, notes, itineraries, links you import and visited places.</li>
        <li>
          Taste profile, if you fill it in: home city, budget, pace, interests, companions, the age groups of
          children you travel with, how you get around, access needs and dietary needs. Dietary and access needs can
          reveal health or religious information, so only add what you want to. Access needs are never shown to other
          people on a trip.
        </li>
        <li>
          Location: used to centre the map and to open or start a map for the city you are in. On the website, your
          position rounded to about 1 km is sent to OpenStreetMap to find the city&apos;s name. If you share or ping, your position and status note are stored and shown to
          the people on that trip until you turn sharing off, leave the trip or delete your account. Via-MX does not track
          your location in the background.
        </li>
        <li>The version of the terms you agreed to and when.</li>
        <li>
          Sharing a post: when you share a screenshot with Via-MX, your phone reads the words in it. The picture stays on
          your phone. Only the words are sent to us, to find the places, and we do not keep them.
        </li>
        <li>
          Dictation: if you use the microphone button in the app, Apple or Google turns your speech into text. Via-MX gets
          the text only, never the recording.
        </li>
        <li>
          App use: in the iPhone and Android apps, we count which steps you reach, such as opening the app, finishing
          setup or connecting an AI, with the date, the type of phone and the app version. For connecting an AI we keep
          which one, how far you got and how it ended. This never includes your questions, your places, your location or
          anything on the AI&apos;s own page. It stays with Via-MX, is kept for up to 12 months, and you can turn it off
          under your profile in the app, which also deletes what was counted.
        </li>
        <li>AI history: the prompts you send from Via-MX, saved conversation links and the AI apps you connect.</li>
        <li>Reports you make and people you block.</li>
      </ul>
      <p>We use this only to run and improve Via-MX. There is no advertising, no tracking across other apps and no sale of data.</p>

      <h2>Who can see your content</h2>
      <ul>
        <li>Private maps: you, and people who join through your invite link.</li>
        <li>Public maps: anyone, including your display name.</li>
        <li>
          On a shared trip, members can see each other&apos;s names, additions and shared location. Taste details you mark
          private are not shown to them.
        </li>
      </ul>

      <h2>Services that handle data for us</h2>
      <ul>
        <li>Supabase stores accounts and content.</li>
        <li>Vercel hosts the website and API.</li>
        <li>Google provides sign-in, maps and place search, and receives your search terms and map area.</li>
        <li>Apple provides Sign in with Apple.</li>
      </ul>

      <h2>AI providers</h2>
      <p>
        If you use Claude (Anthropic), ChatGPT (OpenAI) or Grok (xAI) with Via-MX, the prompt, including trip details,
        goes to that provider under its own terms and privacy policy. Older versions of the app also offered Gemini
        (Google). The iPhone and Android apps ask you before the first prompt to each one. An AI app you connect to your account can read and change your maps until you
        disconnect it.
      </p>

      <h2>Keeping and deleting</h2>
      <p>
        We keep your data while you have an account. You can delete your account in the app or on the website, under your
        profile. This removes your account, profile and every map you host, including for people you shared them with.
        Places you added to someone else&apos;s trip stay on that trip without your name attached. Copies in routine
        backups expire on their normal schedule. A single place you delete is kept for 30 days so it can be put back,
        then removed.
      </p>

      <h2>Your rights</h2>
      <p>
        You can ask for a copy of your data, a correction or deletion, or object to how it is used, by emailing{" "}
        <ContactLink />. Depending on where you live, you may have further rights and can also complain to your local
        data protection or privacy authority.
      </p>

      <h2>Where your data is handled</h2>
      <p>
        Via-MX is available in many countries. Accounts and content are stored in the United Kingdom. The services listed
        above may process data in other countries, including the United States, where privacy laws can differ from yours.
      </p>

      <h2>Why we can use your data</h2>
      <p>
        Most of it is needed to provide the service you asked for. Optional details, such as dietary needs and location
        sharing, are used because you choose to give them, and you can remove them or turn sharing off. We also use reports
        and blocks to keep people safe.
      </p>

      <h2>Children</h2>
      <p>Via-MX is not for children under 13, or under the minimum age for online services where you live if that is higher.</p>
    </LegalPage>
  );
}
