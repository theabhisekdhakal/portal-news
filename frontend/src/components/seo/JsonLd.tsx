/** Structured data for search engines, rendered in the page body as Next.js
 * recommends (node_modules/next/dist/docs/01-app/02-guides/json-ld.md).
 * Several schema.org nodes go out as one `@graph`. `<`, `>` and `&` are
 * written as JSON unicode escapes — same data once parsed — so text from an
 * article (a headline containing `</script>` or `<!--`) can't break out of
 * the tag. */
type JsonLdNode = Record<string, unknown>;

export function JsonLd({ data }: { data: JsonLdNode | JsonLdNode[] }) {
  const doc = Array.isArray(data)
    ? { '@context': 'https://schema.org', '@graph': data }
    : { '@context': 'https://schema.org', ...data };
  const json = JSON.stringify(doc)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
