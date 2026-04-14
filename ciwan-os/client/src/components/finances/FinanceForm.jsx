import React, { useState, useEffect } from 'react';
import api from '../../api/client';

const ENTITIES = ['Perso', 'Ali Baba Kebab'];

export default function FinanceForm({ onSaved, initial, onCancel }) {
  const [entity, setEntity] = useState(initial?.entity || 'Perso');
  const [type,   setType]   = useState(initial?.type   || 'out');
  const [amount, setAmount] = useState(initial?.amount ? String(initial.amount) : '');
  const [label,  setLabel]  = useState(initial?.label  || '');
  const [date,   setDate]   = useState(
    initial?.date
      ? initial.date.slice(0, 10)
      : new Date().toISOString().slice(0, 10)
  );
  const [saving, setSaving] = useState(false);
  const [error,  setError]  = useState('');

  useEffect(() => {
    if (initial) {
      setEntity(initial.entity);
      setType(initial.type);
      setAmount(String(initial.amount));
      setLabel(initial.label);
      setDate(initial.date.slice(0, 10));
    }
  }, [initial]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = { entity, type, amount: parseFloat(amount), label, date };
      let data;
      if (initial?.id) {
        ({ data } = await api.put(`/finances/${initial.id}`, payload));
      } else {
        ({ data } = await api.post('/finances', payload));
      }
      onSaved?.(data, !!initial?.id);
    } catch (err) {
      setError(err.response?.data?.error || 'Erreur');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-gray-400 mb-1">Entité</label>
          <select className="select text-sm" value={entity} onChange={(e) => setEntity(e.target.value)}>
            {ENTITIES.map((en) => <option key={en}>{en}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-400 mb-1">Type</label>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setType('in')}
              className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors border ${
                type === 'in'
                  ? 'bg-green-900/60 border-green-700 text-green-300'
                  : 'border-gray-700 text-gray-500 hover:border-green-800'
              }`}
            >
              Entrée
            </button>
            <button
              type="button"
              onClick={() => setType('out')}
              className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors border ${
                type === 'out'
                  ? 'bg-red-900/60 border-red-700 text-red-300'
                  : 'border-gray-700 text-gray-500 hover:border-red-800'
              }`}
            >
              Sortie
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-gray-400 mb-1">Montant (€)</label>
          <input
            className="input text-sm"
            type="number"
            step="0.01"
            min="0"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
            placeholder="0.00"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-400 mb-1">Date</label>
          <input
            className="input text-sm"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-400 mb-1">Libellé</label>
        <input
          className="input text-sm"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          required
          placeholder="Description de l'opération..."
        />
      </div>

      {error && <p className="text-red-400 text-sm">{error}</p>}

      <div className="flex gap-2 justify-end">
        {onCancel && (
          <button type="button" onClick={onCancel} className="btn-ghost text-sm">
            Annuler
          </button>
        )}
        <button type="submit" className="btn-primary text-sm" disabled={saving}>
          {saving ? 'Enregistrement...' : initial?.id ? 'Mettre à jour' : 'Ajouter'}
        </button>
      </div>
    </form>
  );
}
