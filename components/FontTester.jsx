import { useEffect, useState } from 'react';
import { catalogAssetUrl } from '../lib/catalog-url';

function imageFor(font) {
  return font.imageUrl || (font.imagePath ? catalogAssetUrl(font.imagePath) : '');
}

function fontUrl(font) {
  return font.storagePath ? catalogAssetUrl(font.storagePath) : `/fonts/${encodeURIComponent(font.file)}`;
}

async function loadFace(variant) {
  const familyName = `SharedTester${variant.id.replace(/\W/g, '')}`;
  if (!Array.from(document.fonts).some((face) => face.family === familyName)) {
    const face = new FontFace(
      familyName,
      `url("${fontUrl(variant)}") format("${variant.extension.toLowerCase() === 'otf' ? 'opentype' : 'truetype'}")`,
    );
    document.fonts.add(await face.load());
  }
  return `"${familyName}"`;
}

export default function FontTester({ fonts, initialFontId, compact = false, className = '' }) {
  const [selected, setSelected] = useState(fonts.find((font) => font.id === initialFontId) || fonts[0]);
  const [selectedVariant, setSelectedVariant] = useState(0);
  const [loadedFamily, setLoadedFamily] = useState('serif');
  const [text, setText] = useState('Make every letter earn its place.');
  const [fontSize, setFontSize] = useState(compact ? 52 : 78);
  const [letterSpacing, setLetterSpacing] = useState(-2);
  const [lineHeight, setLineHeight] = useState(0.95);
  const [alignment, setAlignment] = useState('left');
  const [lightMode, setLightMode] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [styleMenuOpen, setStyleMenuOpen] = useState(false);
  const [query, setQuery] = useState('');
  const activeVariant = selected.variants[selectedVariant] || selected.variants[0];

  useEffect(() => {
    let active = true;
    loadFace(activeVariant).then((family) => {
      if (active) setLoadedFamily(family);
    }).catch(() => {
      if (active) setLoadedFamily('serif');
    });
    return () => {
      active = false;
    };
  }, [activeVariant]);

  useEffect(() => {
    if (!initialFontId) return;
    const matching = fonts.find((font) => font.id === initialFontId);
    if (matching) {
      setSelected(matching);
      setSelectedVariant(0);
    }
  }, [fonts, initialFontId]);

  return (
    <>
      <div className={`tester ${lightMode ? 'light-tester' : ''} ${compact ? 'tester-compact' : ''} ${className}`}>
        <div className="tester-topbar">
          <div className="font-picker">
            <button className="picker-button" type="button" onClick={() => { setStyleMenuOpen(false); setMenuOpen((open) => !open); }}>
              <span><small>Typeface</small>{selected.name}</span>
              <span>⌄</span>
            </button>
            {menuOpen && (
              <div className="font-menu">
                <input autoFocus type="search" placeholder="Find a typeface..." value={query} onChange={(event) => setQuery(event.target.value)} />
                <div className="font-options">
                  {fonts.filter((font) => font.name.toLowerCase().includes(query.toLowerCase())).map((font) => (
                    <button key={font.id} type="button" onClick={() => { setSelected(font); setSelectedVariant(0); setMenuOpen(false); }}>
                      <span>{font.name}</span>
                      <small>{font.variants.length} {font.variants.length === 1 ? 'style' : 'styles'}</small>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
          <div className="variant-picker">
            <span>Style</span>
            <button className="variant-trigger" type="button" aria-haspopup="listbox" aria-expanded={styleMenuOpen} onClick={() => { setMenuOpen(false); setStyleMenuOpen((open) => !open); }}>
              <span>{activeVariant.style}</span>
              <span className={`variant-chevron ${styleMenuOpen ? 'open' : ''}`}>⌄</span>
            </button>
            {styleMenuOpen && (
              <div className="variant-menu" role="listbox" aria-label="Font styles">
                {selected.variants.map((variant, index) => (
                  <button key={`${variant.file}-${index}`} type="button" role="option" aria-selected={index === selectedVariant} className={index === selectedVariant ? 'active' : ''} onClick={() => { setSelectedVariant(index); setStyleMenuOpen(false); }}>
                    <span className="variant-sample">Aa</span><span className="variant-name">{variant.style}</span><span className="variant-check">{index === selectedVariant ? '✓' : ''}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <button className="contrast-button" type="button" onClick={() => setLightMode((current) => !current)} aria-label="Toggle preview contrast">
            <span className={lightMode ? 'dark-dot' : ''} /> / <span className={!lightMode ? 'light-dot' : ''} />
          </button>
        </div>

        <textarea
          className="test-canvas"
          aria-label="Text to preview"
          value={text}
          spellCheck="false"
          onChange={(event) => setText(event.target.value)}
          style={{
            fontFamily: loadedFamily,
            fontSize: compact ? `${fontSize}px` : `clamp(36px, ${fontSize / 10}vw, ${fontSize}px)`,
            letterSpacing: `${letterSpacing}px`,
            lineHeight,
            textAlign: alignment,
            backgroundImage: `linear-gradient(rgba(16,16,15,.68), rgba(16,16,15,.68)), url("${imageFor(selected)}")`,
          }}
        />
        <div className="tester-controls">
          <label className="range-control"><span>Size <b>{fontSize}px</b></span><input type="range" min={compact ? 28 : 32} max={compact ? 82 : 130} value={fontSize} onChange={(event) => setFontSize(Number(event.target.value))} /></label>
          <label className="range-control"><span>Tracking <b>{letterSpacing}px</b></span><input type="range" min="-5" max="12" value={letterSpacing} onChange={(event) => setLetterSpacing(Number(event.target.value))} /></label>
          <label className="range-control"><span>Leading <b>{lineHeight.toFixed(2)}</b></span><input type="range" min="70" max="150" value={lineHeight * 100} onChange={(event) => setLineHeight(Number(event.target.value) / 100)} /></label>
          <div className="alignment">
            <span>Align</span>
            <div>{['left', 'center', 'right'].map((align) => (
              <button key={align} type="button" className={alignment === align ? 'active' : ''} onClick={() => setAlignment(align)} aria-label={`Align ${align}`}>
                <span className={`align-icon ${align}`}><i /><i /><i /></span>
              </button>
            ))}</div>
          </div>
        </div>
      </div>
      {!compact && (
        <div className="details-row">
          <div><span>Currently testing</span><strong>{selected.name} · {activeVariant.style}</strong></div>
          <div><span>Format</span><strong>{activeVariant.extension.toUpperCase()}</strong></div>
          <a href={fontUrl(activeVariant)} download={activeVariant.file} className="download-link">Download font <span>↓</span></a>
        </div>
      )}
    </>
  );
}
