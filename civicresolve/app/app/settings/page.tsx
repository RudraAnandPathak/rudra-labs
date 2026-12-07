"use client";
import { useRef, useState } from "react";
import { Download, Trash2, Upload } from "lucide-react";
import { Button, Check, Notice, PageHeader, Panel } from "../../../components/ui";
import { useI18n, useStore } from "../../../lib/client/store";
import { downloadBlob } from "../../../lib/client/download";

export default function Settings() {
  const { tr } = useI18n();
  const { state, dispatch, clearAll, exportData, importData, storageOk } = useStore();
  const [msg, setMsg] = useState("");
  const file = useRef<HTMLInputElement>(null);
  return (
    <>
      <PageHeader title={tr("Settings and privacy", "सेटिंग और गोपनीयता")} />
      <div className="max-w-2xl space-y-6">
        {!storageOk && <Notice tone="warn" title={tr("Saving is off in this browser", "इस ब्राउज़र में सहेजना बंद है")}>{tr("Your choices will be lost when you close the tab. Export a backup below.", "टैब बंद करने पर आपके चयन खो जाएँगे। नीचे बैकअप निकालें।")}</Notice>}
        <Panel>
          <h2 className="font-extrabold text-navy">{tr("Accessibility", "सुगम्यता")}</h2>
          <div className="mt-3 space-y-3">
            <Check checked={state.settings.highContrast} onChange={(e) => dispatch({ type: "settings", patch: { highContrast: e.target.checked } })} label={tr("High contrast", "उच्च कंट्रास्ट")} />
            <Check checked={state.settings.largeText} onChange={(e) => dispatch({ type: "settings", patch: { largeText: e.target.checked } })} label={tr("Larger text", "बड़ा पाठ")} />
          </div>
        </Panel>
        <Panel>
          <h2 className="font-extrabold text-navy">{tr("AI features", "AI सुविधाएँ")}</h2>
          <div className="mt-3"><Check checked={state.settings.consentAi} onChange={(e) => dispatch({ type: "settings", patch: { consentAi: e.target.checked } })} label={tr("Allow sending my question to Google Gemini when I use the assistant. Off by default. Without it you still get verified facts.", "सहायक का उपयोग करते समय मेरा प्रश्न Google Gemini को भेजने की अनुमति दें। डिफ़ॉल्ट रूप से बंद। इसके बिना भी आपको सत्यापित तथ्य मिलते हैं।")} /></div>
        </Panel>
        <Panel>
          <h2 className="font-extrabold text-navy">{tr("What is stored, and where", "क्या कहाँ संग्रहित है")}</h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[15px]">
            <li>{tr("Saved services, checklists, guide progress, eligibility answers, applications and chat live only in this browser.", "सहेजी सेवाएँ, चेकलिस्ट, गाइड की प्रगति, पात्रता उत्तर, आवेदन और चैट केवल इसी ब्राउज़र में रहते हैं।")}</li>
            <li>{tr("No account is needed. We do not collect your name, phone or Aadhaar.", "खाता नहीं चाहिए। हम आपका नाम, फ़ोन या आधार एकत्र नहीं करते।")}</li>
            <li>{tr("The server keeps only anonymous, short-lived request counters to stop abuse. Uploaded forms and typed text are not saved or logged.", "सर्वर दुरुपयोग रोकने के लिए केवल गुमनाम, अल्पकालिक अनुरोध-गणक रखता है। अपलोड किए फ़ॉर्म और लिखा पाठ सहेजे या लॉग नहीं किए जाते।")}</li>
            <li>{tr("If you tick the AI box, that one question (or form) is sent to Google Gemini to produce the answer.", "AI बॉक्स चुनने पर वही एक प्रश्न (या फ़ॉर्म) उत्तर बनाने के लिए Google Gemini को भेजा जाता है।")}</li>
          </ul>
        </Panel>
        <Panel>
          <h2 className="font-extrabold text-navy">{tr("Your data", "आपका डेटा")}</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => downloadBlob("civicresolve-backup.json", exportData(), "application/json")}><Download className="size-4" aria-hidden />{tr("Export backup", "बैकअप निकालें")}</Button>
            <Button variant="secondary" onClick={() => file.current?.click()}><Upload className="size-4" aria-hidden />{tr("Import backup", "बैकअप लोड करें")}</Button>
            <input ref={file} type="file" accept="application/json,.json" className="sr-only" aria-label={tr("Choose a backup file", "बैकअप फ़ाइल चुनें")} onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; const err = f.size > 2_000_000 ? tr("File too large.", "फ़ाइल बहुत बड़ी है।") : importData(await f.text()); setMsg(err ?? tr("Backup loaded.", "बैकअप लोड हो गया।")); e.target.value = ""; }} />
            <Button variant="danger" onClick={() => { if (confirm(tr("Delete everything stored on this device?", "इस डिवाइस पर संग्रहित सब कुछ हटाएँ?"))) { clearAll(); setMsg(tr("All local data deleted.", "सारा स्थानीय डेटा हट गया।")); } }}><Trash2 className="size-4" aria-hidden />{tr("Delete all my data", "मेरा सारा डेटा हटाएँ")}</Button>
          </div>
          {msg && <p role="status" className="mt-3 text-sm font-semibold">{msg}</p>}
        </Panel>
      </div>
    </>
  );
}
