import { Colophon } from '../ds/Colophon';

interface FooterProps {
  onNavigate: (path: string) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return <Colophon onNavigate={onNavigate} showWordmarkBanner />;
}
