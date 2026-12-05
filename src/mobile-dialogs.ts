import { useEffect } from 'react';

const phoneLayout =
  '(max-width: 760px), (max-width: 960px) and (max-height: 520px) and (pointer: coarse)';
const marker = 'ruangTumbuhDialog';
function hasDialogEntry() {
  return history.state?.[marker] === location.href;
}

// A selection from a sheet uses the sheet's history slot for the destination.
// Back then returns directly to the page on which the sheet was opened.
export function chooseFromSheet(hash: string, close: () => void) {
  if (hasDialogEntry() && location.hash !== hash) {
    const oldURL = location.href;
    history.replaceState(null, '', hash);
    close();
    window.dispatchEvent(
      new HashChangeEvent('hashchange', { oldURL, newURL: location.href }),
    );
  } else {
    close();
    if (location.hash !== hash) location.hash = hash;
  }
}

export function useMobileDialogBack() {
  useEffect(() => {
    const phone = matchMedia(phoneLayout);
    let dialogs: HTMLDialogElement[] = [];
    let savedUrl = location.href;
    let removing = false;
    const read = () =>
      Array.from(document.querySelectorAll<HTMLDialogElement>('dialog[open]'));
    function synchronize() {
      const open = read();
      const wasOpen = dialogs.length > 0;
      dialogs = open;
      if (!phone.matches || removing) return;
      if (open.length) {
        savedUrl = location.href;
        if (!hasDialogEntry())
          history.pushState({ ...history.state, [marker]: location.href }, '');
      } else if (wasOpen && hasDialogEntry()) {
        removing = true;
        history.back();
      }
    }
    function onPop() {
      if (removing) {
        removing = false;
        synchronize();
        return;
      }
      const dialog = dialogs.filter((el) => el.isConnected && el.open).at(-1);
      if (
        !phone.matches ||
        !dialog ||
        location.href !== savedUrl ||
        hasDialogEntry()
      )
        return;
      // Forms (including active exams) get the same cancellable event as Escape.
      const allow = dialog.dispatchEvent(
        new Event('cancel', { bubbles: false, cancelable: true }),
      );
      if (allow && dialog.open) dialog.close();
      queueMicrotask(synchronize);
    }
    const observer = new MutationObserver((records) => {
      if (
        records.some(
          (record) =>
            record.type === 'attributes' ||
            dialogs.some((dialog) => !dialog.isConnected) ||
            Array.from(record.addedNodes).some(
              (node) =>
                node instanceof Element &&
                (node.matches('dialog[open]') ||
                  node.querySelector('dialog[open]')),
            ),
        )
      )
        synchronize();
    });
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['open'],
    });
    window.addEventListener('popstate', onPop);
    phone.addEventListener('change', synchronize);
    synchronize();
    return () => {
      observer.disconnect();
      window.removeEventListener('popstate', onPop);
      phone.removeEventListener('change', synchronize);
    };
  }, []);
}
