import { SearchExperience } from "@/components/search-experience";

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ mode?: string }> }) {
  const { mode } = await searchParams;
  return (
    <section className="content">
      <SearchExperience initialHistoryMode={mode === "history"}/>
    </section>
  );
}
