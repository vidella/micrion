/** MICRION mark: a ring with a bonded node pair, drawn as a schematic of a sequence-matching event. */
export default function Logo({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" role="img" aria-label="MICRION">
      <rect width="40" height="40" rx="8" fill="#0f5d66" />
      <circle cx="20" cy="20" r="10.5" fill="none" stroke="#e8f3f4" strokeWidth="2.2" />
      <path d="M12.5 27.5 20 12.5l7.5 15" fill="none" stroke="#8fd0d6" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx="20" cy="12.5" r="2.4" fill="#fff" />
      <circle cx="12.5" cy="27.5" r="2.4" fill="#fff" />
      <circle cx="27.5" cy="27.5" r="2.4" fill="#fff" />
    </svg>
  );
}
