import { useEffect, useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';

export const sectionIds = ['awal', 'denah', 'kegiatan', 'peran'] as const;
type SectionId = (typeof sectionIds)[number];
export function isSection(value: string): value is SectionId {
  return sectionIds.some((id) => id === value);
}

function navHeight() {
  return (
    (document.querySelector<HTMLElement>('.lp-bar')?.offsetHeight ?? 64) + 12
  );
}

function sectionTop(target: HTMLElement) {
  return Math.max(
    0,
    target.getBoundingClientRect().top + window.scrollY - navHeight(),
  );
}

export function useLandingMotion() {
  const page = useRef<HTMLDivElement>(null);
  const scroller = useRef<Lenis | null>(null);
  useLayoutEffect(() => {
    const media = gsap.matchMedia();
    media.add(
      '(prefers-reduced-motion: no-preference)',
      () => {
        if (
          location.hash &&
          location.hash !== '#/tentang' &&
          location.hash !== '#awal'
        )
          return;
        gsap.from('.lp-intro > *', {
          y: 8,
          opacity: 0.86,
          duration: 0.36,
          stagger: 0.05,
          ease: 'power2.out',
          clearProps: 'opacity,transform',
        });
      },
      page.current!,
    );
    return () => media.revert();
  }, []);

  useEffect(() => {
    const desktop = matchMedia(
      '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)',
    );
    function configure() {
      scroller.current?.destroy();
      scroller.current = desktop.matches
        ? new Lenis({
            autoRaf: true,
            smoothWheel: true,
            syncTouch: false,
            duration: 0.75,
            prevent: (node) => !!node.closest('[data-native-scroll], dialog'),
          })
        : null;
    }
    configure();
    desktop.addEventListener('change', configure);
    function restore() {
      const name = location.hash.slice(1);
      if (!isSection(name) && name !== '' && name !== '/tentang') return;
      const el = document.getElementById(isSection(name) ? name : 'awal');
      if (el) {
        const top = sectionTop(el);
        if (scroller.current)
          scroller.current.scrollTo(top, { immediate: true });
        else window.scrollTo({ top, behavior: 'instant' });
      }
    }
    const frame = requestAnimationFrame(restore);
    window.addEventListener('hashchange', restore);
    window.addEventListener('popstate', restore);
    return () => {
      cancelAnimationFrame(frame);
      desktop.removeEventListener('change', configure);
      window.removeEventListener('popstate', restore);
      window.removeEventListener('hashchange', restore);
      scroller.current?.destroy();
      scroller.current = null;
    };
  }, []);
  function jump(id: SectionId) {
    const target = document.getElementById(id);
    if (!target) return;
    if (location.hash !== '#' + id) history.pushState(null, '', '#' + id);
    target.focus({ preventScroll: true });
    if (scroller.current) scroller.current.scrollTo(sectionTop(target));
    else
      window.scrollTo({
        top: sectionTop(target),
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'instant'
          : 'smooth',
      });
  }
  return { page, jump };
}
