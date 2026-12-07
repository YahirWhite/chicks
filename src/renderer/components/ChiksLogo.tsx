interface ChiksLogoProps {
  size?: 'sm' | 'md' | 'lg';
}

export function ChiksLogo({ size = 'md' }: ChiksLogoProps) {
  const sizeClass =
    size === 'sm' ? 'w-36' : size === 'lg' ? 'w-56' : 'w-48';

  return (
    <img
      src="./logo-chiks.svg"
      alt="Chiks Beauty Supply La Candelaria"
      className={`${sizeClass} h-auto mx-auto select-none object-contain`}
      draggable={false}
    />
  );
}
