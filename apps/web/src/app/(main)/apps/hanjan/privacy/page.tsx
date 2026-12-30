import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { ArticleContainer } from '@/components/layout/article-container';
import { SITE_NAME } from '@/lib/constants';
import { hanjanMeta } from '../_utils/hanjan-content';

export const metadata: Metadata = {
  title: `Privacy Policy — ${hanjanMeta.storeNameEn} | ${SITE_NAME}`,
  description: 'Privacy Policy for the Hanjan drink log app.',
};

/**
 * 모든 문장은 한잔 앱 코드로 확인했다. 앱을 지울 때와 iCloud 자료를 지우는 말만 Apple 문서가 근거다 (PR #150의 표).
 * 앱의 저장·전송 방식이 바뀌면 함께 고친다.
 */
export default function HanjanPrivacyPage() {
  return (
    <ArticleContainer className="py-12">
      <Link
        href="/apps/hanjan"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft size={16} />
        {hanjanMeta.nameEn}
      </Link>

      <article lang="en" className="prose mt-8 max-w-none">
        <h1>Privacy Policy</h1>
        <p>
          <strong>Effective date:</strong> December 30, 2026
        </p>
        <p>
          Hanjan (한잔, &ldquo;the app&rdquo;) respects your privacy. This
          policy explains what data the app handles and how.
        </p>

        <h2>Data stored on your device and iCloud</h2>
        <p>The app stores the following records on your iPhone:</p>
        <ul>
          <li>
            <strong>Sessions:</strong> start and end times, your limit at the
            time, the drinks you logged (type, amount of alcohol, time, and
            whether you logged them on iPhone or Apple Watch), and how many
            times you toasted without drinking.
          </li>
          <li>
            <strong>Place:</strong> the location where a session started and its
            place name, if you allow location access. You can also type a place
            name yourself.
          </li>
          <li>
            <strong>Optional notes for the next day:</strong> how you felt, the
            names of people you were with, and a memo. You type the names
            yourself; the app does not access your contacts.
          </li>
          <li>
            <strong>Drink types:</strong> the name, alcohol content, and serving
            size of each drink on your list.
          </li>
        </ul>
        <p>
          These records are stored using SwiftData and synced to your personal,
          private iCloud database through Apple CloudKit. The developer cannot
          access this data. If iCloud is not available, they are stored only on
          your device. The location, place name, how you felt, companion names,
          and memo are stored in iCloud as encrypted fields.
        </p>
        <p>
          Your limit and alert settings are stored on your device. Your limit
          and drink list are also sent to your Apple Watch.
        </p>

        <h2>Location</h2>
        <p>
          With your permission, when you start a session the app gets the
          current location of the iPhone or Apple Watch you started it on, and
          saves it with that session. It does not follow your location during
          the session. The app may also request your location when it opens or
          when you change the permission. If you allow location access while a
          session is in progress, the app may save the location at that moment
          with the session. Otherwise, a location requested at these times is
          not saved.
        </p>
        <p>
          To find a place name and to show a map in a record, the app uses
          Apple&rsquo;s geocoding and map services, which receive the location
          of that session. The location is not sent to the developer or to any
          other third party.
        </p>
        <p>
          Location access is optional. Without it, you can still use the app to
          keep records.
        </p>

        <h2>Watch and iPhone syncing</h2>
        <p>
          If you use the Apple Watch app, your iPhone and Apple Watch exchange
          session data (times, limit, drinks, and location) using Apple&rsquo;s
          WatchConnectivity framework. Place names, how you felt, companion
          names, and memos are not sent to the watch app.
        </p>

        <h2>Notifications and Lock Screen</h2>
        <p>
          With your permission, the app shows an alert at 80% and 100% of your
          limit, and a reminder the next day to look back on the session. These
          notifications are created on your iPhone, not sent from a server. You
          can turn them off in the app&rsquo;s Settings tab; a reminder that is
          already scheduled may still appear.
        </p>
        <p>
          During a session, your progress toward your limit can appear on your
          iPhone&rsquo;s Lock Screen and Dynamic Island, and on your watch face
          if you add the Hanjan complication. The Lock Screen and the expanded
          Dynamic Island also show the selected drink type.
        </p>

        <h2>Deleting your data</h2>
        <ul>
          <li>
            <strong>A record:</strong> open it in the Records tab and choose
            &ldquo;기록 삭제&rdquo; (Delete record). It is also deleted from
            your other devices connected through iCloud, and this cannot be
            undone.
          </li>
          <li>
            <strong>Notes:</strong> you can change or clear how you felt, the
            people you were with, the place name, and the memo at any time. The
            location itself stays until you delete the record.
          </li>
          <li>
            <strong>Drink types:</strong> you can delete the ones you added in
            the Settings tab.
          </li>
        </ul>
        <p>
          Some data remains after you delete a record. Names of people you
          entered stay in your list of suggestions, on your device and in your
          iCloud, and the app does not currently offer a way to remove them from
          that list. To remove them along with your other Hanjan data on your
          iPhone and in iCloud, delete the app from your iPhone, which removes
          its data from the iPhone and also deletes the app from your Apple
          Watch. Data stored in iCloud is not deleted with the app, so also
          delete Hanjan&rsquo;s data from iCloud in the Settings app on your
          iPhone.
        </p>
        <p>
          To keep your iPhone and Apple Watch in step, the app also keeps a
          small amount of working data on your devices, including identifiers of
          deleted records, the times and locations of up to 5 recently ended
          sessions on each device, up to 20 sessions that ended with no drinks,
          including their times and locations, and up to 100 place names it
          found automatically. This data can remain after you delete a record.
        </p>

        <h2>Data we do not collect</h2>
        <p>
          Hanjan does not send any data to developer-operated servers. There are
          no third-party SDKs, no analytics, no tracking, no advertising, and no
          account sign-up. The app does not use HealthKit.
        </p>

        <h2>Intended for adults</h2>
        <p>
          Hanjan is a personal drink log for adults who want to stay within a
          limit they set for themselves. It is not directed at children.
        </p>

        <h2>Changes to this policy</h2>
        <p>
          We may update this policy from time to time. The effective date above
          will change accordingly.
        </p>

        <h2>Contact</h2>
        <p>
          Questions about this policy? Email{' '}
          <a href={`mailto:${hanjanMeta.supportEmail}`}>
            {hanjanMeta.supportEmail}
          </a>
          .
        </p>
      </article>
    </ArticleContainer>
  );
}
