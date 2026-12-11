import type { AppData } from "./types";
import { isAppData } from "./gifts";

/** Opens a file picker for a backup; calls onData with valid data or reports a bad file. */
export function pickBackup(onData: (d: AppData) => void, onBad: () => void) {
  const inp = document.createElement("input");
  inp.type = "file"; inp.accept = "application/json,.json";
  inp.onchange = async () => {
    try {
      const j = JSON.parse(await inp.files![0].text());
      const d = j.data ?? j;
      if (!isAppData(d)) throw new Error("bad");
      onData(d);
    } catch { onBad(); }
  };
  inp.click();
}

export function downloadBackup(data: AppData, fileName = "giftpixie-backup.json") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: "giftpixie", exportedAt: new Date().toString(), data }, null, 2)], { type: "application/json" }));
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
