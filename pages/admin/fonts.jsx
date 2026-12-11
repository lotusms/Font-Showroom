import { useEffect, useMemo, useState } from 'react';
import { FiCheck, FiChevronDown, FiEdit2, FiPlus, FiSearch, FiUpload, FiX } from 'react-icons/fi';
import { getFirebaseAuth } from '../../lib/firebase-client';
import AdminLayout from '../../components/AdminLayout';
import { firebaseAdminDb } from '../../lib/firebase-admin';
import { getSessionUser } from '../../lib/user-session';
import { getCookie, serializeSessionCookie, SESSION_COOKIE } from '../../lib/auth-session';

function cleanFontName(filename) {
  return filename
    .replace(/\.(ttf|otf)$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim();
}

function classify(name) {
  const value = name.toLowerCase();
  if (/script|callig|signature|brush|aisha|allura|bickham|carattere|dancing|cursive/.test(value)) return 'Script';
  if (/mono|code|courier|digital|typewriter/.test(value)) return 'Monospace';
  if (/serif|abhaya|alegreya|bodoni|cardo|cinzel|cormorant|garamond/.test(value)) return 'Serif';
  if (/sans|arial|archivo|avenir|barlow|caviar|comfortaa|clemente|aller/.test(value)) return 'Sans serif';
  return 'Display';
}

function familyId(name) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function AdminFontSample({ font }) {
  const [family, setFamily] = useState('serif');
  const previewFile = font.previewFile;
  const previewUrl = font.previewUrl || (previewFile ? `/fonts/${encodeURIComponent(previewFile)}` : '');

  useEffect(() => {
    if (!previewUrl) return;
    let active = true;
    const familyName = `AdminFont${font.id.replace(/\W/g, '')}`;
    const format = (previewFile || previewUrl).toLowerCase().includes('.otf') ? 'opentype' : 'truetype';
    const face = new FontFace(familyName, `url("${previewUrl}") format("${format}")`);
    face.load().then((loaded) => {
      document.fonts.add(loaded);
      if (active) setFamily(`"${familyName}"`);
    }).catch(() => {});
    return () => {
      active = false;
    };
  }, [font.id, previewFile, previewUrl]);

  return (
    <div className="font-admin-sample">
      <strong style={{ fontFamily: family }}>{font.displayName}</strong>
      <small>{font.source === 'firebase' ? 'Firebase Storage' : 'Local collection'}</small>
    </div>
  );
}

function CustomSelect({ label, value, options, onChange }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="admin-custom-select">
      <span>{label}</span>
      <button
        type="button"
        className="admin-custom-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <span>{value}</span>
        <FiChevronDown className={open ? 'open' : ''} />
      </button>
      {open && (
        <div className="admin-custom-menu" role="listbox" aria-label={label}>
          {options.map((option) => (
            <button
              key={option}
              type="button"
              role="option"
              aria-selected={option === value}
              className={option === value ? 'active' : ''}
              onClick={() => { onChange(option); setOpen(false); }}
            >
              <span>{option}</span>
              {option === value && <FiCheck />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function AdminFonts({ user, fonts }) {
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState(null);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [fontList, setFontList] = useState(fonts);
  const [editForm, setEditForm] = useState({ displayName: '', classification: 'Display' });
  const [upload, setUpload] = useState({ file: null, image: null, familyName: '', classification: 'Display', style: 'Regular' });
  const [imageSource, setImageSource] = useState('upload');
  const [imageQuery, setImageQuery] = useState('');
  const [unsplashResults, setUnsplashResults] = useState([]);
  const [selectedUnsplash, setSelectedUnsplash] = useState(null);
  const [selectedImagePreview, setSelectedImagePreview] = useState('');
  const [previewFontFamily, setPreviewFontFamily] = useState('serif');
  const [imageSearching, setImageSearching] = useState(false);
  const [dragTarget, setDragTarget] = useState('');
  const [listPage, setListPage] = useState(1);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return normalized
      ? fontList.filter((font) => font.displayName.toLowerCase().includes(normalized) || font.classification.toLowerCase().includes(normalized))
      : fontList;
  }, [fontList, query]);
  const rowsPerPage = 24;
  const pageCount = Math.max(1, Math.ceil(filtered.length / rowsPerPage));
  const visible = filtered.slice((listPage - 1) * rowsPerPage, listPage * rowsPerPage);

  useEffect(() => {
    setListPage(1);
  }, [query]);

  useEffect(() => {
    if (!upload.file) {
      setPreviewFontFamily('serif');
      return;
    }
    const objectUrl = URL.createObjectURL(upload.file);
    const familyName = `UploadPreview${Date.now()}`;
    const format = upload.file.name.toLowerCase().endsWith('.otf') ? 'opentype' : 'truetype';
    const face = new FontFace(familyName, `url("${objectUrl}") format("${format}")`);
    let active = true;
    face.load().then((loaded) => {
      document.fonts.add(loaded);
      if (active) setPreviewFontFamily(`"${familyName}"`);
    }).catch(() => {
      if (active) setPreviewFontFamily('serif');
    });
    return () => {
      active = false;
      URL.revokeObjectURL(objectUrl);
    };
  }, [upload.file]);

  const candidateFamilyName = upload.familyName.trim() || (upload.file ? cleanFontName(upload.file.name) : '');
  const duplicateFamily = fontList.find((font) => (
    familyId(font.displayName) === familyId(candidateFamilyName)
  ));

  const openEdit = (font) => {
    setNotice('');
    setEditing(font);
    setEditForm({ displayName: font.displayName, classification: font.classification });
  };

  const saveEdit = async (event) => {
    event.preventDefault();
    setBusy(true);
    const response = await fetch('/api/admin/fonts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'metadata', id: editing.id, ...editForm }),
    });
    const result = await response.json();
    setBusy(false);
    if (!response.ok) return setNotice(result.error || 'Unable to save changes.');
    setFontList((current) => current.map((font) => font.id === editing.id ? { ...font, ...editForm } : font));
    setEditing(null);
    setNotice('Font details updated.');
  };

  const submitUpload = async (event) => {
    event.preventDefault();
    if (!upload.file) return setNotice('Choose or drop a TTF or OTF font file.');
    if (!upload.image && !selectedUnsplash) return setNotice('Choose, drop, or search for a showcase image.');
    if (duplicateFamily) return setNotice(`${duplicateFamily.displayName} already exists. Open it in the collection to edit its styles and details.`);
    if (!upload.familyName.trim() && upload.file) setUpload((current) => ({ ...current, familyName: cleanFontName(upload.file.name) }));
    setBusy(true);
    const readFile = (file) => new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(',')[1]);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    const data = await readFile(upload.file);
    const imageData = upload.image ? await readFile(upload.image) : '';
    const response = await fetch('/api/admin/fonts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'upload',
        fileName: upload.file.name,
        familyName: upload.familyName || cleanFontName(upload.file.name),
        classification: upload.classification,
        style: upload.style,
        data,
        imageName: upload.image?.name || '',
        imageData,
        externalImageUrl: selectedUnsplash?.image || '',
        imageCredit: selectedUnsplash ? {
          photographer: selectedUnsplash.photographer,
          photographerUrl: selectedUnsplash.photographerUrl,
          sourceUrl: selectedUnsplash.sourceUrl,
          downloadLocation: selectedUnsplash.downloadLocation,
        } : null,
      }),
    });
    const result = await response.json();
    setBusy(false);
    if (!response.ok) return setNotice(result.error || 'Unable to upload the font.');
    setFontList((current) => {
      const existing = current.find((font) => font.id === result.font.id);
      if (existing) return current.map((font) => font.id === result.font.id ? { ...font, files: [...font.files, result.font.file] } : font);
      return [result.font, ...current];
    });
    setAdding(false);
    setNotice('Font uploaded to the collection.');
  };

  const searchImages = async (event) => {
    event.preventDefault();
    setImageSearching(true);
    setNotice('');
    const token = await getFirebaseAuth().currentUser?.getIdToken();
    const response = await fetch(`/api/admin/unsplash?q=${encodeURIComponent(imageQuery)}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    const result = await response.json();
    setImageSearching(false);
    if (!response.ok) return setNotice(result.error || 'Image search failed.');
    setUnsplashResults(result.photos || []);
  };

  const selectUnsplashImage = async (photo) => {
    setImageSearching(true);
    const token = await getFirebaseAuth().currentUser?.getIdToken();
    const response = await fetch(`/api/admin/unsplash?trigger=${encodeURIComponent(photo.downloadLocation)}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    const result = await response.json();
    setImageSearching(false);
    if (!response.ok) return setNotice('This Unsplash image could not be prepared.');
    setSelectedImagePreview(photo.image);
    setUpload((current) => ({ ...current, image: null }));
    setSelectedUnsplash(photo);
  };

  const dropFile = (kind, event) => {
    event.preventDefault();
    setDragTarget('');
    const file = event.dataTransfer.files?.[0];
    if (!file) return;
    if (kind === 'font') {
      if (!/\.(ttf|otf)$/i.test(file.name)) return setNotice('Drop a TTF or OTF font file.');
      setUpload((current) => ({ ...current, file }));
      return;
    }
    if (!/\.(jpg|jpeg|png|webp)$/i.test(file.name)) return setNotice('Drop a JPG, PNG, or WebP image.');
    setSelectedImagePreview(URL.createObjectURL(file));
    setUpload((current) => ({ ...current, image: file }));
    setSelectedUnsplash(null);
  };

  return (
    <AdminLayout user={user} title="Font Collection" activeSection="fonts">
      <header className="font-admin-heading">
        <div>
          <span className="eyebrow dark"><i /> Collection manager</span>
          <h1>Your font <em>archive.</em></h1>
          <p>Review, rename, classify, and add families to the Font Showroom collection.</p>
        </div>
        <button type="button" onClick={() => { setNotice(''); setAdding(true); }}><FiPlus /> Add font</button>
      </header>

      <div className="font-admin-toolbar">
        <label><FiSearch /><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search fonts or classifications" /></label>
        <span>{filtered.length.toLocaleString()} font families</span>
      </div>
      {notice && <div className="font-admin-notice">{notice}</div>}

      <section className="font-admin-table">
        <div className="font-admin-row font-admin-table-head">
          <span>Font family</span><span>Classification</span><span>Files</span><span>Actions</span>
        </div>
        {visible.map((font) => (
          <div className="font-admin-row" key={font.id}>
            <div className="font-admin-name"><AdminFontSample font={font} /></div>
            <span className="font-admin-category">{font.classification}</span>
            <span>{font.files.length} {font.files.length === 1 ? 'file' : 'files'}</span>
            <button type="button" onClick={() => openEdit(font)} aria-label={`Edit ${font.displayName}`}><FiEdit2 /> Edit</button>
          </div>
        ))}
        {!filtered.length && <div className="font-admin-empty"><FiSearch /><strong>No fonts found</strong><span>Try a different name or classification.</span></div>}
      </section>
      {filtered.length > rowsPerPage && (
        <div className="font-admin-pagination">
          <button type="button" disabled={listPage === 1} onClick={() => setListPage((page) => page - 1)}>Previous</button>
          <span>{listPage} / {pageCount}</span>
          <button type="button" disabled={listPage === pageCount} onClick={() => setListPage((page) => page + 1)}>Next</button>
        </div>
      )}

      {editing && (
        <div className="admin-modal-backdrop" role="presentation" onMouseDown={() => !busy && setEditing(null)}>
          <form className="admin-modal" onSubmit={saveEdit} onMouseDown={(event) => event.stopPropagation()}>
            <button className="admin-modal-close" type="button" onClick={() => setEditing(null)}><FiX /></button>
            <span>Edit font family</span>
            <h2>{editing.displayName}</h2>
            <label>Display name<input required value={editForm.displayName} onChange={(event) => setEditForm({ ...editForm, displayName: event.target.value })} /></label>
            <CustomSelect
              label="Classification"
              value={editForm.classification}
              options={['Display', 'Serif', 'Sans serif', 'Slab serif', 'Script', 'Handwritten', 'Monospace']}
              onChange={(classification) => setEditForm({ ...editForm, classification })}
            />
            <button className="admin-primary-action" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
          </form>
        </div>
      )}

      {adding && (
        <div className="font-drawer-backdrop" role="presentation" onMouseDown={() => !busy && setAdding(false)}>
          <form className="font-drawer" onSubmit={submitUpload} onMouseDown={(event) => event.stopPropagation()}>
            <header className="font-drawer-header">
              <div><span>Add to collection</span><h2>Upload a font</h2></div>
              <button className="admin-modal-close" type="button" onClick={() => setAdding(false)}><FiX /></button>
            </header>
            <div className="font-drawer-body">
              <section className="font-drawer-details">
                <span>Font file</span>
                <label className={`font-upload-zone ${dragTarget === 'font' ? 'dragging' : ''}`} onDragEnter={() => setDragTarget('font')} onDragOver={(event) => event.preventDefault()} onDragLeave={() => setDragTarget('')} onDrop={(event) => dropFile('font', event)}><FiUpload /><strong>{dragTarget === 'font' ? 'Drop font file here' : 'Choose or drag TTF / OTF file'}</strong><small>{upload.file ? upload.file.name : 'Up to 10 MB'}</small><input type="file" accept=".ttf,.otf" onChange={(event) => setUpload({ ...upload, file: event.target.files?.[0] || null })} /></label>
                <label>Family name<input value={upload.familyName} onChange={(event) => setUpload({ ...upload, familyName: event.target.value })} placeholder="Optional — inferred from file name" /></label>
                {duplicateFamily && <div className="duplicate-font-warning"><strong>{duplicateFamily.displayName} already exists.</strong><span>Open the existing family to edit its details instead of creating a duplicate.</span></div>}
                <div className="admin-form-row">
                  <CustomSelect
                    label="Style"
                    value={upload.style}
                    options={['Thin', 'Light', 'Regular', 'Medium', 'Semi Bold', 'Bold', 'Extra Bold', 'Black', 'Italic']}
                    onChange={(style) => setUpload({ ...upload, style })}
                  />
                  <CustomSelect
                    label="Classification"
                    value={upload.classification}
                    options={['Display', 'Serif', 'Sans serif', 'Slab serif', 'Script', 'Handwritten', 'Monospace']}
                    onChange={(classification) => setUpload({ ...upload, classification })}
                  />
                </div>
              </section>

              <section className="font-drawer-images">
                <span>Showcase image</span>
                <div className="image-source-tabs">
                  <button type="button" className={imageSource === 'upload' ? 'active' : ''} onClick={() => setImageSource('upload')}>Upload image</button>
                  <button type="button" className={imageSource === 'unsplash' ? 'active' : ''} onClick={() => setImageSource('unsplash')}>Search Unsplash</button>
                </div>
                {imageSource === 'upload' ? (
                  <label className={`font-upload-zone image-upload-zone ${dragTarget === 'image' ? 'dragging' : ''}`} onDragEnter={() => setDragTarget('image')} onDragOver={(event) => event.preventDefault()} onDragLeave={() => setDragTarget('')} onDrop={(event) => dropFile('image', event)}><FiUpload /><strong>{dragTarget === 'image' ? 'Drop showcase image here' : 'Choose or drag showcase image'}</strong><small>{upload.image ? upload.image.name : 'JPG, PNG, or WebP up to 8 MB'}</small><input type="file" accept=".jpg,.jpeg,.png,.webp" onChange={(event) => { const file = event.target.files?.[0] || null; setSelectedImagePreview(file ? URL.createObjectURL(file) : ''); setUpload({ ...upload, image: file }); setSelectedUnsplash(null); }} /></label>
                ) : (
                  <div className="unsplash-browser">
                    <div className="unsplash-search">
                      <FiSearch />
                      <input value={imageQuery} onChange={(event) => setImageQuery(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') searchImages(event); }} placeholder="Sports, music, cinema, city…" />
                      <button type="button" onClick={searchImages} disabled={imageSearching}>{imageSearching ? 'Searching…' : 'Search'}</button>
                    </div>
                    <div className="unsplash-results">
                      {unsplashResults.map((photo) => (
                        <button key={photo.id} type="button" className={selectedUnsplash?.id === photo.id ? 'active' : ''} onClick={() => selectUnsplashImage(photo)}>
                          <img src={photo.thumb} alt={photo.alt} />
                          <span>{photo.photographer}</span>
                        </button>
                      ))}
                      {!unsplashResults.length && <p>Search free Unsplash photography and select an image for the font card.</p>}
                    </div>
                  </div>
                )}
                {(upload.image || selectedUnsplash) && (
                  <div className="selected-image-preview">
                    <img src={selectedImagePreview} alt="Selected showcase" />
                    <div>
                      <strong>{selectedUnsplash ? (
                        <>Photo by <a href={selectedUnsplash.photographerUrl} target="_blank" rel="noreferrer">{selectedUnsplash.photographer}</a> on <a href="https://unsplash.com/" target="_blank" rel="noreferrer">Unsplash</a></>
                      ) : upload.image.name}</strong>
                      <span>{selectedUnsplash ? 'Hotlinked image selected for this font' : `${Math.round(upload.image.size / 1024)} KB`}</span>
                    </div>
                  </div>
                )}
                {(upload.file || upload.image || selectedUnsplash) && (
                  <div
                    className="upload-live-preview"
                    style={{
                      backgroundImage: selectedImagePreview
                        ? `linear-gradient(rgba(10,10,10,.52), rgba(10,10,10,.52)), url("${selectedImagePreview}")`
                        : 'linear-gradient(135deg, #282824, #64604f)',
                    }}
                  >
                    <span>Live font preview</span>
                    <strong style={{ fontFamily: previewFontFamily }}>{candidateFamilyName || 'Your font'}</strong>
                    <p style={{ fontFamily: previewFontFamily }}>Make every letter mean something.</p>
                  </div>
                )}
              </section>
            </div>
            <footer className="font-drawer-footer">
              <p>Font files and images are stored in Firebase. Public previews update after a successful upload.</p>
              <button className="admin-primary-action" disabled={busy || Boolean(duplicateFamily)}>{busy ? 'Uploading…' : duplicateFamily ? 'Font already exists' : 'Add font to collection'}</button>
            </footer>
          </form>
        </div>
      )}
    </AdminLayout>
  );
}

export async function getServerSideProps({ req, res }) {
  try {
    const user = await getSessionUser(req);
    if (!user) return { redirect: { destination: '/admin/login', permanent: false } };
    if (user.role !== 'admin') return { redirect: { destination: '/member/profile', permanent: false } };
    const sessionCookie = getCookie(req, SESSION_COOKIE);
    if (sessionCookie) res.setHeader('Set-Cookie', serializeSessionCookie(sessionCookie));

    const documents = await firebaseAdminDb.collection('fonts').orderBy('order').get();
    const fonts = documents.docs.map((document) => {
      const data = document.data();
      return {
        id: document.id,
        displayName: data.displayName,
        classification: data.classification || 'Display',
        files: data.files || [],
        previewUrl: data.files?.[0]?.path ? `/api/admin/font-file?path=${encodeURIComponent(data.files[0].path)}` : '',
        source: 'firebase',
      };
    });

    return {
      props: {
        user: {
          name: `${user.firstName} ${user.lastName}`.trim() || user.email,
          email: user.email,
          picture: user.photoURL,
          role: user.role,
        },
        fonts: fonts.sort((a, b) => a.displayName.localeCompare(b.displayName)),
      },
    };
  } catch {
    res.setHeader('Set-Cookie', serializeSessionCookie('', { maxAge: 0 }));
    return { redirect: { destination: '/admin/login', permanent: false } };
  }
}
