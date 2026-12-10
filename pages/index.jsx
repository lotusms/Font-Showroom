import fs from 'fs';
import path from 'path';
import Head from 'next/head';
import { useEffect, useMemo, useRef, useState } from 'react';
import { SiteFooter, SiteHeader } from '../components/SiteLayout';

const PAGE_SIZE = 10;
const DAILY_THEMES = [
  { name: 'Final whistle', category: 'Sports', kicker: 'Made for the big moment', copy: 'Bring the noise.', className: 'daily-sports' },
  { name: 'After dark', category: 'Music', kicker: 'Turn the volume up', copy: 'Find your frequency.', className: 'daily-music' },
  { name: 'Now screening', category: 'Cinema', kicker: 'A story in every letter', copy: 'This is your opening scene.', className: 'daily-cinema' },
  { name: 'Far from here', category: 'Places', kicker: 'A new point of view', copy: 'Take the long way home.', className: 'daily-travel' },
  { name: 'Together', category: 'Weddings', kicker: 'For the moments that stay', copy: 'A beautiful beginning.', className: 'daily-wedding' },
  { name: 'In good company', category: 'People', kicker: 'Ideas look better together', copy: 'Meet your new voice.', className: 'daily-people' },
  { name: 'Last light', category: 'Nightlife', kicker: 'Stay out a little longer', copy: 'Make tonight memorable.', className: 'daily-nightlife' },
];
const CLASSIFICATIONS = [
  { label: 'Serif', icon: 'Aa', className: 'serif' },
  { label: 'Sans serif', icon: 'Aa', className: 'sans' },
  { label: 'Slab serif', icon: 'M', className: 'slab' },
  { label: 'Script', icon: 'Ag', className: 'script' },
  { label: 'Handwritten', icon: 'Aa', className: 'handwritten' },
  { label: 'Display', icon: 'A!', className: 'display' },
  { label: 'Monospace', icon: 'Mo', className: 'mono' },
];
const WEIGHTS = [
  { label: 'Thin', icon: 'A', className: 'weight-thin' },
  { label: 'Regular', icon: 'A', className: 'weight-regular' },
  { label: 'Thick', icon: 'A', className: 'weight-thick' },
];
const imageFor = (index) => `/font-images/font-showcase-${String(index + 1).padStart(4, '0')}.jpg`;

function classifyFont(name) {
  const value = name.toLowerCase();
  const overrides = {
    'amazing paradise': 'Display',
  };
  if (overrides[value]) return overrides[value];
  if (/mono|code|courier|digital|typewriter|console/.test(value)) return 'Monospace';
  if (/script|callig|signature|brush|aisha|allison|allura|bickham|carattere|dancing|cursive|pen|swash/.test(value)) return 'Script';
  if (/hand|blossom|chalk|crayon|comic|marker|sketch|people|bunch|casual|doodle|lettering/.test(value)) return 'Handwritten';
  if (/slab|cooper|rockwell|breymont|britannic/.test(value)) return 'Slab serif';
  if (/serif|abhaya|alegreya|bodoni|cardo|cinzel|cormorant|garamond|century|eras|dustismo|baskerville|times|georgia|palatino|clearface/.test(value)) return 'Serif';
  if (/sans|arial|archivo|avenir|barlow|caviar|comfortaa|clemente|aller|open sans|helvetica|noto|roboto|gothic|univers|frutiger|montserrat|lato|inter|ubuntu/.test(value)) return 'Sans serif';
  return 'Display';
}

function weightsFor(font) {
  const styles = (font.variants || []).map((variant) => variant.style.toLowerCase());
  const weights = new Set();
  for (const style of styles) {
    if (/hairline|thin|extra light|ultra light|light/.test(style)) weights.add('Thin');
    if (/bold|black|heavy|extra bold|ultra bold|semi bold/.test(style)) weights.add('Thick');
    if (/regular|roman|book|medium|normal/.test(style) || !/hairline|thin|light|bold|black|heavy/.test(style)) weights.add('Regular');
  }
  return [...weights];
}

function displayName(filename) {
  return filename
    .replace(/\.(ttf|otf)$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseFont(filename, index) {
  let words = displayName(filename).split(' ');
  if (words.at(-1) === '2') words = words.slice(0, -1);

  const styleNames = {
    extrabold: 'Extra Bold',
    ultrabold: 'Ultra Bold',
    semibold: 'Semi Bold',
    semilight: 'Semi Light',
    bolditalic: 'Bold Italic',
    blackitalic: 'Black Italic',
    lightitalic: 'Light Italic',
    hairlineitalic: 'Hairline Italic',
    demi: 'Demi Bold',
    bold: 'Bold',
    bd: 'Bold',
    black: 'Black',
    bk: 'Black',
    medium: 'Medium',
    light: 'Light',
    lt: 'Light',
    thin: 'Thin',
    hairline: 'Hairline',
    book: 'Book',
    regular: 'Regular',
    rg: 'Regular',
    roman: 'Roman',
    italic: 'Italic',
    ital: 'Italic',
    it: 'Italic',
    oblique: 'Oblique',
  };
  const styleTokens = [];
  const familyWords = [];

  for (let position = 0; position < words.length; position += 1) {
    const word = words[position];
    const key = word.toLowerCase();
    const combinedKey = `${key}${words[position + 1]?.toLowerCase() || ''}`;
    if (position > 0 && ['extrabold', 'ultrabold', 'semibold'].includes(combinedKey)) {
      styleTokens.push(styleNames[combinedKey]);
      position += 1;
    } else if (position > 0 && styleNames[key]) {
      styleTokens.push(styleNames[key]);
    } else if (['variablefont', 'variable'].includes(key) || key === 'wght') {
      if (key === 'variablefont' || key === 'variable') styleTokens.push('Variable');
    } else {
      familyWords.push(word);
    }
  }

  const name = familyWords.join(' ').trim() || displayName(filename);
  const style = [...new Set(styleTokens)].join(' ') || 'Regular';
  return {
    file: filename,
    index,
    name,
    style,
    extension: filename.split('.').pop(),
  };
}

function familyFor(font) {
  return `ShowroomFont${font.index}`;
}

function fontUrl(filename) {
  return `/fonts/${encodeURIComponent(filename)}`;
}

async function ensureFont(font) {
  const family = familyFor(font);
  const loaded = Array.from(document.fonts).some((face) => face.family === family);
  if (!loaded) {
    const format = font.extension.toLowerCase() === 'ttf' ? 'truetype' : 'opentype';
    const face = new FontFace(family, `url("${fontUrl(font.file)}") format("${format}")`);
    await face.load();
    document.fonts.add(face);
  }
  return family;
}

function FontSample({ font, onSelect, selected }) {
  const [loaded, setLoaded] = useState(false);
  const resetTimer = useRef(null);
  const previewRef = useRef(null);

  useEffect(() => {
    let active = true;
    setLoaded(false);
    ensureFont(font).then(() => {
      if (active) setLoaded(true);
    }).catch(() => {
      if (active) setLoaded(false);
    });
    return () => {
      active = false;
    };
  }, [font]);

  useEffect(() => {
    if (previewRef.current) previewRef.current.textContent = font.name;
    return () => window.clearTimeout(resetTimer.current);
  }, [font.name]);

  const resetPreview = () => {
    window.clearTimeout(resetTimer.current);
    if (previewRef.current) previewRef.current.textContent = font.name;
  };

  const schedulePreviewReset = () => {
    window.clearTimeout(resetTimer.current);
    resetTimer.current = window.setTimeout(resetPreview, 2 * 60 * 1000);
  };

  return (
    <article
      className={`font-card ${selected ? 'selected' : ''}`}
      onClick={() => onSelect(font)}
      aria-label={`Test ${font.name}`}
      style={{
        backgroundImage: `linear-gradient(135deg, hsl(${(font.index * 137.508) % 360} 28% 15%), hsl(${(font.index * 137.508 + 54) % 360} 38% 32%))`,
      }}
    >
      <img
        className="card-image"
        src={imageFor(font.imageIndex)}
        alt=""
        loading="eager"
        decoding="sync"
        onError={(event) => {
          event.currentTarget.hidden = true;
        }}
      />
      <a
        className="glyph-map-link"
        href={`/glyphs?font=${encodeURIComponent(font.file)}`}
        aria-label={`Open glyph map for ${font.name}`}
        title="View glyph map"
        onClick={(event) => event.stopPropagation()}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" />
          <rect x="3" y="14" width="7" height="7" /><rect x="14" y="14" width="7" height="7" />
        </svg>
      </a>
      <button
        className="preview-reset"
        type="button"
        aria-label={`Reset ${font.name} preview`}
        title="Reset preview text"
        onClick={(event) => {
          event.stopPropagation();
          resetPreview();
        }}
      >
        ↺
      </button>
      <div className="card-sample">
        <div
          ref={previewRef}
          className="card-sample-input"
          role="textbox"
          contentEditable
          suppressContentEditableWarning
          aria-multiline="true"
          aria-label={`Custom preview text for ${font.name}`}
          onInput={schedulePreviewReset}
          onClick={(event) => event.stopPropagation()}
          spellCheck={false}
          style={{ fontFamily: loaded ? `"${familyFor(font)}"` : 'serif' }}
        >
          {font.name}
        </div>
      </div>
      <div className="card-footer">
        <span>Font showcase / {String(font.index + 1).padStart(3, '0')}</span>
        <span>{font.extension.toUpperCase()} <span aria-hidden="true">↗</span></span>
      </div>
    </article>
  );
}

function Icon({ type }) {
  if (type === 'search') {
    return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m16 16 5 5" /></svg>;
  }
  if (type === 'arrow') {
    return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M14 6l6 6-6 6" /></svg>;
  }
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 7 8-4 8 4-8 4-8-4Zm0 5 8 4 8-4M4 17l8 4 8-4" /></svg>;
}

export function FontSite({ fonts, view = 'home' }) {
  const [query, setQuery] = useState('');
  const [classification, setClassification] = useState('');
  const [weight, setWeight] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(fonts[0]);
  const [selectedVariant, setSelectedVariant] = useState(0);
  const [loadedFamily, setLoadedFamily] = useState('serif');
  const [text, setText] = useState('Make every letter\nmean something.');
  const [fontSize, setFontSize] = useState(78);
  const [letterSpacing, setLetterSpacing] = useState(-2);
  const [lineHeight, setLineHeight] = useState(0.95);
  const [alignment, setAlignment] = useState('left');
  const [lightMode, setLightMode] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [styleMenuOpen, setStyleMenuOpen] = useState(false);
  const [dailyIndex, setDailyIndex] = useState(0);
  const [dailyFamily, setDailyFamily] = useState('serif');

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return fonts.filter((font) => (
      (!normalized || font.name.toLowerCase().includes(normalized))
      && (!classification || classifyFont(font.name) === classification)
      && (!weight || weightsFor(font).includes(weight))
    ));
  }, [fonts, query, classification, weight]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const activeVariant = selected.variants[selectedVariant] || selected.variants[0];
  const fontOfDay = fonts[dailyIndex % Math.min(fonts.length, 365)];
  const dailyVariant = fontOfDay.variants[0];
  const dailyTheme = DAILY_THEMES[dailyIndex % DAILY_THEMES.length];

  useEffect(() => {
    let active = true;
    ensureFont(activeVariant).then((family) => {
      if (active) setLoadedFamily(`"${family}"`);
    }).catch(() => {
      if (active) setLoadedFamily('serif');
    });
    return () => {
      active = false;
    };
  }, [activeVariant]);

  useEffect(() => {
    const today = new Date();
    const day = Math.floor(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) / 86400000);
    setDailyIndex(day % Math.min(fonts.length, 365));
  }, [fonts.length]);

  useEffect(() => {
    let active = true;
    ensureFont(dailyVariant).then((family) => {
      if (active) setDailyFamily(`"${family}"`);
    });
    return () => {
      active = false;
    };
  }, [dailyVariant]);

  useEffect(() => {
    setPage(1);
  }, [query, classification, weight]);

  useEffect(() => {
    if (view === 'playground') {
      const requested = new URLSearchParams(window.location.search).get('font');
      const matching = fonts.find((font) => font.name === requested);
      if (matching) setSelected(matching);
    }
    if (window.location.hash) {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    }
    window.history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);
  }, [fonts, view]);

  const scrollToSection = (selector) => (event) => {
    event.preventDefault();
    document.querySelector(selector)?.scrollIntoView({ behavior: 'smooth' });
  };

  const chooseFont = (font) => {
    if (view === 'collection') {
      window.location.href = `/playground?font=${encodeURIComponent(font.name)}`;
      return;
    }
    setSelected(font);
    setSelectedVariant(0);
    setStyleMenuOpen(false);
    document.querySelector('#playground')?.scrollIntoView({ behavior: 'smooth' });
  };

  const changePage = (nextPage) => {
    const safePage = Math.min(Math.max(nextPage, 1), pageCount);
    setPage(safePage);
    window.setTimeout(() => {
      document.querySelector('.collection-toolbar')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 0);
  };

  return (
    <>
      <Head>
        <title>Font Showroom — A living font collection</title>
        <meta name="description" content="Explore and test a curated collection of display and text fonts." />
        <link rel="icon" type="image/png" href="/avatar.png" />
      </Head>

      <main>
        <SiteHeader count={view === 'home' ? fonts.length.toLocaleString() : undefined} onSection={scrollToSection} />

        {view === 'home' && <header className="hero">
          <div className="hero-copy">
            <span className="eyebrow"><i /> A living font collection</span>
            <h1>Type with<br /><em>character.</em></h1>
            <p>A handpicked place for expressive typography. Explore the collection and see your words come to life.</p>
            <a className="primary-button" href="/collection">Explore the collection <Icon type="arrow" /></a>
          </div>
          <div className="hero-art" aria-hidden="true">
            <span className="art-letter art-a">A</span>
            <span className="art-script">&</span>
            <span className="art-letter art-g">g</span>
            <span className="art-caption">FORM / FEELING / FUNCTION</span>
          </div>
          <div className="hero-meta"><span>Independent type archive</span><span>Est. 2026</span><span>Scroll to discover ↓</span></div>
        </header>}

        {view === 'home' && <section className="home-intro section-shell">
          <div>
            <span className="eyebrow dark"><i /> Built to be explored</span>
            <h2>A showroom for type<br />with something to <em>say.</em></h2>
          </div>
          <div className="home-intro-copy">
            <p>Font Showroom is your space to discover a voice, inspect every character, and test real words before a typeface becomes part of the work.</p>
            <div className="home-intro-actions">
              <a href="/collection">Browse all {fonts.length.toLocaleString()} families <span>↗</span></a>
              <a href="/playground">Open the playground <span>↗</span></a>
            </div>
          </div>
        </section>}

        {view === 'home' && <section className={`daily-font ${dailyTheme.className}`} aria-labelledby="daily-font-title">
          <img src={imageFor(fontOfDay.imageIndex)} alt="" className="daily-font-image" />
          <div className="daily-font-shade" />
          <div className="daily-font-topline">
            <span>Font of the day</span>
            <span>{dailyTheme.category} / 365</span>
          </div>
          <div className="daily-font-copy">
            <span>{dailyTheme.kicker}</span>
            <h2 id="daily-font-title" style={{ fontFamily: dailyFamily }}>{dailyTheme.copy}</h2>
            <p>{fontOfDay.name} · {dailyVariant.style}</p>
          </div>
          <a href={`/playground?font=${encodeURIComponent(fontOfDay.name)}`} className="daily-font-cta">Test {fontOfDay.name} <span>↗</span></a>
        </section>}

        {view === 'collection' && <section className="collection section-shell" id="collection">
          <div className="section-heading">
            <div>
              <span className="eyebrow dark"><i /> The collection</span>
              <h2>Find your <em>type.</em></h2>
            </div>
            <p>From quiet workhorses to loud statement makers.<br />Find the right voice for whatever you are making.</p>
          </div>

          <div className="collection-toolbar">
            <label className="search-box">
              <Icon type="search" />
              <input
                type="search"
                placeholder="Search the collection..."
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            <div className="toolbar-summary">
              <p><strong>{filtered.length.toLocaleString()}</strong> matches</p>
              <div className="filter-palette" aria-label="Font filters">
                <fieldset className="filter-group">
                  <legend>Classification</legend>
                  <div>
                    {CLASSIFICATIONS.map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        className={`filter-tile ${classification === item.label ? 'active' : ''}`}
                        aria-label={`Filter by ${item.label}`}
                        aria-pressed={classification === item.label}
                        title={item.label}
                        onClick={() => setClassification((current) => current === item.label ? '' : item.label)}
                      >
                        <span className={`filter-glyph ${item.className}`}>{item.icon}</span>
                      </button>
                    ))}
                  </div>
                </fieldset>
                <fieldset className="filter-group">
                  <legend>Weight</legend>
                  <div>
                    {WEIGHTS.map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        className={`filter-tile ${weight === item.label ? 'active' : ''}`}
                        aria-label={`Filter fonts with ${item.label} weight`}
                        aria-pressed={weight === item.label}
                        title={item.label}
                        onClick={() => setWeight((current) => current === item.label ? '' : item.label)}
                      >
                        <span className={`filter-glyph ${item.className}`}>{item.icon}</span>
                      </button>
                    ))}
                  </div>
                </fieldset>
              </div>
              {(classification || weight) && (
                <button
                  className="clear-filters"
                  type="button"
                  onClick={() => { setClassification(''); setWeight(''); }}
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          <div className="font-grid">
            {visible.map((font) => (
              <FontSample
                font={font}
                key={font.name}
                onSelect={chooseFont}
                selected={selected.name === font.name}
              />
            ))}
          </div>

          {!filtered.length && (
            <div className="no-results">
              <span>Aa</span>
              <h3>No typefaces found</h3>
              <p>Try another name or clear your filters.</p>
              <button type="button" onClick={() => { setQuery(''); setClassification(''); setWeight(''); }}>Clear filters</button>
            </div>
          )}

          {!!filtered.length && (
            <div className="pagination">
              <button type="button" disabled={page === 1} onClick={() => changePage(page - 1)}>← Previous</button>
              <span>Page <strong>{page}</strong> of {pageCount}</span>
              <button type="button" disabled={page === pageCount} onClick={() => changePage(page + 1)}>Next →</button>
            </div>
          )}
        </section>}

        {view === 'playground' && <section className="playground section-shell" id="playground">
          <div className="section-heading playground-heading">
            <div>
              <span className="eyebrow dark"><i /> Type playground</span>
              <h2>Put words<br /><em>to the test.</em></h2>
            </div>
            <p>Type anything. Adjust the details.<br />Watch the personality change.</p>
          </div>

          <div className={`tester ${lightMode ? 'light-tester' : ''}`}>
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
                      {fonts.filter((font) => font.name.toLowerCase().includes(query.toLowerCase())).slice(0, 80).map((font) => (
                        <button
                          key={font.name}
                          type="button"
                          onClick={() => { setSelected(font); setSelectedVariant(0); setMenuOpen(false); setStyleMenuOpen(false); }}
                        >
                          <span style={{ fontFamily: 'inherit' }}>{font.name}</span>
                          <small>{font.variants.length} {font.variants.length === 1 ? 'style' : 'styles'}</small>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              <div className="variant-picker">
                <span>Style</span>
                <button
                  className="variant-trigger"
                  type="button"
                  aria-haspopup="listbox"
                  aria-expanded={styleMenuOpen}
                  onClick={() => { setMenuOpen(false); setStyleMenuOpen((open) => !open); }}
                >
                  <span>{activeVariant.style}</span>
                  <span className={`variant-chevron ${styleMenuOpen ? 'open' : ''}`}>⌄</span>
                </button>
                {styleMenuOpen && (
                  <div className="variant-menu" role="listbox" aria-label="Font styles">
                    {selected.variants.map((variant, index) => (
                      <button
                        key={`${variant.file}-${index}`}
                        type="button"
                        role="option"
                        aria-selected={index === selectedVariant}
                        className={index === selectedVariant ? 'active' : ''}
                        onClick={() => { setSelectedVariant(index); setStyleMenuOpen(false); }}
                      >
                        <span className="variant-sample">Aa</span>
                        <span className="variant-name">{variant.style}</span>
                        <span className="variant-check">{index === selectedVariant ? '✓' : ''}</span>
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
                fontSize: `clamp(36px, ${fontSize / 10}vw, ${fontSize}px)`,
                letterSpacing: `${letterSpacing}px`,
                lineHeight,
                textAlign: alignment,
                backgroundImage: `linear-gradient(rgba(16,16,15,.68), rgba(16,16,15,.68)), url("${imageFor(selected.imageIndex)}")`,
              }}
            />
            <div className="tester-controls">
              <label className="range-control">
                <span>Size <b>{fontSize}px</b></span>
                <input type="range" min="32" max="130" value={fontSize} onChange={(event) => setFontSize(Number(event.target.value))} />
              </label>
              <label className="range-control">
                <span>Tracking <b>{letterSpacing}px</b></span>
                <input type="range" min="-5" max="12" value={letterSpacing} onChange={(event) => setLetterSpacing(Number(event.target.value))} />
              </label>
              <label className="range-control">
                <span>Leading <b>{lineHeight.toFixed(2)}</b></span>
                <input type="range" min="70" max="150" value={lineHeight * 100} onChange={(event) => setLineHeight(Number(event.target.value) / 100)} />
              </label>
              <div className="alignment">
                <span>Align</span>
                <div>
                  {['left', 'center', 'right'].map((align) => (
                    <button key={align} type="button" className={alignment === align ? 'active' : ''} onClick={() => setAlignment(align)} aria-label={`Align ${align}`}>
                      <span className={`align-icon ${align}`}><i /><i /><i /></span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="details-row">
            <div><span>Currently testing</span><strong>{selected.name} · {activeVariant.style}</strong></div>
            <div><span>Format</span><strong>{activeVariant.extension.toUpperCase()}</strong></div>
            <a href={fontUrl(activeVariant.file)} download className="download-link">Download font <span>↓</span></a>
          </div>
        </section>}

        <SiteFooter onSection={scrollToSection} />
      </main>
    </>
  );
}

export default function Home(props) {
  return <FontSite {...props} view="home" />;
}

export async function getStaticProps() {
  const directory = path.join(process.cwd(), 'public', 'fonts');
  const files = fs.readdirSync(directory)
    .filter((file) => /\.(ttf|otf)$/i.test(file))
    .sort((a, b) => displayName(a).localeCompare(displayName(b)));
  const families = new Map();
  files.map((file, index) => parseFont(file, index)).forEach((font) => {
    const key = font.name.toLowerCase();
    if (!families.has(key)) families.set(key, { ...font, variants: [] });
    const family = families.get(key);
    if (!family.variants.some((variant) => variant.style === font.style)) family.variants.push(font);
  });
  const styleRank = (style) => {
    const value = style.toLowerCase();
    if (/hairline/.test(value)) return 100;
    if (/ultra thin|extra thin/.test(value)) return 200;
    if (/\bthin\b/.test(value)) return 300;
    if (/extra light|ultra light/.test(value)) return 350;
    if (/\blight\b/.test(value)) return 400;
    if (/book/.test(value)) return 450;
    if (/regular|roman|normal/.test(value)) return 500;
    if (/\bmedium\b/.test(value)) return 550;
    if (/semi bold|demi/.test(value)) return 600;
    if (/\bbold\b/.test(value)) return 700;
    if (/extra bold|ultra bold/.test(value)) return 800;
    if (/\bblack\b/.test(value)) return 900;
    if (/heavy/.test(value)) return 950;
    return 520 + (/\bitalic\b|oblique/.test(value) ? 1 : 0);
  };
  const fonts = [...families.values()].map((family, familyIndex) => {
    family.variants.sort((a, b) => styleRank(a.style) - styleRank(b.style) || a.style.localeCompare(b.style));
    const representative = family.variants[0];
    return {
      ...family,
      file: representative.file,
      index: representative.index,
      imageIndex: 299 + familyIndex,
      extension: representative.extension,
      classification: classifyFont(family.name),
    };
  });
  return { props: { fonts } };
}
