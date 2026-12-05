import { useEffect, useRef, useState } from 'react';
import { Camera, Maximize2, Mic, MicOff, Minimize2, Video } from 'lucide-react';
import './media-panel.css';

type Person = {
  id: string;
  name: string;
  role: 'guru' | 'murid';
  mic: boolean;
  camera?: boolean;
};
type Props = {
  localName: string;
  selfId: string;
  localVideo: MediaStream | null;
  remoteVideos: Record<string, MediaStream>;
  participants: Person[];
  peerIds: string[];
};
function Tile({
  name,
  role,
  local,
  stream,
  mic,
  onExpand,
}: {
  name: string;
  role: string;
  local?: boolean;
  stream?: MediaStream;
  mic: boolean;
  onExpand?: () => void;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = ref.current;
    if (!video || !stream) return;
    video.srcObject = stream;
    void video.play().catch(() => {});
    return () => {
      video.pause();
      video.srcObject = null;
    };
  }, [stream]);
  return (
    <figure
      className={'lc-video-tile' + (local ? ' lc-video-self' : '')}
      aria-label={'Video ' + name + (local ? ' (Anda)' : '')}
    >
      {stream ? (
        <video
          ref={ref}
          autoPlay
          muted
          playsInline
          aria-label={'Kamera ' + name}
        />
      ) : (
        <div className="lc-video-connecting" role="status">
          <Camera size={22} />
          Menghubungkan video…
        </div>
      )}
      <figcaption>
        <span>
          <b>
            {name}
            {local ? ' (Anda)' : ''}
          </b>
          <small>{role === 'guru' ? 'Guru' : 'Murid'}</small>
        </span>
        <span
          className="lc-video-mic"
          title={mic ? 'Mikrofon aktif' : 'Mikrofon mati'}
        >
          {mic ? <Mic size={14} /> : <MicOff size={14} />}
        </span>
      </figcaption>
      {onExpand && (
        <button
          className="lc-expand-video"
          type="button"
          aria-label={'Perbesar video ' + name}
          onClick={onExpand}
        >
          <Maximize2 size={15} />
        </button>
      )}
    </figure>
  );
}
export function MediaPanel({
  localName,
  selfId,
  localVideo,
  remoteVideos,
  participants,
  peerIds,
}: Props) {
  const self = participants.find((person) => person.id === selfId);
  const present = participants.filter(
    (person) =>
      person.id !== selfId && person.camera && peerIds.includes(person.id),
  );
  const [expanded, setExpanded] = useState<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const selected =
    expanded === selfId && localVideo
      ? self
      : present.find((person) => person.id === expanded);
  useEffect(() => {
    if (!selected) {
      dialog.current?.close();
      if (expanded) setExpanded(null);
    } else if (dialog.current && !dialog.current.open) {
      dialog.current.showModal();
    }
  }, [expanded, selected?.id]);
  if (!localVideo && !present.length) return null;
  return (
    <section className="lc-video-panel" aria-label="Video kelas">
      <div className="lc-video-heading">
        <Video size={16} />
        <h2>Video kelas</h2>
      </div>
      <div className="lc-video-grid">
        {localVideo && (
          <Tile
            local
            name={localName}
            role={self?.role ?? 'murid'}
            stream={localVideo}
            mic={!!self?.mic}
            onExpand={() => setExpanded(selfId)}
          />
        )}
        {present.map((person) => (
          <Tile
            key={person.id}
            name={person.name}
            role={person.role}
            mic={person.mic}
            stream={remoteVideos[person.id]}
            onExpand={() => setExpanded(person.id)}
          />
        ))}
      </div>
      {selected && (
        <dialog
          ref={dialog}
          className="lc-large-video"
          aria-label={'Tampilan video ' + selected.name}
          onClose={() => setExpanded(null)}
        >
          <header>
            <h2>
              {selected.name}
              {expanded === selfId ? ' (Anda)' : ''}
            </h2>
            <button
              type="button"
              aria-label="Tutup tampilan video"
              onClick={() => dialog.current?.close()}
            >
              <Minimize2 size={20} />
            </button>
          </header>
          <Tile
            name={selected.name}
            role={selected.role}
            local={expanded === selfId}
            mic={selected.mic}
            stream={
              expanded === selfId
                ? (localVideo ?? undefined)
                : remoteVideos[selected.id]
            }
          />
        </dialog>
      )}
    </section>
  );
}
