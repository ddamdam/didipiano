import "@fontsource/dm-sans/400.css";
import "@fontsource/dm-sans/500.css";
import "@fontsource/dm-sans/600.css";
import "@fontsource/dm-sans/700.css";
import "@fontsource/noto-music/music-400.css";
import "./studio.css";

export const metadata = { title: "Didi Piano · Studio ćwiczeń", description: "Ćwicz grę na pianinie z interaktywną partyturą i podkładem." };
export const viewport = { themeColor: "#193965", viewportFit:"cover" };
export default function Layout({ children }) {
  return <html lang="pl"><body>{children}</body></html>;
}
