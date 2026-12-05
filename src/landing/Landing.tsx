import { useEffect, useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import {
  AnimatePresence,
  motion,
  MotionConfig,
  useReducedMotion,
} from 'motion/react';
import { Menu, X } from 'lucide-react';
import { Brand } from '../Brand';
import { RoomSampler } from './RoomSampler';
import { useLandingMotion } from './useLandingMotion';
import hero from './kelas-diorama.webp';
import './landing.css';

const links = [
  ['denah', 'Denah kelas'],
  ['kegiatan', 'Kegiatan belajar'],
  ['peran', 'Untuk siapa'],
] as const;
const day = [
  {
    title: 'Check-in',
    body: 'Murid mencatat waktu hadir dan memilih suasana hati sebelum memulai kegiatan.',
    href: '#/siswa/kehadiran',
    link: 'Lihat presensi',
  },
  {
    title: 'Bertemu di kelas',
    body: 'Murid berjalan sebagai avatar. Saat berdekatan, mereka bisa berbicara lewat audio dan video. Guru dapat memulai sesi fokus untuk seluruh kelas.',
    href: '#/siswa/kelas-live',
    link: 'Buka lobi kelas',
  },
  {
    title: 'Membuka materi',
    body: 'Guru menyiapkan PDF, presentasi, video, atau jadwal sesi langsung. Murid bisa membuka materi dari rak di ruang kelas.',
    href: '#/siswa/materi/water-cycle',
    link: 'Baca materi siklus air',
  },
  {
    title: 'Ujian dan refleksi',
    body: 'Murid mengerjakan soal, melihat nilai dan pembahasan, lalu menulis refleksi saat check-out.',
    href: '#/siswa/ujian',
    link: 'Lihat ujian kelas',
  },
];
const roles = [
  {
    title: 'Murid',
    topic: 'Mengikuti kegiatan hari ini',
    body: 'Masuk dengan undangan guru, pilih avatar, lalu temui teman. Agenda belajar menyimpan progres materi dan hasil ujian.',
    href: '#/siswa/beranda',
    link: 'Buka beranda murid',
  },
  {
    title: 'Guru',
    topic: 'Mengajar di ruang yang sudah disiapkan',
    body: 'Gunakan undangan mengajar dari mitra untuk membuka sesi. Bagikan undangan murid, mulai percakapan, lalu gunakan fokus guru saat menjelaskan ke kelas.',
    href: '#/mitra/kelas-live',
    link: 'Buka lobi guru',
  },
  {
    title: 'Mitra homeschooling',
    topic: 'Merancang ruang belajar sendiri',
    body: 'Pilih tata ruang, tempatkan perabot, dan tentukan kegiatan pada setiap objek. Simpan draf dan terbitkan desain ketika siap dipakai guru.',
    href: '#/mitra/studio',
    link: 'Buka studio mitra',
  },
  {
    title: 'Admin pemilik',
    topic: 'Memantau kelas antarinstansi',
    body: 'Pantau instansi mitra, desain yang terbit, sesi yang aktif, dan jumlah peserta melalui panel pemilik.',
    href: '#/admin/pantau-kelas',
    link: 'Buka pantauan pemilik',
  },
];

function RolesGuide() {
  const [active, setActive] = useState(0);
  const reduce = useReducedMotion();
  const displayed = roles[active];
  return (
    <div className="lp-role-layout">
      <div
        className="lp-role-picker"
        role="tablist"
        aria-label="Pilih peran"
        aria-orientation="vertical"
      >
        {roles.map((role, i) => (
          <button
            type="button"
            key={role.title}
            role="tab"
            id={'lp-tab-' + i}
            aria-selected={active === i}
            aria-controls="lp-role-panel"
            tabIndex={i === active ? 0 : -1}
            onClick={() => setActive(i)}
            onKeyDown={(event) => {
              let next: number;
              if (event.key === 'ArrowDown' || event.key === 'ArrowRight')
                next = (i + 1) % roles.length;
              else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft')
                next = (i + roles.length - 1) % roles.length;
              else if (event.key === 'Home') next = 0;
              else if (event.key === 'End') next = roles.length - 1;
              else return;
              event.preventDefault();
              setActive(next);
              document.getElementById('lp-tab-' + next)?.focus();
            }}
          >
            {role.title}
          </button>
        ))}
      </div>
      <div
        className="lp-role-panel"
        role="tabpanel"
        id="lp-role-panel"
        aria-labelledby={'lp-tab-' + active}
        tabIndex={0}
      >
        <motion.div
          key={displayed.title}
          initial={reduce ? false : { opacity: 0.5, y: 3 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18 }}
        >
          <h3>{displayed.topic}</h3>
          <p>{displayed.body}</p>
          <a className="lp-paper-link" href={displayed.href}>
            {displayed.link}
          </a>
        </motion.div>
      </div>
    </div>
  );
}

export function Landing() {
  const { page, jump } = useLandingMotion();
  const [menu, setMenu] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const reduce = useReducedMotion();
  useEffect(() => {
    document.title = 'io.schoola · Kelas 3D untuk homeschooling';
    function dismiss(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setMenu(false);
        toggle.current?.focus();
      }
    }
    if (menu) window.addEventListener('keydown', dismiss);
    return () => window.removeEventListener('keydown', dismiss);
  }, [menu]);
  useEffect(() => {
    const full = matchMedia('(min-width: 761px)');
    const close = () => {
      if (full.matches) setMenu(false);
    };
    full.addEventListener('change', close);
    return () => full.removeEventListener('change', close);
  }, []);
  function go(
    e: MouseEvent<HTMLAnchorElement>,
    id: Parameters<typeof jump>[0],
  ) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0)
      return;
    e.preventDefault();
    setMenu(false);
    jump(id);
  }
  return (
    <MotionConfig reducedMotion="user">
      <div className="lp" ref={page}>
        <a href="#awal" className="lp-skip" onClick={(e) => go(e, 'awal')}>
          Lewati ke isi
        </a>
        <header className="lp-bar">
          <div className="lp-wide lp-nav">
            <a
              href="#awal"
              className="lp-wordmark"
              onClick={(e) => go(e, 'awal')}
              aria-label="io.schoola, kembali ke awal"
            >
              <Brand />
            </a>
            <nav className="lp-nav-links" aria-label="Navigasi produk">
              {links.map(([id, label]) => (
                <a key={id} href={'#' + id} onClick={(e) => go(e, id)}>
                  {label}
                </a>
              ))}
            </nav>
            <a className="lp-nav-enter" href="#/siswa/kelas-live">
              Masuk kelas
            </a>
            <button
              ref={toggle}
              type="button"
              className="lp-menu-toggle"
              aria-label={menu ? 'Tutup menu' : 'Buka menu'}
              aria-expanded={menu}
              aria-controls="lp-mobile-menu"
              onClick={() => setMenu(!menu)}
            >
              {menu ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
          <AnimatePresence>
            {menu && (
              <motion.nav
                className="lp-phone-menu"
                aria-label="Navigasi produk ponsel"
                id="lp-mobile-menu"
                initial={reduce ? false : { opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
              >
                {links.map(([id, label]) => (
                  <a key={id} href={'#' + id} onClick={(e) => go(e, id)}>
                    {label}
                  </a>
                ))}
              </motion.nav>
            )}
          </AnimatePresence>
        </header>
        <main>
          <section
            className="lp-hero lp-wide"
            tabIndex={-1}
            id="awal"
            aria-labelledby="lp-head"
          >
            <div className="lp-intro">
              <p className="lp-context">Kelas virtual untuk homeschooling</p>
              <h1 id="lp-head">
                Belajar di rumah,
                <br />
                bertemu di kelas
              </h1>
              <p className="lp-deck">
                Di io.schoola, murid hadir sebagai avatar, berbincang dengan
                guru, dan membuka materi dari benda di kelas 3D. Setiap mitra
                bisa merancang ruang belajarnya sendiri.
              </p>
              <div className="lp-actions">
                <a
                  href="#denah"
                  className="lp-primary"
                  onClick={(e) => go(e, 'denah')}
                >
                  Coba denah kelas
                </a>
                <a className="lp-text-link" href="#/mitra/studio">
                  Buka studio mitra
                </a>
              </div>
            </div>
            <figure className="lp-diorama">
              <img
                src={hero}
                width="1440"
                height="960"
                fetchPriority="high"
                alt="Diorama kayu dengan seorang guru dan tiga murid di kelas, di antara papan tulis, meja kelompok, dan rak buku"
              />
              <figcaption>Ilustrasi ruang diskusi</figcaption>
            </figure>
          </section>
          <section
            className="lp-demo"
            id="denah"
            tabIndex={-1}
            aria-labelledby="lp-demo-heading"
          >
            <div className="lp-wide">
              <RoomSampler />
            </div>
          </section>
          <section
            className="lp-day lp-wide"
            id="kegiatan"
            tabIndex={-1}
            aria-labelledby="lp-day-heading"
          >
            <div className="lp-day-title">
              <h2 id="lp-day-heading">
                Sehari di
                <br className="lp-desktop-break" /> io.schoola
              </h2>
              <p>
                Begini urutan kegiatan murid, dari mencatat kehadiran hingga
                menutup hari belajar.
              </p>
            </div>
            <ol className="lp-day-list">
              {day.map((item) => (
                <li key={item.title}>
                  <h3>{item.title}</h3>
                  <p>{item.body}</p>
                  <a className="lp-text-link" href={item.href}>
                    {item.link}
                  </a>
                </li>
              ))}
            </ol>
          </section>
          <section
            className="lp-role"
            id="peran"
            tabIndex={-1}
            aria-labelledby="lp-role-heading"
          >
            <div className="lp-wide">
              <h2 id="lp-role-heading">Ruang untuk setiap peran</h2>
              <RolesGuide />
            </div>
          </section>
        </main>
        <footer className="lp-footer">
          <div className="lp-wide">
            <a
              href="#awal"
              className="lp-wordmark"
              onClick={(e) => go(e, 'awal')}
              aria-label="io.schoola, kembali ke awal"
            >
              <Brand />
            </a>
            <nav aria-label="Tautan penutup">
              {location.protocol !== 'file:' && (
                <a href="/mobile">Versi ponsel</a>
              )}
              <a href="#awal" onClick={(e) => go(e, 'awal')}>
                Kembali ke atas
              </a>
            </nav>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
