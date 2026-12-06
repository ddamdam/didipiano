export default function manifest() {
  return {
    name: "Didi Piano", short_name: "Didi Piano", start_url: "/", display: "standalone",
    orientation: "landscape", background_color: "#193965", theme_color: "#193965",
    icons: [{src:"/icon.svg",sizes:"any",type:"image/svg+xml"}]
  };
}
