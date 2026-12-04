import { RequireModule } from "@/components/diwan/admin/admin-shell";
import { PetitionRecord } from "@/components/diwan/admin/governance/petitions";
import { titleFrom } from "@/lib/diwan/metadata";

export const generateMetadata = titleFrom((t) =>
  t("diwan.admin.society.petitions.title")
);

/** One chapter petition's record page. */
const PetitionPage = async ({
  params,
}: {
  readonly params: Promise<{ id: string }>;
}) => {
  const { id } = await params;
  return (
    <RequireModule module="governance">
      <PetitionRecord id={id} />
    </RequireModule>
  );
};

export default PetitionPage;
