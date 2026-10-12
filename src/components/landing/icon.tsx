const paths = {
  arrow: "M5 12h14m-6-6 6 6-6 6",
  calendar: "M8 2v4m8-4v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14H3V6a2 2 0 0 1 2-2Z",
  people: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-3.87M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm8-7a4 4 0 0 1 0 8",
  check: "m5 12 4 4L19 6",
  tasks: "m3 6 2 2 3-4m-5 9 2 2 3-4m3-5h10m-10 7h10M3 20h18",
  wallet: "M20 8V5H4a2 2 0 0 0 0 4h17v11H4a2 2 0 0 1-2-2V7m19 6h-5v4h5",
  shop: "M3 10h18l-2-7H5l-2 7Zm2 0v11h14V10M9 21v-7h6v7M8 3l-1 7m9-7 1 7",
  mail: "M3 5h18v14H3V5Zm0 1 9 7 9-7",
  video: "M3 6h12v12H3V6Zm12 4 6-3v10l-6-3",
  photo: "M3 3h18v18H3V3Zm0 14 6-6 4 4 3-3 5 5M8 7h.01",
  lock: "M5 10h14v11H5V10Zm3 0V6a4 4 0 0 1 8 0v4m-4 4v3",
  play: "M9 7v10l8-5-8-5ZM12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z",
  chat: "M21 3H3v14h4v4l5-4h9V3Zm-14 5h10M7 12h7",
  clock: "M12 8v5l3 2M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z",
  shield: "m12 2 8 3v6c0 5-8 11-8 11S4 16 4 11V5l8-3Zm-4 9 3 3 5-6",
  download: "M12 3v13m-5-5 5 5 5-5M3 17v4h18v-4",
  menu: "M3 6h18M3 12h18M3 18h18",
  close: "m6 6 12 12M6 18 18 6",
} as const;

export type IconName = keyof typeof paths;
export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
}
