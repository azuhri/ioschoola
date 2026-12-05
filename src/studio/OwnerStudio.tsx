import { useCallback, useEffect, useState } from 'react';
import {
  Building2,
  KeyRound,
  RefreshCw,
} from 'lucide-react';
import {
  environments,
  studioAccess,
  studioPost,
  StudioError,
  type PartnerMetrics,
} from './workspace-api';
import './workspace.css';

type Overview = {
  partners: PartnerMetrics[];
  totals: {
    partners: number;
    environments: number;
    published: number;
    activeRooms: number;
    activeParticipants: number;
  };
};
export default function OwnerStudio() {
  const [data, setData] = useState<Overview | null>(null),
    [local, setLocal] = useState<PartnerMetrics | null>(null);
  const [message, setMessage] = useState(''),
    [busy, setBusy] = useState(true),
    [tryKey, setTryKey] = useState(''),
    [ownerKey, setOwnerKey] = useState('');
  const [requestId, setRequestId] = useState(0);
  const refresh = useCallback(() => setRequestId((n) => n + 1), []);
  useEffect(() => {
    let current = true;
    setBusy(true);
    setMessage('');
    if (location.protocol === 'file:') {
      setBusy(false);
      setMessage('Jalankan npm start dari folder proyek, lalu buka http://localhost:5173/#/admin/pantau-kelas untuk melihat aktivitas kelas mitra.');
      return;
    }
    const known = studioAccess();
    if (known)
      void environments<{ partner: PartnerMetrics }>(known, {
        action: 'overview',
      })
        .then((res) => {
          if (current) setLocal(res.partner);
        })
        .catch(() => {
          if (current) setLocal(null);
        });
    void studioPost<Overview>('/api/owner/overview', {}, ownerKey || undefined)
      .then((view) => {
        if (current) setData(view);
      })
      .catch((e) => {
        if (!current) return;
        setData(null);
        setMessage(
          e instanceof StudioError && e.status === 401
            ? 'Gunakan kunci owner dari terminal server untuk membuka data seluruh mitra.'
            : e instanceof StudioError && e.status === 403
              ? 'Kunci owner tidak sesuai. Periksa kembali kunci dari terminal server.'
              : e instanceof Error
              ? e.message
              : 'Data pengelolaan belum tersedia.',
        );
      })
      .finally(() => {
        if (current) setBusy(false);
      });
    return () => {
      current = false;
    };
  }, [requestId, ownerKey]);
  useEffect(() => {
    if (!data) return;
    const t = window.setInterval(refresh, 30000);
    return () => window.clearInterval(t);
  }, [!!data, refresh]);
  const rows = data?.partners ?? (local ? [local] : []);
  return (
    <section className="partner-studio ps-owner">
      <header className="ps-title">
        <div>
          <h1>Pantau kelas mitra</h1>
          <p>
            Lihat desain yang diterbitkan dan kehadiran pada sesi yang sedang
            berjalan.
          </p>
        </div>
        <button className="ps-btn" disabled={busy} onClick={refresh}>
          <RefreshCw size={16} /> Perbarui
        </button>
      </header>
      {!data && !busy && (
        <div className="ps-owner-access">
          <div className="ps-logo">
            <KeyRound size={23} />
          </div>
          <div>
            <h2>Akses owner</h2>
            <p role="status">{message}</p>
            {location.protocol !== 'file:' && (
              <form
                className="ps-owner-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  const key = tryKey.trim();
                  if (ownerKey === key) refresh();
                  else setOwnerKey(key);
                  setTryKey('');
                }}
              >
                <label className="ps-field">
                  Kunci owner
                  <input
                    type="password"
                    required
                    autoComplete="off"
                    value={tryKey}
                    onChange={(e) => setTryKey(e.target.value)}
                  />
                </label>
                <button className="ps-btn primary">Buka ringkasan</button>
              </form>
            )}
          </div>
        </div>
      )}
      {data && (
        <div className="ps-metric-grid">
          {[
            {
              label: 'Instansi mitra',
              n: data.totals.partners,
            },
            { label: 'Desain terbit', n: data.totals.published },
            { label: 'Sesi aktif', n: data.totals.activeRooms },
            {
              label: 'Peserta aktif',
              n: data.totals.activeParticipants,
            },
          ].map(({ label, n }) => (
            <div key={label}>
              <strong>{n}</strong>
              <span>{label}</span>
            </div>
          ))}
        </div>
      )}
      {(data || local) && (
        <div className="ps-org-table">
          <h2>
            {data
              ? 'Instansi homeschooling'
              : 'Instansi yang dikelola di tab ini'}
          </h2>
          <div className="ps-table-scroll">
            <table>
              <thead>
                <tr>
                  {[
                    'Instansi',
                    'Desain',
                    'Terbit',
                    'Sesi aktif',
                    'Peserta aktif',
                  ].map((x) => (
                    <th scope="col" key={x}>
                      {x}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.id}>
                    <th scope="row">
                      <Building2 size={18} className="ps-row-icon" />
                      {p.name}
                    </th>
                    {[
                      ['Desain', p.environmentCount],
                      ['Terbit', p.publishedCount],
                      ['Sesi aktif', p.activeRooms],
                      ['Peserta aktif', p.activeParticipants],
                    ].map(([label, count]) => (
                      <td key={label}>
                        <span className="ps-cell-label" aria-hidden="true">
                          {label}
                        </span>
                        {count}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!rows.length && (
            <p>Instansi akan muncul setelah mitra membuat studio.</p>
          )}
        </div>
      )}
      {busy && !data && (
        <p role="status" className="ps-message">
          Memuat data mitra…
        </p>
      )}
    </section>
  );
}
