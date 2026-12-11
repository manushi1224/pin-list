export type ProductArtId =
  | "lamp"
  | "headphones"
  | "book"
  | "grinder"
  | "tea";

interface ProductArtProps {
  id: ProductArtId;
  className?: string;
}

/**
 * Studio-lit vector product thumbnails that match the crisp square product
 * photography in WishNest cards and never fail to load across viewports.
 */
export default function ProductArt({ id, className = "h-full w-full" }: ProductArtProps) {
  switch (id) {
    case "lamp":
      return (
        <svg
          viewBox="0 0 120 120"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <rect width="120" height="120" fill="#F4F1EC" />
          <ellipse cx="60" cy="98" rx="28" ry="6" fill="#DDD6CA" />
          <path
            d="M44 96C44 91.5 51.2 89 60 89C68.8 89 76 91.5 76 96H44Z"
            fill="#1F1F23"
          />
          <rect x="57.5" y="54" width="5" height="36" rx="2.5" fill="#2C2C32" />
          <path
            d="M36 56C36 37.5 46.7 26 60 26C73.3 26 84 37.5 84 56H36Z"
            fill="#D96B2B"
          />
          <ellipse cx="60" cy="56" rx="24" ry="4.5" fill="#F5C842" />
          <path
            d="M44 56L52 72H68L76 56H44Z"
            fill="#F5C842"
            fillOpacity="0.16"
          />
        </svg>
      );

    case "headphones":
      return (
        <svg
          viewBox="0 0 120 120"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <rect width="120" height="120" fill="#ECEEF2" />
          <ellipse cx="60" cy="98" rx="30" ry="6" fill="#D5D9E0" />
          <path
            d="M30 64V56C30 39.4 43.4 26 60 26C76.6 26 90 39.4 90 56V64"
            stroke="#1C1C1F"
            strokeWidth="8"
            strokeLinecap="round"
          />
          <path
            d="M34 55C34 41 45.6 30 60 30C74.4 30 86 41 86 55"
            stroke="#3A3A42"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <rect x="22" y="58" width="16" height="30" rx="8" fill="#18181B" />
          <rect x="33" y="61" width="7" height="24" rx="3.5" fill="#2E2E35" />
          <rect x="82" y="58" width="16" height="30" rx="8" fill="#18181B" />
          <rect x="80" y="61" width="7" height="24" rx="3.5" fill="#2E2E35" />
          <circle cx="30" cy="73" r="3" fill="#F5C842" />
          <circle cx="90" cy="73" r="3" fill="#F5C842" />
        </svg>
      );

    case "book":
      return (
        <svg
          viewBox="0 0 120 120"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <rect width="120" height="120" fill="#E9EEF2" />
          <ellipse cx="62" cy="99" rx="28" ry="5.5" fill="#CFD7DF" />
          <rect x="34" y="24" width="52" height="72" rx="4" fill="#1F4E79" />
          <rect x="34" y="24" width="10" height="72" rx="3" fill="#163A5B" />
          <rect x="44" y="24" width="2" height="72" fill="#2A659B" />
          <rect x="52" y="38" width="26" height="4" rx="2" fill="#F5C842" />
          <rect x="52" y="47" width="20" height="3" rx="1.5" fill="#DCE7F2" fillOpacity="0.85" />
          <rect x="52" y="54" width="14" height="3" rx="1.5" fill="#DCE7F2" fillOpacity="0.55" />
          <circle cx="65" cy="74" r="9" stroke="#F5C842" strokeWidth="2.5" />
          <path d="M84 28H88V92H84V28Z" fill="#FAF8F4" />
        </svg>
      );

    case "grinder":
      return (
        <svg
          viewBox="0 0 120 120"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <rect width="120" height="120" fill="#F2ECE4" />
          <ellipse cx="60" cy="100" rx="26" ry="5.5" fill="#DBD1C3" />
          <rect x="42" y="42" width="36" height="54" rx="8" fill="#232328" />
          <rect x="46" y="52" width="28" height="32" rx="4" fill="#32323A" />
          <rect x="51" y="34" width="18" height="10" rx="3" fill="#B88958" />
          <path
            d="M60 34V24H82"
            stroke="#1C1C1F"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="84" cy="24" r="5" fill="#C83E1B" />
          <line x1="48" y1="62" x2="72" y2="62" stroke="#52525B" strokeWidth="1.5" />
          <line x1="48" y1="68" x2="72" y2="68" stroke="#52525B" strokeWidth="1.5" />
          <line x1="48" y1="74" x2="72" y2="74" stroke="#52525B" strokeWidth="1.5" />
        </svg>
      );

    case "tea":
      return (
        <svg
          viewBox="0 0 120 120"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <rect width="120" height="120" fill="#F3ECE7" />
          <ellipse cx="60" cy="98" rx="30" ry="6" fill="#DDD2C8" />
          <rect x="28" y="38" width="30" height="56" rx="6" fill="#C83E1B" />
          <rect x="33" y="50" width="20" height="16" rx="3" fill="#FAF6F0" />
          <rect x="37" y="55" width="12" height="2.5" rx="1.25" fill="#C83E1B" />
          <rect x="39" y="60" width="8" height="2" rx="1" fill="#8C533E" />
          <rect x="62" y="44" width="30" height="50" rx="6" fill="#2A6B58" />
          <rect x="67" y="55" width="20" height="16" rx="3" fill="#FAF6F0" />
          <rect x="71" y="60" width="12" height="2.5" rx="1.25" fill="#2A6B58" />
          <rect x="73" y="65" width="8" height="2" rx="1" fill="#5D877A" />
        </svg>
      );
  }
}
