import { FiArrowLeft } from 'react-icons/fi';

export function SiteHeader({ count, glyphPage = false, legalLabel, onSection }) {
  return (
    <nav className="site-nav">
      <a className="brand brand-header" href="/" aria-label="Font Showroom home" onClick={onSection?.('.site-nav')}>
        <img src="/font-showroom-logo.svg" alt="Font Showroom" />
      </a>
      <div className="nav-right">
        {glyphPage ? (
          <>
            <a className="glyph-nav-back" href="/" aria-label="Back to collection"><FiArrowLeft /></a>
            <span className="font-count">Glyph map</span>
          </>
        ) : (
          <>
            {legalLabel && <a href="/">Home</a>}
            {legalLabel ? (
              <>
                <a href="/#collection">Collection</a>
                <a href="/#playground">Playground</a>
              </>
            ) : (
              <>
                <a href="/">Home</a>
                <a href="/collection">Collection</a>
                <a href="/playground">Playground</a>
                {count && <span className="font-count">{count} fonts</span>}
              </>
            )}
          </>
        )}
      </div>
    </nav>
  );
}

export function SiteFooter({ onSection }) {
  return (
    <footer>
      <a className="brand brand-footer" href="/" aria-label="Font Showroom home" onClick={onSection?.('.site-nav')}>
        <img className="footer-mark" src="/font-showroom-logo.svg" alt="Font Showroom" />
        <img className="footer-wordmark" src="/font-showroom-logo.svg" alt="" aria-hidden="true" />
      </a>
      <p>A small corner of the internet<br />for type that has something to say.<br /><span>Photography via Unsplash</span></p>
      <nav className="footer-legal" aria-label="Legal">
        <a href="/privacy-policy">Privacy Policy</a>
        <a href="/terms-of-use">Terms of Use</a>
        <a href="/admin/login">Admin</a>
      </nav>
    </footer>
  );
}
