// Reads data/ (the approved export) into memory for the build.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

export function loadData(root) {
  const read = (f) => JSON.parse(readFileSync(path.join(root, f), "utf8"));
  const dir = (d) => (existsSync(path.join(root, d)) ? readdirSync(path.join(root, d)).filter((f) => f.endsWith(".json")).sort().map((f) => read(`${d}/${f}`)) : []);
  const documents = dir("documents").flat().sort((a, b) => (a.id < b.id ? -1 : 1)), topics = dir("topics"), drugs = dir("drugs"), guidelines = dir("guidelines");
  const data = { manifest: read("manifest.json"), report: read("report.json"), labels: read("labels.json"), facets: read("facets.json"), glossary: read("glossary.json"), licenses: read("licenses.json"), specialties: read("specialties.json"), documents, topics, drugs, guidelines, rare: dir("rare").flat().sort((a, b) => (a.slug < b.slug ? -1 : 1)), signs: read("signs.json"), values: read("reference-values.json"), calculators: read("calculators.json"), images: read("images.json"), visuals: read("visuals.json"), navigation: read("navigation.json") };
  data.doc = new Map(documents.map((d) => [d.id, d])); data.topic = new Map(topics.map((t) => [t.slug, t])); data.drug = new Map(drugs.map((d) => [d.slug, d])); data.guide = new Map(guidelines.map((g) => [g.id, g])); data.license = new Map(data.licenses.map((l) => [l.code, l])); data.sign = new Map(data.signs.map((s) => [s.hpo, s])); data.rareBy = new Map(data.rare.map((r) => [r.slug, r]));
  data.immunization = existsSync(path.join(root, "immunization.json")) ? read("immunization.json") : null;
  data.reasoning = existsSync(path.join(root, "reasoning.json")) ? read("reasoning.json") : [];
  data.approach = existsSync(path.join(root, "approach.json")) ? read("approach.json") : [];
  data.claim = new Map([...topics, ...drugs].flatMap((t) => (t.claims ?? []).map((c) => [c.key, c])));
  data.section = new Map(data.labels.sections.map((s, i) => [s.key, { ...s, i }]));
  data.image = new Map(data.images.map((i) => [i.id, i])); data.visualsOf = new Map(); for (const v of data.visuals) { if (!data.visualsOf.has(v.article_id)) data.visualsOf.set(v.article_id, []); data.visualsOf.get(v.article_id).push(v); }
  return data;
}
export const isDisease = (t) => ["DISEASE", "SYNDROME"].includes(t.kind);
export const isVaccine = (t) => t.kind === "VACCINE";
/** Everything about immunization lives under /tiem-chung/; the general article has a name of its own there, because the section itself stands at its address. */
export const topicPath = (t) => (isVaccine(t) ? `/tiem-chung/${t.slug === "tiem-chung" ? "tong-quan" : t.slug}/` : `/${isDisease(t) ? "benh" : "chu-de"}/${t.slug}/`);
export const drugPath = (d) => `/thuoc/${d.slug}/`;
export const rarePath = (r) => `/benh-hiem/${r.slug}/`;
export const signPath = (h) => `/dau-hieu/${h.replace(":", "-").toLowerCase()}/`;
/** The page of a document: its text when the site holds it, otherwise its record. */
export function docPath(data, d, page) {
  const g = data.guide.get(d.id);
  if (!g) return d.reader ? `/huong-dan/${d.id}/` : `/tai-lieu/?id=${d.id}`;
  if (!page) return `/huong-dan/${d.id}/`;
  const part = g.parts.find((p) => p.blocks.some((b) => b.p === page)) ?? g.parts.find((p) => p.from <= page && page <= p.to);
  return part ? `/huong-dan/${d.id}/${part.n}/${part.blocks.some((b) => b.p === page) ? `#tr-${page}` : ""}` : `/huong-dan/${d.id}/`;
}
const SOURCES = [["bo-y-te", "Bộ Y tế Việt Nam"], ["vn-khac", "Bệnh viện, cơ quan khác trong nước"], ["rch", "RCH Melbourne"], ["nice", "NICE (Anh)"], ["who", "Tổ chức Y tế Thế giới"], ["huong-dan-quoc-te", "Hướng dẫn quốc tế khác"], ["tap-chi", "Tạp chí khoa học (PubMed)"], ["nhan-thuoc", "Nhãn thuốc FDA"], ["thu-nghiem", "ClinicalTrials.gov"], ["orphanet", "Orphanet"], ["tong-hop", "Tổng hợp nhiều nguồn"]];
export const sources = SOURCES.map(([key, vi]) => ({ key, vi }));
export function sourceOf(d) {
  const k = d.id.startsWith("rch-") ? "rch" : d.id.startsWith("nice-") ? "nice" : d.id.startsWith("who-") ? "who" : d.class === "MOH_NATIONAL" ? "bo-y-te" : d.country === "VN" ? "vn-khac" : d.class === "DRUG_LABEL" ? "nhan-thuoc" : d.class === "TRIAL_REGISTRY" ? "thu-nghiem" : d.id.startsWith("orpha-") ? "orphanet" : ["GUIDELINE", "CONSENSUS"].includes(d.type) ? "huong-dan-quoc-te" : "tap-chi";
  return SOURCES.findIndex(([x]) => x === k);
}
