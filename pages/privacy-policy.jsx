import LegalPage from '../components/LegalPage';

const sections = [
  {
    id: 'introduction',
    title: 'Introduction to Our Privacy Policy',
    content: <>
      <p>Font Showroom is committed to protecting your privacy. This policy explains what information may be processed when you browse the collection, preview text, view glyph maps, or download font files. By using Font Showroom, you agree to the practices described here.</p>
    </>,
  },
  {
    id: 'information',
    title: 'What Information We Collect',
    content: <>
      <p>Font Showroom does not require an account and does not ask for your name, email address, or other profile information to use the collection.</p>
      <p>Text entered into a specimen or tester is processed in your browser to render a preview. It is not submitted to a Font Showroom database. Standard hosting infrastructure may process technical request information—such as IP address, browser type, requested pages, date and time, and error logs—to deliver and protect the service.</p>
    </>,
  },
  {
    id: 'use',
    title: 'How We Use Information',
    content: <>
      <p>Technical information may be used to operate the site, diagnose errors, prevent abuse, maintain security, and understand aggregate performance. We do not sell, rent, exchange, or trade personally identifiable information.</p>
    </>,
  },
  {
    id: 'cookies',
    title: 'Cookies and Local Browser Storage',
    content: <>
      <p>Font Showroom does not use advertising cookies. The site may use browser memory or standard temporary state to preserve interface controls during a visit. Hosting, analytics, or security services added in the future may use cookies as needed; any material change will be described in an updated policy.</p>
    </>,
  },
  {
    id: 'fonts',
    title: 'Font Files, Previews, and Downloads',
    content: <>
      <p>When you preview or download a font, your browser requests the corresponding locally hosted font file. Preview text remains in the page session and automatically returns to the font name where the interface indicates that behavior. A download request exposes only the normal network information needed to deliver that file.</p>
      <p>Font files, character maps, and specimen artwork are made available for evaluation. Their individual copyright and licensing terms remain with their respective owners and must be reviewed before use in a project.</p>
    </>,
  },
  {
    id: 'disclosure',
    title: 'Disclosure and Outside Parties',
    content: <>
      <p>We do not transfer personal information to outside parties except to service providers operating or securing the website, when required by law, to protect rights and safety, or with your consent. Providers must only use information as needed to perform their services.</p>
      <p>Third-party websites linked from Font Showroom maintain their own privacy policies. Font Showroom is not responsible for their content or practices.</p>
    </>,
  },
  {
    id: 'children',
    title: 'Children’s Privacy',
    content: <p>Font Showroom is intended for general audiences and does not knowingly collect personal information from children under 13. If you believe a child submitted personal information, contact us so it can be reviewed and removed where applicable.</p>,
  },
  {
    id: 'rights',
    title: 'Your Choices and Rights',
    content: <p>Depending on your location, you may have rights to request access, correction, deletion, restriction, or a copy of personal information maintained about you. Because Font Showroom generally does not maintain user profiles or preview text on a server, there may be no such records to provide. Contact us with a sufficiently specific request.</p>,
  },
  {
    id: 'changes',
    title: 'Changes to This Policy',
    content: <p>We may update this policy as features, hosting, or legal requirements change. The latest version and modification date will be shown on this page. Continued use after an update constitutes acceptance of the revised policy.</p>,
  },
  {
    id: 'contact',
    title: 'Contacting Us',
    content: <p>Questions about this policy may be sent to <a href="mailto:info@lotusmarketingsolutions.com">info@lotusmarketingsolutions.com</a>.</p>,
  },
];

export default function PrivacyPolicy() {
  return <LegalPage title="Privacy Policy" sections={sections} />;
}
