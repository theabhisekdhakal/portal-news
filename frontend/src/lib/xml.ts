/** Escapes text for an XML element or attribute (the news sitemap and RSS
 * feeds). Also drops characters XML 1.0 forbids outright — a stray control
 * character pasted into a headline would otherwise make the whole feed
 * unparseable. */
export function escapeXml(text: string): string {
  return text
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function xmlResponse(body: string, contentType = 'application/xml'): Response {
  return new Response(body, {
    headers: {
      'Content-Type': `${contentType}; charset=utf-8`,
      // Crawlers and feed readers may reuse it for a few minutes; the API
      // reads behind it are cached on their own short TTLs.
      'Cache-Control': 'public, max-age=300, s-maxage=300',
    },
  });
}
