import { CompanyDetailsForm } from "@/components/dashboard/CompanyDetailsForm";
import { getCompanyDetails } from "@/features/feedback/api";

export const metadata = { title: "Site & company details" };

/** The site name, logos, footer details and the Contact us page details — both editions. */
export default async function CompanyDetailsPage() {
  const details = await getCompanyDetails();

  return (
    <div className="max-w-3xl">
      <h1 className="mb-4 text-xl font-bold text-neutral-950 dark:text-white">Site & company details</h1>
      <CompanyDetailsForm details={details} />
    </div>
  );
}
