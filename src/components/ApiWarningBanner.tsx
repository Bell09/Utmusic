import React from 'react';
import { ExternalLink } from 'lucide-react';

interface ApiWarningBannerProps {
  message: string;
  accent: string;
  onReconnect?: () => void;
  onRetry?: () => void;
}

export const ApiWarningBanner: React.FC<ApiWarningBannerProps> = ({
  message,
  accent,
  onReconnect,
  onRetry,
}) => {
  const consoleUrlMatch = message.match(
    /https:\/\/console\.(?:developers|cloud)\.google\.com\/[^\s)]+/
  );
  const consoleUrl = consoleUrlMatch?.[0];

  return (
    <div className="rounded-2xl bg-red-500/12 border border-red-500/25 px-4 py-3 flex items-center justify-between gap-3 text-xs flex-wrap">
      <div className="flex-1 min-w-[220px] leading-relaxed space-y-1">
        <p>{message}</p>
      </div>
      <div className="flex items-center gap-2 shrink-0 flex-wrap">
        {consoleUrl && (
          <a
            href={consoleUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-semibold bg-white/15 hover:bg-white/25 cursor-pointer"
          >
            <span>Enable API</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        )}
        {onReconnect && (
          <button
            type="button"
            onClick={onReconnect}
            className="px-3 py-1 rounded-full font-semibold bg-white/15 hover:bg-white/25 cursor-pointer"
          >
            Re-sign in
          </button>
        )}
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="px-3 py-1 rounded-full font-semibold text-white cursor-pointer"
            style={{ backgroundColor: accent }}
          >
            Retry
          </button>
        )}
      </div>
    </div>
  );
};
