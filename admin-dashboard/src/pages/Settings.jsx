import { useState, useEffect } from 'react';
import { db } from '../config/firebase';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';

export default function Settings() {
  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchConfig = async () => {
      const snap = await getDoc(doc(db, 'system', 'config'));
      if (snap.exists()) setConfig(snap.data());
      else {
        // Defaults
        const def = {
          minIntervalMins: 10,
          maxIntervalMins: 20,
          workHoursStart: '09:00',
          workHoursEnd: '18:00',
          timezone: 'UTC',
          weekendCapture: false,
          idleThresholdMins: 45,
          retentionDays: 90,
          emailAlerts: true,
          adminEmails: '',
        };
        await setDoc(doc(db, 'system', 'config'), def);
        setConfig(def);
      }
      setLoading(false);
    };
    fetchConfig();
  }, []);

  const handleChange = (field, val) => {
    setConfig(c => ({...c, [field]: val}));
  };

  const handleSave = async () => {
    await updateDoc(doc(db, 'system', 'config'), config);
    alert('Config saved!');
  };

  const exportConfig = () => {
    const json = JSON.stringify(config, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'workwatch_config.json';
    a.click();
  };

  if (loading) return <div>Loading config...</div>;

  return (
    <div className="settings-page">
      <header className="page-header">
        <h1>System Settings</h1>
        <div>
          <button onClick={exportConfig}>Export JSON</button>
          <button onClick={handleSave} className="btn-primary">Save Changes</button>
        </div>
      </header>
      
      <div className="settings-grid">
        <section className="panel settings-group">
          <h2>Capture Frequency</h2>
          <label>
            Min Interval (mins):
            <input type="number" value={config.minIntervalMins} onChange={e => handleChange('minIntervalMins', parseInt(e.target.value))} />
          </label>
          <label>
            Max Interval (mins):
            <input type="number" value={config.maxIntervalMins} onChange={e => handleChange('maxIntervalMins', parseInt(e.target.value))} />
          </label>
        </section>

        <section className="panel settings-group">
          <h2>Operational Hours</h2>
          <label>
            Work Day Start:
            <input type="time" value={config.workHoursStart} onChange={e => handleChange('workHoursStart', e.target.value)} />
          </label>
          <label>
            Work Day End:
            <input type="time" value={config.workHoursEnd} onChange={e => handleChange('workHoursEnd', e.target.value)} />
          </label>
          <label>
            <input type="checkbox" checked={config.weekendCapture} onChange={e => handleChange('weekendCapture', e.target.checked)} />
            Enable Weekend Captures
          </label>
        </section>

        <section className="panel settings-group">
          <h2>System Management</h2>
          <label>
            Idle Threshold (mins):
            <input type="number" value={config.idleThresholdMins} onChange={e => handleChange('idleThresholdMins', parseInt(e.target.value))} />
          </label>
          <label>
            Data Retention (days):
            <input type="number" value={config.retentionDays} onChange={e => handleChange('retentionDays', parseInt(e.target.value))} />
          </label>
          <label>
            <input type="checkbox" checked={config.emailAlerts} onChange={e => handleChange('emailAlerts', e.target.checked)} />
            Enable Email Alerts for failures
          </label>
        </section>
      </div>

      <div className="panel" style={{ marginTop: '2rem' }}>
        <h2>Admin Roles & Account Management</h2>
        <p>Admin users are managed via Firebase Auth. To set roles (superadmin, manager, it_admin, viewer), you must manually set the role field in the \`admins\` Firestore collection matching the user UID.</p>
        <button disabled title="Requires Cloud Function">Invite New Admin</button>
      </div>
    </div>
  );
}
