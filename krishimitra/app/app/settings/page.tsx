"use client";
import { useRef, useState } from "react";
import { Download, Trash2, Upload } from "lucide-react";
import { useI18n, useStore } from "../../../lib/client/store";
import { downloadBlob } from "../../../lib/client/download";
import { Button, Check, Notice, PageHeader, Panel, Section } from "../../../components/ui";

export default function SettingsPage() {
  const { state, dispatch, clearAll, exportProfile, importProfile, storageOk } = useStore();
  const { tr } = useI18n();
  const [msg, setMsg] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);
  const [confirm, setConfirm] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  async function onImport(f: File | undefined) {
    if (!f) return; if (f.size > 2_000_000) { setMsg({ tone: "bad", text: tr("File is too large.", "फ़ाइल बहुत बड़ी है।") }); return; }
    const e = importProfile(await f.text());
    setMsg(e ? { tone: "bad", text: e } : { tone: "ok", text: tr("Profile restored.", "प्रोफ़ाइल बहाल हो गई।") });
  }
  return (
    <div>
      <PageHeader title={tr("Settings and privacy", "सेटिंग और गोपनीयता")} intro={tr("You control your data. KrishiMitra needs no account.", "आपका डेटा आपके नियंत्रण में है। कृषिमित्र के लिए खाता नहीं चाहिए।")} />
      {!storageOk && <div className="mb-4"><Notice tone="warn">{tr("Your browser is blocking storage, so your data will be lost when you close this page. Download your profile to keep it.", "आपका ब्राउज़र स्टोरेज रोक रहा है, इसलिए पेज बंद करने पर डेटा खो जाएगा। रखने के लिए अपनी प्रोफ़ाइल डाउनलोड करें।")}</Notice></div>}
      {msg && <div className="mb-4" role="status"><Notice tone={msg.tone}>{msg.text}</Notice></div>}
      <Section title={tr("Your profile file", "आपकी प्रोफ़ाइल फ़ाइल")}>
        <Panel>
          <p className="text-sm">{tr("Download everything you saved (farm, soil, calendars, scenarios) as one file. Use it to back up or move to another device.", "आपका सहेजा सब कुछ (खेत, मिट्टी, कैलेंडर, परिदृश्य) एक फ़ाइल में डाउनलोड करें। बैकअप या दूसरे डिवाइस पर ले जाने के लिए।")}</p>
          <input ref={file} type="file" accept="application/json,.json" className="sr-only" aria-label={tr("Choose profile file", "प्रोफ़ाइल फ़ाइल चुनें")} onChange={(e) => { void onImport(e.target.files?.[0]); e.target.value = ""; }} />
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => downloadBlob("krishimitra-profile.json", exportProfile(), "application/json")}><Download className="size-4" aria-hidden />{tr("Download profile", "प्रोफ़ाइल डाउनलोड करें")}</Button>
            <Button variant="secondary" onClick={() => file.current?.click()}><Upload className="size-4" aria-hidden />{tr("Restore from file", "फ़ाइल से बहाल करें")}</Button>
          </div>
        </Panel>
      </Section>
      <Section title={tr("AI features", "AI सुविधाएँ")}>
        <Panel>
          <Check checked={state.settings.consentAi} onChange={(e) => dispatch({ type: "settings", patch: { consentAi: e.target.checked } })} label={tr("Allow sending my questions, photos and documents to Google Gemini when I use the assistant, plant health or soil report reading", "सहायक, पौधे का स्वास्थ्य या मिट्टी रिपोर्ट पढ़ने का उपयोग करते समय मेरे सवाल, फ़ोटो और दस्तावेज़ Google Gemini को भेजने की अनुमति दें")} />
          <p className="mt-2 text-xs text-muted">{tr("Turn this off to stop all AI features. Nothing is sent without this permission.", "सभी AI सुविधाएँ रोकने के लिए इसे बंद करें। इस अनुमति के बिना कुछ नहीं भेजा जाता।")}</p>
        </Panel>
      </Section>
      <Section title={tr("What happens to your data", "आपके डेटा का क्या होता है")}>
        <Panel>
          <ul className="list-disc space-y-2 pl-5 text-sm">
            <li>{tr("Farm profile, soil values, calendars, scenarios and chat are saved only in this browser. They are not on our servers.", "खेत प्रोफ़ाइल, मिट्टी मान, कैलेंडर, परिदृश्य और चैट केवल इसी ब्राउज़र में सहेजे जाते हैं। ये हमारे सर्वर पर नहीं हैं।")}</li>
            <li>{tr("Photos, documents and questions you send to the AI are processed by Google Gemini to produce a reply. KrishiMitra does not store them.", "AI को भेजी फ़ोटो, दस्तावेज़ और सवाल जवाब बनाने के लिए Google Gemini द्वारा संसाधित होते हैं। कृषिमित्र इन्हें सहेजता नहीं।")}</li>
            <li>{tr("Weather uses Open-Meteo and place search uses Open-Meteo geocoding. They receive the coordinates or place name you search for.", "मौसम के लिए Open-Meteo और जगह खोज के लिए Open-Meteo geocoding इस्तेमाल होता है। उन्हें आपके खोजे निर्देशांक या जगह का नाम मिलता है।")}</li>
            <li>{tr("Maps load tiles from OpenStreetMap, which sees your browser's address and the map area you view.", "नक्शे OpenStreetMap से टाइल लोड करते हैं, जो आपके ब्राउज़र का पता और देखा गया नक्शा क्षेत्र देखता है।")}</li>
            <li>{tr("To limit abuse, the server keeps a short-lived counter tied to a salted hash of your network address. It cannot be turned back into the address.", "दुरुपयोग रोकने के लिए सर्वर आपके नेटवर्क पते के सॉल्ट किए हैश से जुड़ा छोटी अवधि का काउंटर रखता है। उसे वापस पते में नहीं बदला जा सकता।")}</li>
            <li>{tr("Public mandi prices may be cached on the server. No personal data is in that cache.", "सार्वजनिक मंडी भाव सर्वर पर कैश हो सकते हैं। उस कैश में कोई निजी डेटा नहीं है।")}</li>
          </ul>
        </Panel>
      </Section>
      <Section title={tr("Delete my data", "मेरा डेटा मिटाएँ")}>
        <Panel>
          <p className="text-sm">{tr("This removes everything saved in this browser. It cannot be undone, so download your profile first if you want a copy.", "इससे इस ब्राउज़र में सहेजा सब कुछ हट जाता है। इसे वापस नहीं किया जा सकता, इसलिए कॉपी चाहिए तो पहले प्रोफ़ाइल डाउनलोड करें।")}</p>
          {!confirm ? <Button className="mt-3" variant="danger" onClick={() => setConfirm(true)}><Trash2 className="size-4" aria-hidden />{tr("Delete all my data", "मेरा सारा डेटा मिटाएँ")}</Button> : (
            <div className="mt-3 flex flex-wrap items-center gap-2" role="alertdialog" aria-label={tr("Confirm deletion", "मिटाने की पुष्टि")}>
              <span className="text-sm font-bold">{tr("Delete everything permanently?", "सब कुछ हमेशा के लिए मिटाएँ?")}</span>
              <Button variant="danger" onClick={() => { clearAll(); setConfirm(false); setMsg({ tone: "ok", text: tr("All data deleted from this browser.", "इस ब्राउज़र से सारा डेटा मिट गया।") }); }}>{tr("Yes, delete", "हाँ, मिटाएँ")}</Button>
              <Button variant="secondary" onClick={() => setConfirm(false)}>{tr("Cancel", "रद्द करें")}</Button>
            </div>)}
        </Panel>
      </Section>
    </div>
  );
}
