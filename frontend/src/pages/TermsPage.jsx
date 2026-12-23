import { useNavigate } from 'react-router-dom';
import { useTranslation } from '../i18n';
import { termsDate } from '../services/terms';
import { COMPANY } from '../config/company';

// `onClose`: opened as an in-app overlay (Register / Login links) instead of a route
export default function TermsPage({ onClose }) {
  const navigate = useNavigate();
  const { t, language } = useTranslation();
  return (
    <div className="page" style={{ display: 'flex', justifyContent: 'center', padding: 'var(--space-md)' }}>
      <div className="card legal-page">
        <button onClick={onClose || (() => navigate(-1))} style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 'var(--space-xs)', color: 'var(--color-primary)', fontWeight: 600, fontSize: 'var(--font-size-sm)', padding: 0, marginBottom: 'var(--space-md)' }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 12H5"/><path d="M12 19l-7-7 7-7"/></svg>
          {t('common.back')}
        </button>
        <h1 className="page-title">Terms of Use</h1>
        <p className="legal-updated legal-summary">{t('terms.summary', termsDate(language))}</p>

        <section>
          <h2>1. Acceptance of Terms</h2>
          <p>
            By accessing or using Calorize ("the Service"), you agree to be bound by these Terms of Use.
            If you do not agree, do not use the Service.
          </p>
        </section>

        <section>
          <h2>2. Description of Service</h2>
          <p>
            Calorize is a nutrition tracking application that allows users to log meals manually or via
            AI-powered photo recognition, view calorie and macronutrient summaries, and receive personalized
            nutrition suggestions. The Service is provided for informational purposes only and does not constitute
            medical or dietary advice.
          </p>
        </section>

        <section>
          <h2>3. User Accounts</h2>
          <p>
            You are responsible for maintaining the confidentiality of your account credentials. You agree to
            provide accurate information during registration and to update it as needed. You may delete your
            account at any time from the Profile page, which permanently removes all associated data.
          </p>
        </section>

        <section>
          <h2>4. Acceptable Use</h2>
          <p>You agree not to:</p>
          <ul>
            <li>Use the Service for any unlawful purpose</li>
            <li>Attempt to gain unauthorized access to the Service or its systems</li>
            <li>Upload malicious content or interfere with the Service's operation</li>
            <li>Resell or redistribute the Service without permission</li>
            <li>Post content that is objectionable, offensive, sexually explicit, hateful, violent, or that harasses, bullies, or threatens others</li>
            <li>Post spam or impersonate another person</li>
          </ul>
        </section>

        <section>
          <h2>5. User-Generated Content and Zero Tolerance Policy</h2>
          <p>
            Calorize lets users share meals, comments, profiles, and messages. <strong>There is no tolerance for
            objectionable content or abusive users.</strong> By using the Service you agree not to post or send any
            such content.
          </p>
          <ul>
            <li>You can report any meal, comment, user, or conversation using the <strong>Report</strong> (flag) action. Reporting a conversation also blocks the sender.</li>
            <li>You can block any user from their profile. Blocked users cannot view your profile or contact you.</li>
            <li><strong>We review every report and act on it within 24 hours</strong> by removing the offending content and, where appropriate, suspending or permanently removing the user who posted it.</li>
            <li>Content that receives multiple reports is hidden automatically until it has been reviewed.</li>
          </ul>
        </section>

        <section>
          <h2>6. AI-Powered Features</h2>
          <p>
            The Service uses artificial intelligence to estimate nutritional content from food photos. These
            estimates are approximate and may not be accurate. You should not rely solely on AI estimates for
            medical dietary needs. Always consult a healthcare professional for dietary guidance.
          </p>
        </section>

        <section>
          <h2>7. Calorize Pro Subscriptions</h2>
          <p>
            Calorize is free to use. Calorize Pro is an optional auto-renewing subscription, sold through the
            App Store or Google Play, that raises the daily limits on AI features (photo scans and nutrition
            analyses) and adds voice logging. The current plans, prices and any free trial are shown in the app
            before you buy.
          </p>
          <ul>
            <li>Payment is charged to your App Store or Google Play account when you confirm the purchase or, if you start a free trial, when the trial ends.</li>
            <li>The subscription renews automatically for the same period and price unless you cancel at least 24 hours before the end of the current period. Your account is charged for the renewal within 24 hours before the end of the current period.</li>
            <li>You can manage or cancel the subscription at any time in your App Store or Google Play account settings. Cancelling stops future renewals; Pro stays active until the end of the period you have paid for.</li>
            <li>If you cancel during a free trial, you are not charged. Any unused part of a free trial ends when you buy a subscription.</li>
            <li>Refunds are handled by Apple or Google under their own policies.</li>
            <li>Daily AI limits keep the service affordable for everyone and may change; we will tell you in the app before a change reduces what your plan includes.</li>
          </ul>
          <p>
            If you downloaded Calorize from the App Store, Apple's Standard EULA
            (<a href="https://www.apple.com/legal/internet-services/itunes/dev/stdeula/" target="_blank" rel="noopener noreferrer">https://www.apple.com/legal/internet-services/itunes/dev/stdeula/</a>)
            also applies.
          </p>
        </section>

        <section>
          <h2>8. Limitation of Liability</h2>
          <p>
            The Service is provided "as is" without warranties of any kind. We are not liable for any damages
            arising from your use of the Service, including but not limited to health outcomes based on nutritional
            information provided.
          </p>
        </section>

        <section>
          <h2>9. Changes to Terms</h2>
          <p>
            We may update these Terms at any time. Continued use of the Service after changes constitutes
            acceptance of the updated Terms.
          </p>
        </section>

        <section>
          <h2>10. Termination</h2>
          <p>
            We reserve the right to suspend or terminate accounts that violate these Terms. You may stop using
            the Service and delete your account at any time.
          </p>
        </section>

        <section>
          <h2>11. Who We Are</h2>
          <p>
            Calorize is provided by {COMPANY.name}, registered in England and Wales, company number {COMPANY.number},
            registered office {COMPANY.address}. Contact: <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a>
          </p>
        </section>
      </div>
    </div>
  );
}
