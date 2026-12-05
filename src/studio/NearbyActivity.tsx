import { useEffect, useRef, useState } from 'react';
import { BookOpen, ExternalLink, Hand, MapPin, X } from 'lucide-react';
import { assetInfo, footprint, type RoomEnvironment } from './catalog';
import { hrefFor, type Page, type Role } from '../navigation';

const modules: Record<'materi' | 'ujian' | 'forum' | 'presensi', Page> = {
  materi: 'materi',
  ujian: 'ujian',
  forum: 'kelas',
  presensi: 'kehadiran',
};
export function NearbyActivity({
  environment,
  position,
  role,
}: {
  environment: RoomEnvironment;
  position: { x: number; y: number };
  role: Role;
}) {
  const [note, setNote] = useState<{ label: string; text: string } | null>(
    null,
  );
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (note && !dialog.current?.open) dialog.current?.showModal();
    else if (!note) dialog.current?.close();
  }, [note]);
  const nearby = environment.objects
    .filter((o) => !!o.interaction)
    .map((object) => {
      const [left, top, right, bottom] = footprint(object);
      const dx = Math.max(left - position.x, 0, position.x - right),
        dy = Math.max(top - position.y, 0, position.y - bottom);
      return { object, distance: Math.hypot(dx, dy) };
    })
    .filter((o) => o.distance <= 11)
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 3);
  if (!nearby.length && !note) return null;
  return (
    <div className="ps-nearby">
      {nearby.map(({ object }) => {
        const action = object.interaction!;
        return (
          <div key={object.id} className="ps-interaction">
            <span>
              <MapPin size={15} />
              {assetInfo(object.asset)?.label ?? 'Objek kelas'}
            </span>
            {action.kind === 'note' ? (
              <button
                type="button"
                className="ps-btn"
                onClick={() =>
                  setNote({ label: action.label, text: action.text ?? '' })
                }
              >
                <Hand size={15} />
                {action.label}
              </button>
            ) : (
              <a
                className="ps-btn"
                href={hrefFor({ role, page: modules[action.kind] })}
                target="_blank"
                rel="noopener noreferrer"
                title="Buka di tab baru sambil tetap berada di kelas"
              >
                {action.label}
                <ExternalLink size={14} />
              </a>
            )}
          </div>
        );
      })}
      <dialog className="ps-dialog" ref={dialog} onClose={() => setNote(null)}>
        <div className="ps-modal-head">
          <h2>
            <BookOpen size={18} /> {note?.label}
          </h2>
          <button
            className="ps-x"
            aria-label="Tutup petunjuk"
            onClick={() => setNote(null)}
          >
            <X size={17} />
          </button>
        </div>
        <p className="ps-note-body">
          {note?.text || 'Petunjuk belum diisi oleh pengelola.'}
        </p>
      </dialog>
    </div>
  );
}
