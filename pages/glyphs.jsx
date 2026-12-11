import Head from 'next/head';
import { useEffect, useMemo, useState } from 'react';
import { FiArrowLeft } from 'react-icons/fi';
import { SiteFooter, SiteHeader } from '../components/SiteLayout';
import { catalogAssetUrl } from '../lib/catalog-url';

const GLYPH_GROUPS = [
  {
    label: 'Uppercase',
    characters: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  },
  {
    label: 'Lowercase',
    characters: 'abcdefghijklmnopqrstuvwxyz',
  },
  {
    label: 'Uppercase extended',
    characters: 'ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖØÙÚÛÜÝÞŸ',
  },
  {
    label: 'Lowercase extended',
    characters: 'àáâãäåæçèéêëìíîïðñòóôõöøùúûüýþÿ',
  },
  {
    label: 'Symbols',
    characters: '@&©®™§¶†‡¢£¥€!?¡¿()[]{}#%*+-=÷×≈<>|\\/~^_°',
  },
  {
    label: 'Numbers',
    characters: '0123456789',
  },
  {
    label: 'Fractions & superscript',
    characters: '¼½¾¹²³⁴⁵⁶⁷⁸⁹⁰',
  },
  {
    label: 'Punctuation',
    characters: '.,:;\'"…·•—–-‘’“”«»',
  },
  {
    label: 'Currency',
    characters: '$¢£¥€¤₽₹₩₺₫',
  },
];

function glyphInfo(character) {
  const code = character.codePointAt(0);
  return {
    unicode: `U+${code.toString(16).toUpperCase().padStart(4, '0')}`,
    html: `&#${code};`,
  };
}

function cleanName(filename) {
  return filename
    .replace(/\.(ttf|otf)$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseVariant(filename) {
  const words = cleanName(filename).split(' ');
  const styleLabels = {
    extrabold: 'Extra Bold',
    ultrabold: 'Ultra Bold',
    semibold: 'Semi Bold',
    bolditalic: 'Bold Italic',
    blackitalic: 'Black Italic',
    lightitalic: 'Light Italic',
    italic: 'Italic',
    regular: 'Regular',
    roman: 'Roman',
    bold: 'Bold',
    black: 'Black',
    medium: 'Medium',
    light: 'Light',
    thin: 'Thin',
    book: 'Book',
    oblique: 'Oblique',
  };
  const family = [];
  const style = [];
  for (let index = 0; index < words.length; index += 1) {
    const key = words[index].toLowerCase();
    const combined = `${key}${words[index + 1]?.toLowerCase() || ''}`;
    if (index > 0 && styleLabels[combined]) {
      style.push(styleLabels[combined]);
      index += 1;
    } else if (index > 0 && styleLabels[key]) {
      style.push(styleLabels[key]);
    } else if (['variablefont', 'variable'].includes(key)) {
      style.push('Variable');
    } else if (key !== 'wght') {
      family.push(words[index]);
    }
  }
  return {
    name: family.join(' ') || cleanName(filename),
    style: [...new Set(style)].join(' ') || 'Regular',
    file: filename,
  };
}

function styleWeightRank(style) {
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
}

export default function Glyphs({ family, variants, initialFile }) {
  const [selectedFile, setSelectedFile] = useState(initialFile);
  const [selectedGlyph, setSelectedGlyph] = useState('A');
  const [copied, setCopied] = useState(false);
  const [loadedFamily, setLoadedFamily] = useState('serif');
  const [styleMenuOpen, setStyleMenuOpen] = useState(false);
  const selected = variants.find((variant) => variant.file === selectedFile) || variants[0];

  useEffect(() => {
    const familyName = `GlyphFont${selectedFile.replace(/\W/g, '')}`;
    let active = true;
    const format = selectedFile.toLowerCase().endsWith('.ttf') ? 'truetype' : 'opentype';
    const source = selected.storagePath ? catalogAssetUrl(selected.storagePath) : `/fonts/${encodeURIComponent(selectedFile)}`;
    const face = new FontFace(familyName, `url("${source}") format("${format}")`);
    face.load().then((loaded) => {
      document.fonts.add(loaded);
      if (active) setLoadedFamily(`"${familyName}"`);
    }).catch(() => {
      if (active) setLoadedFamily('serif');
    });
    return () => {
      active = false;
    };
  }, [selectedFile]);

  const glyphDetails = useMemo(() => glyphInfo(selectedGlyph), [selectedGlyph]);
  const copyGlyph = async () => {
    await navigator.clipboard.writeText(selectedGlyph);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1200);
  };

  return (
    <>
      <Head>
        <title>{family} glyph map — Font Showroom</title>
        <meta name="description" content={`Explore the glyph map for ${family}.`} />
        <link rel="icon" type="image/png" href="/avatar.png" />
      </Head>
      <main className="glyph-page">
        <SiteHeader glyphPage />

        <header className="glyph-header">
          <a className="glyph-back" href="/#collection"><FiArrowLeft /> Back to collection</a>
          <h1>{family}</h1>
          <p>Select a glyph to inspect and copy it. Switch styles without losing your place.</p>
        </header>

        <section className="glyph-workspace">
          <aside className="glyph-inspector">
            <div className="glyph-style">
              <span>Style</span>
              <button
                className="glyph-style-trigger"
                type="button"
                aria-haspopup="listbox"
                aria-expanded={styleMenuOpen}
                onClick={() => setStyleMenuOpen((open) => !open)}
              >
                <span>{selected.style}</span>
                <span className={`variant-chevron ${styleMenuOpen ? 'open' : ''}`}>⌄</span>
              </button>
              {styleMenuOpen && (
                <div className="glyph-style-menu variant-menu" role="listbox" aria-label="Font styles">
                  {variants.map((variant) => (
                    <button
                      key={variant.file}
                      type="button"
                      role="option"
                      aria-selected={variant.file === selectedFile}
                      className={variant.file === selectedFile ? 'active' : ''}
                      onClick={() => {
                        setSelectedFile(variant.file);
                        setStyleMenuOpen(false);
                      }}
                    >
                      <span className="variant-sample" style={{ fontFamily: loadedFamily }}>Aa</span>
                      <span className="variant-name">{variant.style}</span>
                      <span className="variant-check">{variant.file === selectedFile ? '✓' : ''}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="glyph-preview" style={{ fontFamily: loadedFamily }}>{selectedGlyph}</div>
            <dl className="glyph-metadata">
              <div><dt>Unicode</dt><dd>{glyphDetails.unicode}</dd></div>
              <div><dt>HTML</dt><dd>{glyphDetails.html}</dd></div>
              <div><dt>Style</dt><dd>{selected.style}</dd></div>
            </dl>
            <button type="button" className="copy-glyph" onClick={copyGlyph}>
              {copied ? 'Copied character' : 'Copy character'} <span>{copied ? '✓' : '⧉'}</span>
            </button>
          </aside>

          <div className="glyph-groups">
            {GLYPH_GROUPS.map((group) => (
              <section className="glyph-group" key={group.label}>
                <h2>{group.label}</h2>
                <div className="glyph-grid" style={{ fontFamily: loadedFamily }}>
                  {[...group.characters].map((character) => (
                    <button
                      type="button"
                      key={`${group.label}-${character}`}
                      className={selectedGlyph === character ? 'active' : ''}
                      onClick={() => setSelectedGlyph(character)}
                      aria-label={`Inspect ${character}`}
                    >
                      {character}
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </section>
        <SiteFooter />
      </main>
    </>
  );
}

export async function getServerSideProps({ query }) {
  const { loadFontCatalog } = await import('../lib/font-catalog');
  const fonts = await loadFontCatalog();
  const requested = String(query.font || '');
  const selectedFamily = fonts.find((font) => font.id === requested || font.file === requested || font.name === requested) || fonts[0];
  const variants = [...selectedFamily.variants].sort((a, b) => styleWeightRank(a.style) - styleWeightRank(b.style) || a.style.localeCompare(b.style));
  return { props: { family: selectedFamily.name, variants, initialFile: variants[0].file } };
}
