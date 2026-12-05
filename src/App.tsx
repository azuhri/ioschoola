import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  BookOpen,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronsUpDown,
  Menu,
  School,
  Smartphone,
  X,
} from 'lucide-react';
import { Brand } from './Brand';
import { MapPage, StudentHome } from './StudentHome';
import { studioAccess } from './studio/workspace-api';
import PartnerStudio from './studio/PartnerStudio';
import OwnerStudio from './studio/OwnerStudio';
import LiveClass from './classroom/LiveClass';
import { Learning } from './learning/Learning';
import {
  AdminDashboard,
  Attendance,
  PartnerDashboard,
  getPrimaryPartner,
} from './operations/Operations';
import { entryPage, hrefFor, navigation, readRoute, roles } from './navigation';
import type { Page, Role, Route } from './navigation';
import { MobileTabs, MobileMenu } from './MobileNavigation';
import { chooseFromSheet, useMobileDialogBack } from './mobile-dialogs';
import './styles/shell.css';
import './styles/phone.css';

type ClassroomIdentity = {
  name: string;
  role: 'guru' | 'murid';
  partnerName?: string | null;
};

function Sidebar({
  route,
  onClose,
  onRole,
  classroomIdentity,
}: {
  route: Route;
  classroomIdentity?: ClassroomIdentity | null;
  onClose?: () => void;
  onRole: () => void;
}) {
  const profile = roles[route.role];
  const partnerStudio = route.role === 'mitra' && route.page === 'studio';
  const managed = partnerStudio ? studioAccess() : null;
  const displayName =
    classroomIdentity?.name ??
    (partnerStudio ? 'Pengelola mitra' : profile.person);
  const affiliation =
    route.page === 'studio'
      ? managed?.name
      : route.page === 'kelas-live'
        ? classroomIdentity?.partnerName
        : getPrimaryPartner().name;
  const initials = classroomIdentity
    ? displayName
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => Array.from(part)[0])
        .join('')
        .toLocaleUpperCase('id-ID')
    : partnerStudio
      ? 'MI'
      : profile.initials;
  const title = classroomIdentity
    ? classroomIdentity.role === 'guru'
      ? 'Guru'
      : 'Murid'
    : profile.title;
  return (
    <div className="sidebar-content">
      <div className="side-brand">
        <a
          className="brand-link"
          href={hrefFor({ role: route.role, page: entryPage(route.role) })}
          aria-label="Halaman awal io.schoola"
          onClick={onClose}
        >
          <Brand />
        </a>
        {onClose && (
          <button
            onClick={onClose}
            className="icon-btn mobile-close"
            aria-label="Tutup navigasi"
          >
            <X size={19} />
          </button>
        )}
      </div>
      <nav aria-label="Menu utama">
        {navigation[route.role].map((group) => (
          <div className="nav-group" key={group.label}>
            <h2>{group.label}</h2>
            {group.items.map(([key, label, Icon]) => (
              <a
                className={'nav-item' + (route.page === key ? ' selected' : '')}
                key={key}
                aria-current={route.page === key ? 'page' : undefined}
                onClick={onClose}
                href={hrefFor({ role: route.role, page: key })}
              >
                <Icon size={18} strokeWidth={1.8} />
                <span>{label}</span>
              </a>
            ))}
          </div>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <a className="app-product-link" href={location.protocol === 'file:' ? '#/tentang' : '/#/tentang'} target="_top">
          <BookOpen size={16} /> Tentang io.schoola
        </a>
        {route.role !== 'admin' && affiliation && (
          <div className="school-caption">
            <span className="school-icon">
              <School size={17} />
            </span>
            <div>
              <small>Mitra homeschooling</small>
              <strong>{affiliation}</strong>
            </div>
          </div>
        )}
        <button
          className="side-profile"
          onClick={() => {
            onClose?.();
            onRole();
          }}
          title="Ganti peran demo"
        >
          <span className={'profile-avatar ' + route.role}>{initials}</span>
          <span>
            <strong>{displayName}</strong>
            <small>{title}</small>
          </span>
          <ChevronsUpDown size={15} />
        </button>
      </div>
    </div>
  );
}
function roleLabel(role: Role) {
  return role === 'admin'
    ? 'Ruang admin'
    : role === 'mitra'
      ? 'Ruang mitra'
      : 'Ruang siswa';
}
export default function App() {
  const [route, setRoute] = useState(readRoute);
  useMobileDialogBack();
  const [classroomIdentity, setClassroomIdentity] =
    useState<ClassroomIdentity | null>(null);
  useLayoutEffect(() => {
    const onParticipant = (event: Event) =>
      setClassroomIdentity(
        (event as CustomEvent<ClassroomIdentity | null>).detail,
      );
    window.addEventListener('studio-participant', onParticipant);
    return () =>
      window.removeEventListener('studio-participant', onParticipant);
  }, []);
  const activeIdentity = route.page === 'kelas-live' ? classroomIdentity : null;
  const shellRoute: Route = activeIdentity
    ? { ...route, role: activeIdentity.role === 'guru' ? 'mitra' : 'siswa' }
    : route;
  const [, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision((v) => v + 1), []);
  const rolesDialog = useRef<HTMLDialogElement>(null);
  const navDialog = useRef<HTMLDialogElement>(null);
  const main = useRef<HTMLElement>(null);
  const navigate = (page: Page, focus?: string) => {
    location.hash = hrefFor({ role: route.role, page, focus });
  };
  const title =
    navigation[route.role]
      .flatMap((group) => group.items)
      .find(([key]) => key === route.page)?.[1] ?? 'Beranda';
  useEffect(() => {
    const listener = () => {
      setRoute(readRoute());
      navDialog.current?.close();
      rolesDialog.current?.close();
      window.scrollTo({ top: 0, behavior: 'instant' });
    };
    window.addEventListener('hashchange', listener);
    const updates = [
      'attendance-changed',
      'learning-changed',
      'partners-changed',
      'studio-org-changed',
      'storage',
      'focus',
    ];
    updates.forEach((name) => window.addEventListener(name, refresh));
    const minute = window.setInterval(refresh, 60000);
    return () => {
      window.removeEventListener('hashchange', listener);
      updates.forEach((name) => window.removeEventListener(name, refresh));
      clearInterval(minute);
    };
  }, [refresh]);
  useEffect(() => {
    document.title = title + ' · io.schoola';
  }, [title]);
  const date = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());
  const ShellRoleIcon = roles[shellRoute.role].icon;
  const openRoles = () => {
    if (!rolesDialog.current?.open) rolesDialog.current?.showModal();
  };
  let body;
  if (route.role === 'mitra' && route.page === 'studio')
    body = <PartnerStudio />;
  else if (route.role === 'admin' && route.page === 'pantau-kelas')
    body = <OwnerStudio />;
  else if (route.role === 'admin')
    body = (
      <AdminDashboard view={route.page === 'mitra' ? 'mitra' : 'ringkasan'} />
    );
  else if (route.page === 'kelas-live')
    body = (
      <LiveClass
        key={route.role + '/' + (route.focus ?? '')}
        role={route.role}
      />
    );
  else if (
    route.page === 'kelas' ||
    route.page === 'materi' ||
    route.page === 'ujian'
  )
    body = (
      <Learning
        key={route.role + '/' + route.page + '/' + (route.focus || '')}
        role={route.role}
        tab={route.page}
        focusId={route.focus === 'kampus' ? undefined : route.focus}
        onChange={refresh}
      />
    );
  else if (route.role === 'mitra')
    body = (
      <PartnerDashboard
        view={
          route.page === 'kehadiran'
            ? 'kehadiran'
            : route.page === 'siswa'
              ? 'siswa'
              : 'ringkasan'
        }
        onNavigate={navigate}
      />
    );
  else if (route.page === 'kehadiran') body = <Attendance onChange={refresh} />;
  else if (route.page === 'peta') body = <MapPage navigate={navigate} />;
  else body = <StudentHome navigate={navigate} />;
  return (
    <div className={'app-layout' + (activeIdentity ? ' in-live-class' : '')}>
      <a
        href="#main-content"
        className="skip-link"
        onClick={(e) => {
          e.preventDefault();
          main.current?.focus();
        }}
      >
        Lewati ke konten
      </a>
      <aside className="side-rail">
        <Sidebar
          route={shellRoute}
          classroomIdentity={activeIdentity}
          onRole={openRoles}
        />
      </aside>
      <div className="main-shell">
        <header className="phone-header">
          <a
            className="brand-link"
            href={hrefFor({
              role: shellRoute.role,
              page: entryPage(shellRoute.role),
            })}
            aria-label="Halaman awal io.schoola"
          >
            <Brand />
          </a>
          <button
            type="button"
            className="phone-role"
            onClick={openRoles}
            aria-label="Ganti peran"
            aria-haspopup="dialog"
          >
            <span className={'phone-role-icon ' + shellRoute.role}>
              <ShellRoleIcon size={17} strokeWidth={1.9} />
            </span>
            {roles[shellRoute.role].title}
            <ChevronDown size={14} />
          </button>
        </header>
        <header className="topbar">
          <div className="crumbs">
            <button
              className="mobile-menu icon-btn"
              onClick={() => navDialog.current?.showModal()}
              aria-label="Buka navigasi"
            >
              <Menu size={21} />
            </button>
            <span className="crumb-root">
              {activeIdentity?.role === 'guru'
                ? 'Ruang guru'
                : roleLabel(shellRoute.role)}
            </span>
            <ChevronRight className="crumb-sep" size={13} />
            <strong>{title}</strong>
          </div>
          <div className="top-tools">
            <span className="top-date">
              <CalendarDays size={15} />
              {date}
            </span>
            <span className="top-rule" />
            {!activeIdentity && location.protocol !== 'file:' && (
              <a
                className="desktop-phone-link"
                href={'/mobile' + location.hash}
              >
                <Smartphone size={15} />
                Versi ponsel
              </a>
            )}
            <button className="role-switch" onClick={openRoles}>
              <ArrowLeftRight size={14} /> Ganti peran
            </button>
          </div>
        </header>
        <main
          ref={main}
          tabIndex={-1}
          id="main-content"
          className={
            'page-wrap' + (route.page === 'peta' ? ' campus-wrap' : '')
          }
          key={route.role + '/' + route.page}
        >
          {route.role === 'siswa' && route.focus === 'kampus' && (
            <a
              href={hrefFor({ role: 'siswa', page: 'peta' })}
              className="campus-return"
            >
              <ArrowLeft size={15} /> Kembali ke kampus 3D
            </a>
          )}
          {body}
        </main>
      </div>
      <MobileTabs
        route={shellRoute}
        onMenu={() => navDialog.current?.showModal()}
      />
      <dialog
        className="role-modal"
        ref={rolesDialog}
        aria-labelledby="role-heading"
        onClick={(e) => {
          if (e.target === e.currentTarget) rolesDialog.current?.close();
        }}
      >
        <div className="role-modal-body">
          <div className="modal-heading">
            <div>
              <span className="eyebrow">io.schoola</span>
              <h2 id="role-heading">Pilih peran</h2>
            </div>
            <button
              className="icon-btn"
              aria-label="Tutup pilihan peran"
              onClick={() => rolesDialog.current?.close()}
            >
              <X size={20} />
            </button>
          </div>
          {(Object.keys(roles) as Role[]).map((role) => {
            const r = roles[role];
            return (
              <button
                key={role}
                className={
                  'role-choice ' + (route.role === role ? 'active' : '')
                }
                onClick={() => {
                  chooseFromSheet(
                    hrefFor({ role, page: entryPage(role) }),
                    () => rolesDialog.current?.close(),
                  );
                }}
              >
                <span
                  className={
                    'tile-icon ' +
                    (role === 'admin'
                      ? 'lilac'
                      : role === 'mitra'
                        ? 'peach'
                        : 'sage')
                  }
                >
                  <r.icon size={21} />
                </span>
                <span>
                  <strong>{r.title}</strong>
                  <small>
                    {role === 'admin'
                      ? 'Pemilik bisnis · Semua mitra'
                      : r.person +
                        ' · ' +
                        (role === 'mitra'
                          ? getPrimaryPartner().name
                          : r.detail)}
                  </small>
                </span>
                {route.role === role ? (
                  <Check size={18} />
                ) : (
                  <ChevronRight size={16} />
                )}
              </button>
            );
          })}
        </div>
      </dialog>
      <dialog
        ref={navDialog}
        className="nav-drawer"
        aria-label="Navigasi aplikasi"
        onClick={(e) => {
          if (e.target === e.currentTarget) navDialog.current?.close();
        }}
      >
        <MobileMenu
          route={shellRoute}
          close={() => navDialog.current?.close()}
          choose={(page) =>
            chooseFromSheet(hrefFor({ role: shellRoute.role, page }), () =>
              navDialog.current?.close(),
            )
          }
        />
        <Sidebar
          route={shellRoute}
          classroomIdentity={activeIdentity}
          onClose={() => navDialog.current?.close()}
          onRole={openRoles}
        />
      </dialog>
    </div>
  );
}
