import Link from 'next/link';

export function SiteHeader({ count, glyphPage = false, legalLabel, onSection }) {
  return (
    <nav className="site-nav">
      <Link className="brand brand-header" href="/" aria-label="Font Showroom home" onClick={onSection?.('.site-nav')}>
        <img src="/font-showroom-logo.svg" alt="Font Showroom" />
      </Link>
      <div className="nav-right">
        <Link href="/">Home</Link>
        <Link href="/collection">Collection</Link>
        <Link href="/playground">Playground</Link>
      </div>
    </nav>
  );
}

export function SiteFooter({ onSection }) {
  return (
    <footer>
      <Link className="brand brand-footer" href="/" aria-label="Font Showroom home" onClick={onSection?.('.site-nav')}>
        <img className="footer-mark" src="/font-showroom-logo.svg" alt="Font Showroom" />
        <img className="footer-wordmark" src="/font-showroom-logo.svg" alt="" aria-hidden="true" />
      </Link>
      <p>A small corner of the internet<br />for type that has something to say.<br /><span>Photography via Unsplash</span></p>
      <nav className="footer-legal" aria-label="Legal">
        <Link href="/privacy-policy">Privacy Policy</Link>
        <Link href="/terms-of-use">Terms of Use</Link>
        <Link href="/admin/login">Admin</Link>
      </nav>
    </footer>
  );
}
