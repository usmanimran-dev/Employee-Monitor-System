import { useMemo } from 'react';
import { useDataStore } from '../store/dataStore';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, PieChart, Pie, Cell } from 'recharts';
import Papa from 'papaparse';
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import { format, isToday, isThisWeek } from 'date-fns';

const COLORS = ['#1A73E8', '#00C853', '#FFA000', '#EF4444', '#8B5CF6'];

export default function Reports() {
  const { employees, screenshots } = useDataStore();

  const dailyData = useMemo(() => {
    const counts = {};
    screenshots.forEach(s => {
      if (s.timestamp && isToday(s.timestamp.toDate())) {
        counts[s.employeeId] = (counts[s.employeeId] || 0) + 1;
      }
    });
    return employees.map(e => ({ name: e.name, count: counts[e.employeeId] || 0 }));
  }, [employees, screenshots]);

  const flaggedShots = useMemo(() => screenshots.filter(s => s.flagged), [screenshots]);

  const storageData = useMemo(() => {
    const usages = {};
    screenshots.forEach(s => {
      usages[s.employeeId] = (usages[s.employeeId] || 0) + (s.fileSizeKb || 0);
    });
    return employees.map((e, index) => ({ 
      name: e.name, 
      value: usages[e.employeeId] || 0,
      color: COLORS[index % COLORS.length]
    })).filter(d => d.value > 0);
  }, [employees, screenshots]);

  const exportCSV = (data, filename) => {
    const csv = Papa.unparse(data);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
  };

  const exportPDF = (title, headers, rows, filename) => {
    const doc = new jsPDF();
    doc.text(title, 14, 15);
    doc.autoTable({ head: [headers], body: rows, startY: 20 });
    doc.save(filename);
  };

  const handleExportDailyCSV = () => exportCSV(dailyData, 'daily_activity.csv');
  const handleExportDailyPDF = () => exportPDF('Daily Activity Report', ['Employee', 'Screenshots'], dailyData.map(d => [d.name, d.count]), 'daily_activity.pdf');

  return (
    <div className="reports-page">
      <header className="page-header">
        <h1>Detailed Reports</h1>
      </header>
      
      <div className="report-section">
        <div className="report-header">
          <h2>Daily Activity</h2>
          <div>
            <button onClick={handleExportDailyCSV}>Export CSV</button>
            <button onClick={handleExportDailyPDF}>Export PDF</button>
          </div>
        </div>
        <div className="chart-container" style={{ height: 300 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={dailyData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="count" fill="#1A73E8" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="report-section">
        <h2>Flagged Screenshots</h2>
        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Employee</th>
                <th>Reason</th>
                <th>Thumbnail</th>
              </tr>
            </thead>
            <tbody>
              {flaggedShots.map(s => (
                <tr key={s.id}>
                  <td>{s.timestamp ? format(s.timestamp.toDate(), 'PP HH:mm') : ''}</td>
                  <td>{s.employeeName}</td>
                  <td>{s.flagReason}</td>
                  <td><img src={s.screenshotUrl} alt="flagged" height="40" /></td>
                </tr>
              ))}
              {flaggedShots.length === 0 && <tr><td colSpan="4">No flagged screenshots.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
      
      <div className="report-section">
        <h2>Storage Usage</h2>
        <div className="chart-container" style={{ height: 300 }}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={storageData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={100} label>
                {storageData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip formatter={(val) => `${(val/1024).toFixed(2)} MB`} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
