import Head from 'next/head';
import { SiteFooter, SiteHeader } from './SiteLayout';

export default function LegalPage({ title, sections }) {
  return (
    <>
      <Head>
        <title>{title} — Font Showroom</title>
        <meta name="description" content={`${title} for Font Showroom, a local font preview and specimen collection.`} />
        <link rel="icon" type="image/png" href="/avatar.png" />
      </Head>
      <SiteHeader legalLabel="Legal" />
      <main className="legal-page">
        <header className="legal-header">
          <span className="eyebrow dark"><i /> Legal &amp; policies</span>
          <h1>{title}</h1>
          <p>Last modified December 10, 2026</p>
        </header>
        <div className="legal-content">
          <nav className="legal-index" aria-label="On this page">
            <span>On this page</span>
            {sections.map((section) => (
              <a key={section.id} href={`#${section.id}`}>{section.title}</a>
            ))}
          </nav>
          <article>
            {sections.map((section) => (
              <section id={section.id} key={section.id}>
                <h2>{section.title}</h2>
                {section.content}
              </section>
            ))}
          </article>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
