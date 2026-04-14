import React, { useState } from 'react';
import api from '../../api/client';
import FinanceForm from './FinanceForm';

function formatAmount(amount, type) {
  const formatted = Number(amount).toLocaleString('fr-FR', {
    style: 'currency', currency: 'EUR',
  });
  return type === 'in' ? `+${formatted}` : `-${formatted}`;
}

function formatDate(str) {
  return new Date(str).toLocaleDateString('fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
  });
}

export default function FinanceTable({ entries, onUpdated, onDeleted }) {
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const totalIn  = entries.filter(e => e.type === 'in').reduce((s, e) => s + Number(e.amount), 0);
  const totalOut = entries.filter(e => e.type === 'out').reduce((s, e) => s + Number(e.amount), 0);
  const balance  = totalIn - totalOut;

  async function handleDelete(id) {
    if (!confirm('Supprimer cette opération ?')) return;
    setDeleting(id);
    try {
      await api.delete(`/finances/${id}`);
      onDeleted?.(id);
    } catch (err) {
      alert(err.response?.data?.error || 'Erreur');
    } finally {
      setDeleting(null);
    }
  }

  function handleSaved(entry, isUpdate) {
    onUpdated?.(entry, isUpdate);
    setEditing(null);
  }

  if (!entries.length) {
    return (
      <div className="text-center py-16 text-gray-600">
        <p>Aucune opération pour cette période</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Totals */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-green-950/40 border border-green-900/40 rounded-xl px-4 py-3">
          <p className="text-xs text-gray-500 mb-1">Total entrées</p>
          <p className="text-lg font-semibold text-green-400">
            +{totalIn.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
          </p>
        </div>
        <div className="bg-red-950/40 border border-red-900/40 rounded-xl px-4 py-3">
          <p className="text-xs text-gray-500 mb-1">Total sorties</p>
          <p className="text-lg font-semibold text-red-400">
            -{totalOut.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
          </p>
        </div>
        <div className={`border rounded-xl px-4 py-3 ${
          balance >= 0 ? 'bg-blue-950/40 border-blue-900/40' : 'bg-orange-950/40 border-orange-900/40'
        }`}>
          <p className="text-xs text-gray-500 mb-1">Solde</p>
          <p className={`text-lg font-semibold ${balance >= 0 ? 'text-blue-300' : 'text-orange-300'}`}>
            {balance.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
          </p>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-800">
              <th className="text-left text-xs text-gray-500 font-medium pb-2 pr-4">Date</th>
              <th className="text-left text-xs text-gray-500 font-medium pb-2 pr-4">Libellé</th>
              <th className="text-left text-xs text-gray-500 font-medium pb-2 pr-4">Entité</th>
              <th className="text-right text-xs text-gray-500 font-medium pb-2">Montant</th>
              <th className="text-right text-xs text-gray-500 font-medium pb-2 pl-4">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-800/60">
            {entries.map((entry) => (
              <React.Fragment key={entry.id}>
                <tr className="group hover:bg-gray-800/30 transition-colors">
                  <td className="py-2.5 pr-4 text-gray-500 whitespace-nowrap">{formatDate(entry.date)}</td>
                  <td className="py-2.5 pr-4 text-gray-200 max-w-xs truncate">{entry.label}</td>
                  <td className="py-2.5 pr-4">
                    <span className={`badge text-xs ${
                      entry.entity === 'Perso'
                        ? 'bg-indigo-900/50 text-indigo-300'
                        : 'bg-yellow-900/50 text-yellow-300'
                    }`}>{entry.entity}</span>
                  </td>
                  <td className={`py-2.5 text-right font-medium whitespace-nowrap ${
                    entry.type === 'in' ? 'text-green-400' : 'text-red-400'
                  }`}>
                    {formatAmount(entry.amount, entry.type)}
                  </td>
                  <td className="py-2.5 pl-4 text-right">
                    <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => setEditing(editing?.id === entry.id ? null : entry)}
                        className="p-1.5 text-gray-500 hover:text-accent hover:bg-gray-700 rounded transition-colors"
                        title="Modifier"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                        </svg>
                      </button>
                      <button
                        onClick={() => handleDelete(entry.id)}
                        disabled={deleting === entry.id}
                        className="p-1.5 text-gray-500 hover:text-red-400 hover:bg-gray-700 rounded transition-colors disabled:opacity-50"
                        title="Supprimer"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    </div>
                  </td>
                </tr>
                {editing?.id === entry.id && (
                  <tr>
                    <td colSpan={5} className="pb-3 pt-1 px-0">
                      <div className="bg-gray-800 rounded-xl p-4">
                        <FinanceForm
                          initial={editing}
                          onSaved={handleSaved}
                          onCancel={() => setEditing(null)}
                        />
                      </div>
                    </td>
                  </tr>
                )}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
