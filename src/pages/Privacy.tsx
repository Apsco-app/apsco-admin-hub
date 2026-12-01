import React from 'react';

export default function Privacy() {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-[#121212] py-12 px-4 sm:px-6 lg:px-8">
      <main className="max-w-4xl mx-auto bg-white dark:bg-[#1E1E1E] shadow-sm rounded-xl p-8 sm:p-12 border border-gray-200 dark:border-[#333333]">
        <header className="border-b border-gray-200 dark:border-[#333333] pb-6 mb-8">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Apsco Privacy Policy</h1>
          <div className="flex flex-wrap gap-x-6 text-sm text-gray-500 dark:text-[#B0B0B0]">
            <p>Version: 1.0</p><p>Effective date: 2 December 2026</p><p>Last updated: 2 December 2026</p>
          </div>
        </header>
        <div className="space-y-8 text-gray-700 dark:text-[#D1D5DB] leading-relaxed">
          <Section title="1. Who we are and scope">
            <p>Apsco is an education-technology platform operated from Kampala, Uganda, by Nkono Jeremie. Apsco enables students, parents and guardians to discover and compare schools, submit applications, make applicable admission-fee payments and receive application updates. Schools use Apsco to manage their profiles and admissions. This policy applies to our website, mobile application, school waitlist and related services, where available.</p>
            <p>Apsco is currently an unregistered venture, not an incorporated company. Apsco is responsible for personal data it controls. Participating schools may independently control data they receive for admissions. Contact us at <a className="text-[#1E88E5] hover:underline" href="mailto:apscoschool@gmail.com">apscoschool@gmail.com</a> with privacy questions.</p>
          </Section>
          <Section title="2. Information we collect">
            <ul className="list-disc pl-6 space-y-1">
              <li>Account information: name, email address, telephone number, account role and authentication information.</li>
              <li>School and waitlist information: school name, school representative contact details, location, curriculum, fees, school profile information and other details you submit.</li>
              <li>Application information: student name, date of birth, gender, nationality, addresses, guardian contact details, academic history, PLE and UCE results, Learner Identification Number (LIN), and subject selections, where requested for an application.</li>
              <li>Sensitive information: religion and health information, only where specifically required for a legitimate purpose and permitted by law.</li>
              <li>Payment information: transaction references, amounts, payment status and other information necessary to reconcile payments. Full payment-card credentials are not intended to be collected or stored by Apsco.</li>
              <li>Location information: a selected location or device location, with permission, for nearby-school discovery.</li>
              <li>Technical information: IP address, browser or device details, session identifiers, usage and diagnostic information, where collected by our systems or service providers.</li>
              <li>Communications: support requests, feedback and information you voluntarily provide.</li>
            </ul>
            <p>Information comes from you, authorized parents or guardians, participating schools, authentication providers and relevant service providers. Not all categories apply to every user or feature.</p>
          </Section>
          <Section title="3. Google Sign-In: access and use of Google user data">
            <p>If you choose Sign in with Google, Apsco uses Google OAuth through Supabase Auth. For basic sign-in, the requested permissions are OpenID, email and profile. These can provide your Google account identifier, email address and verification status, name and profile picture, when available. Authentication tokens are processed as necessary to complete sign-in and maintain authorized sessions.</p>
            <p>We use this information to create or identify your Apsco account, authenticate you, maintain your session, display basic account information and protect against unauthorized access. Google sign-in is not intended to grant Apsco access to Gmail messages, Google Drive files, contacts or calendar contents.</p>
            <p>Google account information needed for authentication and account management is stored in our Supabase authentication systems and, where required, associated Apsco account records. Supabase processes the information to provide authentication and database services. Hosting infrastructure may process information as necessary to deliver the service. Account contact details may be included in an application you explicitly choose to submit to a school, but OAuth tokens and Google account identifiers are not provided to schools for admissions.</p>
            <p>We do not sell Google user data or use it for advertising, unrelated profiling or training generalized AI models. Access by personnel is limited to necessary service, support, security and legal purposes consistent with applicable Google policies. Google user data is retained and deleted as described in sections 9 and 10.</p>
            <p>Apsco's use and transfer of information received from Google APIs will adhere to the <a className="text-[#1E88E5] hover:underline" href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>, including its Limited Use requirements where applicable.</p>
            <p>You can revoke Apsco's Google access at <a className="text-[#1E88E5] hover:underline" href="https://myaccount.google.com/connections">Google Account connections</a>. Revoking access does not automatically delete information already held by Apsco; you can request deletion using section 10.</p>
          </Section>
          <Section title="4. How and why we use personal information">
            <p>We process information to operate accounts and authentication, manage school profiles and waitlists, facilitate school discovery, transmit applications to selected schools, deliver status updates, reconcile payments, provide support, prevent fraud, maintain security, improve service reliability and comply with legal obligations.</p>
            <p>Depending on the purpose, processing relies on valid consent, steps requested by users or performance of an agreement, compliance with legal obligations, or another basis permitted by applicable law. Where consent is required, including for certain sensitive or children's data, it must be obtained before processing. Optional permissions and consent may be withdrawn, subject to lawful limits and the effect on relevant services.</p>
          </Section>
          <Section title="5. Children's and sensitive personal data">
            <p>Apsco's Terms specify an intended account-user age of 13 years and above. This does not remove legal requirements for processing children's data. Children under 18 require prior authorization from a parent, guardian or other legally authorized person where required by Ugandan law, unless a lawful exception applies. Parents and guardians may assist with school applications. Information about a younger child may be submitted by an authorized adult for that child's application.</p>
            <p>Health and religious information must only be collected when necessary for a specified lawful purpose and with appropriate authorization or another applicable legal basis. Apsco does not authorize the use of children's or sensitive information for unrelated advertising or profiling. Parents or guardians may contact us to review, correct or request deletion of a child's information, subject to identity and authority checks and applicable law.</p>
          </Section>
          <Section title="6. Sharing information and service providers">
            <p>We disclose information only for stated purposes and as permitted by law. Depending on which features are active, recipients may include:</p>
            <ul className="list-disc pl-6 space-y-1">
              <li>Selected schools: application details and related contact or payment status information necessary for the admissions process. Schools make their own admission decisions and may retain information under their own lawful obligations.</li>
              <li>Supabase: authentication, database and related infrastructure.</li>
              <li>Vercel: website hosting and delivery.</li>
              <li>Flutterwave and supported payment networks, including MTN Mobile Money and Airtel Money: payment processing and reconciliation.</li>
              <li>Twilio: communications and verification services, where enabled.</li>
              <li>Google: Google Sign-In and Google Analytics, where enabled. Google sign-in data is not intended to be sent to analytics for advertising or profiling.</li>
              <li>Mapping providers, where enabled: location-related requests necessary to deliver map features.</li>
              <li>Authorized personnel and authorities: only where necessary for service delivery, security, legal compliance or protection of lawful rights.</li>
            </ul>
            <p>Third-party services may have their own privacy policies. Apsco does not authorize providers to use Google user data for unrelated purposes.</p>
          </Section>
          <Section title="7. Cookies, analytics and location">
            <p>We may use cookies, local storage and similar technologies to maintain sessions, remember preferences and operate the service. Where enabled, Google Analytics may collect device, browser, usage and approximate location information to understand website performance. Optional analytics must be subject to consent where required by law. You can manage browser cookies and device location permissions through your settings; disabling essential storage may affect sign-in.</p>
            <p>Device location is optional and is used for school discovery or map features when requested. You may decline or revoke location permission through your device or browser.</p>
          </Section>
          <Section title="8. Storage, international transfers and security">
            <p>Information may be stored or processed in Uganda or other countries where our infrastructure providers operate. Transfers outside Uganda must comply with applicable data protection requirements, including appropriate protection or consent where required.</p>
            <p>We aim to protect personal information using secure connections, authentication, access controls and restricted administrative access appropriate to the sensitivity of the information. No system is completely secure. If you suspect unauthorized access, contact us promptly. We will handle security incidents and provide notifications as required by applicable law.</p>
          </Section>
          <Section title="9. Data retention">
            <p>We retain account information, including Google sign-in identity information, for as long as needed to maintain the account and provide requested services. Application, payment and support records are kept only as long as necessary for admissions administration, reconciliation, dispute resolution, security or applicable legal obligations. Waitlist data is kept while needed to administer the waitlist and related communications, unless a lawful reason requires further retention.</p>
            <p>When information is no longer necessary, it must be deleted or de-identified, subject to lawful retention obligations and applicable backup retention cycles. Information retained for legal or security reasons is restricted to those purposes. We will explain any applicable retention exception when responding to a deletion request.</p>
          </Section>
          <Section title="10. Your rights and account or data deletion">
            <p>Subject to applicable law, you may request access to your personal information, correction of inaccuracies, deletion or blocking of information, withdrawal of consent, objection to certain processing and information about how your data is handled.</p>
            <p>To request deletion of your Apsco account, Google-derived information or other personal data, email <a className="text-[#1E88E5] hover:underline" href="mailto:apscoschool@gmail.com?subject=Privacy%20and%20data%20deletion%20request">apscoschool@gmail.com</a> with the subject “Privacy and data deletion request”. Provide your account email and specify whether you want account deletion or deletion of particular information. Do not send passwords, payment credentials or unnecessary sensitive records.</p>
            <p>We may verify your identity and authority before acting. We will respond within applicable legal time limits, delete information we are not required or permitted to retain, and explain any lawful exceptions. Deleting an account may prevent access to services. Schools that received an application may retain their own records; requests concerning those records may also need to be addressed to the school.</p>
            <p>You may also complain to Uganda's Personal Data Protection Office at <a className="text-[#1E88E5] hover:underline" href="https://www.pdpo.go.ug/">www.pdpo.go.ug</a>.</p>
          </Section>
          <Section title="11. Changes to this policy">
            <p>We may update this policy as services, data practices or legal requirements change. The revised version and effective date will be published here. We will provide additional notice or seek fresh consent when required by law or applicable platform policies.</p>
          </Section>
          <Section title="12. Contact information">
            <p className="font-semibold text-gray-900 dark:text-white">Apsco</p>
            <p>Kampala, Uganda</p>
            <p>Website: <a className="text-[#1E88E5] hover:underline" href="https://apsco.tech">https://apsco.tech</a></p>
            <p>Email: <a className="text-[#1E88E5] hover:underline" href="mailto:apscoschool@gmail.com">apscoschool@gmail.com</a></p>
            <p>WhatsApp: 0785833340</p>
          </Section>
        </div>
      </main>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-bold text-gray-900 dark:text-white">{title}</h2>
      {children}
    </section>
  );
}
