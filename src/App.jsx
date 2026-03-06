import React, { useState } from 'react';
import { Plus, Trash2, Download, ShieldCheck, Building2, Package, AlertCircle, Settings, FileCode } from 'lucide-react';
import { generateInvoiceData, exportToExcel, generateTallyXML } from './utils/generator';
import './App.css';

const APP_PASSWORD = "ANKIT";

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [passInput, setPassInput] = useState("");
  const [error, setError] = useState(null);

  const [config, setConfig] = useState({ startInvoice: '1001', startDate: '', endDate: '' });
  const [parties, setParties] = useState([{ name: '', gstin: '', budget: '', isWithinState: true }]);
  const [hsnList, setHsnList] = useState([{ id: '', price: '', totalValue: '', rate: '18' }]);

  const handleLogin = (e) => {
    e.preventDefault();
    if (passInput === APP_PASSWORD) setIsAuthenticated(true);
    else alert("Incorrect Password");
  };

  const handleAction = (type) => {
    setError(null);
    try {
      if (!config.startDate || !config.endDate) throw new Error("Please select a date range.");
      const data = generateInvoiceData(config, parties, hsnList);
      if (type === 'excel') exportToExcel(data);
      else generateTallyXML(data);
    } catch (err) {
      setError(err.message);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="center-wrapper">
        <form className="auth-card" onSubmit={handleLogin}>
          <div className="auth-icon"><ShieldCheck size={44} /></div>
          <h2>System Restricted</h2>
          <input type="password" placeholder="Enter Password" value={passInput} onChange={e => setPassInput(e.target.value)} autoFocus />
          <button type="submit">Unlock System</button>
        </form>
      </div>
    );
  }

  return (
    <div className="center-wrapper">
      <div className="main-container">
        <header className="hero-section">
          <h1>B2B Sheet Generator</h1>
          <p>Tally-Compatible Billing & Distribution Engine</p>
        </header>

        {error && <div className="error-alert"><AlertCircle size={20} /> <span>{error}</span></div>}

        <div className="stack">
          {/* Config Section */}
          <section className="glass-card">
            <h3 className="section-title"><Settings size={18} /> 1. Global Configuration</h3>
            <div className="grid-2 mt-20">
              <input value={config.startInvoice} onChange={e => setConfig({ ...config, startInvoice: e.target.value })} placeholder="Start Invoice No." />
              <div className="grid-2">
                <input type="date" onChange={e => setConfig({ ...config, startDate: e.target.value })} />
                <input type="date" onChange={e => setConfig({ ...config, endDate: e.target.value })} />
              </div>
            </div>
          </section>

          {/* Parties Section */}
          <section className="glass-card">
            <div className="flex-between">
              <h3 className="section-title"><Building2 size={18} /> 2. Parties & Budgets</h3>
              <button className="add-pill" onClick={() => setParties([...parties, { name: '', gstin: '', budget: '', isWithinState: true }])}>+ Add Party</button>
            </div>
            {parties.map((p, i) => (
              <div key={i} className="list-item mt-20">
                <div className="grid-3">
                  <input placeholder="Party Name" value={p.name} onChange={e => { const n = [...parties]; n[i].name = e.target.value; setParties(n); }} />
                  <input placeholder="GSTIN" value={p.gstin} onChange={e => { const n = [...parties]; n[i].gstin = e.target.value; setParties(n); }} />
                  <input type="number" placeholder="Budget" value={p.budget} onChange={e => { const n = [...parties]; n[i].budget = e.target.value; setParties(n); }} />
                </div>
                <div className="grid-item-footer">
                  <select value={p.isWithinState} onChange={e => { const n = [...parties]; n[i].isWithinState = e.target.value === 'true'; setParties(n); }}>
                    <option value="true">Intra-State (CGST/SGST)</option>
                    <option value="false">Inter-State (IGST)</option>
                  </select>
                  <button className="del-btn" onClick={() => setParties(parties.filter((_, idx) => idx !== i))}><Trash2 size={16} /></button>
                </div>
              </div>
            ))}
          </section>

          {/* HSN Section */}
          <section className="glass-card">
            <div className="flex-between">
              <h3 className="section-title"><Package size={18} /> 3. HSN Master</h3>
              <button className="add-pill" onClick={() => setHsnList([...hsnList, { id: '', price: '', totalValue: '', rate: '18' }])}>+ New HSN</button>
            </div>
            {hsnList.map((h, i) => (
              <div key={i} className="list-item mt-20">
                <div className="grid-4">
                  <input placeholder="HSN Code" value={h.id} onChange={e => { const n = [...hsnList]; n[i].id = e.target.value; setHsnList(n); }} />
                  <input type="number" placeholder="Rate %" value={h.rate} onChange={e => { const n = [...hsnList]; n[i].rate = e.target.value; setHsnList(n); }} />
                  <input type="number" placeholder="Price" value={h.price} onChange={e => { const n = [...hsnList]; n[i].price = e.target.value; setHsnList(n); }} />
                  <div className="flex-gap">
                    <input type="number" placeholder="Stock" value={h.totalValue} onChange={e => { const n = [...hsnList]; n[i].totalValue = e.target.value; setHsnList(n); }} />
                    <button className="del-btn" onClick={() => setHsnList(hsnList.filter((_, idx) => idx !== i))}><Trash2 size={16} /></button>
                  </div>
                </div>
              </div>
            ))}
          </section>

          {/* Buttons */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
            <button className="primary-download" onClick={() => handleAction('excel')}>
              <Download size={20} /> View Excel
            </button>
            <button className="primary-download" style={{ background: '#10b981' }} onClick={() => handleAction('xml')}>
              <FileCode size={20} /> Tally XML
            </button>
           
          </div>
           <a href="https://www.linkedin.com/in/ankit-chourasia-b4942b23b?utm_source=share_via&utm_content=profile&utm_medium=member_android">

              <p style={{ textAlign: 'center', color: '#5996ec', fontSize: '1 rem' }}>
                Developed by  Ankit Chourasia
              </p>
            </a>
        </div>
      </div>
    </div>
  );
}