// Whether the Magpie Claude desktop app is on this computer (Task-A03-owl401): the button that
// reopens a Magpie desktop session says "Open in Claude" with it and "Resume in terminal" without
// it, as `reopen` in `sessions.rs` does. False outside the desktop app, which opens no sessions.

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { AgentMessenger } from "./messengerPorts";

const MagpieApp = createContext(false);

export const useMagpieApp = () => useContext(MagpieApp);

export function MagpieAppProvider({ messenger, children }: { messenger: Pick<AgentMessenger, "hasMagpieApp">; children: ReactNode }) {
  const [found, setFound] = useState(false);
  useEffect(() => {
    let live = true;
    const look = () => {
      messenger.hasMagpieApp().then(
        (has) => live && setFound(has),
        () => {},
      );
    };
    look();
    // It may be installed or removed while Allomos runs: look again when the person comes back.
    window.addEventListener("focus", look);
    return () => {
      live = false;
      window.removeEventListener("focus", look);
    };
  }, [messenger]);
  return <MagpieApp.Provider value={found}>{children}</MagpieApp.Provider>;
}
