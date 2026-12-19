import { useEffect, useMemo, useRef, useState } from 'react';
import { FiAlertTriangle, FiEdit2, FiImage, FiPlus, FiSearch, FiTrash2, FiType, FiUpload, FiX } from 'react-icons/fi';
import { getFirebaseAuth } from '../../lib/firebase-client';
import AdminLayout from '../../components/AdminLayout';
import CustomSelect from '../../components/CustomSelect';
import LabeledInput from '../../components/LabeledInput';
import FontFileRow from '../../components/FontFileRow';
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

function titleCaseName(name) {
  return name
    .split(' ')
    .filter(Boolean)
    .map((word) => `${word.charAt(0).toUpperCase()}${word.slice(1).toLowerCase()}`)
    .join(' ');
}

function inferFamilyName(filename) {
  const words = cleanFontName(filename).split(' ');
  const styleWords = new Set([
    'hairline', 'thin', 'light', 'extralight', 'ultralight', 'book', 'regular', 'roman',
    'medium', 'semibold', 'bold', 'extrabold', 'ultrabold', 'black', 'heavy', 'italic',
    'oblique', 'condensed', 'display', 'smallcaps',
  ]);
  const familyName = words.filter((word, index) => index === 0 || !styleWords.has(word.toLowerCase())).join(' ').trim();
  return titleCaseName(familyName);
}

function inferFormat(filename) {
  return filename.toLowerCase().endsWith('.otf') ? 'OTF' : 'TTF';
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
  const containerRef = useRef(null);
  const sampleRef = useRef(null);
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

  useEffect(() => {
    const container = containerRef.current;
    const sample = sampleRef.current;
    if (!container || !sample) return;

    const fitSample = () => {
      const availableWidth = Math.max(container.clientWidth - 18, 1);
      let fontSize = 27;
      sample.style.fontSize = `${fontSize}px`;

      while ((sample.scrollWidth > availableWidth || sample.getBoundingClientRect().height > 42) && fontSize > 10) {
        fontSize -= 1;
        sample.style.fontSize = `${fontSize}px`;
      }
    };

    const observer = new ResizeObserver(fitSample);
    observer.observe(container);
    fitSample();
    document.fonts.ready.then(fitSample);
    return () => observer.disconnect();
  }, [family, font.displayName]);

  return (
    <div ref={containerRef} className="flex h-[42px] w-full min-w-0 items-center overflow-hidden pr-[18px]">
      <strong ref={sampleRef} className="block max-w-full whitespace-nowrap font-normal leading-none tracking-[-.03em]" style={{ fontFamily: family }}>{font.displayName}</strong>
    </div>
  );
}

export default function AdminFonts({ user, fonts }) {
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState(null);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);
  const [uploadProgress, setUploadProgress] = useState({ completed: 0, total: 0, current: '' });
  const [notice, setNotice] = useState('');
  const [fontList, setFontList] = useState(fonts);
  const [upload, setUpload] = useState({ file: null, image: null, familyName: '', classification: 'Display', style: 'Regular', format: 'TTF' });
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
  const [activeSelectMenu, setActiveSelectMenu] = useState('');
  const [editingFiles, setEditingFiles] = useState([]);

  const resetAddDrawer = () => {
    if (selectedImagePreview.startsWith('blob:')) URL.revokeObjectURL(selectedImagePreview);
    setEditing(null);
    setEditingFiles([]);
    setUpload({ file: null, image: null, familyName: '', classification: 'Display', style: 'Regular', format: 'TTF' });
    setBulkDrafts([]);
    setActiveBulkIndex(0);
    setActiveSelectMenu('');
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
    setUploadProgress({ completed: 0, total: 0, current: '' });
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
    const activeEditingFile = editing ? editingFiles.find((file) => file.active) || editingFiles[0] : null;
    const activeBulkFile = !editing ? bulkDrafts[activeBulkIndex] : null;
    const activeFile = activeEditingFile || activeBulkFile;
    const objectUrl = activeFile?.file ? URL.createObjectURL(activeFile.file) : '';
    const previewUrl = objectUrl || (activeEditingFile?.path ? `/api/admin/font-file?path=${encodeURIComponent(activeEditingFile.path)}` : editing?.previewUrl || '');
    if (!previewUrl) {
      setPreviewFontFamily('serif');
      return;
    }
    const familyName = `UploadPreview${Date.now()}`;
    const sourceName = activeFile?.fileName || activeFile?.file?.name || editing?.files?.[0]?.fileName || '';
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
  }, [upload.file, editing, editingFiles, bulkDrafts, activeBulkIndex]);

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
    setEditingFiles((font.files || []).map((file, index) => ({
      key: `${file.path || file.fileName}-${index}`,
      ...file,
      format: file.format || file.fileName.split('.').pop().toUpperCase(),
      remove: false,
      active: index === 0,
    })));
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
    if (busy) return;
    if (!editing && !upload.file && !bulkDrafts.length) return setNotice('Choose or drop a TTF or OTF font file.');
    if (editing && !editingFiles.some((file) => !file.remove) && !upload.file) return setNotice('A font family must keep at least one file.');
    if (!editing && !bulkDrafts.length && !duplicateFamily && !upload.image && !selectedUnsplash) return setNotice('Choose, drop, or search for a showcase image.');
    if (!upload.familyName.trim() && upload.file) setUpload((current) => ({ ...current, familyName: inferFamilyName(upload.file.name) }));
    setBusy(true);
    setUploadProgress({
      completed: 0,
      total: bulkDrafts.length || 1,
      current: editing ? 'Saving font family…' : 'Checking font files…',
    });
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
    format: upload.format,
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
    setUploadProgress((current) => ({
      ...current,
      current: editing ? 'Saving font family…' : `Adding ${draft.familyName || draft.file.name}…`,
    }));
    const data = draft.file ? await readFile(draft.file) : '';
    const familyKey = draft.familyName.toLowerCase().replace(/[^a-z0-9]+/g, '');
    const shouldIncludeImage = !editing && !seenFamilies.has(familyKey);
    const imageData = draft.image ? await readFile(draft.image) : '';
    const existingFiles = editing ? await Promise.all(editingFiles.map(async (file) => ({
      fileName: file.fileName,
      originalFileName: file.fileName,
      style: file.style,
      format: file.format,
      path: file.path,
      remove: file.remove,
      replacementData: '',
    }))) : [];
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
        format: draft.format,
        existingFiles,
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
      if (!response.ok) {
        setBusy(false);
        setUploadProgress({ completed: 0, total: 0, current: '' });
        return setNotice(result.error || 'Unable to upload the font.');
      }
      setFontList((current) => {
        if (editing) return current.map((font) => font.id === editing.id ? result.font : font);
        const existing = current.find((font) => font.id === result.font.id);
        if (existing) return current.map((font) => font.id === result.font.id ? { ...font, ...result.font } : font);
        return [result.font, ...current];
      });
      savedCount += 1;
      setUploadProgress((current) => ({ ...current, completed: savedCount }));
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
      const staged = validFiles.map((item, index) => ({
          key: `${item.name}-${item.lastModified}-${index}`,
          file: item,
          familyName: inferFamilyName(item.name),
          style: 'Regular',
          classification: 'Display',
          format: inferFormat(item.name),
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
        setUpload((current) => ({ ...current, file: accepted[0].file, familyName: accepted[0].familyName, style: accepted[0].style, classification: accepted[0].classification, format: accepted[0].format }));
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
      <header className="mb-[42px] flex items-end justify-between gap-[30px] max-md:flex-col max-md:items-start">
        <div>
          <span className="eyebrow dark"><i /> Collection manager</span>
          <h1 className="my-3 text-[clamp(54px,6vw,84px)] font-medium leading-[.86] tracking-[-.065em]"><span className="font-['Bricolage_Grotesque']">Your font</span> <em className="font-['Instrument_Serif'] font-normal text-[#f16a3d]">archive.</em></h1>
          <p className="m-0 max-w-[590px] text-[13px] leading-[1.7] text-[#706e67]">Review, rename, classify, and add families to the Font Showroom collection.</p>
        </div>
        <button type="button" onClick={openAddDrawer} className="inline-flex h-[43px] items-center justify-center gap-[9px] bg-[#20201e] px-[17px] text-[11px] text-white max-md:w-full [&>svg]:text-[#e7ff5f]"><FiPlus /> Add font</button>
      </header>

      <div className="mb-[18px] flex min-h-[62px] items-center justify-between border border-[rgba(32,32,30,.22)] px-4 max-md:flex-col max-md:items-start max-md:gap-3 max-md:py-[15px]">
        <label className="flex w-[55%] max-w-[440px] items-center gap-[10px] text-[#77756e] max-md:w-full"><FiSearch /><input className="w-full border-0 bg-transparent text-[12px] outline-0" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search fonts or classifications" /></label>
        <span className="font-['DM_Mono'] text-[9px] uppercase tracking-[.1em] text-[#77756e]">{filtered.length.toLocaleString()} font families</span>
      </div>
      {notice && <div className="mb-[18px] border border-[#bfc69a] bg-[#e7edcf] px-[14px] py-3 text-[11px] text-[#4c5b18]">{notice}</div>}

      <section className="border border-[rgba(32,32,30,.22)] bg-[#f7f4ed]">
        <div className="hidden min-h-[42px] grid-cols-[minmax(220px,1.6fr)_minmax(120px,.7fr)_minmax(65px,.35fr)_70px_72px] items-center gap-5 border-b border-[rgba(32,32,30,.22)] bg-[#e8e3da] px-5 font-['DM_Mono'] text-[7px] uppercase tracking-[.12em] text-[#77756e] md:grid">
          <span>Font family</span>
          <span>Classification</span>
          <span>Files</span>
          <span className="flex justify-center">Edit</span>
          <span className="flex justify-center">Delete</span>
        </div>
        {visible.map((font) => (
          <div className="grid min-h-[74px] grid-cols-[1fr_auto] items-center gap-5 border-b border-[rgba(32,32,30,.22)] px-5 py-3 text-[11px] md:grid-cols-[minmax(220px,1.6fr)_minmax(120px,.7fr)_minmax(65px,.35fr)_70px_72px] md:py-0" key={font.id}>
            <div className="flex min-w-0 items-center">
              {font.imageUrl ? <img className="mr-4 h-11 w-[74px] shrink-0 rounded-[2px] bg-[#d9d5cc] object-cover max-md:w-16" src={font.imageUrl} alt="" /> : <span className="mr-4 block h-11 w-[74px] shrink-0 rounded-[2px] bg-[#d9d5cc]" />}
              <AdminFontSample font={font} />
            </div>
            <span className="hidden w-max rounded-[20px] border border-[rgba(32,32,30,.22)] px-2 py-[5px] font-['DM_Mono'] text-[8px] uppercase tracking-[.07em] text-[#5d5b55] md:block">{font.classification}</span>
            <span className="hidden md:block">{font.files.length} {font.files.length === 1 ? 'file' : 'files'}</span>
            <button type="button" className="inline-flex items-center justify-center text-[10px] hover:text-[#f16a3d]" onClick={() => openEdit(font)} aria-label={`Edit ${font.displayName}`}><FiEdit2 /></button>
            <button type="button" className="inline-flex h-7 w-7 items-center justify-center text-red-700 hover:text-red-900" onClick={() => setDeleting(font)} aria-label={`Delete ${font.displayName}`}><FiTrash2 /></button>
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
        <div className="mt-[18px] flex items-center justify-end gap-3">
          <button type="button" className="h-[34px] min-w-[72px] border border-[rgba(32,32,30,.22)] bg-transparent text-[9px] uppercase tracking-[.08em] disabled:cursor-default disabled:opacity-35" disabled={listPage === 1} onClick={() => setListPage((page) => page - 1)}>Previous</button>
          <span className="font-['DM_Mono'] text-[8px] text-[#77756e]">{listPage} / {pageCount}</span>
          <div className="flex border border-[rgba(32,32,30,.22)]" aria-label="Rows per page">
            {[24, 50, 100].map((size) => (
              <button key={size} type="button" className={`h-[30px] min-w-[34px] border-l border-[rgba(32,32,30,.22)] px-[7px] text-[9px] first:border-l-0 ${rowsPerPage === size ? 'bg-[#20201e] text-[#e7ff5f]' : 'bg-transparent text-[#20201e]'}`} onClick={() => setRowsPerPage(size)}>{size}</button>
            ))}
          </div>
          <button type="button" className="h-[34px] min-w-[72px] border border-[rgba(32,32,30,.22)] bg-transparent text-[9px] uppercase tracking-[.08em] disabled:cursor-default disabled:opacity-35" disabled={listPage === pageCount} onClick={() => setListPage((page) => page + 1)}>Next</button>
        </div>
      )}

      {(adding || editing) && (
        <div className="fixed inset-0 z-[100] flex justify-end bg-black/60" role="presentation" onMouseDown={() => !busy && closeFontDrawer()}>
          <form className="relative flex h-screen w-[min(94vw,1500px)] flex-col bg-[#f5f1e9] shadow-[-25px_0_80px_rgba(0,0,0,.28)] max-md:w-[97vw]" onSubmit={submitUpload} onMouseDown={(event) => event.stopPropagation()}>
            {busy && uploadProgress.total > 0 && (
              <div
                className="absolute inset-0 z-50 flex items-center justify-center bg-[#f5f1e9]/95 px-6 backdrop-blur-[2px]"
                role="status"
                aria-live="polite"
                aria-label={editing ? 'Saving font changes' : 'Adding fonts to the collection'}
              >
                <div className="w-full max-w-[520px] border border-[rgba(32,32,30,.24)] bg-white p-8 shadow-[0_24px_80px_rgba(0,0,0,.18)]">
                  <div className="mb-6 flex items-start justify-between gap-6">
                    <div>
                      <p className="m-0 font-['DM_Mono'] text-[9px] uppercase tracking-[.13em] text-[#77756e]">{editing ? 'Saving changes' : 'Adding fonts'}</p>
                      <strong className="mt-2 block text-[28px] font-medium leading-none tracking-[-.045em]">{uploadProgress.current}</strong>
                    </div>
                    <span className="font-['DM_Mono'] text-[11px] text-[#77756e]">{uploadProgress.completed} / {uploadProgress.total}</span>
                  </div>
                  <div className="h-[7px] overflow-hidden bg-[#e3dfd5]" role="progressbar" aria-valuemin={0} aria-valuemax={uploadProgress.total} aria-valuenow={uploadProgress.completed}>
                    <div
                      className={`h-full bg-[#e7ff5f] transition-[width] duration-300 ${uploadProgress.completed === 0 ? 'w-[8%] animate-pulse' : ''}`}
                      style={uploadProgress.completed > 0 ? { width: `${(uploadProgress.completed / uploadProgress.total) * 100}%` } : undefined}
                    />
                  </div>
                  <p className="mb-0 mt-4 text-[11px] leading-normal text-[#77756e]">Please keep this drawer open until all fonts have been saved.</p>
                </div>
              </div>
            )}
            <header className="flex min-h-[105px] items-center justify-between border-b border-[rgba(32,32,30,.22)] px-[34px] py-[25px] max-md:px-[22px]">
              <h2 className="text-[36px] tracking-[-.05em]">{editing ? `Edit ${editing.displayName}` : 'Upload a font'}</h2>
              <button className="grid h-[30px] w-[30px] place-items-center rounded-full border border-[rgba(32,32,30,.22)]" type="button" onClick={closeFontDrawer}><FiX /></button>
            </header>
            {notice && <div className="border-b border-[#c9d39b] bg-[#e9efcf] px-[34px] py-[11px] text-[10px] text-[#465716]">{notice}</div>}
            <div className="grid min-h-0 flex-1 grid-cols-[minmax(280px,.75fr)_minmax(420px,1.25fr)] overflow-hidden max-md:grid-cols-1 max-md:overflow-y-auto">
              <section className="min-h-0 overflow-hidden border-r border-[rgba(32,32,30,.22)] p-[34px] max-md:overflow-visible max-md:border-b max-md:border-r-0 max-md:p-[22px]">
                {(editing || bulkDrafts.length <= 1) && <div className="mb-5 grid grid-cols-[minmax(0,1.4fr)_minmax(140px,1fr)] gap-3 max-sm:grid-cols-1">
                  <LabeledInput
                    label="Family name"
                    value={bulkDrafts.length ? (bulkDrafts[activeBulkIndex]?.familyName || '') : upload.familyName}
                    onChange={(event) => {
                      const familyName = event.target.value;
                      setUpload((current) => ({ ...current, familyName }));
                      if (bulkDrafts.length) setBulkDrafts((current) => current.map((draft) => ({ ...draft, familyName })));
                    }}
                  />
                  <CustomSelect
                    menuId="family-classification"
                    activeMenu={activeSelectMenu}
                    setActiveMenu={setActiveSelectMenu}
                    label="Classification"
                    value={bulkDrafts.length ? (bulkDrafts[activeBulkIndex]?.classification || 'Display') : upload.classification}
                    options={['Display', 'Serif', 'Sans serif', 'Slab serif', 'Script', 'Handwritten', 'Monospace']}
                    onChange={(classification) => {
                      setUpload((current) => ({ ...current, classification }));
                      if (bulkDrafts.length) setBulkDrafts((current) => current.map((draft) => ({ ...draft, classification })));
                    }}
                  />
                </div>}
                <span>{editing ? 'Add another style file' : 'Font files'}</span>
                <label className={`font-upload-zone ${dragTarget === 'font' ? 'dragging' : ''}`} onDragEnter={() => setDragTarget('font')} onDragOver={(event) => event.preventDefault()} onDragLeave={() => setDragTarget('')} onDrop={(event) => dropFile('font', event)}><FiUpload /><strong>{dragTarget === 'font' ? 'Drop font files here' : editing ? 'Optionally add TTF / OTF style' : 'Choose or drag one or more fonts'}</strong><small>{bulkDrafts.length ? `${bulkDrafts.length} files staged` : upload.file ? upload.file.name : editing ? `${editing.files.length} existing styles` : 'TTF / OTF · Up to 10 MB each'}</small>                <input type="file" multiple={!editing} accept=".ttf,.otf" onChange={(event) => { const files=[...(event.target.files||[])]; if(files.length){dropFile('font',{preventDefault(){},dataTransfer:{files}});} }} /></label>
                {editing && !!editingFiles.length && (
                  <div className="existing-font-files">
                    <div className="existing-font-files-heading"><span>{editingFiles.filter((file) => !file.remove).length} existing files</span><small>Edit, replace, or remove</small></div>
                    {editingFiles.map((file, index) => (
                      <FontFileRow
                        key={file.key}
                        item={file}
                        index={index}
                        active={Boolean(file.active)}
                        activeMenu={activeSelectMenu}
                        setActiveMenu={setActiveSelectMenu}
                        onSelect={() => setEditingFiles((current) => current.map((item, itemIndex) => ({ ...item, active: itemIndex === index })))}
                        onUpdate={(changes) => setEditingFiles((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, ...changes } : item))}
                        onRemove={() => setEditingFiles((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, remove: !item.remove } : item))}
                      />
                    ))}
                  </div>
                )}
                {!!bulkDrafts.length && (
                  <div className="bulk-font-queue">
                    <div className="bulk-font-queue-heading"><span>{bulkDrafts.length} files staged</span><small>Edit each row before committing</small></div>
                    {bulkDrafts.map((draft, index) => (
                      <FontFileRow
                        key={draft.key}
                        item={{ ...draft, fileName: draft.file.name }}
                        index={index}
                        active={activeBulkIndex === index}
                        activeMenu={activeSelectMenu}
                        setActiveMenu={setActiveSelectMenu}
                        onSelect={() => selectBulkDraft(index)}
                        onUpdate={(changes) => updateBulkDraft(index, changes)}
                        onRemove={() => setBulkDrafts((current) => current.filter((_, itemIndex) => itemIndex !== index))}
                        showFamilyFields={bulkDrafts.length > 1}
                        onFamilyChange={(familyName) => updateBulkDraft(index, { familyName })}
                        onClassificationChange={(classification) => updateBulkDraft(index, { classification })}
                      />
                    ))}
                  </div>
                )}
                {!bulkDrafts.length && (
                  <>
                    {!editing && duplicateFamily && <div className="duplicate-font-notice"><strong>{duplicateFamily.displayName} family found.</strong><span>This file will be added as a new style to the existing family. It will be rejected if the same file already exists.</span></div>}
                    {!editing && <div className="admin-form-row">
                      <CustomSelect
                        menuId="single-style"
                        activeMenu={activeSelectMenu}
                        setActiveMenu={setActiveSelectMenu}
                        label="Style"
                        value={upload.style}
                        options={['Thin', 'Light', 'Regular', 'Medium', 'Semi Bold', 'Bold', 'Extra Bold', 'Black', 'Italic']}
                        onChange={(style) => setUpload({ ...upload, style })}
                      />
                      <CustomSelect
                        menuId="single-format"
                        activeMenu={activeSelectMenu}
                        setActiveMenu={setActiveSelectMenu}
                        label="Format"
                        value={upload.format}
                        options={['OTF', 'TTF']}
                        onChange={(format) => setUpload({ ...upload, format })}
                      />
                    </div>}
                  </>
                )}
              </section>

              <section className="min-h-0 overflow-y-auto p-[34px] max-md:overflow-visible max-md:p-[22px]">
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
                    className="upload-live-preview sticky top-6 z-[2]"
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
            <footer className="flex min-h-[76px] items-center justify-between gap-[30px] border-t border-[rgba(32,32,30,.22)] bg-[#efebe3] px-[34px] py-[15px] max-md:flex-col max-md:items-stretch max-md:px-[22px]">
              <p className="m-0 max-w-[500px] text-[10px] leading-normal text-[#77756e]">Font files and images are stored in Firebase. Public previews update after a successful upload.</p>
              <button className="h-[43px] min-w-[210px] border-0 bg-[#20201e] px-4 text-[11px] text-white max-md:w-full" disabled={busy}>{busy ? 'Saving…' : editing ? 'Save font changes' : duplicateFamily ? `Add style to ${duplicateFamily.displayName}` : 'Add font to collection'}</button>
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
