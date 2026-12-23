import { useNavigate } from 'react-router-dom';
import { useTranslation } from '../i18n';
import { COMPANY } from '../config/company';

// `onClose`: opened as an in-app overlay (Register / Login links) instead of a route
export default function PrivacyPage({ onClose }) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  return (
    <div className="page" style={{ display: 'flex', justifyContent: 'center', padding: 'var(--space-md)' }}>
      <div className="card legal-page">
        <button onClick={onClose || (() => navigate(-1))} style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 'var(--space-xs)', color: 'var(--color-primary)', fontWeight: 600, fontSize: 'var(--font-size-sm)', padding: 0, marginBottom: 'var(--space-md)' }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 12H5"/><path d="M12 19l-7-7 7-7"/></svg>
          {t('common.back')}
        </button>
        <h1 className="page-title">Privacy Policy</h1>
        <p className="legal-updated">Last updated: December 23, 2026</p>

        <section>
          <h2>Who we are</h2>
          <p>
            Calorize is run by {COMPANY.name}, the data controller for your personal data: a company
            registered in England and Wales, company number {COMPANY.number}, registered office{' '}
            {COMPANY.address}. Email: <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a>
          </p>
        </section>

        <section>
          <h2>1. Information We Collect</h2>
          <p>When you use Calorize, we collect:</p>
          <ul>
            <li><strong>Account information:</strong> name, email address, and encrypted password</li>
            <li><strong>Sign in with Apple or Google:</strong> you can sign in with Apple or Google instead of a password. We receive your name, email address (or Apple private relay address) and a unique identifier for your account; we do not receive your password or contacts. When you delete your account we also revoke Calorize's access at Apple.</li>
            <li><strong>Profile data:</strong> age, gender, height, weight, activity level, and fitness goals</li>
            <li><strong>Meal data:</strong> meal names, calorie and macronutrient values, timestamps, and uploaded food photos</li>
            <li><strong>Usage data:</strong> interactions with the Service for functionality purposes (e.g., session tokens)</li>
            <li><strong>Device permissions (mobile app):</strong> camera to photograph meals and scan barcodes, microphone for voice input, and photo library access to pick meal photos. Images and audio are used only for the feature you trigger and are never collected in the background.</li>
          </ul>
        </section>

        <section>
          <h2>2. How We Use Your Information</h2>
          <p>Your information is used to:</p>
          <ul>
            <li>Provide and personalize the Service, including calorie target calculations</li>
            <li>Process food photos through AI for nutritional estimation</li>
            <li>Generate nutrition reports and suggestions</li>
            <li>Authenticate your account and maintain security</li>
          </ul>
          <p>
            New profiles are private. If you turn on Public Profile, other people can see your name, photo, bio and the
            meals you have not hidden, including earlier ones. Your weight, goals and calorie target are never shown.
          </p>
        </section>

        <section>
          <h2>3. Third-Party Services</h2>
          <p>
            Food photos may be sent to OpenAI's API for nutritional analysis. Photos are processed in real-time
            and are subject to <a href="https://openai.com/policies/privacy-policy" target="_blank" rel="noopener noreferrer">OpenAI's Privacy Policy</a>.
            We do not sell your personal data to third parties. Sign in with Apple and Google are handled by Apple and
            Google. Our servers and storage are provided by Amazon Web Services. Password reset emails are sent through{' '}
            <a href="https://resend.com/legal/privacy-policy" target="_blank" rel="noopener noreferrer">Resend</a>, which
            receives your email address.
          </p>
          <p>
            Calorize Pro subscriptions are paid through the App Store or Google Play; we never see your card details.
            We use <a href="https://www.revenuecat.com/privacy" target="_blank" rel="noopener noreferrer">RevenueCat</a> to
            check your subscription status. It receives your Calorize account ID and your store purchase records
            (product, dates and status) and processes them in the USA.
          </p>
        </section>

        <section>
          <h2>4. Data Storage and Security</h2>
          <p>
            Your account and meal data are stored in a PostgreSQL database on Amazon Web Services servers in the USA
            (us-east-1), and meal photos on Amazon S3 in the EU (Frankfurt). Passwords are hashed using bcrypt.
            Authentication tokens are stored securely and expire automatically. We implement reasonable
            security measures, but no system is completely secure.
          </p>
        </section>

        <section>
          <h2>5. Data Retention and Deletion</h2>
          <p>
            Your data is retained as long as your account is active. You can delete your account at any time
            from the Profile page, which permanently removes all your data including meals, photos, and
            personal information. This action cannot be undone.
          </p>
        </section>

        <section>
          <h2>6. Your Rights</h2>
          <p>You have the right to:</p>
          <ul>
            <li>Access and update your personal information via the Profile page</li>
            <li>Delete your account and all associated data</li>
            <li>Export your meal data through the Reports feature</li>
            <li>Ask us for a copy of your data, or to correct, restrict or stop using it, by emailing{' '}
              <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a></li>
          </ul>
          <p>
            Your profile includes health-related information (weight, height, goals). We use it only to calculate your
            targets and never share it for advertising. Some providers (Amazon Web Services, OpenAI, RevenueCat, Resend) process data in
            the USA; these transfers are covered by the UK Extension to the EU–US Data Privacy Framework or the UK
            International Data Transfer Addendum. You can complain to the Information Commissioner’s Office
            (ico.org.uk, 0303 123 1113).
          </p>
        </section>

        <section>
          <h2>7. Cookies</h2>
          <p>
            The Service uses local storage to maintain authentication tokens. We do not use tracking cookies
            or third-party analytics.
          </p>
        </section>

        <section>
          <h2>8. Changes to This Policy</h2>
          <p>
            We may update this Privacy Policy from time to time. Changes will be reflected by the "Last updated"
            date at the top of this page.
          </p>
        </section>
      </div>
    </div>
  );
}
