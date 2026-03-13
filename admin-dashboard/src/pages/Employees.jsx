import { useState } from 'react';
import { useDataStore } from '../store/dataStore';
import { db } from '../config/firebase';
import { collection, doc, setDoc, updateDoc, deleteDoc, getDocs, query, where, writeBatch } from 'firebase/firestore';
import { QRCodeSVG } from 'qrcode.react';
import { format } from 'date-fns';

export default function Employees() {
  const { employees } = useDataStore();
  const [modalOpen, setModalOpen] = useState(false);
  const [formData, setFormData] = useState({ name: '', department: '', email: '' });
  const [generatedId, setGeneratedId] = useState(null);

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    const newId = `EMP_${Date.now().toString().slice(-6)}`;
    
    await setDoc(doc(db, 'employees', newId), {
      employeeId: newId,
      name: formData.name,
      department: formData.department,
      email: formData.email,
      deviceToken: '',
      isActive: true,
      lastSeen: null,
      setupCompletedAt: null,
      deviceModel: '',
      androidVersion: '',
    });
    
    setGeneratedId(newId);
    setFormData({ name: '', department: '', email: '' });
  };

  const toggleActive = async (emp) => {
    // Setting isActive triggers Firestore listener on the Android device
    // which in turn starts/stops the ForegroundService
    await updateDoc(doc(db, 'employees', emp.id), {
      isActive: !emp.isActive
    });
  };

  const handleDelete = async (emp) => {
    if (!window.confirm(`Delete ${emp.name} AND all their screenshots? This cannot be undone.`)) return;
    
    // Batch delete screenshots
    const q = query(collection(db, 'screenshots'), where('employeeId', '==', emp.employeeId));
    const snaps = await getDocs(q);
    const batch = writeBatch(db);
    snaps.forEach(d => batch.delete(d.ref));
    
    // Delete employee doc
    batch.delete(doc(db, 'employees', emp.id));
    await batch.commit();
    // (Note: actual Storage files should technically be deleted via a Cloud Function or manually iterating storage refs)
  };

  return (
    <div className="employees-page">
      <header className="page-header">
        <h1>Employee Management</h1>
        <button onClick={() => setModalOpen(true)} className="btn-primary">+ Add Employee</button>
      </header>

      <div className="table-wrapper">
        <table className="data-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Department</th>
              <th>Email</th>
              <th>Status</th>
              <th>Last Seen</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {employees.map(e => (
              <tr key={e.id}>
                <td>{e.name}<br/><small>{e.deviceModel}</small></td>
                <td>{e.department}</td>
                <td>{e.email}</td>
                <td>
                  <span className={`badge ${e.setupCompletedAt ? (e.isActive ? 'active' : 'inactive') : 'pending'}`}>
                    {!e.setupCompletedAt ? 'Pending Setup' : (e.isActive ? 'Active' : 'Offline/Deactivated')}
                  </span>
                </td>
                <td>{e.lastSeen ? format(e.lastSeen.toDate(), 'PP HH:mm') : 'Never'}</td>
                <td className="actions-cell">
                  <button onClick={() => toggleActive(e)}>
                    {e.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                  <button onClick={() => handleDelete(e)} className="btn-danger">Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="modal-backdrop" onClick={() => { setModalOpen(false); setGeneratedId(null); }}>
          <div className="modal-content prompt-modal" onClick={e => e.stopPropagation()}>
            {!generatedId ? (
              <form onSubmit={handleAddSubmit}>
                <h3>Add New Employee</h3>
                <input required placeholder="Full Name" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
                <input required placeholder="Department" value={formData.department} onChange={e => setFormData({...formData, department: e.target.value})} />
                <input required type="email" placeholder="Email Address" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} />
                <div className="modal-actions">
                  <button type="submit" className="btn-primary">Generate QR Config</button>
                  <button type="button" onClick={() => setModalOpen(false)}>Cancel</button>
                </div>
              </form>
            ) : (
              <div className="qr-container">
                <h3>Scan on Corporate Device</h3>
                <p>Employee ID: <strong>{generatedId}</strong></p>
                <div className="qr-box">
                  <QRCodeSVG value={JSON.stringify({ empId: generatedId })} size={200} />
                </div>
                <div className="modal-actions">
                  <button className="btn-primary" onClick={() => alert('Email integration requires Cloud Function backend.')}>Send via Email</button>
                  <button onClick={() => { setModalOpen(false); setGeneratedId(null); }}>Done</button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
