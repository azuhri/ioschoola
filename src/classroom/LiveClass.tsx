import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  Armchair,
  Check,
  CheckCheck,
  ChevronDown,
  DoorOpen,
  GraduationCap,
  Hand,
  Headphones,
  Link2,
  LoaderCircle,
  LogOut,
  MessageCircle,
  Mic,
  MicOff,
  Presentation,
  Radio,
  Send,
  UsersRound,
  WifiOff,
  Video,
  VideoOff,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import RoomScene, {
  AVATARS,
  AvatarPortrait,
  ClassroomPreview,
} from './RoomScene';
import { NearbyActivity } from '../studio/NearbyActivity';
import { MediaPanel } from './MediaPanel';
import { studioPost } from '../studio/workspace-api';
import type { RoomEnvironment } from '../studio/catalog';
import { useVoice } from './useVoice';
import {
  invitation,
  forget,
  holdSeat,
  post,
  remember,
  remembered,
  ROOM_CODE,
  RoomError,
  RADIUS,
} from './room-client';
import type {
  Message,
  Participant,
  Position,
  Session,
  Signal,
  Snapshot,
} from './types';
import type { Role } from '../navigation';
import './live-class.css';
import './mobile-room.css';

const errorLabel = (error: unknown) =>
  error instanceof Error
    ? error.message
    : 'Ada kendala saat menghubungi kelas.';
type Branding = {
  environment: RoomEnvironment | null;
  partnerName: string | null;
};
const phoneRoomQuery =
  '(max-width: 760px), (max-width: 960px) and (max-height: 520px) and (pointer: coarse)';

function joinTarget() {
  const value = location.hash.match(/\/kelas-live\/([^/?#]+)/)?.[1] ?? '';
  const teaching = /^mengajar-([0-9a-f]{64})$/i.exec(value);
  return {
    teacherInvite: teaching?.[1] ?? '',
    code: teaching ? '' : value.toUpperCase(),
  };
}

function Lobby({
  role,
  code,
  onJoin,
  notice,
  teacherInvite,
}: {
  role: Role;
  code: string;
  teacherInvite: string;
  onJoin: (session: Session) => void;
  notice: string;
}) {
  const [asTeacher, setAsTeacher] = useState(
    !!teacherInvite || (!code && role === 'mitra'),
  );
  const [avatar, setAvatar] = useState(
    role === 'mitra' && !code ? 'nila' : 'lumut',
  );
  const [name, setName] = useState('');
  const [inputCode, setInputCode] = useState(code);
  const [branding, setBranding] = useState<Branding | null>(null);
  useEffect(() => {
    if (
      (!teacherInvite && !ROOM_CODE.test(code)) ||
      location.protocol === 'file:'
    )
      return;
    let valid = true;
    const preview = teacherInvite
      ? studioPost<Branding>('/api/partners/teacher-preview', {
          invite: teacherInvite,
        })
      : post<Branding>('/' + code + '/preview', {});
    void preview
      .then((data) => {
        if (valid) setBranding(data);
      })
      .catch(() => {});
    return () => {
      valid = false;
    };
  }, [code, teacherInvite]);
  const [error, setError] = useState(notice);
  const [sending, setSending] = useState(false);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  async function enter(event: FormEvent) {
    event.preventDefault();
    if (sending || location.protocol === 'file:') return;
    const roomCode = inputCode.toUpperCase().trim();
    const nickname = name.trim();
    if (!nickname) {
      setError('Masukkan nama panggilan untuk avatar Anda.');
      return;
    }
    if (!asTeacher && !ROOM_CODE.test(roomCode)) {
      setError('Gunakan 10 karakter kode ruang dari guru.');
      return;
    }
    setSending(true);
    setError('');
    const controller = new AbortController();
    request.current = controller;
    try {
      const room = await post<Omit<Session, 'name' | 'avatar'>>(
        asTeacher ? '' : `/${roomCode}/join`,
        { name: nickname, avatar, ...(teacherInvite ? { teacherInvite } : {}) },
        undefined,
        controller.signal,
      );
      if (!controller.signal.aborted)
        onJoin({ ...room, name: nickname, avatar });
    } catch (cause) {
      if (!controller.signal.aborted) setError(errorLabel(cause));
    } finally {
      if (!controller.signal.aborted) setSending(false);
    }
  }
  return (
    <section className="lc lc-lobby" aria-labelledby="lc-title">
      <div className="lc-heading">
        <h1 id="lc-title">{branding?.environment?.name ?? 'Lobi kelas'}</h1>
        {branding?.partnerName && (
          <p className="ps-partner-line">{branding.partnerName}</p>
        )}
        <p>
          {
            teacherInvite || asTeacher
              ? 'Pilih nama dan avatar yang akan dilihat murid saat kelas dimulai.'
              : code
                ? 'Pilih nama dan avatar untuk bergabung dengan kelas ini.'
                : 'Pilih avatar dan masukkan kode dari guru untuk bergabung.'
          }
        </p>
      </div>
      <div className="lc-lobby-grid">
        <div className="lc-preview-card">
          <div className="lc-preview-head">
            <span>
              <Armchair size={17} />{' '}
              {branding?.environment?.name ?? 'Studio belajar'}
            </span>
            <small>Pratinjau ruang</small>
          </div>
          <ClassroomPreview
            avatar={avatar}
            environment={branding?.environment ?? undefined}
          />
          <div className="lc-preview-foot">
            <div className="lc-preview-glyph">
              <Headphones size={21} />
            </div>
            <div>
              <h2>Percakapan di kelas</h2>
              <p>
                Dekati teman untuk berbicara lewat kamera dan mikrofon. Saat
                guru mengaktifkan fokus, semua murid dapat berbicara dengan guru.
              </p>
            </div>
          </div>
        </div>
        <form className="lc-form" onSubmit={enter}>
          <div className="lc-form-heading">
            <h2>
              {teacherInvite
                ? 'Undangan mengajar'
                : code
                  ? 'Undangan kelas'
                  : 'Siapkan karaktermu'}
            </h2>
          </div>
          {!code && !teacherInvite && (
            <fieldset className="lc-choose-role">
              <legend>Masuk sebagai</legend>
              <div className="lc-segment">
                {(['murid', 'guru'] as const).map((item) => (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={asTeacher === (item === 'guru')}
                    onClick={() => {
                      setAsTeacher(item === 'guru');
                      setError('');
                    }}
                  >
                    {item === 'guru' ? (
                      <Presentation size={16} />
                    ) : (
                      <GraduationCap size={16} />
                    )}{' '}
                    {item === 'guru' ? 'Guru' : 'Murid'}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          <label className="lc-field">
            Nama panggilan
            <input
              autoComplete="off"
              maxLength={40}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={asTeacher ? 'Contoh: Bu Maya' : 'Contoh: Nara'}
              required
            />
          </label>
          <fieldset className="lc-avatars">
            <legend>Pilih avatar</legend>
            <div>
              {AVATARS.map((item) => (
                <button
                  key={item.id}
                  style={{ '--lc-avatar': item.color } as React.CSSProperties}
                  aria-label={'Avatar ' + item.label}
                  aria-pressed={item.id === avatar}
                  type="button"
                  onClick={() => setAvatar(item.id)}
                >
                  <AvatarPortrait avatar={item.id} size={43} />
                  {item.id === avatar && (
                    <span>
                      <Check size={10} strokeWidth={3} />
                    </span>
                  )}
                </button>
              ))}
            </div>
          </fieldset>
          {!asTeacher && (
            <label className="lc-field">
              Kode ruang
              <input
                className="lc-code-input"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={12}
                value={inputCode}
                onChange={(e) =>
                  setInputCode(
                    e.target.value.replace(/[\s-]/g, '').toUpperCase(),
                  )
                }
                placeholder="Kode dari guru"
                required
              />
              <small>
                Gunakan kode atau tautan undangan yang dibagikan guru.
              </small>
            </label>
          )}
          {asTeacher && (
            <p className="lc-form-note">
              <Link2 size={16} /> Tautan undangan tersedia setelah kelas dibuka.
            </p>
          )}
          {!code && !teacherInvite && (
            <a className="ps-lobby-link" href="#/mitra/studio">
              <SlidersHorizontal size={16} /> Kelola studio instansi
            </a>
          )}
          {error && (
            <p className="lc-error" role="alert">
              {error}
            </p>
          )}
          {location.protocol === 'file:' ? (
            <>
              <p className="lc-form-note">
                Jalankan <code>npm start</code> dari folder proyek untuk membuka
                kelas bersama di komputer ini.
              </p>
              <a className="lc-primary" href={'http://localhost:5173/' + location.hash}>
                <Radio size={17} /> Buka kelas lokal
              </a>
            </>
          ) : (
            <button className="lc-primary" type="submit" disabled={sending}>
              {sending ? (
                <LoaderCircle className="lc-spin" size={17} />
              ) : (
                <DoorOpen size={18} />
              )}{' '}
              {asTeacher ? 'Buka kelas' : 'Masuk kelas'}
            </button>
          )}
        </form>
      </div>
    </section>
  );
}

type LiveProps = { session: Session; onExit: (message?: string) => void };
function Room({ session, onExit }: LiveProps) {
  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent('studio-participant', {
        detail: {
          name: session.name,
          role: session.role,
          partnerName: session.partnerName,
        },
      }),
    );
    return () => {
      window.dispatchEvent(
        new CustomEvent('studio-participant', { detail: null }),
      );
    };
  }, [session.name, session.role, session.partnerName]);
  const firstSelf: Participant = {
    id: session.id,
    name: session.name,
    avatar: session.avatar,
    role: session.role,
    x: session.x,
    y: session.y,
    hand: false,
    mic: false,
    camera: false,
  };
  const [branding, setBranding] = useState<Branding>({
    environment: session.environment ?? null,
    partnerName: session.partnerName ?? null,
  });
  const environment = branding.environment;
  const [participants, setParticipants] = useState<Participant[]>([firstSelf]);
  const [position, setPosition] = useState<Position>({
    x: session.x,
    y: session.y,
  });
  const [hand, setHand] = useState(false);
  const [focus, setFocus] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [signals, setSignals] = useState<Signal[]>([]);
  const [network, setNetwork] = useState<'connecting' | 'online' | 'offline'>(
    'connecting',
  );
  const [scope, setScope] = useState<Message['scope']>('kelas');
  const [tab, setTab] = useState<'chat' | 'people'>('chat');
  const [phone, setPhone] = useState(() => matchMedia(phoneRoomQuery).matches);
  const [sheetOpen, setSheetOpen] = useState(false);
  const sheet = useRef<HTMLDialogElement>(null);
  const gripStart = useRef<number | null>(null);
  useEffect(() => {
    const mq = matchMedia(phoneRoomQuery);
    const change = () => {
      setPhone(mq.matches);
      if (!mq.matches) setSheetOpen(false);
    };
    mq.addEventListener('change', change);
    return () => mq.removeEventListener('change', change);
  }, []);
  useEffect(() => {
    const dialog = sheet.current;
    if (!phone || !dialog) return;
    if (!sheetOpen) {
      if (dialog.open) dialog.close();
      return;
    }
    if (!dialog.open) dialog.showModal();
    const viewport = window.visualViewport;
    if (!viewport) return;
    const measure = () => {
      dialog.style.setProperty('--lc-visible-height', viewport.height + 'px');
      dialog.style.setProperty(
        '--lc-visible-bottom',
        viewport.height + viewport.offsetTop + 'px',
      );
    };
    measure();
    viewport.addEventListener('resize', measure);
    viewport.addEventListener('scroll', measure);
    return () => {
      viewport.removeEventListener('resize', measure);
      viewport.removeEventListener('scroll', measure);
    };
  }, [phone, sheetOpen]);
  const showingChat = tab === 'chat' && (!phone || sheetOpen);
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState(false);
  const [focusPending, setFocusPending] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'manual'>(
    'idle',
  );
  const [actionError, setActionError] = useState('');
  const [unread, setUnread] = useState(0);
  const latest = useRef({
    position,
    hand,
    mic: false,
    camera: false,
    showingChat,
    scope,
    onExit,
  });
  const wake = useRef<() => void>(() => {});
  const copyReset = useRef<number | undefined>(undefined);
  const initialized = useRef(false);
  const messageList = useRef<HTMLDivElement>(null);
  const isTeacher = session.role === 'guru';
  const others = participants.filter((p) => p.id !== session.id);
  const nearby = others.filter(
    (p) => Math.hypot(p.x - position.x, p.y - position.y) <= RADIUS,
  );
  const audible = (
    focus ? others.filter((p) => isTeacher || p.role === 'guru') : nearby
  ).map((p) => p.id);
  const teacher = participants.find((p) => p.role === 'guru');
  const perform = useCallback(
    (body: object) => post(`/${session.code}/action`, body, session.token),
    [session.code, session.token],
  );
  const sendSignal = useCallback(
    async (to: string, data: unknown) => {
      await perform({ type: 'signal', to, data });
    },
    [perform],
  );
  const voice = useVoice({
    selfId: session.id,
    peers: audible,
    remoteMicIds: others.filter((p) => p.mic).map((p) => p.id),
    remoteCameraIds: others.filter((p) => p.camera).map((p) => p.id),
    loadIceServers: async () =>
      (
        await post<{ iceServers: RTCIceServer[] }>(
          '/' + session.code + '/ice',
          {},
          session.token,
        )
      ).iceServers,
    signals,
    sendSignal,
  });
  latest.current = {
    position,
    hand,
    mic: voice.enabled,
    camera: voice.cameraEnabled,
    showingChat,
    scope,
    onExit,
  };
  const updatePosition = useCallback((next: Position) => {
    latest.current.position = next;
    setPosition(next);
  }, []);
  useEffect(() => {
    if (initialized.current) wake.current();
  }, [voice.enabled, voice.cameraEnabled, hand]);
  useEffect(() => {
    let disposed = false,
      inFlight = false,
      requested = false,
      delay = 0;
    let messageId = 0,
      signalId = 0;
    let timer: number | undefined;
    let controller: AbortController | undefined;
    const sync = async () => {
      if (disposed) return;
      if (inFlight) {
        requested = true;
        return;
      }
      window.clearTimeout(timer);
      inFlight = true;
      requested = false;
      controller = new AbortController();
      try {
        const state = latest.current;
        const updates = initialized.current
          ? { ...state.position, hand: state.hand }
          : {};
        const snapshot = await post<Snapshot>(
          `/${session.code}/sync`,
          {
            ...updates,
            mic: state.mic,
            camera: state.camera,
            since: messageId,
            afterSignal: signalId,
          },
          session.token,
          controller.signal,
        );
        if (disposed) return;
        setNetwork('online');
        delay = 850;
        setFocus(snapshot.focus);
        setParticipants(snapshot.participants);
        if (!initialized.current) {
          if (snapshot.environment || snapshot.partnerName)
            setBranding({
              environment: snapshot.environment ?? null,
              partnerName: snapshot.partnerName ?? null,
            });
          const me = snapshot.participants.find((p) => p.id === session.id);
          if (me) {
            updatePosition({ x: me.x, y: me.y });
            latest.current.hand = me.hand;
            setHand(me.hand);
          }
          initialized.current = true;
        }
        const fresh = snapshot.messages.filter((m) => m.id > messageId);
        if (fresh.length) {
          messageId = Math.max(...fresh.map((m) => m.id));
          setMessages((prev) => [...prev, ...fresh].slice(-200));
          if (!state.showingChat)
            setUnread(
              (n) => n + fresh.filter((m) => m.from !== session.id).length,
            );
        }
        const nextSignals = snapshot.signals.filter((s) => s.id > signalId);
        if (nextSignals.length) {
          signalId = Math.max(...nextSignals.map((s) => s.id));
          setSignals(nextSignals);
        }
      } catch (error) {
        if (disposed) return;
        if (
          error instanceof RoomError &&
          (error.status === 401 || error.status === 404)
        ) {
          disposed = true;
          latest.current.onExit(
            'Sesi kelas telah berakhir. Masuk lagi menggunakan kode ruang.',
          );
          return;
        }
        setNetwork('offline');
        delay = Math.min(Math.max(1300, delay * 1.6), 5000);
      } finally {
        inFlight = false;
        if (!disposed) timer = window.setTimeout(sync, requested ? 0 : delay);
      }
    };
    const visible = () => {
      if (document.visibilityState === 'visible') void sync();
    };
    wake.current = () => {
      void sync();
    };
    void sync();
    window.addEventListener('online', sync);
    document.addEventListener('visibilitychange', visible);
    return () => {
      disposed = true;
      controller?.abort();
      window.clearTimeout(timer);
      window.clearTimeout(copyReset.current);
      window.removeEventListener('online', sync);
      document.removeEventListener('visibilitychange', visible);
      wake.current = () => {};
    };
  }, [session.code, session.token, session.id, updatePosition]);
  useEffect(() => {
    const el = messageList.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, tab, scope, sheetOpen]);
  async function send(event: FormEvent) {
    event.preventDefault();
    const message = draft.trim();
    if (!message || pending) return;
    setPending(true);
    setActionError('');
    try {
      await perform({
        type: 'chat',
        scope,
        text: message,
        ...(scope === 'dekat' ? latest.current.position : {}),
      });
      setDraft('');
      wake.current();
    } catch (e) {
      setActionError(errorLabel(e));
    } finally {
      setPending(false);
    }
  }
  async function toggleFocus() {
    setFocusPending(true);
    setActionError('');
    try {
      await perform({ type: 'focus', value: !focus });
      wake.current();
    } catch (e) {
      setActionError(errorLabel(e));
    } finally {
      setFocusPending(false);
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(invitation(session.code));
      setCopyState('copied');
      clearTimeout(copyReset.current);
      copyReset.current = window.setTimeout(() => setCopyState('idle'), 2700);
    } catch {
      setCopyState('manual');
    }
  }
  async function leave() {
    if (leaving) return;
    setLeaving(true);
    // A local exit remains possible if a disconnected device cannot reach the server.
    const abort = new AbortController();
    const timer = window.setTimeout(() => abort.abort(), 2500);
    try {
      await post(`/${session.code}/leave`, {}, session.token, abort.signal);
    } catch {
      /* Presence expires on the server after a lost connection. */
    } finally {
      clearTimeout(timer);
      onExit();
    }
  }
  const filtered = messages.filter((m) => m.scope === scope);
  function openPanel(next: 'chat' | 'people') {
    setTab(next);
    if (next === 'chat') setUnread(0);
    setSheetOpen(true);
  }
  const comms = (
    <>
      <div className="lc-tabs">
        <button
          type="button"
          aria-pressed={tab === 'chat'}
          onClick={() => {
            setTab('chat');
            setUnread(0);
          }}
        >
          <MessageCircle size={16} />
          Obrolan{unread > 0 && <em>{unread}</em>}
        </button>
        <button
          type="button"
          aria-pressed={tab === 'people'}
          onClick={() => setTab('people')}
        >
          <UsersRound size={16} />
          Peserta <em>{participants.length}</em>
        </button>
      </div>
      {tab === 'chat' ? (
        <>
          <div className="lc-chat-context">
            <label>
              <span className="lc-sr">Jangkauan obrolan</span>
              <select
                value={scope}
                onChange={(e) => setScope(e.target.value as Message['scope'])}
              >
                <option value="kelas">Seluruh kelas</option>
                <option value="dekat">Sekitar saya</option>
              </select>
              <ChevronDown size={15} />
            </label>
            <p>
              {scope === 'kelas'
                ? 'Pesan dapat dibaca semua peserta di kelas.'
                : 'Pesan diterima peserta yang berada di dekatmu saat dikirim.'}
            </p>
          </div>
          <div
            ref={messageList}
            className="lc-messages"
            role="log"
            aria-label="Pesan kelas"
            aria-live="polite"
          >
            {!filtered.length ? (
              <div className="lc-empty">
                <span>
                  <MessageCircle size={25} />
                </span>
                <b>Belum ada pesan</b>
                <p>
                  {scope === 'kelas'
                    ? 'Sapa teman dan gurumu di sini.'
                    : nearby.length
                      ? 'Kirim sapaan ke teman di sekitarmu.'
                      : 'Berjalanlah mendekati teman untuk mengobrol.'}
                </p>
              </div>
            ) : (
              filtered.map((m) => (
                <div
                  key={m.id}
                  className={
                    'lc-msg' + (m.from === session.id ? ' lc-own' : '')
                  }
                >
                  <small>{m.from === session.id ? 'Anda' : m.name}</small>
                  <p>{m.text}</p>
                </div>
              ))
            )}
          </div>
          <form className="lc-compose" onSubmit={send}>
            <input
              aria-label="Tulis pesan"
              placeholder={
                scope === 'kelas'
                  ? 'Pesan untuk kelas…'
                  : 'Pesan untuk sekitar…'
              }
              maxLength={500}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
            <button
              aria-label="Kirim pesan"
              disabled={
                pending ||
                !draft.trim() ||
                network !== 'online' ||
                (scope === 'dekat' && !nearby.length)
              }
            >
              <Send size={17} />
            </button>
          </form>
        </>
      ) : (
        <div className="lc-roster">
          {phone && (branding.partnerName || environment?.welcome) && (
            <div className="lc-sheet-school">
              {branding.partnerName && <b>{branding.partnerName}</b>}
              {environment?.welcome && <p>{environment.welcome}</p>}
            </div>
          )}
          <h2>Hadir di kelas</h2>
          {participants.map((p) => (
            <div className="lc-person" key={p.id}>
              <AvatarPortrait avatar={p.avatar} size={36} />
              <div>
                <b>
                  {p.name}
                  {p.id === session.id ? ' (Anda)' : ''}
                </b>
                <small>
                  {p.role === 'guru' ? 'Guru' : 'Murid'}
                  {p.id !== session.id && nearby.some((n) => n.id === p.id)
                    ? ' · Di dekatmu'
                    : ''}
                </small>
              </div>
              {p.hand && (
                <span title="Mengangkat tangan" aria-label="Mengangkat tangan">
                  <Hand size={17} />
                </span>
              )}
              {p.camera && (
                <span title="Kamera aktif" aria-label="Kamera aktif">
                  <Video size={16} />
                </span>
              )}
              {p.mic && (
                <span title="Mikrofon aktif" aria-label="Mikrofon aktif">
                  <Mic size={16} />
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  );
  return (
    <section
      className={'lc lc-room' + (environment ? ' lc-branded' : '')}
      style={
        environment
          ? ({ '--studio-accent': environment.accent } as React.CSSProperties)
          : undefined
      }
      aria-labelledby="lc-title"
    >
      <div className="lc-room-head">
        <div className="lc-heading">
          <h1 id="lc-title">{environment?.name ?? 'Studio belajar'}</h1>
          {branding.partnerName && (
            <p className="ps-partner-line">{branding.partnerName}</p>
          )}
          {environment?.welcome && (
            <p className="ps-welcome">{environment.welcome}</p>
          )}
          <p>
            {isTeacher
              ? 'Anda mengajar di ruang ini.'
              : teacher
                ? `Belajar bersama ${teacher.name}.`
                : 'Guru belum berada di ruang ini.'}{' '}
            <span>{participants.length} peserta hadir</span>
          </p>
        </div>
        <div className="lc-head-actions">
          <button
            className="lc-outline"
            aria-label={
              copyState === 'copied' ? 'Undangan disalin' : 'Salin undangan'
            }
            onClick={copy}
          >
            {copyState === 'copied' ? (
              <CheckCheck size={16} />
            ) : (
              <Link2 size={16} />
            )}{' '}
            <span>
              {copyState === 'copied' ? 'Undangan disalin' : 'Salin undangan'}
            </span>
          </button>
          <button
            className="lc-leave"
            aria-label="Keluar"
            onClick={leave}
            disabled={leaving}
          >
            <LogOut size={16} />
            <span>Keluar</span>
          </button>
        </div>
      </div>
      {copyState === 'manual' && (
        <label className="lc-copy-field">
          Salin tautan undangan
          <input
            readOnly
            value={invitation(session.code)}
            onFocus={(e) => e.target.select()}
            autoFocus
          />
        </label>
      )}
      {network === 'offline' && (
        <div className="lc-network" role="status">
          <WifiOff size={17} />
          Koneksi terputus. Menyambung kembali…
        </div>
      )}
      <div className="lc-live-grid">
        <div className="lc-stage-card">
          <div className="lc-stage-bar">
            <span className="lc-stage-tag" data-network={network}>
              <Radio size={16} />
              {network === 'online'
                ? 'Ruang aktif'
                : network === 'connecting'
                  ? 'Menghubungkan…'
                  : 'Menghubungkan ulang…'}
            </span>
            <span className="lc-code-tag">
              Kode ruang <b>{session.code}</b>
            </span>
          </div>
          <RoomScene
            participants={participants}
            selfId={session.id}
            position={position}
            onMove={updatePosition}
            focus={focus}
            environment={environment ?? undefined}
          />
          <div className="lc-room-tools">
            <div className="lc-me">
              <AvatarPortrait avatar={session.avatar} size={36} />
              <span>
                <b>{session.name}</b>
                <small>{isTeacher ? 'Guru' : 'Murid'} · Anda</small>
              </span>
            </div>
            <div className="lc-tool-actions">
              <button
                type="button"
                className="lc-tool"
                aria-label={
                  voice.enabled ? 'Matikan mikrofon' : 'Nyalakan mikrofon'
                }
                aria-pressed={voice.enabled}
                disabled={voice.pendingMic}
                onClick={voice.toggle}
              >
                {voice.enabled ? <Mic size={17} /> : <MicOff size={17} />}
                <span>
                  {phone
                    ? 'Mikrofon'
                    : voice.enabled
                      ? 'Matikan mikrofon'
                      : 'Nyalakan mikrofon'}
                </span>
              </button>
              <button
                type="button"
                className="lc-tool"
                disabled={voice.pendingCamera}
                aria-label={
                  voice.cameraEnabled ? 'Matikan kamera' : 'Nyalakan kamera'
                }
                aria-pressed={voice.cameraEnabled}
                onClick={voice.toggleCamera}
              >
                {voice.cameraEnabled ? (
                  <Video size={17} />
                ) : (
                  <VideoOff size={17} />
                )}
                <span>
                  {phone
                    ? 'Kamera'
                    : voice.cameraEnabled
                      ? 'Matikan kamera'
                      : 'Nyalakan kamera'}
                </span>
              </button>
              {isTeacher ? (
                <button
                  className="lc-tool"
                  aria-label={focus ? 'Akhiri fokus' : 'Fokuskan kelas'}
                  aria-pressed={focus}
                  onClick={toggleFocus}
                  disabled={focusPending || network !== 'online'}
                >
                  <Presentation size={17} />
                  <span>
                    {phone
                      ? 'Fokus'
                      : focus
                        ? 'Akhiri fokus'
                        : 'Fokuskan kelas'}
                  </span>
                </button>
              ) : (
                <button
                  className="lc-tool"
                  aria-label={hand ? 'Turunkan tangan' : 'Angkat tangan'}
                  aria-pressed={hand}
                  onClick={() => setHand((v) => !v)}
                  disabled={network !== 'online'}
                >
                  <Hand size={17} />
                  <span>
                    {phone
                      ? 'Tangan'
                      : hand
                        ? 'Turunkan tangan'
                        : 'Angkat tangan'}
                  </span>
                </button>
              )}
              {phone && (
                <>
                  <button
                    type="button"
                    className="lc-tool"
                    aria-label={
                      unread
                        ? 'Buka obrolan, ' + unread + ' pesan baru'
                        : 'Buka obrolan'
                    }
                    aria-haspopup="dialog"
                    aria-controls="lc-interactions"
                    aria-expanded={sheetOpen && tab === 'chat'}
                    onClick={() => openPanel('chat')}
                  >
                    <MessageCircle size={17} />
                    <span>Obrolan</span>
                    {unread > 0 && (
                      <b className="lc-notification" aria-hidden="true">
                        {Math.min(99, unread)}
                      </b>
                    )}
                  </button>
                  <button
                    type="button"
                    className="lc-tool"
                    aria-label="Buka peserta"
                    aria-haspopup="dialog"
                    aria-controls="lc-interactions"
                    aria-expanded={sheetOpen && tab === 'people'}
                    onClick={() => openPanel('people')}
                  >
                    <UsersRound size={17} />
                    <span>Peserta</span>
                  </button>
                </>
              )}
            </div>
          </div>
          {environment && (
            <NearbyActivity
              environment={environment}
              position={position}
              role={isTeacher ? 'mitra' : 'siswa'}
            />
          )}
          <MediaPanel
            localName={session.name}
            selfId={session.id}
            localVideo={voice.localVideo}
            remoteVideos={voice.remoteVideos}
            participants={participants}
            peerIds={audible}
          />
          <div className={'lc-audible' + (focus ? ' lc-focused' : '')}>
            <span>
              {focus ? <Presentation size={16} /> : <Headphones size={16} />}
            </span>
            <p>
              {focus ? (
                <>
                  <b>Fokus kelas aktif.</b>{' '}
                  {isTeacher
                    ? 'Murid terhubung dengan guru melalui audio dan video.'
                    : 'Anda terhubung dengan guru melalui audio dan video dari seluruh ruang.'}
                </>
              ) : (
                <>
                  <b>
                    {nearby.length
                      ? 'Di sekitarmu'
                      : 'Belum ada teman di dekatmu'}
                    {nearby.length
                      ? ' · ' + nearby.map((p) => p.name).join(', ')
                      : '.'}
                  </b>{' '}
                  {nearby.length
                    ? ''
                    : 'Dekati avatar untuk memulai obrolan sekitar.'}
                </>
              )}
            </p>
          </div>
          {voice.error && (
            <p className="lc-error" role="alert">
              {voice.error}
            </p>
          )}
        </div>
        {phone ? (
          <dialog
            id="lc-interactions"
            className="lc-comms lc-comms-sheet"
            ref={sheet}
            aria-label="Interaksi kelas"
            onClose={() => setSheetOpen(false)}
            onClick={(e) => {
              if (e.target !== e.currentTarget) return;
              const box = e.currentTarget.getBoundingClientRect();
              if (
                e.clientY < box.top ||
                e.clientY > box.bottom ||
                e.clientX < box.left ||
                e.clientX > box.right
              )
                setSheetOpen(false);
            }}
          >
            <div
              className="lc-sheet-handle"
              aria-hidden="true"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                gripStart.current = e.clientY;
              }}
              onPointerUp={(e) => {
                if (
                  gripStart.current !== null &&
                  e.clientY - gripStart.current > 36
                )
                  setSheetOpen(false);
                gripStart.current = null;
              }}
              onPointerCancel={() => {
                gripStart.current = null;
              }}
            >
              <i />
            </div>
            <div className="lc-sheet-heading">
              <h2>{environment?.name ?? 'Studio belajar'}</h2>
              <button
                type="button"
                aria-label="Tutup panel kelas"
                onClick={() => setSheetOpen(false)}
              >
                <X size={20} />
              </button>
            </div>
            {comms}
          </dialog>
        ) : (
          <aside className="lc-comms" aria-label="Interaksi kelas">
            {comms}
          </aside>
        )}
      </div>
      {actionError && (
        <p className="lc-error" role="alert">
          {actionError}
        </p>
      )}
    </section>
  );
}

export default function LiveClass({ role }: { role: Role }) {
  const { code, teacherInvite } = joinTarget();
  const [session, setSession] = useState<Session | null>(() =>
    teacherInvite ? null : remembered(role, code),
  );
  const [notice, setNotice] = useState('');
  const [duplicateCode, setDuplicateCode] = useState('');
  const [heldId, setHeldId] = useState('');
  const exit = useCallback(
    (reason?: string) => {
      if (session) forget(session);
      setHeldId('');
      setSession(null);
      setNotice(reason || '');
    },
    [session],
  );
  useEffect(() => {
    if (!session) return;
    return holdSeat(session.id, (allowed) => {
      if (allowed) {
        setHeldId(session.id);
        return;
      }
      setDuplicateCode(session.code);
      exit(
        'Karakter ini sedang aktif di tab lain. Pilih karakter untuk ikut sebagai murid.',
      );
    });
  }, [session, exit]);
  if (session && heldId !== session.id)
    return (
      <section className="lc" role="status">
        <LoaderCircle size={18} className="lc-spin" /> Menyiapkan karakter…
      </section>
    );
  if (session) return <Room key={session.id} session={session} onExit={exit} />;
  return (
    <Lobby
      key={role + code}
      role={role}
      teacherInvite={teacherInvite}
      code={code || duplicateCode}
      notice={notice}
      onJoin={(next) => {
        remember(role, next);
        setNotice('');
        if (teacherInvite)
          history.replaceState(
            null,
            '',
            location.pathname + location.search + '#/mitra/kelas-live',
          );
        setSession(next);
      }}
    />
  );
}
