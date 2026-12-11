import { useEffect, useMemo, useState } from 'react';
import { FiEdit2, FiPlus, FiSearch, FiType, FiUpload, FiX } from 'react-icons/fi';
import AdminLayout from '../../components/AdminLayout';
import { firebaseAdminDb } from '../../lib/firebase-admin';
import { getSessionUser } from '../../lib/user-session';
import { serializeSessionCookie } from '../../lib/auth-session';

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

export default function AdminFonts({ user, fonts }) {
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState(null);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [fontList, setFontList] = useState(fonts);
  const [editForm, setEditForm] = useState({ displayName: '', classification: 'Display' });
  const [upload, setUpload] = useState({ file: null, image: null, familyName: '', classification: 'Display', style: 'Regular' });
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
    if (!upload.file) return setNotice('Choose a TTF or OTF font file.');
    setBusy(true);
    if (!upload.image) return setNotice('Choose a showcase image for the font.');
    const readFile = (file) => new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(',')[1]);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    const [data, imageData] = await Promise.all([readFile(upload.file), readFile(upload.image)]);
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
        imageName: upload.image.name,
        imageData,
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
            <label>Classification<select value={editForm.classification} onChange={(event) => setEditForm({ ...editForm, classification: event.target.value })}>{['Display', 'Serif', 'Sans serif', 'Slab serif', 'Script', 'Handwritten', 'Monospace'].map((item) => <option key={item}>{item}</option>)}</select></label>
            <button className="admin-primary-action" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
          </form>
        </div>
      )}

      {adding && (
        <div className="admin-modal-backdrop" role="presentation" onMouseDown={() => !busy && setAdding(false)}>
          <form className="admin-modal" onSubmit={submitUpload} onMouseDown={(event) => event.stopPropagation()}>
            <button className="admin-modal-close" type="button" onClick={() => setAdding(false)}><FiX /></button>
            <span>Add to collection</span>
            <h2>Upload a font</h2>
            <label className="font-upload-zone"><FiUpload /><strong>Choose TTF or OTF file</strong><small>{upload.file ? upload.file.name : 'Up to 10 MB'}</small><input type="file" required accept=".ttf,.otf" onChange={(event) => setUpload({ ...upload, file: event.target.files?.[0] || null })} /></label>
            <label className="font-upload-zone image-upload-zone"><FiUpload /><strong>Choose showcase image</strong><small>{upload.image ? upload.image.name : 'JPG, PNG, or WebP up to 8 MB'}</small><input type="file" required accept=".jpg,.jpeg,.png,.webp" onChange={(event) => setUpload({ ...upload, image: event.target.files?.[0] || null })} /></label>
            <label>Family name<input required value={upload.familyName} onChange={(event) => setUpload({ ...upload, familyName: event.target.value })} placeholder="My new font" /></label>
            <div className="admin-form-row">
              <label>Style<select value={upload.style} onChange={(event) => setUpload({ ...upload, style: event.target.value })}>{['Regular', 'Thin', 'Light', 'Medium', 'Semi Bold', 'Bold', 'Extra Bold', 'Black', 'Italic'].map((item) => <option key={item}>{item}</option>)}</select></label>
              <label>Classification<select value={upload.classification} onChange={(event) => setUpload({ ...upload, classification: event.target.value })}>{['Display', 'Serif', 'Sans serif', 'Slab serif', 'Script', 'Handwritten', 'Monospace'].map((item) => <option key={item}>{item}</option>)}</select></label>
            </div>
            <button className="admin-primary-action" disabled={busy}>{busy ? 'Uploading…' : 'Add font'}</button>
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
        fonts,
      },
    };
  } catch {
    res.setHeader('Set-Cookie', serializeSessionCookie('', { maxAge: 0 }));
    return { redirect: { destination: '/admin/login', permanent: false } };
  }
}
