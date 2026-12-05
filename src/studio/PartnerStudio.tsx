import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Building2,
  Check,
  ChevronDown,
  Copy,
  DoorOpen,
  KeyRound,
  Layers3,
  Link2,
  LoaderCircle,
  LogOut,
  Plus,
  Save,
  Send,
  Share2,
  X,
} from 'lucide-react';
import { defaultEnvironment, type RoomEnvironment } from './catalog';
import StudioEditor from './StudioEditor';
import {
  decodeAccess,
  encodeAccess,
  environments,
  keepAccess,
  studioAccess,
  studioPost,
  teacherLink,
  type PartnerAccess,
  type SavedEnvironment,
} from './workspace-api';
import './workspace.css';

type DialogMode =
  | 'create'
  | 'restore'
  | 'access'
  | 'invite'
  | 'logout'
  | 'switch'
  | null;
const fresh = (): RoomEnvironment => structuredClone(defaultEnvironment);
const errorMessage = (e: unknown) =>
  e instanceof Error ? e.message : 'Studio belum dapat dihubungi.';
export default function PartnerStudio() {
  const [partner, setPartner] = useState(studioAccess);
  const [items, setItems] = useState<SavedEnvironment[]>([]);
  const [active, setActive] = useState<SavedEnvironment | null>(null);
  const [draft, setDraft] = useState<RoomEnvironment>(fresh);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [mode, setMode] = useState<DialogMode>(null);
  const [name, setName] = useState('');
  const [access, setAccess] = useState('');
  const [url, setURL] = useState('');
  const [expires, setExpires] = useState(0);
  const [copied, setCopied] = useState(false);
  const [requested, setRequested] = useState('');
  const [dialogError, setDialogError] = useState('');
  const [retry, setRetry] = useState(0);
  const [listError, setListError] = useState(false);
  const dlg = useRef<HTMLDialogElement>(null);
  const publication = useRef<HTMLElement>(null);
  const loadVersion = useRef(0);
  const adoptSaved = useRef(false);
  const initialSave = useRef<'draft' | 'publish' | null>(null);
  const dirty =
    JSON.stringify(draft) !==
    JSON.stringify(active?.draft ?? defaultEnvironment);
  const unpublished =
    !active?.published ||
    JSON.stringify(draft) !== JSON.stringify(active.published);
  const offline = location.protocol === 'file:';
  const show = (next: DialogMode) => {
    setDialogError('');
    setCopied(false);
    if (next !== 'create') initialSave.current = null;
    setMode(next);
  };
  useEffect(() => {
    if (mode && !dlg.current?.open) dlg.current?.showModal();
    else if (!mode && dlg.current?.open) dlg.current?.close();
  }, [mode]);
  useEffect(() => {
    if (!partner) return;
    let valid = true;
    const version = ++loadVersion.current;
    const keepEdits = adoptSaved.current;
    adoptSaved.current = false;
    setBusy(true);
    setListError(false);
    void environments<{ environments: SavedEnvironment[] }>(partner, {
      action: 'list',
    })
      .then((data) => {
        if (!valid || version !== loadVersion.current) return;
        setItems(data.environments);
        const first = data.environments[0] ?? null;
        setActive(first);
        if (first) setDraft(structuredClone(first.draft));
        else if (!keepEdits) setDraft(fresh());
        setError('');
      })
      .catch((e) => {
        if (valid) {
          setError(errorMessage(e));
          setListError(true);
        }
      })
      .finally(() => {
        if (valid) setBusy(false);
      });
    return () => {
      valid = false;
    };
  }, [partner, retry]);
  useEffect(() => {
    if (!dirty) return;
    const before = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', before);
    return () => window.removeEventListener('beforeunload', before);
  }, [dirty]);
  function choose(id: string) {
    const selected = items.find((row) => row.id === id) ?? null;
    setActive(selected);
    setDraft(selected ? structuredClone(selected.draft) : fresh());
    setNotice('');
    setError('');
  }
  function requestSwitch(id: string) {
    if (dirty) {
      setRequested(id);
      show('switch');
    } else choose(id);
  }
  async function connect(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setDialogError('');
    try {
      let next: PartnerAccess;
      if (mode === 'restore') {
        const credentials = decodeAccess(access);
        const remote = await studioPost<{ id: string; name: string }>(
          '/api/partners/access',
          credentials,
        );
        next = { ...credentials, ...remote };
      } else {
        if (!name.trim()) throw new Error('Isi nama instansi homeschooling.');
        next = await studioPost<PartnerAccess>('/api/partners', {
          name: name.trim(),
        });
        adoptSaved.current = true;
      }
      const pending = mode === 'create' ? initialSave.current : null;
      keepAccess(next);
      let savedMessage = '';
      if (pending) {
        try {
          const saved = await environments<{ environment: SavedEnvironment }>(
            next,
            { action: 'save', environment: draft },
          );
          if (pending === 'publish')
            await environments(next, {
              action: 'publish',
              id: saved.environment.id,
            });
          savedMessage =
            pending === 'publish'
              ? 'Studio dibuat dan desain berhasil diterbitkan.'
              : 'Studio dibuat dan draf berhasil disimpan.';
        } catch (problem) {
          savedMessage = 'Studio berhasil dibuat. ' + errorMessage(problem);
        }
      }
      setPartner(next);
      setAccess('');
      setName('');
      show(mode === 'restore' ? null : 'access');
      setNotice(
        mode === 'restore'
          ? 'Studio mitra dibuka.'
          : savedMessage || 'Studio instansi berhasil dibuat.',
      );
    } catch (e) {
      setDialogError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  function updateItem(row: SavedEnvironment) {
    setItems((previous) => [row, ...previous.filter((x) => x.id !== row.id)]);
    setActive(row);
    setDraft(structuredClone(row.draft));
  }
  async function save(publish: boolean) {
    if (!partner) {
      initialSave.current = publish ? 'publish' : 'draft';
      show('create');
      return;
    }
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      let saved = active;
      if (!saved || dirty) {
        const res = await environments<{ environment: SavedEnvironment }>(
          partner,
          { action: 'save', id: active?.id, environment: draft },
        );
        saved = res.environment;
        updateItem(saved);
      }
      if (publish) {
        const res = await environments<{ environment: SavedEnvironment }>(
          partner,
          { action: 'publish', id: saved.id },
        );
        updateItem(res.environment);
        setNotice('Desain terbit. Sesi baru akan menggunakan versi ini.');
      } else setNotice('Draf kelas tersimpan.');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  async function invite(openNow: boolean) {
    if (!partner || !active?.published || busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await environments<{ invite: string; expiresAt: number }>(
        partner,
        { action: 'teacherInvite', id: active.id },
      );
      const link = teacherLink(res.invite);
      if (openNow) location.assign(link);
      else {
        setURL(link);
        setExpires(res.expiresAt);
        show('invite');
      }
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      const field = dlg.current?.querySelector(
        'input[readonly]',
      ) as HTMLInputElement | null;
      field?.focus();
      field?.select();
      setDialogError('Salin teks yang telah dipilih.');
    }
  }
  const change = useCallback((env: RoomEnvironment) => {
    setDraft(env);
    setNotice('');
    setError('');
  }, []);
  function reviewPublication() {
    publication.current?.focus({ preventScroll: true });
    publication.current?.scrollIntoView({ block: 'start' });
  }
  async function shareInvite() {
    try {
      await navigator.share({
        title:
          'Undangan mengajar · ' + (active?.published?.name ?? 'io.schoola'),
        url,
      });
    } catch (e) {
      if (!(e instanceof Error && e.name === 'AbortError'))
        setDialogError(
          'Tautan dapat dibagikan dengan tombol Salin tautan guru.',
        );
    }
  }
  return (
    <section className="partner-studio">
      <header className="ps-title">
        <div>
          <h1>Studio kelas</h1>
          <p>Tata perabot, atur kegiatan pada objek, lalu terbitkan ruang untuk guru dan murid.</p>
        </div>
        {partner ? (
          <button
            className="ps-btn ps-access-shortcut"
            aria-label="Akses mitra"
            onClick={() => show('access')}
          >
            <KeyRound size={16} />
            <span className="ps-access-full">Akses mitra</span>
            <span className="ps-access-short" aria-hidden="true">
              Akses
            </span>
          </button>
        ) : (
          !offline && (
            <button
              className="ps-btn ps-access-shortcut"
              aria-label="Buka studio tersimpan"
              onClick={() => show('restore')}
            >
              <KeyRound size={16} />
              <span className="ps-access-full">Buka studio tersimpan</span>
              <span className="ps-access-short" aria-hidden="true">
                Buka studio
              </span>
            </button>
          )
        )}
      </header>
      {offline ? (
        <div className="ps-status">
          Untuk menyimpan draf dan menerbitkan kelas, jalankan <code>npm start</code>{' '}
          dari folder proyek, lalu <a href="http://localhost:5173/#/mitra/studio">buka studio lokal</a>.
        </div>
      ) : null}
      <div className="ps-bar">
        <div className="ps-org">
          <span className="ps-logo">
            <Building2 size={24} />
          </span>
          <div>
            <span>Instansi homeschooling</span>
            <strong>{partner?.name ?? 'Pratinjau studio'}</strong>
          </div>
        </div>
        {partner ? (
          <div className="ps-room-switch">
            <label>
              <span className="ps-visually-hidden">Pilihan desain kelas</span>
              <select
                value={active?.id ?? ''}
                onChange={(e) => requestSwitch(e.target.value)}
                disabled={busy || listError}
              >
                <option value="">Desain baru</option>
                {items.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.draft.name}
                  </option>
                ))}
              </select>
              <ChevronDown size={15} />
            </label>
            <button
              className="ps-btn"
              onClick={() => requestSwitch('')}
              disabled={busy || listError}
            >
              <Plus size={16} /> Desain baru
            </button>
          </div>
        ) : (
          <button
            disabled={offline}
            className="ps-btn primary"
            onClick={() => show('create')}
          >
            <Plus size={16} /> Buat studio instansi
          </button>
        )}
      </div>
      {listError && (
        <div className="ps-status error" role="alert">
          {error}
          <button type="button" onClick={() => setRetry((n) => n + 1)}>
            Muat ulang studio
          </button>
        </div>
      )}
      <fieldset disabled={busy || listError} className="ps-edit-field">
        <StudioEditor
          environment={draft}
          onChange={change}
          onReviewPublication={reviewPublication}
        />
      </fieldset>
      <section
        ref={publication}
        tabIndex={-1}
        className="ps-publish"
        aria-label="Penerbitan desain"
      >
        <div>
          <Layers3 size={20} />
          <div>
            <strong>
              {active?.published ? 'Desain terbit' : 'Penerbitan kelas'}
            </strong>
            <p>
              {dirty
                ? 'Ada perubahan yang belum disimpan.'
                : !active
                  ? 'Simpan desain untuk menyiapkan kelas.'
                  : unpublished
                    ? 'Draf tersimpan dan siap diterbitkan.'
                    : 'Guru dapat memulai sesi dengan desain ini.'}
            </p>
          </div>
        </div>
        <div className="ps-actions">
          <button
            className="ps-btn"
            onClick={() => save(false)}
            disabled={busy || offline || listError}
          >
            <Save size={16} /> Simpan draf
          </button>
          <button
            className="ps-btn primary"
            onClick={() => save(true)}
            disabled={busy || offline || listError || !unpublished}
          >
            <Send size={16} /> Terbitkan desain
          </button>
        </div>
      </section>
      {active?.published && (
        <section className="ps-teach">
          <div>
            <h2>Mulai sesi belajar</h2>
            <p>
              Guru menggunakan versi terbit dan membagikan undangan murid dari
              dalam kelas.
            </p>
          </div>
          <div className="ps-actions">
            <button
              className="ps-btn"
              disabled={busy}
              onClick={() => invite(false)}
            >
              <Link2 size={16} /> Undang guru
            </button>
            <button
              className="ps-btn primary"
              disabled={busy || dirty}
              onClick={() => invite(true)}
            >
              <DoorOpen size={16} /> Buka sebagai guru
            </button>
          </div>
        </section>
      )}
      {busy && (
        <p className="ps-message" role="status">
          <LoaderCircle size={15} className="lc-spin" /> Memproses…
        </p>
      )}
      {notice && (
        <p className="ps-message" role="status">
          <Check size={16} />
          {notice}
        </p>
      )}
      {error && !listError && (
        <p className="ps-message error" role="alert">
          {error}
        </p>
      )}
      <dialog
        ref={dlg}
        className="ps-dialog"
        aria-label="Pengelolaan studio instansi"
        onCancel={(e) => {
          if (busy) e.preventDefault();
          else show(null);
        }}
        onClose={() => show(null)}
      >
        <div className="ps-modal-head">
          <h2>
            {mode === 'restore'
              ? 'Buka studio tersimpan'
              : mode === 'create'
                ? 'Buat studio instansi'
                : mode === 'access'
                  ? 'Akses pengelola mitra'
                  : mode === 'invite'
                    ? 'Undangan untuk guru'
                    : mode === 'logout'
                      ? 'Keluar dari studio?'
                      : 'Ganti desain kelas?'}
          </h2>
          <button
            type="button"
            className="ps-x"
            aria-label="Tutup dialog studio"
            onClick={() => show(null)}
            disabled={busy}
          >
            <X size={19} />
          </button>
        </div>
        {(mode === 'create' || mode === 'restore') && (
          <form onSubmit={connect}>
            <label className="ps-field">
              {mode === 'create' ? 'Nama instansi' : 'Akses mitra'}
              <input
                required
                autoFocus
                type={mode === 'create' ? 'text' : 'password'}
                autoComplete="off"
                maxLength={mode === 'create' ? 100 : 200}
                value={mode === 'create' ? name : access}
                onChange={(e) =>
                  mode === 'create'
                    ? setName(e.target.value)
                    : setAccess(e.target.value)
                }
                placeholder={
                  mode === 'create' ? 'Contoh: Rumah Belajar Pelangi' : 'RT1.…'
                }
              />
            </label>
            <button className="ps-btn primary" disabled={busy}>
              {mode === 'create' ? 'Buat studio' : 'Buka studio'}
            </button>
          </form>
        )}
        {mode === 'access' && partner && (
          <>
            <p>
              Simpan akses ini untuk mengelola <b>{partner.name}</b> dari
              perangkat lain. Berikan hanya kepada pengelola instansi.
            </p>
            <label className="ps-field">
              Akses mitra
              <input
                readOnly
                aria-label="Akses pengelola"
                type="password"
                value={encodeAccess(partner)}
                onFocus={(e) => e.target.select()}
              />
            </label>
            <div className="ps-actions">
              <button
                className="ps-btn primary"
                onClick={() => copy(encodeAccess(partner))}
              >
                <Copy size={16} />
                {copied ? 'Akses disalin' : 'Salin akses mitra'}
              </button>
              <button className="ps-btn" onClick={() => show('logout')}>
                <LogOut size={16} /> Keluar studio
              </button>
            </div>
          </>
        )}
        {mode === 'invite' && (
          <>
            <p>
              Tautan ini dapat digunakan satu kali untuk memulai kelas sebagai
              guru. Undangan murid tersedia sesudah kelas dibuka.
            </p>
            <label className="ps-field">
              Tautan mengajar
              <input
                autoFocus
                readOnly
                value={url}
                onFocus={(e) => e.target.select()}
              />
            </label>
            {expires > 0 && (
              <small>
                Berlaku hingga {new Date(expires).toLocaleString('id-ID')}.
              </small>
            )}
            <div className="ps-actions">
              {typeof navigator.share === 'function' && (
                <button
                  className="ps-btn ps-native-share"
                  onClick={shareInvite}
                >
                  <Share2 size={16} /> Bagikan undangan
                </button>
              )}
              <button className="ps-btn primary" onClick={() => copy(url)}>
                <Copy size={16} />
                {copied ? 'Tautan disalin' : 'Salin tautan guru'}
              </button>
            </div>
          </>
        )}
        {mode === 'switch' && (
          <>
            <p>
              Perubahan yang belum disimpan akan hilang saat Anda ganti desain.
            </p>
            <div className="ps-actions">
              <button className="ps-btn" onClick={() => show(null)}>
                Lanjut mengedit
              </button>
              <button
                className="ps-btn primary"
                onClick={() => {
                  choose(requested);
                  show(null);
                }}
              >
                Ganti desain
              </button>
            </div>
          </>
        )}
        {mode === 'logout' && (
          <>
            <p>
              Anda dapat masuk kembali menggunakan akses mitra.{' '}
              {dirty ? 'Perubahan yang belum disimpan akan hilang.' : ''}
            </p>
            <div className="ps-actions">
              <button className="ps-btn" onClick={() => show(null)}>
                Kembali
              </button>
              <button
                className="ps-btn primary"
                onClick={() => {
                  ++loadVersion.current;
                  keepAccess(null);
                  setPartner(null);
                  setItems([]);
                  choose('');
                  setListError(false);
                  show(null);
                }}
              >
                Keluar dari studio
              </button>
            </div>
          </>
        )}
        {dialogError && (
          <p className="ps-message error" role="alert">
            {dialogError}
          </p>
        )}
      </dialog>
    </section>
  );
}
