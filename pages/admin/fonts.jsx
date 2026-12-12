import { useEffect, useMemo, useState } from 'react';
import { FiAlertTriangle, FiCheck, FiChevronDown, FiEdit2, FiImage, FiPlus, FiSearch, FiTrash2, FiType, FiUpload, FiX } from 'react-icons/fi';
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

function inferFamilyName(filename) {
  const words = cleanFontName(filename).split(' ');
  const styleWords = new Set([
    'hairline', 'thin', 'light', 'extralight', 'ultralight', 'book', 'regular', 'roman',
    'medium', 'semibold', 'bold', 'extrabold', 'ultrabold', 'black', 'heavy', 'italic',
    'oblique', 'condensed', 'display', 'smallcaps',
  ]);
  return words.filter((word, index) => index === 0 || !styleWords.has(word.toLowerCase())).join(' ').trim();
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
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [fontList, setFontList] = useState(fonts);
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
  const [rowsPerPage, setRowsPerPage] = useState(24);
  const [bulkDrafts, setBulkDrafts] = useState([]);
  const [activeBulkIndex, setActiveBulkIndex] = useState(0);

  const resetAddDrawer = () => {
    if (selectedImagePreview.startsWith('blob:')) URL.revokeObjectURL(selectedImagePreview);
    setEditing(null);
    setUpload({ file: null, image: null, familyName: '', classification: 'Display', style: 'Regular' });
    setBulkDrafts([]);
    setActiveBulkIndex(0);
    setImageSource('upload');
    setImageQuery('');
    setUnsplashResults([]);
    setSelectedUnsplash(null);
    setSelectedImagePreview('');
    setImageSearching(false);
    setPreviewFontFamily('serif');
    setDragTarget('');
    setNotice('');
    setBusy(false);
  };

  const openAddDrawer = () => {
    resetAddDrawer();
    setAdding(true);
  };

  const closeFontDrawer = () => {
    setAdding(false);
    setEditing(null);
    resetAddDrawer();
  };

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return normalized
      ? fontList.filter((font) => font.displayName.toLowerCase().includes(normalized) || font.classification.toLowerCase().includes(normalized))
      : fontList;
  }, [fontList, query]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / rowsPerPage));
  const visible = filtered.slice((listPage - 1) * rowsPerPage, listPage * rowsPerPage);

  useEffect(() => {
    setListPage(1);
  }, [query, rowsPerPage]);

  useEffect(() => {
    const objectUrl = upload.file ? URL.createObjectURL(upload.file) : '';
    const previewUrl = objectUrl || editing?.previewUrl || '';
    if (!previewUrl) {
      setPreviewFontFamily('serif');
      return;
    }
    const familyName = `UploadPreview${Date.now()}`;
    const sourceName = upload.file?.name || editing?.files?.[0]?.fileName || '';
    const format = sourceName.toLowerCase().endsWith('.otf') ? 'opentype' : 'truetype';
    const face = new FontFace(familyName, `url("${previewUrl}") format("${format}")`);
    let active = true;
    face.load().then((loaded) => {
      document.fonts.add(loaded);
      if (active) setPreviewFontFamily(`"${familyName}"`);
    }).catch(() => {
      if (active) setPreviewFontFamily('serif');
    });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [upload.file, editing]);

  const candidateFamilyName = upload.familyName.trim() || (upload.file ? inferFamilyName(upload.file.name) : '');
  const duplicateFamily = fontList.find((font) => (
    familyId(font.displayName) === familyId(candidateFamilyName)
  ));

  const openEdit = (font) => {
    setNotice('');
    setEditing(font);
    setAdding(false);
    setUpload({
      file: null,
      image: null,
      familyName: font.displayName,
      classification: font.classification,
      style: font.files?.[0]?.style || 'Regular',
    });
    setSelectedImagePreview(font.imageUrl || '');
    setSelectedUnsplash(font.imageCredit ? {
      photographer: font.imageCredit.photographer,
      photographerUrl: font.imageCredit.photographerUrl,
      sourceUrl: font.imageCredit.sourceUrl,
      downloadLocation: font.imageCredit.downloadLocation,
      image: font.imageUrl,
      id: font.imageCredit.unsplashId,
    } : null);
    setImageSource(font.imageCredit ? 'unsplash' : 'upload');
  };

  const updateActiveDraft = (changes) => {
    if (!bulkDrafts.length) return;
    setBulkDrafts((current) => current.map((draft, index) => index === activeBulkIndex ? { ...draft, ...changes } : draft));
  };

  const updateBulkDraft = (index, changes) => {
    setBulkDrafts((current) => current.map((draft, itemIndex) => itemIndex === index ? { ...draft, ...changes } : draft));
    if (index === activeBulkIndex) setUpload((current) => ({ ...current, ...changes }));
  };

  const selectBulkDraft = (index) => {
    const draft = bulkDrafts[index];
    if (!draft) return;
    setActiveBulkIndex(index);
    setUpload({
      file: draft.file,
      image: draft.image || null,
      familyName: draft.familyName,
      classification: draft.classification,
      style: draft.style,
    });
    setSelectedImagePreview(draft.imagePreview || '');
    setSelectedUnsplash(draft.selectedUnsplash || null);
  };

  const submitUpload = async (event) => {
    event.preventDefault();
    if (!editing && !upload.file && !bulkDrafts.length) return setNotice('Choose or drop a TTF or OTF font file.');
    if (!editing && !bulkDrafts.length && !duplicateFamily && !upload.image && !selectedUnsplash) return setNotice('Choose, drop, or search for a showcase image.');
    if (!upload.familyName.trim() && upload.file) setUpload((current) => ({ ...current, familyName: cleanFontName(upload.file.name) }));
    setBusy(true);
    const readFile = (file) => new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(',')[1]);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    const drafts = bulkDrafts.length ? bulkDrafts : [{
    file: upload.file,
    familyName: candidateFamilyName,
    style: upload.style,
    classification: upload.classification,
    image: upload.image,
    imagePreview: selectedImagePreview,
    selectedUnsplash,
    }];
    if (!editing) {
    const preflight = await fetch('/api/admin/fonts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'preflight',
        fonts: drafts.map((draft) => ({
          familyName: draft.familyName,
          fileName: draft.file.name,
        })),
      }),
    });
    const preflightResult = await preflight.json();
    if (!preflight.ok || preflightResult.duplicates?.length) {
      setBusy(false);
      return setNotice(preflightResult.error || `Already in the collection: ${preflightResult.duplicates.map((item) => item.fileName).join(', ')}`);
    }
    const existingIds = new Set((preflightResult.existingFamilies || []).map((family) => family.id));
    const stagedFamilies = [...new Set(drafts.map((draft) => draft.familyName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')))];
    if (bulkDrafts.length) {
      for (const draft of bulkDrafts) {
        const familyId = draft.familyName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        if (!existingIds.has(familyId) && !draft.image && !draft.selectedUnsplash) {
          setActiveBulkIndex(bulkDrafts.findIndex((item) => item.key === draft.key));
          setBusy(false);
          return setNotice(`${draft.familyName} is a new family. Choose an image for it before committing.`);
        }
      }
    } else if (stagedFamilies.some((id) => !existingIds.has(id)) && !upload.image && !selectedUnsplash) {
      setBusy(false);
      return setNotice('Choose an image for the new families before committing this batch.');
    }
    }
    const seenFamilies = new Set();
    let savedCount = 0;
    for (const draft of drafts) {
    const data = draft.file ? await readFile(draft.file) : '';
    const familyKey = draft.familyName.toLowerCase().replace(/[^a-z0-9]+/g, '');
    const shouldIncludeImage = !editing && !seenFamilies.has(familyKey);
    const imageData = draft.image ? await readFile(draft.image) : '';
    seenFamilies.add(familyKey);
    const response = await fetch('/api/admin/fonts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: editing ? 'update' : 'upload',
        id: editing?.id,
        fileName: draft.file?.name || '',
        familyName: draft.familyName || editing.displayName,
        classification: draft.classification,
        style: draft.style,
        data,
        imageName: shouldIncludeImage ? draft.image?.name || '' : '',
        imageData: shouldIncludeImage ? imageData : '',
        externalImageUrl: shouldIncludeImage ? draft.selectedUnsplash?.image || '' : '',
        imageCredit: draft.selectedUnsplash ? {
          photographer: draft.selectedUnsplash.photographer,
          photographerUrl: draft.selectedUnsplash.photographerUrl,
          sourceUrl: draft.selectedUnsplash.sourceUrl,
          downloadLocation: draft.selectedUnsplash.downloadLocation,
        } : null,
      }),
    });
    const result = await response.json();
    setBusy(false);
      if (!response.ok) {
        setBusy(false);
        return setNotice(result.error || 'Unable to upload the font.');
      }
      setFontList((current) => {
        if (editing) return current.map((font) => font.id === editing.id ? result.font : font);
        const existing = current.find((font) => font.id === result.font.id);
        if (existing) return current.map((font) => font.id === result.font.id ? { ...font, ...result.font } : font);
        return [result.font, ...current];
      });
      savedCount += 1;
      if (editing) break;
    }
    setBusy(false);
    const completionMessage = editing ? 'Font family updated.' : 'Font uploaded to the collection.';
    closeFontDrawer();
    setNotice(bulkDrafts.length ? `${savedCount} font files added to the staged families.` : completionMessage);
  };

  const deleteFont = async () => {
    if (!deleting) return;
    setBusy(true);
    const response = await fetch('/api/admin/fonts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete', id: deleting.id }),
    });
    const result = await response.json();
    setBusy(false);
    if (!response.ok) return setNotice(result.error || 'Unable to delete the font family.');
    setFontList((current) => current.filter((font) => font.id !== deleting.id));
    setNotice(`${deleting.displayName} was deleted. Saved references are marked unavailable.`);
    setDeleting(null);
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
    updateActiveDraft({ image: null, imagePreview: photo.image, selectedUnsplash: photo });
  };

  const dropFile = async (kind, event) => {
    event.preventDefault();
    setDragTarget('');
    const droppedFiles = [...(event.dataTransfer.files || [])];
    const file = droppedFiles[0];
    if (!file) return;
    if (kind === 'font') {
      const validFiles = droppedFiles.filter((item) => /\.(ttf|otf)$/i.test(item.name));
      if (validFiles.length !== droppedFiles.length) setNotice('Only TTF and OTF files can be staged.');
      if (!validFiles.length) return;
      if (validFiles.length > 1) {
        const staged = validFiles.map((item, index) => ({
          key: `${item.name}-${item.lastModified}-${index}`,
          file: item,
          familyName: inferFamilyName(item.name),
          style: 'Regular',
          classification: 'Display',
          image: null,
          imagePreview: '',
          selectedUnsplash: null,
        }));
        const token = await getFirebaseAuth().currentUser?.getIdToken();
        const preflight = await fetch('/api/admin/fonts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
          body: JSON.stringify({ action: 'preflight', fonts: staged.map((draft) => ({ familyName: draft.familyName, fileName: draft.file.name })) }),
        });
        const result = await preflight.json();
        const duplicateNames = new Set((result.duplicates || []).map((item) => item.fileName.toLowerCase()));
        const accepted = staged.filter((draft) => !duplicateNames.has(draft.file.name.toLowerCase()));
        if (duplicateNames.size) setNotice(`${duplicateNames.size} duplicate ${duplicateNames.size === 1 ? 'file was' : 'files were'} skipped: ${[...duplicateNames].join(', ')}`);
        if (!accepted.length) return;
        setBulkDrafts(accepted);
        setActiveBulkIndex(0);
        setUpload((current) => ({ ...current, file: accepted[0].file, familyName: accepted[0].familyName, style: accepted[0].style, classification: accepted[0].classification }));
      } else {
        setBulkDrafts([]);
        setUpload((current) => ({ ...current, file }));
      }
      return;
    }
    if (!/\.(jpg|jpeg|png|webp)$/i.test(file.name)) return setNotice('Drop a JPG, PNG, or WebP image.');
    const preview = URL.createObjectURL(file);
    setSelectedImagePreview(preview);
    setUpload((current) => ({ ...current, image: file }));
    setSelectedUnsplash(null);
    updateActiveDraft({ image: file, imagePreview: preview, selectedUnsplash: null });
  };

  return (
    <AdminLayout user={user} title="Font Collection" activeSection="fonts">
      <header className="font-admin-heading">
        <div>
          <span className="eyebrow dark"><i /> Collection manager</span>
          <h1>Your font <em>archive.</em></h1>
          <p>Review, rename, classify, and add families to the Font Showroom collection.</p>
        </div>
        <button type="button" onClick={openAddDrawer}><FiPlus /> Add font</button>
      </header>

      <div className="font-admin-toolbar">
        <label><FiSearch /><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search fonts or classifications" /></label>
        <span>{filtered.length.toLocaleString()} font families</span>
      </div>
      {notice && <div className="font-admin-notice">{notice}</div>}

      <section className="font-admin-table">
        <div className="font-admin-row font-admin-table-head">
          <span>Font family</span>
          <span>Classification</span>
          <span>Files</span>
          <span className="flex justify-center">Edit</span>
          <span className="flex justify-center">Delete</span>
        </div>
        {visible.map((font) => (
          <div className="font-admin-row" key={font.id}>
            <div className="font-admin-name">
              {font.imageUrl ? <img className="font-admin-thumb mr-4" src={font.imageUrl} alt="" /> : <span className="font-admin-thumb empty" />}
              <AdminFontSample font={font} />
            </div>
            <span className="font-admin-category">{font.classification}</span>
            <span>{font.files.length} {font.files.length === 1 ? 'file' : 'files'}</span>
            <button type="button" onClick={() => openEdit(font)} aria-label={`Edit ${font.displayName}`}><FiEdit2 /></button>
            <button type="button" className="text-red-600" onClick={() => setDeleting(font)} aria-label={`Delete ${font.displayName}`}><FiTrash2 /></button>
          </div>
        ))}
        {!filtered.length && <div className="font-admin-empty"><FiSearch /><strong>No fonts found</strong><span>Try a different name or classification.</span></div>}
      </section>
      {deleting && (
        <div className="admin-modal-backdrop" role="presentation" onMouseDown={() => !busy && setDeleting(null)}>
          <div className="admin-delete-dialog" role="alertdialog" aria-modal="true" aria-labelledby="delete-font-title" onMouseDown={(event) => event.stopPropagation()}>
            <div className="flex w-full items-center justify-between mb-4">
              <div className="flex-1"><h2 id="delete-font-title">Delete {deleting.displayName}?</h2></div>
              <button className="flex justify-center items-center w-full max-w-[30px] text-red-600 size-3xl" type="button" onClick={() => setDeleting(null)}><FiX /></button>
            </div>
            <div className="delete-font-preview">
              {deleting.imageUrl ? <img src={deleting.imageUrl} alt="" /> : <span />}
              <div>
                <strong>{deleting.displayName}</strong>
                <small>{deleting.classification}</small>
              </div>
            </div>
            <div className="delete-impact-list">
              <div><FiType /><span><strong>{deleting.files.length} font {deleting.files.length === 1 ? 'file' : 'files'}</strong><small>Removed from Firebase Storage</small></span></div>
              <div><FiImage /><span><strong>Showcase image</strong><small>{deleting.imageUrl ? 'Unsplash link or uploaded image removed' : 'No separate image detected'}</small></span></div>
              <div><FiAlertTriangle /><span><strong>Saved collections</strong><small>Existing references remain marked unavailable</small></span></div>
            </div>
            <p className="delete-dialog-warning">This cannot be undone. The family will disappear immediately from the public collection and admin table.</p>
            <div className="delete-dialog-actions">
              <button type="button" className="dialog-button" onClick={() => setDeleting(null)} disabled={busy}>Cancel</button>
              <button type="button" className="dialog-button danger" onClick={deleteFont} disabled={busy}>{busy ? 'Deleting…' : 'Delete font family'}</button>
            </div>
          </div>
        </div>
      )}
      {filtered.length > rowsPerPage && (
        <div className="font-admin-pagination">
          <button type="button" disabled={listPage === 1} onClick={() => setListPage((page) => page - 1)}>Previous</button>
          <span>{listPage} / {pageCount}</span>
          <div className="admin-page-size" aria-label="Rows per page">
            {[24, 50, 100].map((size) => (
              <button key={size} type="button" className={rowsPerPage === size ? 'active' : ''} onClick={() => setRowsPerPage(size)}>{size}</button>
            ))}
          </div>
          <button type="button" disabled={listPage === pageCount} onClick={() => setListPage((page) => page + 1)}>Next</button>
        </div>
      )}

      {(adding || editing) && (
        <div className="font-drawer-backdrop" role="presentation" onMouseDown={() => !busy && closeFontDrawer()}>
          <form className="font-drawer" onSubmit={submitUpload} onMouseDown={(event) => event.stopPropagation()}>
            <header className="font-drawer-header">
              <div><span>{editing ? 'Edit font family' : 'Add to collection'}</span><h2>{editing ? editing.displayName : 'Upload a font'}</h2></div>
              <button className="admin-modal-close" type="button" onClick={closeFontDrawer}><FiX /></button>
            </header>
            {notice && <div className="font-drawer-notice">{notice}</div>}
            <div className="font-drawer-body">
              <section className="font-drawer-details">
                <span>{editing ? 'Add another style file' : 'Font file'}</span>
                <label className={`font-upload-zone ${dragTarget === 'font' ? 'dragging' : ''}`} onDragEnter={() => setDragTarget('font')} onDragOver={(event) => event.preventDefault()} onDragLeave={() => setDragTarget('')} onDrop={(event) => dropFile('font', event)}><FiUpload /><strong>{dragTarget === 'font' ? 'Drop font files here' : editing ? 'Optionally add TTF / OTF style' : 'Choose or drag one or more fonts'}</strong><small>{bulkDrafts.length ? `${bulkDrafts.length} files staged` : upload.file ? upload.file.name : editing ? `${editing.files.length} existing styles` : 'TTF / OTF · Up to 10 MB each'}</small><input type="file" multiple={!editing} accept=".ttf,.otf" onChange={(event) => { const files=[...(event.target.files||[])]; if(files.length>1){dropFile('font',{preventDefault(){},dataTransfer:{files}});} else setUpload({ ...upload, file: files[0] || null }); }} /></label>
                {!!bulkDrafts.length && (
                  <div className="bulk-font-queue">
                    <div className="bulk-font-queue-heading"><span>{bulkDrafts.length} files staged</span><small>Edit each row before committing</small></div>
                    {bulkDrafts.map((draft, index) => (
                      <div className={`bulk-font-row ${activeBulkIndex === index ? 'active' : ''}`} key={draft.key} onClick={() => selectBulkDraft(index)}>
                        <span className="bulk-font-file">{index + 1}</span>
                        <label><span>Family</span><input value={draft.familyName} onClick={(event) => event.stopPropagation()} onChange={(event) => updateBulkDraft(index, { familyName: event.target.value })} /></label>
                        <label><span>Style</span><input value={draft.style} onClick={(event) => event.stopPropagation()} onChange={(event) => updateBulkDraft(index, { style: event.target.value })} /></label>
                        <CustomSelect label="Classification" value={draft.classification} options={['Display','Serif','Sans serif','Slab serif','Script','Handwritten','Monospace']} onChange={(classification) => updateBulkDraft(index, { classification })} />
                        <button type="button" onClick={() => setBulkDrafts((current) => current.filter((_, itemIndex) => itemIndex !== index))} aria-label={`Remove ${draft.file.name}`}><FiX /></button>
                      </div>
                    ))}
                  </div>
                )}
                {!bulkDrafts.length && (
                  <>
                    <label>Family name<input value={upload.familyName} onChange={(event) => setUpload({ ...upload, familyName: event.target.value })} placeholder="Optional — inferred from file name" /></label>
                    {!editing && duplicateFamily && <div className="duplicate-font-notice"><strong>{duplicateFamily.displayName} family found.</strong><span>This file will be added as a new style to the existing family. It will be rejected if the same file already exists.</span></div>}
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
                  </>
                )}
              </section>

              <section className="font-drawer-images">
                <span>{bulkDrafts.length ? `Showcase image for ${bulkDrafts[activeBulkIndex]?.familyName || 'selected font'}` : 'Showcase image'}</span>
                <div className="image-source-tabs">
                  <button type="button" className={imageSource === 'upload' ? 'active' : ''} onClick={() => setImageSource('upload')}>Upload image</button>
                  <button type="button" className={imageSource === 'unsplash' ? 'active' : ''} onClick={() => setImageSource('unsplash')}>Search Unsplash</button>
                </div>
                {imageSource === 'upload' ? (
                  <label className={`font-upload-zone image-upload-zone ${dragTarget === 'image' ? 'dragging' : ''}`} onDragEnter={() => setDragTarget('image')} onDragOver={(event) => event.preventDefault()} onDragLeave={() => setDragTarget('')} onDrop={(event) => dropFile('image', event)}><FiUpload /><strong>{dragTarget === 'image' ? 'Drop showcase image here' : 'Choose or drag showcase image'}</strong><small>{upload.image ? upload.image.name : 'JPG, PNG, or WebP up to 8 MB'}</small><input type="file" accept=".jpg,.jpeg,.png,.webp" onChange={(event) => { const file = event.target.files?.[0] || null; const preview = file ? URL.createObjectURL(file) : ''; setSelectedImagePreview(preview); setUpload({ ...upload, image: file }); setSelectedUnsplash(null); updateActiveDraft({ image: file, imagePreview: preview, selectedUnsplash: null }); }} /></label>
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
                {(upload.file || upload.image || selectedUnsplash || (editing && selectedImagePreview)) && (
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
              <button className="admin-primary-action" disabled={busy}>{busy ? 'Saving…' : editing ? 'Save font changes' : duplicateFamily ? `Add style to ${duplicateFamily.displayName}` : 'Add font to collection'}</button>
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
        imageUrl: data.image?.url || (data.image?.path ? `/api/admin/font-file?path=${encodeURIComponent(data.image.path)}` : ''),
        imageCredit: data.image?.credit || null,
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
