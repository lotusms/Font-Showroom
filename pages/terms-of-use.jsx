import LegalPage from '../components/LegalPage';

const sections = [
  {
    id: 'introduction',
    title: 'Introduction to Our Terms of Use',
    content: <p>By browsing or using Font Showroom, you agree to these Terms of Use. In these terms, “Font Showroom,” “we,” and “us” refer to this website and its operator. “You” refers to the visitor or user of the website.</p>,
  },
  {
    id: 'purpose',
    title: 'Purpose of the Website',
    content: <p>Font Showroom is provided to view type specimens, enter preview text, inspect glyph maps, compare font styles, and access font files made available through the interface. A browser preview is not proof of final rendering in every application, operating system, print workflow, or export format.</p>,
  },
  {
    id: 'font-licenses',
    title: 'Font Ownership and Licenses',
    content: <>
      <p>Font files remain subject to the copyright, trademark, and license terms of their respective designers, foundries, or licensors. Font Showroom does not claim ownership of third-party fonts and does not transfer rights merely by displaying, previewing, or providing a download link.</p>
      <p>You are responsible for obtaining and verifying the license required for your intended use, including personal, commercial, print, web, application, broadcast, embedding, modification, redistribution, or server use. A font available for download here is not necessarily free for every use. Do not redistribute or modify font files when their license prohibits doing so.</p>
    </>,
  },
  {
    id: 'site-material',
    title: 'Website Material',
    content: <p>Unless stated otherwise, the site design, source presentation, organization, specimen layout, and original text are protected by applicable intellectual property laws. You may browse and use the site for legitimate evaluation, but may not republish the site, sell or sublicense its original material, or misrepresent its branding.</p>,
  },
  {
    id: 'acceptable-use',
    title: 'Acceptable Use',
    content: <>
      <p>You must not use Font Showroom unlawfully, attempt to damage or impair it, introduce malicious code, interfere with access, or use automated extraction in a way that creates unreasonable load or bypasses technical limits. Do not use the site or its font files to infringe third-party rights.</p>
      <p>You may not use previewed or downloaded fonts in connection with unlawful, deceptive, defamatory, discriminatory, or otherwise harmful material. Text entered into previews is your responsibility.</p>
    </>,
  },
  {
    id: 'accuracy',
    title: 'No Warranties',
    content: <p>Font Showroom is provided “as is” and “as available.” We do not guarantee uninterrupted availability, completeness, font metadata accuracy, glyph coverage, language support, output suitability, or the correctness of classifications or license descriptions. Test every font in your intended software and confirm its license before production use.</p>,
  },
  {
    id: 'liability',
    title: 'Limitation of Liability',
    content: <p>To the maximum extent permitted by law, Font Showroom will not be liable for direct or indirect loss arising from use of the website, font files, previews, downloads, unavailable assets, inaccurate metadata, or third-party links. This includes business interruption, lost revenue, lost data, project delays, rework, or infringement claims resulting from your use of a font without a valid license.</p>,
  },
  {
    id: 'exceptions',
    title: 'Exceptions and Applicable Law',
    content: <p>Nothing in these terms excludes liability that cannot lawfully be excluded, including liability for fraud or for death or personal injury caused by negligence. These terms are governed by applicable local state and federal law, subject to any mandatory rights in your jurisdiction.</p>,
  },
  {
    id: 'changes',
    title: 'Changes to These Terms',
    content: <p>We may revise these terms as the website or applicable requirements change. Updates apply when published on this page. Please check the modification date periodically.</p>,
  },
  {
    id: 'severability',
    title: 'Severability and Entire Agreement',
    content: <p>If any provision is unenforceable, the remaining provisions continue in effect. These terms, together with the Privacy Policy, form the agreement between you and Font Showroom concerning website use and replace prior website terms.</p>,
  },
  {
    id: 'contact',
    title: 'Contacting Us',
    content: <p>Questions about these terms may be sent to <a href="mailto:info@lotusmarketingsolutions.com">info@lotusmarketingsolutions.com</a>.</p>,
  },
];

export default function TermsOfUse() {
  return <LegalPage title="Terms of Use" sections={sections} />;
}
