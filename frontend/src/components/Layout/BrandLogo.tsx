// components/Layout/BrandLogo.tsx — Minimalist Bullseye / Gunsight Emblem

interface Props {
  size?: number
  className?: string
}

export default function BrandLogo({ size = 24, className = '' }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="QuantSight Bullseye Logo"
    >
      {/* Outer Gunsight Ring */}
      <circle cx="32" cy="32" r="24" stroke="#ffffff" strokeWidth="2.5" strokeDasharray="30 7.7" strokeDashoffset="3.85" />
      {/* Inner Target Ring */}
      <circle cx="32" cy="32" r="14" stroke="#a1a1aa" strokeWidth="2" />
      {/* Precision Crosshair Reticle */}
      <line x1="32" y1="3" x2="32" y2="14" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="square" />
      <line x1="32" y1="50" x2="32" y2="61" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="square" />
      <line x1="3" y1="32" x2="14" y2="32" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="square" />
      <line x1="50" y1="32" x2="61" y2="32" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="square" />
      {/* Inner Sight Micro-Ticks */}
      <line x1="32" y1="21" x2="32" y2="25" stroke="#ffffff" strokeWidth="1.75" />
      <line x1="32" y1="39" x2="32" y2="43" stroke="#ffffff" strokeWidth="1.75" />
      <line x1="21" y1="32" x2="25" y2="32" stroke="#ffffff" strokeWidth="1.75" />
      <line x1="39" y1="32" x2="43" y2="32" stroke="#ffffff" strokeWidth="1.75" />
      {/* Bullseye Core */}
      <circle cx="32" cy="32" r="4.5" fill="#ef4444" />
      <circle cx="32" cy="32" r="1.5" fill="#ffffff" />
    </svg>
  )
}
