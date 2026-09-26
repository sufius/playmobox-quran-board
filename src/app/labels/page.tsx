import { readFile } from "node:fs/promises";
import path from "node:path";
import LabelsEditor, { type LabelDefinition } from "./labels-editor";

export const dynamic = "force-dynamic";
export const metadata = { title: "Labels | Playmobox" };

type Surah = {
  chapter_number: number;
  chapter_name_transcribed: string;
  chapter_name_arabic: string;
  chapter_name_translated: Record<string, { name: string }>;
  number_of_ayahs: number;
};
type Segment = { index: number; verse_number?: number };

async function loadLabels(number: number): Promise<LabelDefinition[]> {
  const directory = path.join(process.cwd(), "public", "surat");
  const [metadataJson, segmentsJson] = await Promise.all([
    readFile(path.join(directory, "complete", `surah-${number}.json`), "utf8"),
    readFile(path.join(directory, "segmented", "de", "27", `surah-${number}.json`), "utf8"),
  ]);
  const surah: Surah = JSON.parse(metadataJson);
  const segments: Segment[] = JSON.parse(segmentsJson);
  const positions = new Map<number, number[]>();
  segments.forEach((segment, index) => {
    const key = segment.verse_number ?? 0;
    positions.set(key, [...(positions.get(key) ?? []), index]);
  });

  // Match the Surah board's eleven rows and its partial-ayah range notation.
  function rangeLabel(index: number, edge: "start" | "end") {
    const segment = segments[index];
    if (!segment) return "0";
    const parts = positions.get(segment.verse_number ?? 0) ?? [index];
    const part = parts.indexOf(index) + 1;
    const verse = segment.verse_number ?? segment.index;
    return (edge === "start" ? part > 1 : part < parts.length)
      ? `${verse}.${part}` : String(verse);
  }

  return Array.from({ length: Math.max(1, Math.ceil(segments.length / 11)) }, (_, index) => ({
    id: `${number}-${index + 1}`,
    chapterNumber: surah.chapter_number,
    board: index + 1,
    transcribedName: surah.chapter_name_transcribed,
    translatedName: surah.chapter_name_translated.de?.name ?? surah.chapter_name_transcribed,
    arabicName: surah.chapter_name_arabic,
    totalAyahs: surah.number_of_ayahs,
    startLabel: rangeLabel(index * 11, "start"),
    endLabel: rangeLabel(Math.min((index + 1) * 11, segments.length) - 1, "end"),
  }));
}

export default async function LabelsPage() {
  const labels = (await Promise.all(Array.from({ length: 114 }, (_, index) => loadLabels(index + 1)))).flat();
  return <LabelsEditor labels={labels} />;
}
