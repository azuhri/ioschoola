import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  Upload,
  Download,
  ArrowUpRight,
  Check,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  FileUp,
} from 'lucide-react';
import {
  getFile,
  putFile,
  safeURL,
  id,
  postItem,
  updateLearning,
  markDay,
  getLearningSummary,
} from './store';
import type { Role, Material, UploadKind } from './store';
import { Modal, FileIcon, kinds, ErrorMessage, displayDate, errMsg } from './shared';
import { sampleFiles, sampleSlides } from './samples/assets';

const fileTypes: Record<string, string> = {
  pdf: 'application/pdf',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  mp4: 'video/mp4',
  webm: 'video/webm',
};
const fileExtensions = {
  pdf: '.pdf',
  ppt: '.ppt,.pptx',
  video: '.mp4,.webm',
  live: '',
};
export function PublishMaterial({ close, done }: { close: () => void; done: () => void }) {
  const [kind, setKind] = useState<UploadKind>('pdf'),
    [source, setSource] = useState<'file' | 'link'>('file'),
    [file, setFile] = useState<File | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const isLink = kind === 'live' || (kind === 'video' && source === 'link');
  async function publish(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setError('');
    const form = new FormData(e.currentTarget);
    const title = String(form.get('title') ?? '').trim(),
      subject = String(form.get('subject') ?? '').trim(),
      description = String(form.get('description') ?? '').trim();
    if (!title || !subject) {
      setError('Isi judul dan mata pelajaran.');
      return;
    }
    const entry: Material = {
      id: id('material'),
      kind,
      title,
      subject,
      description,
    };
    if (isLink) {
      const url = safeURL(String(form.get('url') ?? '').trim());
      if (!url) {
        setError('Masukkan alamat lengkap berawalan https://.');
        return;
      }
      entry.url = url;
      if (kind === 'live') {
        const when = new Date(String(form.get('scheduled') ?? ''));
        if (Number.isNaN(when.valueOf())) {
          setError('Pilih tanggal dan jam kelas.');
          return;
        }
        entry.scheduled = when.toISOString();
      }
    } else {
      if (
        !file ||
        !file.size ||
        !fileExtensions[kind].split(',').some((ext) => file.name.toLowerCase().endsWith(ext))
      ) {
        setError('Pilih berkas ' + fileExtensions[kind] + ' yang sesuai.');
        return;
      }
      if (file.size > 50 * 1024 * 1024) {
        setError('Ukuran maksimal per berkas adalah 50 MB.');
        return;
      }
      entry.filename = file.name;
    }
    setBusy(true);
    let stored = false;
    try {
      if (!isLink && file) {
        await putFile(entry.id, file);
        stored = true;
      }
      updateLearning((s) => {
        s.materials.unshift(entry);
        s.posts.unshift(
          postItem(
            'mitra',
            subject,
            'materi',
            title,
            description || 'Materi baru tersedia untuk kelas.',
            entry.id
          )
        );
      });
      done();
      close();
    } catch (e) {
      if (stored) await putFile(entry.id, null).catch(() => undefined);
      setError(errMsg(e));
      setBusy(false);
    }
  }
  return (
    <Modal
      title="Terbitkan materi"
      close={() => {
        if (!busy) close();
      }}
    >
      <form className="ln-form" onSubmit={publish}>
        <label>
          Jenis materi
          <select
            value={kind}
            onChange={(e) => {
              setKind(e.target.value as UploadKind);
              setFile(null);
              setError('');
            }}
          >
            {(Object.keys(fileExtensions) as UploadKind[]).map((value) => (
              <option value={value} key={value}>
                {kinds[value].label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Judul materi
          <input required maxLength={100} name="title" placeholder="Misalnya, Mengenal siklus air" />
        </label>
        <label>
          Mata pelajaran
          <input required maxLength={50} name="subject" defaultValue="IPAS" />
        </label>
        <label>
          Petunjuk untuk siswa <small>(opsional)</small>
          <textarea
            name="description"
            maxLength={1800}
            rows={3}
            placeholder="Apa yang perlu diperhatikan saat belajar?"
          />
        </label>
        {kind === 'video' && (
          <label>
            Sumber video
            <select
              value={source}
              onChange={(e) => {
                setSource(e.target.value as 'file' | 'link');
                setError('');
              }}
            >
              <option value="file">Unggah video</option>
              <option value="link">Tautan video</option>
            </select>
          </label>
        )}
        {isLink ? (
          <label>
            {kind === 'live' ? 'Tautan ruang pertemuan' : 'Tautan video'}
            <input required type="url" name="url" placeholder="https://…" />
            <small>
              {kind === 'live'
                ? 'Gunakan tautan Google Meet, Zoom, Jitsi, atau platform guru.'
                : 'Tautan akan dibuka di pemutar atau situs penyedia video.'}
            </small>
          </label>
        ) : (
          <label className="ln-upload">
            <FileUp size={24} />
            <span>Pilih berkas {kinds[kind].label}</span>
            <input
              key={kind}
              required
              type="file"
              accept={fileExtensions[kind]}
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
            <small>{fileExtensions[kind].replaceAll('.', '').toUpperCase()} · maksimal 50 MB</small>
          </label>
        )}
        {kind === 'live' && (
          <label>
            Jadwal kelas (waktu setempat)
            <input name="scheduled" required type="datetime-local" />
          </label>
        )}
        <ErrorMessage text={error} />
        <div className="ln-actions">
          <button className="btn secondary" type="button" onClick={close} disabled={busy}>
            Batal
          </button>
          <button className="btn primary" disabled={busy}>
            <Upload size={16} />
            {busy ? 'Menyimpan…' : 'Terbitkan ke kelas'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
function dataBlob(uri: string) {
  const [type, data] = uri.split(',');
  const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
  return new Blob([bytes], { type: type.split(':')[1].split(';')[0] });
}
export function MaterialReader({
  item,
  role,
  complete,
  close,
  done,
}: {
  item: Material;
  role: Role;
  complete: boolean;
  close: () => void;
  done: () => void;
}) {
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const [src, setSrc] = useState(''),
    [error, setError] = useState(''),
    [slide, setSlide] = useState(0);
  useEffect(() => {
    let alive = true;
    let objectUrl = '';
    setSrc('');
    setError('');
    setSlide(0);
    if (item.url) {
      setSrc(safeURL(item.url) ?? '');
      return;
    }
    async function load() {
      try {
        const file = item.sample ? dataBlob(sampleFiles[item.id]) : await getFile(item.id);
        if (!file)
          throw new Error('Berkas tidak ditemukan di browser ini. Mintalah guru mengunggahnya kembali.');
        if (!alive) return;
        const ext = item.filename?.split('.').pop()?.toLowerCase() ?? '';
        const type = fileTypes[ext] ?? 'application/octet-stream';
        objectUrl = URL.createObjectURL(file.type === type ? file : file.slice(0, file.size, type));
        setSrc(objectUrl);
      } catch (e) {
        if (alive) setError(errMsg(e));
      }
    }
    void load();
    return () => {
      alive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [item.id, item.url, item.sample, item.filename]);
  const finish = () => {
    try {
      updateLearning((s) => {
        s.complete[item.id] ??= Date.now();
        markDay(s, 'material', item.id);
      });
      done();
      close();
    } catch (e) {
      setError(errMsg(e));
    }
  };
  const directVideo = !item.url || /\.(webm|mp4)([?#]|$)/i.test(item.url);
  return (
    <Modal title={item.title} close={close} wide>
      <div className="ln-reader-intro">
        <FileIcon kind={item.kind} />
        <div>
          <strong>
            {kinds[item.kind].label} · {item.subject}
          </strong>
          <span>Bu Maya · Kelas 5A</span>
        </div>
      </div>
      {item.description && <p className="ln-desc">{item.description}</p>}
      {item.kind === 'pdf' && src && (
        <>
          <object aria-label={item.title} className={'ln-pdf' + (item.id === 'water-cycle' ? ' ln-pdf-with-reading' : '')} data={src} type="application/pdf">
            <p>Gunakan pembaca PDF perangkat untuk membuka materi ini.</p>
          </object>
          {item.id === 'water-cycle' && (
            <article className="ln-mobile-reading" aria-label="Isi PDF Mengenal siklus air">
              <h3>Mengapa genangan di halaman menghilang saat cuaca cerah?</h3>
              <ol>
                <li><strong>Air menguap</strong><p>Panas matahari membuat sebagian air cair berubah menjadi uap.</p></li>
                <li><strong>Awan terbentuk</strong><p>Saat udara lembap mendingin, uap mengembun menjadi titik air kecil.</p></li>
                <li><strong>Hujan turun</strong><p>Titik air yang bergabung dan cukup besar jatuh sebagai hujan.</p></li>
              </ol>
              <aside><strong>Coba di rumah</strong><p>Gambar tiga tahap di atas. Tambahkan panah untuk menghubungkannya.</p></aside>
            </article>
          )}
          <a className="ln-pdf-open" href={src} target="_blank" rel="noopener noreferrer">
            Buka PDF asli <ArrowUpRight size={16} />
          </a>
        </>
      )}
      {item.kind === 'ppt' && item.sample && (
        <div className="ln-slide">
          <img
            src={sampleSlides[slide]}
            draggable={false}
            onTouchStart={(event) => {
              const finger = event.touches[0];
              swipe.current = event.touches.length === 1 ? { x: finger.clientX, y: finger.clientY } : null;
            }}
            onTouchCancel={() => { swipe.current = null; }}
            onTouchEnd={(event) => {
              const start = swipe.current;
              swipe.current = null;
              if (!start || event.touches.length) return;
              const finger = event.changedTouches[0];
              const dx = finger.clientX - start.x;
              if (Math.abs(dx) < 45 || Math.abs(dx) < 1.5 * Math.abs(finger.clientY - start.y)) return;
              setSlide((current) => Math.max(0, Math.min(sampleSlides.length - 1, current + (dx < 0 ? 1 : -1))));
            }}
            alt={
              [
                'Pengantar pengamatan genangan air',
                'Matahari menghangatkan air',
                'Uap air menjadi titik air',
                'Air kembali sebagai hujan',
              ][slide]
            }
          />
          <div>
            <button
              aria-label="Slide sebelumnya"
              type="button"
              onClick={() => setSlide((n) => n - 1)}
              disabled={slide === 0}
            >
              <ChevronLeft size={17} />
            </button>
            <span aria-live="polite">
              Slide {slide + 1} dari {sampleSlides.length}
            </span>
            <button
              aria-label="Slide berikutnya"
              type="button"
              onClick={() => setSlide((n) => n + 1)}
              disabled={slide === sampleSlides.length - 1}
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </div>
      )}
      {item.kind === 'ppt' && !item.sample && src && (
        <div className="ln-preview-note">
          <FileIcon kind="ppt" />
          <strong>{item.filename}</strong>
          <span>Unduh untuk membuka presentasi di PowerPoint atau LibreOffice.</span>
        </div>
      )}
      {item.kind === 'video' &&
        src &&
        (directVideo ? (
          <video controls playsInline preload="metadata" className="ln-video" src={src} />
        ) : (
          <a className="btn primary" href={src} rel="noopener noreferrer" target="_blank">
            Tonton video <ArrowUpRight size={16} />
          </a>
        ))}
      {item.kind === 'live' && src && (
        <div className="ln-livebox">
          <CalendarDays size={27} />
          <div>
            <strong>{item.scheduled ? displayDate(item.scheduled) : 'Sesi bersama guru'}</strong>
            <span>Masuk melalui layanan video yang dipilih gurumu.</span>
          </div>
          <a className="btn primary" href={src} rel="noopener noreferrer" target="_blank">
            Gabung sesi <ArrowUpRight size={16} />
          </a>
        </div>
      )}
      <ErrorMessage text={error} />
      <div className="ln-reader-foot">
        {item.filename && src && (
          <a className="btn secondary" href={src} download={item.filename}>
            <Download size={16} /> Unduh {item.kind === 'video' ? 'video' : 'berkas'}
          </a>
        )}
        {role === 'siswa' &&
          (complete && getLearningSummary().materialDoneToday ? (
            <span className="ln-finished">
              <Check size={17} /> Sudah dipelajari
            </span>
          ) : (
            <button className="btn primary" type="button" onClick={finish} disabled={!src}>
              <Check size={16} /> {complete ? 'Catat belajar ulang' : 'Tandai selesai'}
            </button>
          ))}
      </div>
    </Modal>
  );
}
