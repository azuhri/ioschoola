import { useEffect, useRef } from 'react';
import { ExternalLink } from 'lucide-react';
import { Brand } from './Brand';
import './styles/mobile-preview.css';

// The frame loads the regular Site on its own origin. Invitations, account storage,
// and camera permissions are the same ones used on an actual phone.
export function MobilePreview() {
  const frame = useRef<HTMLIFrameElement>(null);
  const isLoopback = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  const mobileUrl = new URL('/mobile', location.origin).href;
  const initialRoute = useRef('/' + location.search + location.hash);
  useEffect(() => {
    const element = frame.current!;
    let frameWindow: Window | null = null;
    function fromFrame() {
      if (
        frameWindow &&
        frameWindow.location.origin === location.origin &&
        frameWindow.location.hash !== location.hash
      ) {
        history.replaceState(
          history.state,
          '',
          location.pathname + location.search + frameWindow.location.hash,
        );
      }
    }
    function fromOuter() {
      if (
        frameWindow &&
        frameWindow.location.origin === location.origin &&
        frameWindow.location.hash !== location.hash
      ) {
        frameWindow.location.replace('/' + location.search + location.hash);
      }
    }
    function bind() {
      frameWindow = element.contentWindow;
      if (frameWindow?.location.origin !== location.origin) return;
      frameWindow?.addEventListener('hashchange', fromFrame);
      fromFrame();
    }
    element.addEventListener('load', bind);
    window.addEventListener('hashchange', fromOuter);
    return () => {
      element.removeEventListener('load', bind);
      window.removeEventListener('hashchange', fromOuter);
      frameWindow?.removeEventListener('hashchange', fromFrame);
    };
  }, []);
  return (
    <main className="device-preview">
      <section className="device-caption">
        <span className="device-brand">
          <Brand compact />
        </span>
        <h1>Tampilan ponsel</h1>
        <p>Coba navigasi sentuh, buka materi, atau masuk kelas dari layar sebelah.</p>
        <div className="device-address">
          <strong>Buka di ponsel</strong>
          {isLoopback ? (
            <span>Gunakan alamat jaringan komputer ini dengan akhiran <code>/mobile</code>.</span>
          ) : (
            <code>{mobileUrl}</code>
          )}
        </div>
        <a
          href="/"
          onClick={(e) => {
            e.currentTarget.href =
              '/' + (location.hash || '#/siswa/kelas-live');
          }}
        >
          Buka tampilan desktop <ExternalLink size={15} />
        </a>
      </section>
      <div className="device-frame">
        <iframe
          ref={frame}
          src={initialRoute.current}
          title="Aplikasi io.schoola versi ponsel"
          allow="camera 'self'; microphone 'self'; clipboard-write 'self'; autoplay 'self'; fullscreen 'self'"
          allowFullScreen
        />
      </div>
    </main>
  );
}
