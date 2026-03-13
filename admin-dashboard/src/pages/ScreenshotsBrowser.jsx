import { useState, useEffect, useRef, useCallback } from 'react';
import { db } from '../config/firebase';
import { collection, query, orderBy, limit, getDocs, startAfter, where, documentId, deleteDoc, doc } from 'firebase/firestore';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import { useAuthStore } from '../store/authStore';
import { format } from 'date-fns';

export default function ScreenshotsBrowser() {
  const [screenshots, setScreenshots] = useState([]);
  const [loading, setLoading] = useState(false);
  const [lastDoc, setLastDoc] = useState(null);
  const [hasMore, setHasMore] = useState(true);

  // Filters
  const [searchText, setSearchText] = useState('');
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [sortBy, setSortBy] = useState('newest'); // 'newest', 'oldest', 'size'

  // Selection
  const [selectedIds, setSelectedIds] = useState(new Set());

  // Infinite scroll ref
  const observer = useRef();
  const PAGE_SIZE = 20;

  const loadScreenshots = useCallback(async (isInitial = false) => {
    setLoading(true);
    let qBase = collection(db, 'screenshots');
    
    // Sort constraints
    let qSort = orderBy('timestamp', 'desc');
    if (sortBy === 'oldest') qSort = orderBy('timestamp', 'asc');
    else if (sortBy === 'size') qSort = orderBy('fileSizeKb', 'desc');

    // Filter constraints
    let constraints = [qSort];
    if (flaggedOnly) constraints.push(where('flagged', '==', true));
    if (searchText && searchText.trim() !== '') {
      // NOTE: Firestore text search is limited; simulating client side if needed, but doing basic equality here or relying on client-side filter
    }

    let q = query(qBase, ...constraints, limit(PAGE_SIZE));

    if (!isInitial && lastDoc) {
      q = query(qBase, ...constraints, startAfter(lastDoc), limit(PAGE_SIZE));
    }

    const snapshot = await getDocs(q);
    const docs = snapshot.docs;
    
    const newSc = docs.map(doc => ({ id: doc.id, ...doc.data() }));

    setScreenshots(prev => isInitial ? newSc : [...prev, ...newSc]);
    setLastDoc(docs[docs.length - 1]);
    setHasMore(docs.length === PAGE_SIZE);
    setLoading(false);
  }, [sortBy, flaggedOnly, lastDoc]);

  useEffect(() => {
    setScreenshots([]);
    setLastDoc(null);
    setHasMore(true);
    loadScreenshots(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sortBy, flaggedOnly]);

  const lastElementRef = useCallback((node) => {
    if (loading) return;
    if (observer.current) observer.current.disconnect();
    observer.current = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && hasMore) {
        loadScreenshots(false);
      }
    });
    if (node) observer.current.observe(node);
  }, [loading, hasMore, loadScreenshots]);

  const toggleSelect = (id) => {
    const newSet = new Set(selectedIds);
    if (newSet.has(id)) newSet.delete(id);
    else newSet.add(id);
    setSelectedIds(newSet);
  };

  const selectAllVisible = () => {
    const newSet = new Set(screenshots.map(s => s.id));
    setSelectedIds(newSet);
  };

  const clearSelection = () => setSelectedIds(new Set());

  const bulkDownload = async () => {
    if (selectedIds.size === 0) return;
    const zip = new JSZip();
    const folder = zip.folder(`bulk_download_${Date.now()}`);
    
    const selectedScreenshots = screenshots.filter(s => selectedIds.has(s.id));
    
    await Promise.all(selectedScreenshots.map(async (s, i) => {
      const resp = await fetch(s.screenshotUrl);
      const blob = await resp.blob();
      const dateStr = s.timestamp ? format(s.timestamp.toDate(), 'yyyy-MM-dd_HH-mm-ss') : `img_${i}`;
      folder.file(`${dateStr}.jpg`, blob);
    }));

    const content = await zip.generateAsync({ type: 'blob' });
    saveAs(content, `workwatch_bulk_${Date.now()}.zip`);
    clearSelection();
  };

  const bulkDelete = async () => {
    if (selectedIds.size === 0) return;
    if (!window.confirm(`Delete ${selectedIds.size} screenshots permanently?`)) return;

    for (const id of selectedIds) {
      await deleteDoc(doc(db, 'screenshots', id));
    }
    setScreenshots(prev => prev.filter(s => !selectedIds.has(s.id)));
    clearSelection();
  };

  return (
    <div className="browser-page">
      <header className="page-header">
        <h1>All Screenshots Browser</h1>
        <div className="toolbar">
          <input 
            type="text" 
            placeholder="Search by name..." 
            value={searchText} 
            onChange={e => setSearchText(e.target.value)}
            className="search-input"
          />
          <div className="filter-group">
            <label>
              <input type="checkbox" checked={flaggedOnly} onChange={e => setFlaggedOnly(e.target.checked)} />
              Flagged Only
            </label>
            <select value={sortBy} onChange={e => setSortBy(e.target.value)}>
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="size">Largest File Size</option>
            </select>
          </div>
        </div>
      </header>

      {selectedIds.size > 0 && (
        <div className="bulk-actions-bar">
          <span>{selectedIds.size} Selected</span>
          <button onClick={selectAllVisible}>Select All Visble</button>
          <button onClick={clearSelection}>Clear</button>
          <button onClick={bulkDownload} className="btn-primary">⬇️ Bulk Download</button>
          <button onClick={bulkDelete} className="btn-danger">🗑️ Bulk Delete</button>
        </div>
      )}

      <div className="browser-grid">
        {screenshots
          .filter(s => s.employeeName && s.employeeName.toLowerCase().includes(searchText.toLowerCase()))
          .map((s, idx) => {
            const isLast = idx === screenshots.length - 1;
            const isSelected = selectedIds.has(s.id);

            return (
              <div 
                ref={isLast ? lastElementRef : null} 
                key={s.id} 
                className={`shot-card ${isSelected ? 'selected' : ''}`}
                onClick={() => toggleSelect(s.id)}
              >
                <div className="shot-img">
                  <img src={s.screenshotUrl} loading="lazy" alt="screenshot" />
                  {isSelected && <div className="select-overlay">✔️</div>}
                  {s.flagged && <div className="flag-overlay">⚠️</div>}
                </div>
                <div className="shot-info">
                  <p className="emp">{s.employeeName}</p>
                  <p className="time">{s.timestamp ? format(s.timestamp.toDate(), 'PP HH:mm') : 'N/A'}</p>
                  <p className="size">{(s.fileSizeKb || 0)} KB</p>
                </div>
              </div>
            );
        })}
      </div>
      
      {loading && <p className="loading-text">Loading more...</p>}
      {!hasMore && screenshots.length > 0 && <p className="loading-text">End of results</p>}
    </div>
  );
}
