import { createRoot } from "react-dom/client";
import { App } from "./App";
import type { Request, Platform } from "./lib/roomClient";
import { bindAudio, type ArcadeAudio } from "./lib/soundtrack";

export function mountDossier(root: HTMLElement, options: Request & Platform & { audio: ArcadeAudio }) {
  const unbind = bindAudio(options.audio, options.mode);
  const view = createRoot(root);
  view.render(<App platform={options} />);
  return () => {
    view.unmount();
    unbind();
  };
}
