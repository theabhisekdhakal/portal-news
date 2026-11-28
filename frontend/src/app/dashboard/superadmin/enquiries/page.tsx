import { EnquiryRow } from "@/components/dashboard/EnquiryRow";
import { EmptyState } from "@/components/ui/EmptyState";
import { listEnquiries } from "@/features/feedback/api";
import { getSession } from "@/lib/session";

export const metadata = { title: "Enquiries" };

/** "Contact us" messages from both editions' contact pages. */
export default async function EnquiriesPage() {
  const session = await getSession('admin');
  if (!session.accessToken) return null;
  const enquiries = await listEnquiries(session.accessToken);
  const unread = enquiries.results.filter((e) => !e.is_read);
  const read = enquiries.results.filter((e) => e.is_read);

  return (
    <div>
      <h1 className="mb-4 text-xl font-bold text-neutral-950 dark:text-white">Enquiries</h1>

      <div className="grid grid-cols-1 gap-8 xl:grid-cols-2">
        <div>
          <h2 className="mb-2 text-sm font-semibold tracking-wide text-neutral-500 uppercase">Unread ({unread.length})</h2>
          {unread.length === 0 ? (
            <EmptyState title="No new enquiries" description="Messages sent from the Contact us page appear here." />
          ) : (
            <ul className="flex flex-col gap-3">
              {unread.map((enquiry) => (
                <EnquiryRow key={enquiry.id} enquiry={enquiry} />
              ))}
            </ul>
          )}
        </div>

        {read.length > 0 && (
          <div>
            <h2 className="mb-2 text-sm font-semibold tracking-wide text-neutral-500 uppercase">Read ({read.length})</h2>
            <ul className="flex flex-col gap-3">
              {read.map((enquiry) => (
                <EnquiryRow key={enquiry.id} enquiry={enquiry} />
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
