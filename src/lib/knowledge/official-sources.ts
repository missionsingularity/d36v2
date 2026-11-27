/**
 * Verified public reference text from the Government of Assam Pension & Public
 * Grievances portal. The reviewed date is the page's own "Last Reviewed &
 * Updated" value where shown; retrieval date records when this snapshot was
 * checked. Publication dates are intentionally not inferred from page dates.
 */
export const officialSourcePages = [
  {
    id: "GOV-ASSAM-PPG-WHAT-WE-DO",
    title: "What We Do — Pension & Public Grievances",
    issuing_authority: "Pension & Public Grievances Department, Government of Assam",
    source_url: "https://ppg.assam.gov.in/about-us/what-we-do",
    publication_date: null,
    page_reviewed_date: "2026-09-24",
    retrieved_date: "2026-11-27",
    passages: [
      {
        section: "Department responsibilities",
        text: "The Department of Pension & Public Grievance is the nodal department for formulation of policies relating to pension and other retirement benefits of Assam Government employees.",
      },
      {
        section: "Acts and rules",
        text: "The Department administers and monitors the Acts and Legislations relating to Pension, General Provident Fund, Group Insurance Scheme, Commutation of Pension, Special Family Pension for which purpose, exercises the Financial Powers as the Administrative Department and acts as the Referral Department for interpretation of the Acts/rules governing pension and other related matters.",
      },
      {
        section: "Directorate of Pension oversight",
        text: "All works relating to Directorate of Pension are also monitored by PPG Department.",
      },
      {
        section: "Commutation sanction orders",
        text: "All Sanction Order of Commutation of Pension are issued by the Department in a chronological manner depending on the date of receipt of authority from Office of the Accountant General, Assam and Directorate of Pension, Assam.",
      },
    ],
  },
  {
    id: "GOV-ASSAM-PPG-CITIZEN-CHARTER",
    title: "Citizen Charter — Pension & Public Grievances",
    issuing_authority: "Pension & Public Grievances Department, Government of Assam",
    source_url: "https://ppg.assam.gov.in/about-us/citizens-charter",
    publication_date: null,
    page_reviewed_date: "2026-03-19",
    retrieved_date: "2026-11-27",
    passages: [
      {
        section: "Mission",
        text: "Timely and smooth payment of pension and other retirement benefits. Constant review of rules. Regulations and procedures ; and facilitating prompt redress of public grievances, thereby promoting the welfare of pensioners in particular and citizens in general.",
      },
      {
        section: "Objectives",
        text: "Efficient Response to reference received from various Departments concerning service and other retirement benefits (GPF, GIS etc.). Facilitating prompt redress of pensioners' grievances and public grievances. Speedy and timely disposal of commutation of pension of all State Government Pensioners. Improving the functioning of Public Grievances redressal mechanism.",
      },
      {
        section: "Clients",
        text: "Directorate of Pension, Assam; State Govt. Pensioners; All Administrative Departments; Citizens (Public Grievances).",
      },
    ],
  },
] as const;

export type OfficialPassage = {
  document_id: string;
  title: string;
  version: number;
  section: string;
  passage: string;
  source_url: string;
};

const stopWords = new Set("a an and are as at be by for from in is it of on or that the their this to was we with".split(" "));
const tokenize = (value: string) => (value.toLocaleLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((token) => token.length > 1 && !stopWords.has(token));

/** BM25 over the small reviewed public-source passage set (k1=1.2, b=0.75). */
export function searchOfficialSources(query: string, limit = 5): OfficialPassage[] {
  const terms = [...new Set(tokenize(query))];
  if (!terms.length) return [];

  const docs = officialSourcePages.flatMap((page) => page.passages.map((passage) => ({
    document_id: page.id,
    title: page.title,
    version: 1,
    section: passage.section,
    passage: passage.text,
    source_url: page.source_url,
    text: `${page.title} ${page.issuing_authority} ${passage.section} ${passage.text}`,
  })));
  const tokenized = docs.map((doc) => tokenize(doc.text));
  const averageLength = tokenized.reduce((sum, tokens) => sum + tokens.length, 0) / Math.max(tokenized.length, 1);
  const scored = docs.map((doc, index) => {
    const tokens = tokenized[index] ?? [];
    let score = 0;
    for (const term of terms) {
      const frequency = tokens.filter((token) => token === term).length;
      if (!frequency) continue;
      const documentsWithTerm = tokenized.filter((candidate) => candidate.includes(term)).length;
      const inverseDocumentFrequency = Math.log(1 + (tokenized.length - documentsWithTerm + 0.5) / (documentsWithTerm + 0.5));
      score += inverseDocumentFrequency * (frequency * 2.2) / (frequency + 1.2 * (0.25 + 0.75 * tokens.length / averageLength));
    }
    return { doc, score };
  });

  return scored.filter((item) => item.score > 0).sort((a, b) => b.score - a.score).slice(0, Math.max(1, Math.min(10, limit))).map(({ doc }) => ({
    document_id: doc.document_id,
    title: doc.title,
    version: doc.version,
    section: doc.section,
    passage: doc.passage,
    source_url: doc.source_url,
  }));
}
