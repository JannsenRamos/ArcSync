type Name = 'upload' | 'copy' | 'download' | 'close' | 'log' | 'trash' | 'check' | 'alert'

const PATHS: Record<Name, string> = {
  upload: 'M12 16V4m0 0-5 5m5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3',
  copy: 'M9 9h10v11H9zM5 15V4h10',
  download: 'M12 4v12m0 0-5-5m5 5 5-5M4 20h16',
  close: 'M6 6l12 12M18 6 6 18',
  log: 'M6 4h12v16H6zM9 8h6M9 12h6M9 16h4',
  trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',
  check: 'M5 12.5 10 17 19 7',
  alert: 'M12 4 2.5 20h19L12 4zm0 6v5m0 3v.01',
}

export function Icon({ name, size = 18 }: { name: Name; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={PATHS[name]} />
    </svg>
  )
}
