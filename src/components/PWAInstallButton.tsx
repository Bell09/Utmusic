import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  accent?: string;
  compact?: boolean;
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  accent = '#fa2d48',
  compact = false,
  className = '',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`smooth-interactive inline-flex items-center justify-center gap-2 rounded-full font-semibold cursor-pointer ${
          compact ? 'h-9 px-3.5 text-xs' : 'h-10 px-4 text-xs'
        } ${className}`}
        style={{ backgroundColor: accent, color: 'var(--text-on-accent)' }}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>Install Usic</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`smooth-interactive inline-flex items-center justify-center gap-2 rounded-full border border-current/20 hover:bg-current/10 font-semibold cursor-pointer text-[var(--text)] ${
            compact ? 'h-9 px-3.5 text-xs' : 'h-10 px-4 text-xs'
          } ${className}`}
        >
          <Share className="w-3.5 h-3.5 shrink-0" />
          <span>Add to Home Screen</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            <div className="animate-view-enter w-full max-w-sm rounded-3xl bg-zinc-950 border border-white/15 p-6 shadow-2xl space-y-4 text-white">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-bold">Install Usic on iOS</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close install guide"
                  className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="text-sm text-zinc-300 space-y-2 list-decimal list-inside leading-relaxed">
                <li>
                  Tap the <strong className="text-white">Share</strong> button in
                  Safari.
                </li>
                <li>
                  Scroll down and tap{' '}
                  <strong className="text-white">Add to Home Screen</strong>.
                </li>
                <li>
                  Tap <strong className="text-white">Add</strong> to launch Usic
                  full screen.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full h-10 rounded-full bg-white text-zinc-950 text-xs font-semibold cursor-pointer hover:bg-zinc-200 transition-colors"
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
};
