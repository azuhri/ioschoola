import { useEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';
import {
  FileText,
  FlaskConical,
  Presentation,
  Video,
  MonitorPlay,
  X,
  CircleAlert,
  Book,
  MessagesSquare,
  ClipboardList,
} from 'lucide-react';
import type { MaterialKind } from './store';
export const kinds = {
  lab: { label: 'Praktikum 3D', Icon: FlaskConical },
  pdf: { label: 'PDF', Icon: FileText },
  ppt: { label: 'Presentasi', Icon: Presentation },
  video: { label: 'Video', Icon: MonitorPlay },
  live: { label: 'Kelas live', Icon: Video },
};
export const tabInfo = {
  kelas: {
    title: 'Aliran kelas',
    intro: 'Pertanyaan, materi baru, dan kabar dari kelasmu.',
    Icon: MessagesSquare,
  },
  materi: {
    title: 'Materi belajar',
    intro: 'Buka bahan belajar dan ikuti sesi bersama gurumu.',
    Icon: Book,
  },
  ujian: {
    title: 'Ujian kelas',
    intro: 'Kerjakan soal dan lihat perkembangan pemahamanmu.',
    Icon: ClipboardList,
  },
};
export function FileIcon({ kind }: { kind: MaterialKind }) {
  const { Icon } = kinds[kind];
  return (
    <span className={'ln-icon ' + kind}>
      <Icon size={23} strokeWidth={1.8} />
    </span>
  );
}
export function Modal({
  title,
  close,
  children,
  wide = false,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const header = useId();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const previous = document.activeElement as HTMLElement | null;
    el.showModal();
    return () => {
      el.close();
      previous?.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={'ln-modal' + (wide ? ' ln-wide' : '')}
      aria-labelledby={header}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="ln-modal-head">
        <h2 id={header}>{title}</h2>
        <button className="ln-icon-btn" type="button" onClick={close} aria-label="Tutup">
          <X size={20} />
        </button>
      </div>
      <div className="ln-modal-body">{children}</div>
    </dialog>
  );
}
export function ErrorMessage({ text }: { text: string }) {
  return text ? (
    <p className="ln-error" role="alert">
      <CircleAlert size={16} />
      {text}
    </p>
  ) : null;
}
export function displayDate(t: number | string) {
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(t));
}
export function errMsg(e: unknown) {
  return e instanceof Error ? e.message : 'Perubahan belum tersimpan. Coba lagi.';
}
