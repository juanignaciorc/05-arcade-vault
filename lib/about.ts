// Content for the About page, ported from
// references/templates/home-about/home-about/about.jsx.

export type HighlightIconKind = "HEART" | "BROWSER" | "PLANT";

export interface Highlight {
  icon: HighlightIconKind;
  text: string;
  color: "magenta" | "cyan" | "green"; // highlight class
}

export const HIGHLIGHTS: Highlight[] = [
  { icon: "HEART", text: "HECHO CON AMOR ♥ BY JUANCHI", color: "magenta" },
  {
    icon: "BROWSER",
    text: "JUEGOS EN HTML — CORREN EN CUALQUIER NAVEGADOR",
    color: "cyan",
  },
  { icon: "PLANT", text: "PROYECTO EN CONSTANTE CRECIMIENTO", color: "green" },
];
