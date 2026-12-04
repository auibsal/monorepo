import { Suspense } from "react";
import { ChapterPetition } from "@/components/diwan/society/chapter-petition";
import { SectionSpinner } from "@/components/diwan/states";
import { titleFrom } from "@/lib/diwan/metadata";

export const generateMetadata = titleFrom((t) =>
  t("diwan.society.petition.pageTitle")
);

/** A chapter's petition to be chartered (decisions.md, Chapters). */
const Page = async ({
  params,
}: {
  readonly params: Promise<{ chapter: string }>;
}) => {
  const { chapter } = await params;
  return (
    <Suspense fallback={<SectionSpinner />}>
      <ChapterPetition slug={decodeURIComponent(chapter)} />
    </Suspense>
  );
};

export default Page;
