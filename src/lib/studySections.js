// Imported PDFs keep running headers ("Restricted") and page numbers as separate
// rows. Staff still see them in review; learners should not step through them.
const furniture=s=>/^\s*(?:restricted|\d{1,4})\s*$/i.test(s?.content_en||'');
export function studySections(sections){
 const kept=sections.filter(s=>!furniture(s));
 return kept.length?kept:sections;
}
