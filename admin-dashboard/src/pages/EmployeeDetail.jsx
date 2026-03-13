import { useState, useEffect, useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { db } from '../config/firebase';
import { collection, query, where, orderBy, getDocs, updateDoc, doc } from 'firebase/firestore';
import { format, isToday, isThisWeek, isThisMonth, startOfDay, endOfDay } from 'date-fns';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { useAuthStore } from '../store/authStore';
import { useDataStore } from '../store/dataStore';

export default function EmployeeDetail() {
  const { id } = useParams();
  const { employees } = useDataStore();
  const employee = employees.find(e => e.employeeId === id) || null;
  
  const [screenshots, setScreenshots] = useState([]);
  const [filter, setFilter] = useState('today'); // today, week, month, all
  const [loading, setLoading] = useState(false);
  
  const [selectedImg, setSelectedImg] = useState(null);
  const [flagModal, setFlagModal] = useState({ open: false, imgId: null, reason: '' });

  useEffect(() => {
    if (!id) return;
    const fetchScreenshots = async () => {
      setLoading(true);
      try {
        const q = query(
          collection(db, 'screenshots'),
          where('employeeId', '==', id),
          orderBy('timestamp', 'desc')
        );
        const sn = await getDocs(q);
        const data = sn.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setScreenshots(data);
      } catch (err) {
        console.error(err);
      }
      setLoading(false);
    };
    fetchScreenshots();
  }, [id]);

  const filteredScreenshots = useMemo(() => {
    return screenshots.filter(s => {
      if (!s.timestamp) return false;
      const date = s.timestamp.toDate();
      if (filter === 'today') return isToday(date);
      if (filter === 'week') return isThisWeek(date);
      if (filter === 'month') return isThisMonth(date);
      return true;
    });
  }, [screenshots, filter]);

  const heatmapData = useMemo(() => {
    const hours = Array(24).fill(0);
    filteredScreenshots.forEach(s => {
      if (s.timestamp) {
        hours[s.timestamp.toDate().getHours()]++;
      }
    });
    return hours.map((count, hour) => ({ hour: `${hour}:00`, count }));
  }, [filteredScreenshots]);

  const flagScreenshot = async () => {
    if (!flagModal.imgId) return;
    try {
      const ref = doc(db, 'screenshots', flagModal.imgId);
      await updateDoc(ref, {
        flagged: true,
        flagReason: flagModal.reason
      });
      setScreenshots(prev => prev.map(s => s.id === flagModal.imgId ? { ...s, flagged: true, flagReason: flagModal.reason } : s));
    } catch (err) {
      console.error(err);
    }
    setFlagModal({ open: false, imgId: null, reason: '' });
  };

  const downloadSingle = async (url, filename) => {
    const response = await fetch(url);
    const blob = await response.blob();
    saveAs(blob, filename);
  };

  const downloadZip = async () => {
    if (filteredScreenshots.length === 0) return;
    const zip = new JSZip();
    const folder = zip.folder(`screenshots_${id}_${filter}`);
    
    // Process in parallel with promise.all
    await Promise.all(filteredScreenshots.map(async (s, i) => {
      const resp = await fetch(s.screenshotUrl);
      const blob = await resp.blob();
      const dateStr = s.timestamp ? format(s.timestamp.toDate(), 'yyyy-MM-dd_HH-mm-ss') : `img_${i}`;
      folder.file(`${dateStr}.jpg`, blob);
    }));

    const content = await zip.generateAsync({ type: 'blob' });
    saveAs(content, `screenshots_${id}_${filter}.zip`);
  };

  if (!employee) return <div>Employee not found</div>;

  return (
    <div className="employee-detail">
      <header className="profile-header">
        <div className="profile-info">
          <h2>{employee.name}</h2>
          <p>{employee.department} | {employee.deviceModel} | Android {employee.androidVersion}</p>
          <p className="subtitle">Setup: {employee.setupCompletedAt ? format(employee.setupCompletedAt.toDate(), 'PPP') : 'N/A'}</p>
        </div>
        <div className="profile-actions">
          <button onClick={downloadZip} className="btn-primary">Download ({filteredScreenshots.length}) as ZIP</button>
        </div>
      </header>

      <div className="detail-grid">
        <div className="heatmap-panel">
          <h3>Activity Heatmap ({filter})</h3>
          <div className="chart-container">
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={heatmapData}>
                <XAxis dataKey="hour" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" fill="#1A73E8" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="gallery-section">
        <div className="gallery-filters">
          <button className={filter === 'today' ? 'active' : ''} onClick={() => setFilter('today')}>Today</button>
          <button className={filter === 'week' ? 'active' : ''} onClick={() => setFilter('week')}>This Week</button>
          <button className={filter === 'month' ? 'active' : ''} onClick={() => setFilter('month')}>This Month</button>
          <button className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>All Time</button>
        </div>

        {loading ? <p>Loading screenshots...</p> : (
          <div className="screenshot-grid">
            {filteredScreenshots.map(s => (
              <div key={s.id} className={`screenshot-card ${s.flagged ? 'flagged' : ''}`}>
                <img src={s.screenshotUrl} alt="screenshot" loading="lazy" onClick={() => setSelectedImg(s)} />
                <div className="card-overlay">
                  <span>{s.timestamp ? format(s.timestamp.toDate(), 'HH:mm') : ''}</span>
                  <div className="actions">
                    <button onClick={() => setFlagModal({ open: true, imgId: s.id, reason: '' })}>⚠️</button>
                    <button onClick={() => downloadSingle(s.screenshotUrl, `scr_${s.id}.jpg`)}>⬇️</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Full Size Modal */}
      {selectedImg && (
        <div className="modal-backdrop" onClick={() => setSelectedImg(null)}>
          <div className="modal-content image-modal" onClick={e => e.stopPropagation()}>
            <img src={selectedImg.screenshotUrl} alt="full" />
            <div className="image-meta">
              <p>Time: {selectedImg.timestamp ? format(selectedImg.timestamp.toDate(), 'PPpp') : 'N/A'}</p>
              <p>Foreground App: {selectedImg.appInForeground || 'Unknown'}</p>
              {selectedImg.flagged && <p className="flag-warn">FLAGGED: {selectedImg.flagReason}</p>}
            </div>
            <button className="close-btn" onClick={() => setSelectedImg(null)}>X</button>
          </div>
        </div>
      )}

      {/* Flag Modal */}
      {flagModal.open && (
        <div className="modal-backdrop">
          <div className="modal-content prompt-modal" onClick={e => e.stopPropagation()}>
             <h3>Flag Screenshot</h3>
             <textarea 
               placeholder="Reason for flagging..." 
               value={flagModal.reason}
               onChange={e => setFlagModal(prev => ({ ...prev, reason: e.target.value }))}
             />
             <div className="modal-actions">
               <button onClick={flagScreenshot} className="btn-danger">Flag</button>
               <button onClick={() => setFlagModal({ open: false, imgId: null, reason: '' })}>Cancel</button>
             </div>
          </div>
        </div>
      )}
    </div>
  );
}
