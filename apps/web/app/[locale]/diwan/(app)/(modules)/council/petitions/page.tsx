import { RequireModule } from "@/components/diwan/admin/admin-shell";
import { SocietyView } from "@/components/diwan/admin/governance/admin";
import { titleFrom } from "@/lib/diwan/metadata";

export const generateMetadata = titleFrom((t) =>
  t("diwan.admin.society.petitions.title")
);

const SocietyPetitionsPage = () => (
  <RequireModule module="governance">
    <SocietyView view="petitions" />
  </RequireModule>
);

export default SocietyPetitionsPage;
