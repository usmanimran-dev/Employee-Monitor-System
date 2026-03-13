import { useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { useDataStore } from '../store/dataStore';
import { format, differenceInMinutes, isToday } from 'date-fns';

export default function Dashboard() {
  const { role, user } = useAuthStore();
  const { employees, screenshots, startListening, stopListening } = useDataStore();
  const navigate = useNavigate();

  useEffect(() => {
    startListening(role, user.uid);
    return () => {
      // Don't necessarily stop listening if just navigating around, but good for cleanup
      // stopListening();
    };
  }, [role, user, startListening]);

  const { online, idle, offline } = useMemo(() => {
    let o = 0, i = 0, f = 0;
    employees.forEach(emp => {
      if (!emp.lastSeen) {
        f++;
        return;
      }
      const diff = differenceInMinutes(new Date(), emp.lastSeen.toDate());
      if (diff < 45) o++;
      else if (diff < 240) i++; // 4 hours
      else f++;
    });
    return { online: o, idle: i, offline: f };
  }, [employees]);

  const screenshotsToday = useMemo(() => {
    return screenshots.filter(s => s.timestamp && isToday(s.timestamp.toDate())).length;
  }, [screenshots]);

  const storageUsedKb = useMemo(() => {
    return screenshots.reduce((sum, s) => sum + (s.fileSizeKb || 0), 0);
  }, [screenshots]);

  const getStatusColor = (lastSeen) => {
    if (!lastSeen) return 'red';
    const diff = differenceInMinutes(new Date(), lastSeen.toDate());
    if (diff < 45) return 'green';
    if (diff < 240) return 'yellow';
    return 'red';
  };

  return (
    <div className="dashboard">
      <header className="page-header">
        <h1>Overview</h1>
      </header>
      
      <section className="stats-grid">
        <div className="stat-card">
          <h3>Total Employees</h3>
          <p className="stat-value">{employees.length}</p>
          <div className="stat-subtitle">
            <span style={{color: 'green'}}>● {online}</span>
            <span style={{color: 'yellow'}}>● {idle}</span>
            <span style={{color: 'red'}}>● {offline}</span>
          </div>
        </div>
        <div className="stat-card">
          <h3>Screenshots Today</h3>
          <p className="stat-value">{screenshotsToday}</p>
        </div>
        <div className="stat-card">
          <h3>Storage Used (Recent)</h3>
          <p className="stat-value">{(storageUsedKb / 1024).toFixed(2)} MB</p>
        </div>
      </section>

      <section className="dashboard-grid">
        <div className="panel employees-panel">
          <h2>Live Employees</h2>
          <div className="employee-cards">
            {employees.map(emp => {
              const latestScreenshot = screenshots.find(s => s.employeeId === emp.employeeId);
              const color = getStatusColor(emp.lastSeen);
              return (
                <div key={emp.id} className="employee-card" onClick={() => navigate(`/employee/${emp.employeeId}`)}>
                  <div className="card-header">
                    <span className={`status-dot ${color}`}></span>
                    <h4>{emp.name}</h4>
                  </div>
                  <div className="card-body">
                    <p>Last seen: {emp.lastSeen ? format(emp.lastSeen.toDate(), 'HH:mm') : 'N/A'}</p>
                    {latestScreenshot && (
                      <div className="thumbnail-container">
                        <img src={latestScreenshot.screenshotUrl} alt="Latest" loading="lazy" />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="sidebar-panels">
          <div className="panel gallery-panel">
            <h2>Recent Screenshots</h2>
            <div className="recent-gallery">
              {screenshots.slice(0, 12).map(s => (
                <img key={s.id} src={s.screenshotUrl} alt="recent" className="gallery-thumb" loading="lazy" />
              ))}
            </div>
          </div>
          <div className="panel alerts-panel">
            <h2>Alerts</h2>
            <ul className="alerts-list">
              {employees.filter(e => getStatusColor(e.lastSeen) !== 'green').map(e => (
                <li key={`alert-${e.id}`}>
                  ⚠️ {e.name} is {getStatusColor(e.lastSeen) === 'red' ? 'offline' : 'idle'}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
