import { RequireModule } from "@/components/diwan/admin/admin-shell";
import { NewPetition } from "@/components/diwan/admin/governance/petitions";
import { titleFrom } from "@/lib/diwan/metadata";

export const generateMetadata = titleFrom((t) =>
  t("diwan.admin.governance.petitions.new")
);

/** A new chapter petition, on its own page under Petitions. */
const Page = () => (
  <RequireModule module="governance">
    <NewPetition />
  </RequireModule>
);

export default Page;
