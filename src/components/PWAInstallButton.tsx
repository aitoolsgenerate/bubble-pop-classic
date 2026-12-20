import { useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'settings';
}

export function PWAInstallButton({ variant = 'compact' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    if (variant === 'settings') {
      return (
        <button
          type="button"
          onClick={() => void install()}
          className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-sky-300/40 bg-sky-500/20 px-4 py-2 text-sm font-semibold text-white transition hover:bg-sky-500/30 whitespace-nowrap"
        >
          <Download className="h-4 w-4 text-sky-200" />
          Install App
        </button>
      );
    }

    return (
      <button
        type="button"
        onClick={() => void install()}
        className="flex h-10 items-center gap-1.5 rounded-xl border border-sky-300/50 bg-[#0b2f69]/85 px-3 text-xs font-bold text-white backdrop-blur-sm transition hover:bg-[#13428e] whitespace-nowrap shrink-0"
      >
        <Download className="h-3.5 w-3.5 text-amber-300" />
        Install
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={
            variant === 'settings'
              ? 'flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-sky-300/35 bg-sky-500/15 px-4 py-2 text-sm font-semibold text-white transition hover:bg-sky-500/25 whitespace-nowrap'
              : 'flex h-10 items-center gap-1.5 rounded-xl border border-sky-300/45 bg-[#0b2f69]/80 px-3 text-xs font-bold text-white backdrop-blur-sm transition hover:bg-[#13428e] whitespace-nowrap shrink-0'
          }
        >
          <Download className="h-3.5 w-3.5 text-amber-300" />
          {variant === 'settings' ? 'Install App' : 'Install'}
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#04122b]/82 p-4 backdrop-blur-sm">
            <div className="animate-pop-in w-full max-w-xs rounded-2xl border border-sky-300/30 bg-[#092450] p-5 text-left shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold text-white">Add to Home Screen</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close install guide"
                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-sky-100 hover:bg-white/20"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-sky-100/85">
                1. Tap the <strong>Share</strong> button in Safari.
                <br />
                2. Scroll down and tap <strong>Add to Home Screen</strong>.
                <br />
                3. Tap <strong>Add</strong> to play Bubble Pop Classic offline.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 flex min-h-[42px] w-full items-center justify-center rounded-xl bg-gradient-to-b from-sky-400 to-blue-600 font-display text-sm font-bold text-white"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
