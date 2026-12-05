import { WaterLab } from '../lab/WaterLab';
import { useState } from 'react';
import type { FormEvent } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronRight,
  ClipboardList,
  GraduationCap,
  MessageCircle,
  PenLine,
  Plus,
  Search,
  Send,
  UsersRound,
} from 'lucide-react';
import { useLearning, updateLearning, id, identity, postItem } from './store';
import type { Role, Post, PostKind, MaterialKind } from './store';
import { MaterialReader, PublishMaterial } from './Materials';
import { ExamReader, PublishExam } from './Exams';
import { Modal, ErrorMessage, displayDate, errMsg, tabInfo, kinds } from './shared';
import { hrefFor } from '../navigation';
import sampleCover from './samples/siklus-air.webp';
import './learning.css';
export { useLearning, getLearningSummary } from './store';

type Tab = 'kelas' | 'materi' | 'ujian';
type View =
  | { type: 'material' | 'exam' | 'post'; id: string }
  | { type: 'newMaterial' | 'newExam' | 'newPost' }
  | null;
const metaPost = {
  diskusi: { label: 'Diskusi', Icon: MessageCircle },
  materi: { label: 'Materi', Icon: BookOpen },
  ujian: { label: 'Ujian', Icon: ClipboardList },
};
function Composer({ role, close, done }: { role: Role; close: () => void; done: () => void }) {
  const [error, setError] = useState('');
  const publish = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const subject = String(data.get('subject') ?? '').trim(),
      title = String(data.get('title') ?? '').trim(),
      body = String(data.get('body') ?? '').trim();
    if (!title || !body || !subject) {
      setError('Lengkapi judul, mata pelajaran, dan isi diskusi.');
      return;
    }
    try {
      updateLearning((s) => s.posts.unshift(postItem(role, subject, 'diskusi', title, body)));
      done();
      close();
    } catch (e) {
      setError(errMsg(e));
    }
  };
  return (
    <Modal title="Mulai diskusi" close={close}>
      <form onSubmit={publish} className="ln-form">
        <label>
          Judul diskusi
          <input required maxLength={100} name="title" placeholder="Apa yang ingin kamu bahas?" />
        </label>
        <label>
          Mata pelajaran
          <input required maxLength={50} name="subject" defaultValue="IPAS" />
        </label>
        <label>
          Isi diskusi
          <textarea
            required
            maxLength={1800}
            rows={4}
            name="body"
            placeholder="Tulis pertanyaan atau bagikan pengamatanmu…"
          />
        </label>
        <ErrorMessage text={error} />
        <div className="ln-actions">
          <button type="button" className="btn secondary" onClick={close}>
            Batal
          </button>
          <button className="btn primary">
            <Send size={16} /> Kirim ke forum
          </button>
        </div>
      </form>
    </Modal>
  );
}
function Author({ post }: { post: Post }) {
  return (
    <div className="ln-author">
      <span className={'ln-person ' + (post.author === identity.mitra.name ? 'teacher' : 'student')}>
        {post.initials}
      </span>
      <span>
        <strong>{post.author}</strong>
        <small>
          {post.author === identity.mitra.name ? 'Guru kelas' : 'Siswa'} · {displayDate(post.time)}
        </small>
      </span>
    </div>
  );
}
function Thread({
  post,
  role,
  close,
  open,
  done,
}: {
  post: Post;
  role: Role;
  close: () => void;
  open: (view: View) => void;
  done: () => void;
}) {
  const [reply, setReply] = useState(''),
    [error, setError] = useState('');
  const send = (e: FormEvent) => {
    e.preventDefault();
    if (!reply.trim()) {
      setError('Tulis balasan terlebih dahulu.');
      return;
    }
    try {
      updateLearning((s) => {
        s.posts
          .find((p) => p.id === post.id)
          ?.comments.push({
            id: id('reply'),
            author: identity[role].name,
            body: reply.trim(),
            time: Date.now(),
          });
      });
      setReply('');
      setError('');
      done();
    } catch (e) {
      setError(errMsg(e));
    }
  };
  return (
    <Modal title={post.title} close={close} wide>
      <Author post={post} />
      <p className="ln-post-body">{post.body}</p>
      {post.target && (
        <button
          type="button"
          className="btn secondary"
          onClick={() =>
            open({
              type: post.kind === 'materi' ? 'material' : 'exam',
              id: post.target!,
            })
          }
        >
          Buka {metaPost[post.kind].label.toLowerCase()}
          <ArrowRight size={15} />
        </button>
      )}
      <h3 className="ln-thread-heading">{post.comments.length} balasan</h3>
      <div className="ln-replies">
        {post.comments.map((r) => (
          <div key={r.id}>
            <strong>{r.author}</strong>
            <small>{displayDate(r.time)}</small>
            <p>{r.body}</p>
          </div>
        ))}
      </div>
      <form className="ln-form" onSubmit={send}>
        <label>
          Balasanmu
          <textarea
            required
            maxLength={1600}
            rows={3}
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            placeholder="Tulis balasan untuk kelas…"
          />
        </label>
        <ErrorMessage text={error} />
        <div className="ln-actions">
          <button className="btn primary">
            <Send size={16} />
            Kirim balasan
          </button>
        </div>
      </form>
    </Modal>
  );
}
export interface LearningProps {
  role: Role;
  tab: Tab;
  focusId?: string;
  onChange?: () => void;
}
export function Learning({ role, tab, focusId, onChange }: LearningProps) {
  const data = useLearning();
  const [view, setView] = useState<View>(() => {
    if (!focusId) return null;
    if (tab === 'kelas' && data.posts.some((p) => p.id === focusId)) return { type: 'post', id: focusId };
    if (tab === 'materi' && data.materials.some((m) => m.id === focusId))
      return { type: 'material', id: focusId };
    if (tab === 'ujian' && data.exams.some((e) => e.id === focusId)) return { type: 'exam', id: focusId };
    return null;
  });
  const [filter, setFilter] = useState('semua'),
    [query, setQuery] = useState('');
  const teacher = role === 'mitra';
  const done = () => onChange?.();
  const close = () => setView(null);
  const { Icon } = tabInfo[tab];
  const tabs: Record<Tab, Array<[string, string]>> = {
    kelas: [
      ['semua', 'Semua'],
      ['diskusi', 'Diskusi'],
      ['materi', 'Materi'],
      ['ujian', 'Ujian'],
    ],
    materi: [
      ['semua', 'Semua'],
      ['pdf', 'PDF'],
      ['ppt', 'Presentasi'],
      ['video', 'Video'],
      ['live', 'Kelas live'],
      ['lab', 'Praktikum 3D'],
    ],
    ujian: [
      ['semua', 'Semua'],
      ['todo', teacher ? 'Belum dikerjakan' : 'Belum selesai'],
      ['done', teacher ? 'Sudah dinilai' : 'Selesai'],
    ],
  };
  const search = (...s: string[]) =>
    s.join(' ').toLocaleLowerCase().includes(query.trim().toLocaleLowerCase());
  const posts = data.posts.filter(
    (p) => (filter === 'semua' || filter === p.kind) && search(p.title, p.subject, p.author, p.body)
  );
  const materials = data.materials.filter(
    (m) => (filter === 'semua' || m.kind === filter) && search(m.title, m.subject, m.filename ?? '')
  );
  const showSampleCover = materials.length >= 3 && materials[0].id === 'water-cycle' && materials[0].sample;
  const exams = data.exams.filter(
    (e) =>
      (filter === 'semua' || (filter === 'done' ? !!data.attempts[e.id] : !data.attempts[e.id])) &&
      search(e.title, e.subject)
  );
  const activePost = view?.type === 'post' ? data.posts.find((p) => p.id === view.id) : undefined;
  const activeMaterial = view?.type === 'material' ? data.materials.find((p) => p.id === view.id) : undefined;
  const activeExam = view?.type === 'exam' ? data.exams.find((p) => p.id === view.id) : undefined;
  const emptyMessage =
    tab === 'kelas' ? posts.length === 0 : tab === 'materi' ? materials.length === 0 : exams.length === 0;
  const changeTab = (next: Tab) => {
    window.location.hash = hrefFor({ role, page: next });
  };
  return (
    <section className="ln-room">
      <div className="ln-heading">
        <div className="page-heading">
          <span className="eyebrow">
            <GraduationCap size={15} />
            Kelas 5A · Penjelajah
          </span>
          <h1>{tab === 'kelas' ? 'Forum kelas' : tabInfo[tab].title}</h1>
          <p>
            {teacher
              ? {
                  kelas: 'Dampingi percakapan dan tanggapi pertanyaan siswa.',
                  materi: 'Bagikan bahan belajar dan jadwalkan kelas live.',
                  ujian: 'Siapkan soal dan periksa hasil belajar siswa.',
                }[tab]
              : tabInfo[tab].intro}
          </p>
        </div>
        {(teacher || tab === 'kelas') && (
          <button
            type="button"
            className="btn primary"
            onClick={() =>
              setView({
                type: tab === 'kelas' ? 'newPost' : tab === 'materi' ? 'newMaterial' : 'newExam',
              })
            }
          >
            {tab === 'kelas' ? <PenLine size={16} /> : <Plus size={16} />}
            {tab === 'kelas' ? 'Mulai diskusi' : tab === 'materi' ? 'Terbitkan materi' : 'Buat ujian'}
          </button>
        )}
      </div>
      <div className="ln-toolbar">
        <div className="ln-filters" aria-label={'Filter ' + tab}>
          {tabs[tab].map(([value, label]) => (
            <button
              type="button"
              key={value}
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="ln-search">
          <Search size={16} />
          <input
            aria-label={'Cari ' + tab}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tab === 'kelas' ? 'Cari di forum…' : 'Cari ' + tab + '…'}
          />
        </label>
      </div>
      {emptyMessage && (
        <div className="ln-empty">
          <Icon size={30} />
          <h3>
            {query
              ? 'Hasil tidak ditemukan'
              : 'Belum ada ' +
                (tab === 'kelas' ? 'postingan' : tab === 'materi' ? 'materi' : 'ujian') +
                ' di sini'}
          </h3>
          <p>
            {query
              ? 'Coba kata lain atau ubah filter.'
              : tab === 'materi' && filter === 'live'
                ? 'Sesi akan muncul setelah guru menerbitkan jadwal dan tautan pertemuan.'
                : 'Pilih filter lain untuk melihat isi kelas.'}
          </p>
        </div>
      )}
      {tab === 'kelas' && !emptyMessage && (
        <div className="ln-feed-layout">
          <div className="ln-posts">
            {posts.map((p) => {
              const { label, Icon: Type } = metaPost[p.kind as PostKind];
              return (
                <article className="ln-post" key={p.id}>
                  <div className="ln-post-head">
                    <Author post={p} />
                    <span className={'ln-tag ' + p.kind}>
                      <Type size={13} />
                      {label}
                    </span>
                  </div>
                  <h2>
                    <button type="button" onClick={() => setView({ type: 'post', id: p.id })}>
                      {p.title}
                    </button>
                  </h2>
                  <p className="ln-post-body">{p.body}</p>
                  <div className="ln-post-foot">
                    <span>{p.subject}</span>
                    <button type="button" onClick={() => setView({ type: 'post', id: p.id })}>
                      <MessageCircle size={15} />
                      {p.comments.length} balasan
                    </button>
                    {p.target && (
                      <button
                        className="ln-target"
                        type="button"
                        onClick={() =>
                          setView({
                            type: p.kind === 'materi' ? 'material' : 'exam',
                            id: p.target!,
                          })
                        }
                      >
                        Buka {label.toLowerCase()}
                        <ArrowUpRight size={14} />
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
          <aside className="ln-class-info">
            <span className="ln-class-emblem">
              <UsersRound size={25} />
            </span>
            <h2>Kelas Penjelajah</h2>
            <p>Kelas 5A · Lentera Homeschooling</p>
            <div className="ln-teacher">
              <span className="ln-person teacher">BM</span>
              <div>
                <strong>Bu Maya</strong>
                <small>Guru kelas</small>
              </div>
            </div>
            <button type="button" onClick={() => changeTab('materi')}>
              <BookOpen size={17} /> Materi belajar <b>{data.materials.length}</b>
              <ChevronRight size={14} />
            </button>
            <button type="button" onClick={() => changeTab('ujian')}>
              <ClipboardList size={17} /> Ujian kelas <b>{data.exams.length}</b>
              <ChevronRight size={14} />
            </button>
          </aside>
        </div>
      )}
      {tab === 'materi' && !emptyMessage && (
        <div className={'ln-library' + (showSampleCover ? ' ln-library-spread' : '')}>
          {materials.map((m) => {
            const { label, Icon: Type } = kinds[m.kind as MaterialKind];
            return (
              <article key={m.id} className={'ln-resource' + (showSampleCover && m.id === 'water-cycle' ? ' ln-cover-resource' : '')}>
                {showSampleCover && m.id === 'water-cycle' ? (
                  <div className="ln-document-preview" aria-hidden="true"><img src={sampleCover} alt="" /></div>
                ) : (
                  <div className={'ln-format-mark ' + m.kind} aria-hidden="true"><Type size={21} strokeWidth={1.6} /></div>
                )}
                <div className="ln-resource-body">
                  <small>{m.subject} <span aria-hidden="true">/</span> {label}</small>
                  <h2>{m.title}</h2>
                  <p>{m.description || 'Tersedia untuk Kelas 5A.'}</p>
                  <div className="ln-resource-foot">
                    {data.complete[m.id] ? (
                      <span className="ln-finished">
                        <Check size={14} /> Dipelajari
                      </span>
                    ) : (
                      <span>
                        {m.scheduled
                          ? displayDate(m.scheduled)
                          : m.kind === 'lab' ? '3 tahap pengamatan' : m.sample
                            ? m.kind === 'pdf'
                              ? '1 halaman'
                              : m.kind === 'ppt'
                                ? '4 slide'
                                : '16 detik'
                            : m.filename?.split('.').pop()?.toUpperCase() || label}
                      </span>
                    )}
                    <button type="button" onClick={() => setView({ type: 'material', id: m.id })}>
                      Buka
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
      {tab === 'ujian' && !emptyMessage && (
        <div className="ln-exam-list">
          {exams.map((exam) => {
            const result = data.attempts[exam.id],
              draft = data.drafts[exam.id];
            return (
              <article key={exam.id} className="ln-exam-card">
                <span className="ln-icon exam">
                  <ClipboardList size={25} />
                </span>
                <div>
                  <span className="ln-subject">
                    {exam.subject} · {exam.questions.length} soal
                  </span>
                  <h2>{exam.title}</h2>
                  <p>{exam.description}</p>
                  <span className={'ln-status ' + (result ? 'done' : '')}>
                    {result
                      ? 'Nilai ' + result.score + '/100'
                      : draft
                        ? 'Sedang dikerjakan'
                        : 'Belum dikerjakan'}
                  </span>
                </div>
                <button
                  className="btn secondary"
                  type="button"
                  onClick={() => setView({ type: 'exam', id: exam.id })}
                >
                  {teacher ? 'Lihat hasil' : result ? 'Lihat nilai' : draft ? 'Lanjutkan' : 'Buka ujian'}
                </button>
              </article>
            );
          })}
        </div>
      )}
      {view?.type === 'newPost' && <Composer role={role} close={close} done={done} />}
      {teacher && view?.type === 'newMaterial' && <PublishMaterial close={close} done={done} />}
      {teacher && view?.type === 'newExam' && <PublishExam close={close} done={done} />}
      {activeMaterial?.kind === 'lab' && <WaterLab role={role} close={close} />}
      {activeMaterial && activeMaterial.kind !== 'lab' && (
        <MaterialReader
          key={activeMaterial.id}
          item={activeMaterial}
          role={role}
          complete={!!data.complete[activeMaterial.id]}
          close={close}
          done={done}
        />
      )}
      {activePost && <Thread post={activePost} role={role} close={close} done={done} open={setView} />}
      {activeExam && (
        <ExamReader
          key={activeExam.id}
          exam={activeExam}
          role={role}
          attempt={data.attempts[activeExam.id]}
          draft={data.drafts[activeExam.id]}
          close={close}
          done={done}
        />
      )}
    </section>
  );
}
