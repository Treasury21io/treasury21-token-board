export function badgeMarkdown(siteUrl: string, slug: string): string {
  return `[![Donate AI Tokens on treasury21.co](${siteUrl}/badge/${slug}.svg)](${siteUrl}/project/${slug})`;
}

export function badgeHtml(siteUrl: string, slug: string): string {
  return `<a href="${siteUrl}/project/${slug}"><img src="${siteUrl}/badge/${slug}.svg" alt="Donate AI Tokens on treasury21.co"></a>`;
}

export function badgeSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="246" height="20" role="img" aria-label="treasury21.co: Donate AI Tokens">
  <title>Donate AI Tokens on treasury21.co</title>
  <linearGradient id="badge-shine" x2="0" y2="100%">
    <stop offset="0" stop-color="#fff" stop-opacity=".12"/>
    <stop offset="1" stop-opacity=".12"/>
  </linearGradient>
  <clipPath id="badge-clip">
    <rect width="246" height="20" rx="3" fill="#fff"/>
  </clipPath>
  <g clip-path="url(#badge-clip)">
    <rect width="102" height="20" fill="#1b1714"/>
    <rect x="102" width="144" height="20" fill="#9f2d2d"/>
    <rect width="246" height="20" fill="url(#badge-shine)"/>
  </g>
  <g fill="#fff" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="11" text-rendering="geometricPrecision">
    <text x="51" y="14">treasury21.co</text>
    <text x="174" y="14">Donate AI Tokens</text>
  </g>
</svg>
`;
}
