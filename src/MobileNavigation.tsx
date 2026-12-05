import { BookOpen, ChevronRight, Ellipsis, X } from 'lucide-react';
import { hrefFor, navigation, roles } from './navigation';
import type { Page, Role, Route } from './navigation';

const tabs: Record<Role, [Page, string][]> = {
  siswa: [
    ['kelas-live', 'Kelas'],
    ['peta', 'Kampus 3D'],
    ['beranda', 'Beranda'],
    ['materi', 'Materi'],
  ],
  mitra: [
    ['studio', 'Studio'],
    ['kelas-live', 'Kelas'],
    ['siswa', 'Siswa'],
    ['kehadiran', 'Kehadiran'],
  ],
  admin: [
    ['pantau-kelas', 'Pantau'],
    ['beranda', 'Ringkasan'],
    ['mitra', 'Mitra'],
  ],
};

export function MobileTabs({
  route,
  onMenu,
}: {
  route: Route;
  onMenu: () => void;
}) {
  const pages = navigation[route.role].flatMap((group) => group.items);
  const primary = tabs[route.role];
  return (
    <nav className="phone-tabs" aria-label="Navigasi bawah">
      {primary.map(([page, label]) => {
        const [, name, Icon] = pages.find(([key]) => key === page)!;
        return (
          <a
            key={page}
            href={hrefFor({ role: route.role, page })}
            aria-label={name}
            aria-current={route.page === page ? 'page' : undefined}
          >
            <span className="phone-tab-icon">
              <Icon size={22} strokeWidth={1.8} />
            </span>
            <span>{label}</span>
          </a>
        );
      })}
      <button
        type="button"
        aria-label="Lainnya, buka semua menu"
        aria-haspopup="dialog"
        className={
          primary.some(([page]) => page === route.page)
            ? ''
            : 'phone-more-current'
        }
        onClick={onMenu}
      >
        <span className="phone-tab-icon">
          <Ellipsis size={23} />
        </span>
        <span>Lainnya</span>
      </button>
    </nav>
  );
}

export function MobileMenu({
  route,
  close,
  choose,
}: {
  route: Route;
  close: () => void;
  choose: (page: Page) => void;
}) {
  return (
    <div className="phone-menu-content">
      <div className="phone-sheet-grip" aria-hidden="true" />
      <div className="phone-menu-head">
        <div>
          <small>Ruang {roles[route.role].title.toLowerCase()}</small>
          <h2>Semua menu</h2>
        </div>
        <button
          type="button"
          className="icon-btn"
          onClick={close}
          aria-label="Tutup semua menu"
        >
          <X size={20} />
        </button>
      </div>
      <nav aria-label="Semua halaman">
        {navigation[route.role].map((group) => (
          <section key={group.label}>
            <h3>{group.label}</h3>
            <div className="phone-menu-grid">
              {group.items.map(([page, label, Icon]) => (
                <a
                  key={page}
                  href={hrefFor({ role: route.role, page })}
                  aria-current={page === route.page ? 'page' : undefined}
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
                      return;
                    e.preventDefault();
                    choose(page);
                  }}
                >
                  <Icon size={19} />
                  <span>{label}</span>
                  <ChevronRight size={14} />
                </a>
              ))}
            </div>
          </section>
        ))}
      </nav>
      <a className="app-product-link" href={location.protocol === 'file:' ? '#/tentang' : '/#/tentang'} target="_top">
        <BookOpen size={16} /> Tentang io.schoola
      </a>
    </div>
  );
}
