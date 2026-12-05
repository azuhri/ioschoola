import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  Plus,
  Trash2,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  Trophy,
  Send,
  XCircle,
  BookOpenCheck,
  ClipboardList,
} from 'lucide-react';
import { id, postItem, updateLearning, markDay, getLearningSummary } from './store';
import type { Role, Exam, Question, Attempt } from './store';
import { Modal, ErrorMessage, displayDate, errMsg } from './shared';

const emptyQuestion = (): Question => ({
  prompt: '',
  choices: ['', '', ''],
  correct: 0,
  reason: '',
});
export function PublishExam({ close, done }: { close: () => void; done: () => void }) {
  const [qs, setQs] = useState<Question[]>([emptyQuestion()]),
    [error, setError] = useState('');
  const edit = (i: number, patch: Partial<Question>) =>
    setQs((qs) => qs.map((q, n) => (n === i ? { ...q, ...patch } : q)));
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    const form = new FormData(e.currentTarget);
    const title = String(form.get('title') ?? '').trim(),
      subject = String(form.get('subject') ?? '').trim(),
      description = String(form.get('description') ?? '').trim();
    if (!title || !subject) {
      setError('Isi judul dan mata pelajaran ujian.');
      return;
    }
    const questions = qs.map((q) => ({
      ...q,
      prompt: q.prompt.trim(),
      choices: q.choices.map((c) => c.trim()),
      reason: q.reason?.trim(),
    }));
    const invalid = questions.findIndex(
      (q) =>
        !q.prompt ||
        q.choices.some((c) => !c) ||
        new Set(q.choices.map((c) => c.toLocaleLowerCase())).size !== q.choices.length
    );
    if (invalid !== -1) {
      setError('Pada soal ' + (invalid + 1) + ', isi pertanyaan serta pilihan jawaban yang berbeda.');
      return;
    }
    const newExam: Exam = {
      id: id('exam'),
      title,
      subject,
      description,
      questions,
    };
    try {
      updateLearning((s) => {
        s.exams.unshift(newExam);
        s.posts.unshift(
          postItem(
            'mitra',
            subject,
            'ujian',
            title,
            description || 'Ujian baru tersedia untuk kelas.',
            newExam.id
          )
        );
      });
      done();
      close();
    } catch (e) {
      setError(errMsg(e));
    }
  }
  return (
    <Modal title="Buat ujian" close={close} wide>
      <form className="ln-form" onSubmit={submit}>
        <div className="ln-form-row">
          <label>
            Judul ujian
            <input required name="title" maxLength={100} placeholder="Misalnya, Kuis ekosistem" />
          </label>
          <label>
            Mata pelajaran
            <input required name="subject" maxLength={50} defaultValue="IPAS" />
          </label>
        </div>
        <label>
          Petunjuk <small>(opsional)</small>
          <textarea rows={2} name="description" maxLength={1800} />
        </label>
        {qs.map((q, i) => (
          <fieldset className="ln-q-edit" key={i}>
            <legend>Soal {i + 1}</legend>
            {qs.length > 1 && (
              <button
                type="button"
                aria-label={'Hapus soal ' + (i + 1)}
                className="ln-remove"
                onClick={() => setQs(qs.filter((_, n) => i !== n))}
              >
                <Trash2 size={15} /> Hapus soal
              </button>
            )}
            <label>
              Pertanyaan
              <textarea
                required
                rows={2}
                maxLength={600}
                value={q.prompt}
                onChange={(e) => edit(i, { prompt: e.target.value })}
              />
            </label>
            <span className="ln-field-title">Pilihan jawaban</span>
            <small className="ln-help">Tandai satu lingkaran untuk menetapkan kunci jawaban.</small>
            {q.choices.map((c, j) => (
              <div className="ln-option-edit" key={j}>
                <input
                  type="radio"
                  name={'correct-' + i}
                  aria-label={'Kunci soal ' + (i + 1) + ' pilihan ' + (j + 1)}
                  checked={q.correct === j}
                  onChange={() => edit(i, { correct: j })}
                />
                <label>
                  <span>{String.fromCharCode(65 + j)}</span>
                  <input
                    aria-label={'Soal ' + (i + 1) + ' pilihan ' + (j + 1)}
                    required
                    maxLength={260}
                    value={c}
                    onChange={(e) =>
                      edit(i, {
                        choices: q.choices.map((v, n) => (n === j ? e.target.value : v)),
                      })
                    }
                  />
                </label>
              </div>
            ))}
            <label>
              Pembahasan <small>(opsional)</small>
              <input maxLength={600} value={q.reason} onChange={(e) => edit(i, { reason: e.target.value })} />
            </label>
          </fieldset>
        ))}
        <div>
          <button
            className="btn secondary"
            disabled={qs.length >= 30}
            type="button"
            onClick={() => setQs([...qs, emptyQuestion()])}
          >
            <Plus size={16} /> Tambah soal
          </button>
        </div>
        <ErrorMessage text={error} />
        <div className="ln-actions">
          <button className="btn secondary" type="button" onClick={close}>
            Batal
          </button>
          <button className="btn primary">
            <Send size={16} />
            Terbitkan ujian
          </button>
        </div>
      </form>
    </Modal>
  );
}

function Review({ exam, answers }: { exam: Exam; answers?: number[] }) {
  return (
    <div className="ln-review">
      {exam.questions.map((q, i) => {
        const ok = answers?.[i] === q.correct;
        return (
          <article key={i}>
            <span className="ln-help">Soal {i + 1}</span>
            <h3>{q.prompt}</h3>
            {answers && (
              <p className={ok ? 'ln-good' : 'ln-bad'}>
                {ok ? <CheckCircle2 size={17} /> : <XCircle size={17} />}Jawaban siswa:{' '}
                {q.choices[answers[i]]}
              </p>
            )}
            {(!answers || !ok) && (
              <p className="ln-good">
                <CheckCircle2 size={17} />
                Jawaban benar: {q.choices[q.correct]}
              </p>
            )}
            {q.reason && <p>{q.reason}</p>}
          </article>
        );
      })}
    </div>
  );
}
export function ExamReader({
  exam,
  role,
  attempt,
  draft,
  close,
  done,
}: {
  exam: Exam;
  role: Role;
  attempt?: Attempt;
  draft?: number[];
  close: () => void;
  done: () => void;
}) {
  const start = draft?.findIndex((i) => i < 0);
  const [step, setStep] = useState(typeof start === 'number' && start >= 0 ? start : 0);
  const [begun, setBegun] = useState(!!draft),
    [review, setReview] = useState(false),
    [error, setError] = useState('');
  const questionCard = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!begun || !window.matchMedia('(max-width: 760px), (max-width: 960px) and (max-height: 520px) and (pointer: coarse)').matches) return;
    const body = questionCard.current?.closest('.ln-modal-body');
    if (body) body.scrollTop = 0;
    questionCard.current?.querySelector<HTMLElement>('legend')?.focus({ preventScroll: true });
  }, [begun, step]);
  const size = exam.questions.length;
  const answers = draft ?? Array<number>(size).fill(-1);
  const total = answers.filter((n) => n >= 0).length;
  const change = (n: number) => {
    const next = [...answers];
    next[step] = n;
    try {
      updateLearning((s) => {
        if (!s.attempts[exam.id]) s.drafts[exam.id] = next;
      });
      setError('');
    } catch (e) {
      setError(errMsg(e));
    }
  };
  const begin = () => {
    try {
      updateLearning((s) => {
        if (!s.attempts[exam.id]) s.drafts[exam.id] ??= Array<number>(size).fill(-1);
      });
      setBegun(true);
    } catch (e) {
      setError(errMsg(e));
    }
  };
  const finish = () => {
    if (total !== size) {
      setError('Jawab semua soal sebelum mengirim.');
      return;
    }
    try {
      updateLearning((s) => {
        if (s.attempts[exam.id]) return;
        const values = s.drafts[exam.id];
        if (!values || values.length !== size || values.some((v) => v < 0))
          throw new Error('Jawaban belum lengkap.');
        const score = Math.round(
          (100 * exam.questions.filter((q, i) => q.correct === values[i]).length) / size
        );
        s.attempts[exam.id] = {
          answers: [...values],
          score,
          submitted: Date.now(),
        };
        delete s.drafts[exam.id];
        markDay(s, 'exam', exam.id);
      });
      done();
      setReview(false);
      setError('');
    } catch (e) {
      setError(errMsg(e));
    }
  };
  const reviewToday = () => {
    try {
      updateLearning((s) => markDay(s, 'exam', exam.id));
      done();
      close();
    } catch (e) {
      setError(errMsg(e));
    }
  };
  const q = exam.questions[step];
  return (
    <Modal title={exam.title} close={close} wide>
      <div className="ln-crumb">
        {exam.subject}
        <span>·</span>Kelas 5A<span>·</span>
        {size} soal pilihan ganda
      </div>
      {role === 'mitra' ? (
        <>
          <div className="ln-grade">
            <ClipboardList />
            <div>
              <strong>Hasil siswa</strong>
              <span>
                {attempt
                  ? 'Nara Putri · ' + displayDate(attempt.submitted)
                  : 'Belum ada jawaban yang dikirim oleh Nara Putri.'}
              </span>
            </div>
            {attempt && <b>{attempt.score}/100</b>}
          </div>
          <h3 className="ln-subtitle">{attempt ? 'Jawaban dan pembahasan' : 'Kunci jawaban'}</h3>
          <Review exam={exam} answers={attempt?.answers} />
        </>
      ) : attempt ? (
        <>
          <div className="ln-result">
            <span className="ln-result-icon">
              <Trophy size={30} />
            </span>
            <span>Nilai ujianmu</span>
            <strong>
              {attempt.score}
              <small>/100</small>
            </strong>
            <p>
              {exam.questions.filter((q, i) => q.correct === attempt.answers[i]).length} dari {size} jawaban
              benar · {displayDate(attempt.submitted)}
            </p>
          </div>
          {review ? (
            <>
              <h3 className="ln-subtitle">Pembahasan soal</h3>
              <Review exam={exam} answers={attempt.answers} />
            </>
          ) : (
            <button type="button" className="btn secondary" onClick={() => setReview(true)}>
              <BookOpenCheck size={16} />
              Lihat pembahasan
            </button>
          )}
          {review && !getLearningSummary().examDoneToday && (
            <button type="button" className="btn primary" onClick={reviewToday}>
              <CheckCircle2 size={16} />
              Catat ulasan hari ini
            </button>
          )}
        </>
      ) : !begun ? (
        <div className="ln-exam-intro">
          <span className="ln-icon exam">
            <ClipboardList />
          </span>
          <h3>Siap mengerjakan?</h3>
          <p>{exam.description}</p>
          <p className="ln-help">
            Pilih satu jawaban untuk setiap soal. Jawaban sementara tersimpan di browser ini. Nilai muncul
            setelah kamu mengirim ujian.
          </p>
          <button className="btn primary" type="button" onClick={begin}>
            Mulai ujian <ArrowRight size={16} />
          </button>
        </div>
      ) : (
        <div ref={questionCard} className="ln-answer-sheet">
          <div className="ln-exam-nav" aria-live="polite">
            <span>
              Soal {step + 1} dari {size}
            </span>
            <small>{total} terjawab</small>
          </div>
          <div className="ln-progress">
            <i style={{ width: (100 * total) / size + '%' }} />
          </div>
          <fieldset className="ln-question">
            <legend tabIndex={-1}>{q.prompt}</legend>
            {q.choices.map((c, i) => (
              <label className={answers[step] === i ? 'chosen' : ''} key={i}>
                <input
                  type="radio"
                  name={'answer-' + step}
                  checked={answers[step] === i}
                  onChange={() => change(i)}
                />
                <span>{String.fromCharCode(65 + i)}</span>
                {c}
              </label>
            ))}
          </fieldset>
          <div className="ln-exam-footer">
            <button
              className="btn secondary"
              type="button"
              disabled={step === 0}
              onClick={() => setStep(step - 1)}
            >
              <ArrowLeft size={16} />
              Sebelumnya
            </button>
            {step < size - 1 ? (
              <button
                className="btn primary"
                type="button"
                disabled={answers[step] < 0}
                onClick={() => setStep(step + 1)}
              >
                Berikutnya <ArrowRight size={16} />
              </button>
            ) : (
              <button className="btn primary" type="button" disabled={total !== size} onClick={finish}>
                <Send size={16} />
                Kirim jawaban
              </button>
            )}
          </div>
        </div>
      )}
      <ErrorMessage text={error} />
    </Modal>
  );
}
