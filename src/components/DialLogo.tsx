import React from 'react';

interface DialLogoProps {
  className?: string;
  color?: string;
  withBadge?: boolean;
}

/** Exact 3×4 grid mark ported from app/src/main/res/drawable/ic_dial_logo.xml */
export const DialLogo: React.FC<DialLogoProps> = ({
  className = 'w-5 h-7',
  color = 'currentColor',
  withBadge = false,
}) => {
  const mark = (
    <svg
      viewBox="0 0 152 206"
      fill="none"
      className={withBadge ? 'w-[54%] h-[54%]' : className}
      aria-label="Usic logo"
    >
      <path
        fill={withBadge ? '#ffffff' : color}
        fillOpacity={0.22}
        d="M3.6,0h36.8a3.6,3.6 0 0 1 3.6,3.6v36.8a3.6,3.6 0 0 1 -3.6,3.6h-36.8a3.6,3.6 0 0 1 -3.6,-3.6v-36.8a3.6,3.6 0 0 1 3.6,-3.6zM3.6,54h36.8a3.6,3.6 0 0 1 3.6,3.6v36.8a3.6,3.6 0 0 1 -3.6,3.6h-36.8a3.6,3.6 0 0 1 -3.6,-3.6v-36.8a3.6,3.6 0 0 1 3.6,-3.6zM111.6,54h36.8a3.6,3.6 0 0 1 3.6,3.6v36.8a3.6,3.6 0 0 1 -3.6,3.6h-36.8a3.6,3.6 0 0 1 -3.6,-3.6v-36.8a3.6,3.6 0 0 1 3.6,-3.6zM111.6,108h36.8a3.6,3.6 0 0 1 3.6,3.6v36.8a3.6,3.6 0 0 1 -3.6,3.6h-36.8a3.6,3.6 0 0 1 -3.6,-3.6v-36.8a3.6,3.6 0 0 1 3.6,-3.6zM111.6,162h36.8a3.6,3.6 0 0 1 3.6,3.6v36.8a3.6,3.6 0 0 1 -3.6,3.6h-36.8a3.6,3.6 0 0 1 -3.6,-3.6v-36.8a3.6,3.6 0 0 1 3.6,-3.6z"
      />
      <path
        fill={withBadge ? '#ffffff' : color}
        d="M57.6,0h36.8a3.6,3.6 0 0 1 3.6,3.6v36.8a3.6,3.6 0 0 1 -3.6,3.6h-36.8a3.6,3.6 0 0 1 -3.6,-3.6v-36.8a3.6,3.6 0 0 1 3.6,-3.6zM111.6,0h36.8a3.6,3.6 0 0 1 3.6,3.6v36.8a3.6,3.6 0 0 1 -3.6,3.6h-36.8a3.6,3.6 0 0 1 -3.6,-3.6v-36.8a3.6,3.6 0 0 1 3.6,-3.6zM57.6,54h36.8a3.6,3.6 0 0 1 3.6,3.6v36.8a3.6,3.6 0 0 1 -3.6,3.6h-36.8a3.6,3.6 0 0 1 -3.6,-3.6v-36.8a3.6,3.6 0 0 1 3.6,-3.6zM3.6,108h36.8a3.6,3.6 0 0 1 3.6,3.6v36.8a3.6,3.6 0 0 1 -3.6,3.6h-36.8a3.6,3.6 0 0 1 -3.6,-3.6v-36.8a3.6,3.6 0 0 1 3.6,-3.6zM57.6,108h36.8a3.6,3.6 0 0 1 3.6,3.6v36.8a3.6,3.6 0 0 1 -3.6,3.6h-36.8a3.6,3.6 0 0 1 -3.6,-3.6v-36.8a3.6,3.6 0 0 1 3.6,-3.6zM3.6,162h36.8a3.6,3.6 0 0 1 3.6,3.6v36.8a3.6,3.6 0 0 1 -3.6,3.6h-36.8a3.6,3.6 0 0 1 -3.6,-3.6v-36.8a3.6,3.6 0 0 1 3.6,-3.6zM57.6,162h36.8a3.6,3.6 0 0 1 3.6,3.6v36.8a3.6,3.6 0 0 1 -3.6,3.6h-36.8a3.6,3.6 0 0 1 -3.6,-3.6v-36.8a3.6,3.6 0 0 1 3.6,-3.6z"
      />
    </svg>
  );

  if (!withBadge) return mark;
  return (
    <div
      className={`rounded-[22%] flex items-center justify-center shrink-0 shadow-lg ${className}`}
      style={{
        background: 'linear-gradient(180deg, #FA5A72 0%, #F9253D 100%)',
      }}
    >
      {mark}
    </div>
  );
};
