interface ChiksLogoProps {
  size?: 'sm' | 'md' | 'lg';
}

export function ChiksLogo({ size = 'md' }: ChiksLogoProps) {
  const widthClass =
    size === 'sm' ? 'w-44' : size === 'lg' ? 'w-56' : 'w-52';

  return (
    <svg
      viewBox="0 0 260 110"
      className={`${widthClass} h-auto mx-auto select-none`}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Chiks Beauty Supply La Candelaria"
    >
      <path
        d="M130 6 C131.5 22, 134 24.5, 148 26 C134 27.5, 131.5 30, 130 46 C128.5 30, 126 27.5, 112 26 C126 24.5, 128.5 22, 130 6 Z"
        fill="#D4AF37"
      />
      <text
        x="130"
        y="76"
        textAnchor="middle"
        fill="#D4AF37"
        fontFamily="Cinzel, Georgia, 'Times New Roman', serif"
        fontSize="34"
        fontWeight="700"
        letterSpacing="8"
      >
        CHIKS
      </text>
      <text
        x="130"
        y="96"
        textAnchor="middle"
        fill="#FFFFFF"
        fontFamily="'Instrument Sans', system-ui, -apple-system, sans-serif"
        fontSize="8.5"
        fontWeight="700"
        letterSpacing="3.2"
      >
        BEAUTY SUPPLY  LA CANDELARIA
      </text>
    </svg>
  );
}
