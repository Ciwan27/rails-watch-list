import React, { useState, useEffect, useCallback } from 'react';
import api from '../api/client';
import FinanceTable from '../components/finances/FinanceTable';
import FinanceChart from '../components/finances/FinanceChart';
import FinanceForm from '../components/finances/FinanceForm';
import UploadStatement from '../components/finances/UploadStatement';

const ENTITIES = ['Perso', 'Ali Baba Kebab'];
const MONTH_NAMES = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre',
];

export default function Finances() {
  const now = new Date();
  const [entity,  setEntity]  = useState('Perso');
  const [year,    setYear]    = useState(now.getFullYear());
  const [month,   setMonth]   = useState(now.getMonth() + 1);
  const [entries, setEntries] = useState([]);
  const [summary, setSummary] = useState([]);
  const [loading, setLoading] = useState(true);
  const [panel,   setPanel]   = useState(null); // 'manual' | 'ai' | null

  const fetchEntries = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/finances', {
        params: { entity, year, month },
      });
      setEntries(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [entity, year, month]);

  const fetchSummary = useCallback(async () => {
    try {
      const { data } = await api.get('/finances/summary', { params: { entity } });
      setSummary(data);
    } catch (err) {
      console.error(err);
    }
  }, [entity]);

  useEffect(() => { fetchEntries(); }, [fetchEntries]);
  useEffect(() => { fetchSummary(); }, [fetchSummary]);

  function handleManualSaved(entry, isUpdate) {
    if (isUpdate) {
      setEntries((prev) => prev.map((e) => (e.id === entry.id ? entry : e)));
    } else {
      if (entry.year === year && entry.month === month && entry.entity === entity) {
        setEntries((prev) => [entry, ...prev]);
      }
    }
    setPanel(null);
    fetchSummary();
  }

  function handleAiSaved(savedEntries) {
    const relevant = savedEntries.filter(
      (e) => e.year === year && e.month === month && e.entity === entity
    );
    if (relevant.length) setEntries((prev) => [...relevant, ...prev]);
    setPanel(null);
    fetchSummary();
  }

  function handleDeleted(id) {
    setEntries((prev) => prev.filter((e) => e.id !== id));
    fetchSummary();
  }

  function handleUpdated(entry, isUpdate) {
    if (isUpdate) setEntries((prev) => prev.map((e) => (e.id === entry.id ? entry : e)));
    else setEntries((prev) => [entry, ...prev]);
    fetchSummary();
  }

  // Export CSV
  function handleExport() {
    const params = new URLSearchParams({ entity, year, month });
    const token = localStorage.getItem('token');
    // Use fetch to trigger download with auth header
    fetch(`/api/finances/export?${params}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.blob())
      .then((blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `finances-${entity.replace(' ', '-')}-${year}-${String(month).padStart(2, '0')}.csv`;
        a.click();
        URL.revokeObjectURL(url);
      })
      .catch((err) => alert('Erreur export: ' + err.message));
  }

  const years = Array.from({ length: 5 }, (_, i) => now.getFullYear() - i);

  return (
    <div className="p-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold text-gray-100">Finances</h1>
          <p className="text-sm text-gray-500 mt-0.5">Suivi des entrées et sorties</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleExport}
            className="btn-ghost text-sm flex items-center gap-1.5"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            Export CSV
          </button>
          <button
            onClick={() => setPanel(panel === 'ai' ? null : 'ai')}
            className={panel === 'ai' ? 'btn-ghost text-sm' : 'btn-ghost text-sm border border-accent/40 text-accent'}
          >
            {panel === 'ai' ? 'Fermer IA' : 'Import IA'}
          </button>
          <button
            onClick={() => setPanel(panel === 'manual' ? null : 'manual')}
            className={panel === 'manual' ? 'btn-ghost text-sm' : 'btn-primary text-sm'}
          >
            {panel === 'manual' ? 'Annuler' : '+ Saisie'}
          </button>
        </div>
      </div>

      {/* Panels */}
      {panel === 'manual' && (
        <div className="card mb-6">
          <h2 className="text-sm font-semibold text-gray-300 mb-4">Nouvelle opération</h2>
          <FinanceForm onSaved={handleManualSaved} onCancel={() => setPanel(null)} />
        </div>
      )}
      {panel === 'ai' && (
        <div className="card mb-6">
          <h2 className="text-sm font-semibold text-gray-300 mb-4">
            Extraction automatique par IA
          </h2>
          <UploadStatement onSaved={handleAiSaved} />
        </div>
      )}

      {/* Chart */}
      <div className="card mb-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-gray-300">Évolution 6 mois — {entity}</h2>
        </div>
        {summary.length > 0 ? (
          <FinanceChart summary={summary} />
        ) : (
          <div className="h-40 flex items-center justify-center text-gray-600 text-sm">
            Aucune donnée
          </div>
        )}
      </div>

      {/* Filters + table */}
      <div className="card">
        <div className="flex items-center gap-3 mb-5 flex-wrap">
          {/* Entity tabs */}
          <div className="flex bg-gray-800 rounded-lg p-0.5">
            {ENTITIES.map((en) => (
              <button
                key={en}
                onClick={() => setEntity(en)}
                className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                  entity === en ? 'bg-primary text-white' : 'text-gray-400 hover:text-gray-200'
                }`}
              >
                {en}
              </button>
            ))}
          </div>

          <div className="flex gap-2 ml-auto">
            <select
              className="select text-sm w-32"
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
            >
              {MONTH_NAMES.map((m, i) => (
                <option key={i} value={i + 1}>{m}</option>
              ))}
            </select>
            <select
              className="select text-sm w-24"
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
            >
              {years.map((y) => <option key={y}>{y}</option>)}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-16 text-gray-600">
            <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            Chargement...
          </div>
        ) : (
          <FinanceTable
            entries={entries}
            onUpdated={handleUpdated}
            onDeleted={handleDeleted}
          />
        )}
      </div>
    </div>
  );
}
