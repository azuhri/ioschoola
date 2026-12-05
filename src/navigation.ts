import {
  BookOpen,
  Building2,
  ClipboardCheck,
  Orbit,
  DoorOpen,
  GraduationCap,
  LayoutDashboard,
  LibraryBig,
  MessageSquareText,
  School,
  SlidersHorizontal,
  RadioTower,
  UsersRound,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export type Role = 'siswa' | 'mitra' | 'admin';
export type Page =
  | 'beranda'
  | 'studio'
  | 'pantau-kelas'
  | 'peta'
  | 'kehadiran'
  | 'kelas-live'
  | 'kelas'
  | 'materi'
  | 'ujian'
  | 'siswa'
  | 'mitra';
export type Route = { role: Role; page: Page; focus?: string };
export type Navigate = (page: Page, focus?: string) => void;

type NavGroup = { label: string; items: [Page, string, LucideIcon][] };
export const navigation: Record<Role, NavGroup[]> = {
  siswa: [
    {
      label: 'Ruang siswa',
      items: [
        ['kelas-live', 'Kelas bersama', School],
        ['peta', 'Kampus 3D', Orbit],
        ['beranda', 'Beranda', LayoutDashboard],
        ['kehadiran', 'Kehadiran', DoorOpen],
      ],
    },
    {
      label: 'Pembelajaran',
      items: [
        ['kelas', 'Forum kelas', MessageSquareText],
        ['materi', 'Materi belajar', LibraryBig],
        ['ujian', 'Ujian', ClipboardCheck],
      ],
    },
  ],
  mitra: [
    {
      label: 'Pengelolaan',
      items: [
        ['studio', 'Studio kelas', SlidersHorizontal],
        ['beranda', 'Ringkasan', LayoutDashboard],
        ['siswa', 'Daftar siswa', UsersRound],
        ['kehadiran', 'Kehadiran', DoorOpen],
      ],
    },
    {
      label: 'Pembelajaran',
      items: [
        ['kelas-live', 'Kelas bersama', School],
        ['kelas', 'Forum kelas', MessageSquareText],
        ['materi', 'Materi belajar', LibraryBig],
        ['ujian', 'Kelola ujian', ClipboardCheck],
      ],
    },
  ],
  admin: [
    {
      label: 'Manajemen bisnis',
      items: [
        ['pantau-kelas', 'Pantau kelas', RadioTower],
        ['beranda', 'Ringkasan bisnis', LayoutDashboard],
        ['mitra', 'Direktori mitra', Building2],
      ],
    },
  ],
};
export const roles = {
  siswa: {
    title: 'Siswa',
    person: 'Nara Putri',
    initials: 'NP',
    detail: 'Kelas 5A · Penjelajah',
    icon: GraduationCap,
  },
  mitra: {
    title: 'Mitra',
    person: 'Bu Maya',
    initials: 'BM',
    detail: 'Lentera Homeschooling',
    icon: School,
  },
  admin: {
    title: 'Admin',
    person: 'Admin Bisnis',
    initials: 'AB',
    detail: 'Manajemen platform',
    icon: BookOpen,
  },
};
export function entryPage(role: Role): Page {
  return role === 'siswa'
    ? 'kelas-live'
    : role === 'mitra'
      ? 'studio'
      : 'pantau-kelas';
}

export function readRoute(): Route {
  const [candidate, page, focus] = location.hash
    .slice(1)
    .replace(/^\//, '')
    .split('/');
  const role = Object.hasOwn(roles, candidate) ? (candidate as Role) : 'siswa';
  const exists = navigation[role].some((group) =>
    group.items.some((item) => item[0] === page),
  );
  let safeFocus: string | undefined;
  try {
    safeFocus = focus && decodeURIComponent(focus);
  } catch {
    safeFocus = undefined;
  }
  return {
    role,
    page: exists ? (page as Page) : entryPage(role),
    focus: safeFocus,
  };
}
export function hrefFor({ role, page, focus }: Route) {
  return (
    '#/' + role + '/' + page + (focus ? '/' + encodeURIComponent(focus) : '')
  );
}
