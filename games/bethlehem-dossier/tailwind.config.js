/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: "#0B1628",
        navyDark: "#060D18",
        navyCard: "#12213A",
        cream: "#F4E7CE",
        creamMuted: "#DFCFAF",
        gold: "#E5A024",
        goldBright: "#F7C65E",
        crimson: "#B8282E",
        crimsonDark: "#7E191E",
        parchment: "#F3E8CE",
        ink: "#121B2B",
        midnight: "#070E1A",
        moonlight: "#EFE3C8"
      },
      fontFamily: {
        display: ["Cinzel", "Georgia", "serif"],
        serif: ["Newsreader", "Georgia", "serif"],
        sans: ["Newsreader", "Georgia", "serif"],
        mono: ["IBM Plex Mono", "ui-monospace", "SFMono-Regular", "monospace"]
      }
    }
  },
  plugins: []
};
