"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import styles from "./page.module.css";

export type LabelDefinition = {
  id: string;
  chapterNumber: number;
  board: number;
  transcribedName: string;
  translatedName: string;
  arabicName: string;
  totalAyahs: number;
  startLabel: string;
  endLabel: string;
};

export type LabelTranslation = {
  language: string;
  languageLabel: string;
  translationId: number;
  labels: LabelDefinition[];
  availableSurahs: number;
  bismillahTranslation: string;
};

const LANDSCAPE_CAPACITY = 7 * 3;
const PORTRAIT_CAPACITY = 5 * 5;
const STORAGE_KEY = "playmobox-labels-selection-v1";

export default function LabelsEditor({ translations }: { translations: LabelTranslation[] }) {
  const [language, setLanguage] = useState(translations[0].language);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [query, setQuery] = useState("");
  const [printing, setPrinting] = useState(false);
  const [contrastMode, setContrastMode] = useState(false);
  const [storageLoaded, setStorageLoaded] = useState(false);
  const [portrait, setPortrait] = useState(false);
  const capacity = portrait ? PORTRAIT_CAPACITY : LANDSCAPE_CAPACITY;
  const translation = translations.find((item) => item.language === language) ?? translations[0];
  const labels = translation.labels;

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
      if (saved && typeof saved === "object") {
        const restoredTranslation = translations.find((item) => item.language === saved.language) ?? translations[0];
        const restored: Record<string, number> = {};
        const restoredPortrait = saved.portrait === true;
        let remaining = restoredPortrait ? PORTRAIT_CAPACITY : LANDSCAPE_CAPACITY;
        setPortrait(restoredPortrait);
        setLanguage(restoredTranslation.language);
        if (saved.quantities && typeof saved.quantities === "object") {
          for (const label of restoredTranslation.labels) {
            const value = saved.quantities[label.id];
            if (typeof value !== "number" || !Number.isFinite(value)) continue;
            const count = Math.max(0, Math.min(remaining, Math.floor(value)));
            if (count > 0) restored[label.id] = count;
            remaining -= count;
          }
        }
        setQuantities(restored);
        setContrastMode(saved.contrastMode === true);
      }
    } catch {
      // Invalid or unavailable storage must not prevent editing labels.
    } finally {
      setStorageLoaded(true);
    }
  }, [translations]);

  useEffect(() => {
    // Do not overwrite the saved selection with the initial empty state.
    if (!storageLoaded) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ language, quantities, contrastMode, portrait }));
    } catch {
      // Keep the editor usable if the browser blocks storage or it is full.
    }
  }, [language, quantities, contrastMode, portrait, storageLoaded]);

  const total = Object.values(quantities).reduce((sum, count) => sum + count, 0);
  const search = query.trim().toLocaleLowerCase(language);
  const visibleLabels = labels.filter((label) =>
    `${label.chapterNumber} ${label.transcribedName} ${label.translatedName} ${label.arabicName}`
      .toLocaleLowerCase(language).includes(search),
  );

  function changeLanguage(language: string) {
    const nextTranslation = translations.find((item) => item.language === language);
    if (!nextTranslation) return;
    setLanguage(language);
    // Board counts differ by language; keep only labels available in both.
    setQuantities((previous) => Object.fromEntries(nextTranslation.labels
      .filter((label) => (previous[label.id] ?? 0) > 0)
      .map((label) => [label.id, previous[label.id]])));
  }

  function setQuantity(id: string, value: number) {
    setQuantities((previous) => {
      const otherCount = Object.entries(previous).reduce((sum, [key, count]) => sum + (key === id ? 0 : count), 0);
      const count = Math.max(0, Math.min(capacity - otherCount, Number.isFinite(value) ? Math.floor(value) : 0));
      return { ...previous, [id]: count };
    });
  }

  async function printLabels() {
    setPrinting(true);
    try {
      await document.fonts.ready;
      await Promise.all(Array.from(document.querySelectorAll<HTMLImageElement>(`.${styles.label} img`))
        .map((image) => image.decode().catch(() => undefined)));
      window.print();
    } finally {
      setPrinting(false);
    }
  }

  return (
    <main className={styles.editor}>
      <nav className={styles.navigation} aria-label="Labels auswählen">
        <div className={styles.toolbar}>
          <Link href="/">← Surenübersicht</Link>
          <h1>Labels</h1>
          <div className={styles.languageSelect}>
            <label htmlFor="labels-language">Sprache</label>
            <select id="labels-language" value={language} onChange={(event) => changeLanguage(event.target.value)}>
              {translations.map((item) => (
                <option key={item.language} value={item.language}>{item.languageLabel}</option>
              ))}
            </select>
          </div>
          <span>Übersetzung {translation.translationId}</span>
          <strong aria-live="polite">{total} / {capacity} Labels</strong>
          <label className={styles.contrastSwitch}>
            <input type="checkbox" role="switch" checked={contrastMode}
              onChange={(event) => setContrastMode(event.target.checked)} />
            Kontrast-Modus
          </label>
          <label className={styles.contrastSwitch}>
            <input type="checkbox" role="switch" checked={portrait}
              disabled={portrait && total > LANDSCAPE_CAPACITY}
              aria-describedby={portrait && total > LANDSCAPE_CAPACITY ? "orientation-hint" : undefined}
              onChange={(event) => setPortrait(event.target.checked)} />
            Hochformat
          </label>
          <button type="button" onClick={() => setQuantities({})} disabled={total === 0}>Auswahl leeren</button>
          <button type="button" onClick={printLabels} disabled={total === 0 || printing}>
            {printing ? "Druck wird vorbereitet …" : "Drucken / PDF speichern"}
          </button>
        </div>
        {translation.availableSurahs < 114 && (
          <p role="status">{translation.languageLabel}: Labels für {translation.availableSurahs} von 114 Suren verfügbar.</p>
        )}
        <p>{portrait ? "Hochformat: 242 × 342 mm · 5 × 5" : "Querformat: 342 × 242 mm · 7 × 3"} Labels à 45,5 × 68 mm. Im Druckdialog 100 % Skalierung verwenden und Kopf- und Fußzeilen deaktivieren.</p>
        {portrait && total > LANDSCAPE_CAPACITY && (
          <p id="orientation-hint" role="status">Für Querformat die Auswahl auf höchstens 21 Labels reduzieren.</p>
        )}
        <label className={styles.search}>
          Sure suchen
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Nummer oder Name" />
        </label>
        <div className={styles.options}>
          {visibleLabels.map((label) => {
            const count = quantities[label.id] ?? 0;
            const description = `${label.chapterNumber}. ${label.transcribedName} · Board ${label.board} · Āyāt ${label.startLabel}–${label.endLabel}`;
            return (
              <div key={label.id} className={styles.option}>
                <label>
                  <input type="checkbox" checked={count > 0} disabled={count === 0 && total === capacity}
                    onChange={(event) => setQuantity(label.id, event.target.checked ? 1 : 0)} />
                  <span>{description}</span>
                </label>
                <input type="number" min={0} max={capacity - total + count} step={1} value={count}
                  aria-label={`Anzahl: ${description}`} disabled={count === 0 && total === capacity}
                  onChange={(event) => setQuantity(label.id, event.target.valueAsNumber)} />
              </div>
            );
          })}
          {visibleLabels.length === 0 && <p>Keine passende Sure gefunden.</p>}
        </div>
        {total === capacity && <p role="status">Die Fläche ist voll. Reduziere eine Anzahl, um andere Labels hinzuzufügen.</p>}
      </nav>

      <div className={styles.preview}>
        <section className={`${styles.page} ${portrait ? styles.portrait : ""} ${contrastMode ? styles.contrast : ""}`} aria-label="Druckvorschau der Labels">
          {labels.flatMap((label) => Array.from({ length: quantities[label.id] ?? 0 }, (_, copy) => (
            <article lang={language} className={styles.label} key={`${label.id}-${copy}`} aria-label={`Sure ${label.chapterNumber}, Board ${label.board}`}>
              <h6 className="position-absolute text-transcribed surah-number"><b>Sūrah: {label.chapterNumber}</b></h6>
              <h6 className={`position-absolute text-transcribed ayat-numbers ${label.startLabel.length + label.endLabel.length > 6 ? styles.compactRange : ""}`}><b>ʾĀyāt: {label.startLabel} – {label.endLabel} <span className={styles.totalAyahs}>[{label.totalAyahs}]</span></b></h6>
              <h6 className="position-absolute surah-name-transcribed text-transcribed">{label.transcribedName}</h6>
              <h6 className={`position-absolute text-translated surah-name-translated text-transcribed ${label.translatedName.length > 26 ? styles.longName : ""}`}>{label.translatedName}</h6>
              <h6 lang="ar" className="position-absolute surah-name-arabic arabic-font-400 text-arabic">{label.arabicName}</h6>
              <h6 className="position-absolute bismillah-image-transcribed text-transcribed">Bismillāhir-raḥmānir-raḥīm(i)</h6>
              <h6 className="position-absolute bismillah-image-translated text-translated">{translation.bismillahTranslation}</h6>
              {/* Keep the original SVG at the same physical size as on the Surah board. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="position-absolute bismillah-image" src={contrastMode ? "/bismillah-dark.svg" : "/bismillah.svg"} alt="Bismillāhir-raḥmānir-raḥīm(i)" width="150" />
              <svg className={styles.cutLines} viewBox="0 0 45.5 68" aria-hidden="true" focusable="false">
                <path d="M0 .075 H45.5 M0 67.925 H45.5" strokeDasharray="1 11" />
                <path d="M.075 0 V68 M45.425 0 V68" strokeDasharray="1 9" />
              </svg>
            </article>
          )))}
        </section>
      </div>
    </main>
  );
}
