export type GuideBadge = "MACARFI" | "MICHELIN" | "FIFTY_BEST";

export type DressCodeSeed =
  | "CASUAL"
  | "SMART_CASUAL"
  | "FORMAL"
  | "ELEGANT"
  | "NO_REQUIREMENT";

export type GuideVenueSeed = {
  slug: string;
  name: string;
  address: string;
  city: string;
  timezone: string;
  cuisineTypes: string;
  averageTicketRange: number;
  description: string;
  coverImageUrl: string;
  awardBadges: GuideBadge[];
  michelinStars?: number;
  fiftyBestRank?: number;
  depositAmountCents: number;
  averageRating: number;
  reviewCount: number;
  establishmentTypes?: string[];
  idealFor?: string[];
  venueFeatures?: string[];
  preferenceTags?: string[];
  dressCode?: DressCodeSeed;
  signatureDishes?: string[];
  neighborhood?: string;
  hasDailyMenu?: boolean;
  dailyMenuDescription?: string;
  instagramUrl?: string;
  tripAdvisorUrl?: string;
  theForkUrl?: string;
  tiktokUrl?: string;
};

/** Locales europeos de Guía Macarfi, Michelin y The World's 50 Best */
export const EUROPE_GUIDE_VENUES: GuideVenueSeed[] = [
  // —— España · Macarfi Top of the Tops + 50 Best ——
  {
    slug: "disfrutar",
    name: "Disfrutar",
    address: "C/ de Villarroel, 163, Barcelona",
    city: "Barcelona",
    timezone: "Europe/Madrid",
    cuisineTypes: "Creativa",
    averageTicketRange: 4,
    description:
      "Top of the Tops Macarfi 2026. Cocina de vanguardia de los ex-elBulli, referente mundial de la gastronomía contemporánea.",
    coverImageUrl:
      "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=800",
    awardBadges: ["MACARFI", "MICHELIN", "FIFTY_BEST"],
    michelinStars: 3,
    depositAmountCents: 15000,
    averageRating: 4.9,
    reviewCount: 128,
  },
  {
    slug: "el-celler-de-can-roca",
    name: "El Celler de Can Roca",
    address: "C/ de Can Sunyer, 48, Girona",
    city: "Girona",
    timezone: "Europe/Madrid",
    cuisineTypes: "Creativa",
    averageTicketRange: 4,
    description:
      "Top of the Tops Macarfi. Los hermanos Roca: emoción, técnica y memoria en una de las mesas más influyentes del mundo.",
    coverImageUrl:
      "https://images.unsplash.com/photo-1559339352-11d035aa65de?w=800",
    awardBadges: ["MACARFI", "MICHELIN", "FIFTY_BEST"],
    michelinStars: 3,
    depositAmountCents: 15000,
    averageRating: 4.9,
    reviewCount: 156,
  },
  {
    slug: "diverxo",
    name: "DiverXO",
    address: "C/ de Padre Damián, 23, Madrid",
    city: "Madrid",
    timezone: "Europe/Madrid",
    cuisineTypes: "Fusión",
    averageTicketRange: 4,
    description:
      "Top of the Tops Macarfi y nº 4 del World's 50 Best 2025. La cocina sin límites de Dabiz Muñoz.",
    coverImageUrl:
      "https://images.unsplash.com/photo-1550966841-3bcb2a6c9b0e?w=800",
    awardBadges: ["MACARFI", "MICHELIN", "FIFTY_BEST"],
    michelinStars: 3,
    fiftyBestRank: 4,
    depositAmountCents: 12000,
    averageRating: 4.8,
    reviewCount: 94,
  },
  {
    slug: "asador-etxebarri",
    name: "Asador Etxebarri",
    address: "Plaza de los Fueros, 1, Atxondo",
    city: "Atxondo",
    timezone: "Europe/Madrid",
    cuisineTypes: "Asador",
    averageTicketRange: 4,
    description:
      "Top of the Tops Macarfi y nº 2 del World's 50 Best 2025 — el mejor restaurante de Europa. Fuego y producto en el corazón del País Vasco.",
    coverImageUrl:
      "https://images.unsplash.com/photo-1544025162-d76694265947?w=800",
    awardBadges: ["MACARFI", "MICHELIN", "FIFTY_BEST"],
    michelinStars: 3,
    fiftyBestRank: 2,
    depositAmountCents: 10000,
    averageRating: 4.9,
    reviewCount: 112,
  },
  {
    slug: "elkano",
    name: "Elkano",
    address: "Herrerieta Kalea, 2, Getaria",
    city: "Getaria",
    timezone: "Europe/Madrid",
    cuisineTypes: "Asador",
    averageTicketRange: 4,
    description:
      "Top of the Tops Macarfi y nº 24 del World's 50 Best. El templo del besugo a la parrilla de Pedro Arregui.",
    coverImageUrl:
      "https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=800",
    awardBadges: ["MACARFI", "MICHELIN", "FIFTY_BEST"],
    michelinStars: 3,
    fiftyBestRank: 24,
    depositAmountCents: 8000,
    averageRating: 4.8,
    reviewCount: 67,
  },
  {
    slug: "cocina-hermanos-torres",
    name: "Cocina Hermanos Torres",
    address: "C/ del Taquígraf Serra, 20, Barcelona",
    city: "Barcelona",
    timezone: "Europe/Madrid",
    cuisineTypes: "Creativa",
    averageTicketRange: 4,
    description:
      "Nº 1 de Cataluña en la Guía Macarfi 2026. Sergi y Jordi Torres en un espacio espectacular de cocina abierta.",
    coverImageUrl:
      "https://images.unsplash.com/photo-1600891964094-3f0a0b0e0b0e?w=800",
    awardBadges: ["MACARFI", "MICHELIN", "FIFTY_BEST"],
    michelinStars: 2,
    depositAmountCents: 10000,
    averageRating: 4.7,
    reviewCount: 45,
  },
  {
    slug: "desde-1911",
    name: "Desde 1911",
    address: "C/ de Jorge Juan, 25, Madrid",
    city: "Madrid",
    timezone: "Europe/Madrid",
    cuisineTypes: "Contemporánea",
    averageTicketRange: 4,
    description:
      "Mejor restaurante de la Comunidad de Madrid según Macarfi 2026. Alta cocina en el barrio de Salamanca.",
    coverImageUrl:
      "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=800",
    awardBadges: ["MACARFI", "MICHELIN"],
    michelinStars: 2,
    depositAmountCents: 8000,
    averageRating: 4.6,
    reviewCount: 38,
  },
  {
    slug: "azurmendi",
    name: "Azurmendi",
    address: "Barrio Leguina, s/n, Larrabetzu",
    city: "Larrabetzu",
    timezone: "Europe/Madrid",
    cuisineTypes: "Vanguardia",
    averageTicketRange: 4,
    description:
      "Líder del País Vasco en Macarfi. Eneko Atxa y un edificio bioclimático con experiencia gastronómica inmersiva.",
    coverImageUrl:
      "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=800",
    awardBadges: ["MACARFI", "MICHELIN"],
    michelinStars: 3,
    depositAmountCents: 12000,
    averageRating: 4.8,
    reviewCount: 52,
  },
  {
    slug: "bardal",
    name: "Bardal",
    address: "C/ José Aparicio, 1, Ronda",
    city: "Ronda",
    timezone: "Europe/Madrid",
    cuisineTypes: "Andaluza",
    averageTicketRange: 4,
    description:
      "Nº 1 de Andalucía en Macarfi 2026. Sergio Peñalosa reinterpreta el producto serrano con elegancia.",
    coverImageUrl:
      "https://images.unsplash.com/photo-1552566626-52f8b75c499a?w=800",
    awardBadges: ["MACARFI", "MICHELIN"],
    michelinStars: 2,
    depositAmountCents: 7000,
    averageRating: 4.7,
    reviewCount: 29,
  },
  {
    slug: "atrio",
    name: "Atrio",
    address: "Plaza de San Mateo, 1, Cáceres",
    city: "Cáceres",
    timezone: "Europe/Madrid",
    cuisineTypes: "Contemporánea",
    averageTicketRange: 4,
    description:
      "Mejor de Extremadura en Macarfi. Toño Pérez y José Polo frente a la Plaza de San Mateo.",
    coverImageUrl:
      "https://images.unsplash.com/photo-1559339352-11d035aa65de?w=800",
    awardBadges: ["MACARFI", "MICHELIN"],
    michelinStars: 2,
    depositAmountCents: 6000,
    averageRating: 4.6,
    reviewCount: 24,
  },
  {
    slug: "lera",
    name: "Lera",
    address: "C/ Real, 13, Castroverde de Campos",
    city: "Zamora",
    timezone: "Europe/Madrid",
    cuisineTypes: "Castellana",
    averageTicketRange: 4,
    description:
      "Nº 1 de Castilla y León en Macarfi. Tonio Fuentes y la cocina de interior en un pueblo de Zamora.",
    coverImageUrl:
      "https://images.unsplash.com/photo-1551218808-94e220e084d2?w=800",
    awardBadges: ["MACARFI", "MICHELIN"],
    michelinStars: 2,
    depositAmountCents: 5000,
    averageRating: 4.5,
    reviewCount: 18,
  },
  {
    slug: "ricard-camarena-restaurant",
    name: "Ricard Camarena Restaurant",
    address: "C/ del Dr. Sumsi, 4, Valencia",
    city: "Valencia",
    timezone: "Europe/Madrid",
    cuisineTypes: "Mediterránea",
    averageTicketRange: 4,
    description:
      "Líder de la Comunitat Valenciana en Macarfi. Producto local y técnica depurada en el barrio de Ruzafa.",
    coverImageUrl:
      "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=800",
    awardBadges: ["MACARFI", "MICHELIN"],
    michelinStars: 2,
    depositAmountCents: 7000,
    averageRating: 4.6,
    reviewCount: 31,
  },
  {
    slug: "enigma",
    name: "Enigma",
    address: "C/ de Sant Antoni Maria Claret, 214, Barcelona",
    city: "Barcelona",
    timezone: "Europe/Madrid",
    cuisineTypes: "Creativa",
    averageTicketRange: 4,
    description:
      "Nº 34 del World's 50 Best 2025. Albert Adrià y una experiencia multisensorial en el Poblenou.",
    coverImageUrl:
      "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=800",
    awardBadges: ["FIFTY_BEST", "MICHELIN"],
    michelinStars: 1,
    fiftyBestRank: 34,
    depositAmountCents: 9000,
    averageRating: 4.7,
    reviewCount: 41,
  },
  // —— Francia · Michelin + 50 Best ——
  {
    slug: "plenitude",
    name: "Plénitude",
    address: "8 Rue Scribe, Paris",
    city: "París",
    timezone: "Europe/Paris",
    cuisineTypes: "Francesa",
    averageTicketRange: 4,
    description:
      "Nº 14 del World's 50 Best 2025. Arnaud Donckele en el Cheval Blanc Paris — emoción y precisión.",
    coverImageUrl:
      "https://images.unsplash.com/photo-1559339352-11d035aa65de?w=800",
    awardBadges: ["MICHELIN", "FIFTY_BEST"],
    michelinStars: 3,
    fiftyBestRank: 14,
    depositAmountCents: 15000,
    averageRating: 4.8,
    reviewCount: 58,
  },
  {
    slug: "arpege",
    name: "Arpège",
    address: "84 Rue de Varenne, Paris",
    city: "París",
    timezone: "Europe/Paris",
    cuisineTypes: "Francesa",
    averageTicketRange: 4,
    description:
      "Nº 45 del World's 50 Best. Alain Passard y el culto a las verduras en tres estrellas Michelin.",
    coverImageUrl:
      "https://images.unsplash.com/photo-1550966841-3bcb2a6c9b0e?w=800",
    awardBadges: ["MICHELIN", "FIFTY_BEST"],
    michelinStars: 3,
    fiftyBestRank: 45,
    depositAmountCents: 12000,
    averageRating: 4.7,
    reviewCount: 72,
  },
  {
    slug: "table-bruno-verjus",
    name: "Table by Bruno Verjus",
    address: "38 Rue de Montreuil, Paris",
    city: "París",
    timezone: "Europe/Paris",
    cuisineTypes: "Francesa",
    averageTicketRange: 4,
    description:
      "Nº 8 del World's 50 Best 2025. Producto excepcional y cocina directa en la rue de Montreuil.",
    coverImageUrl:
      "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=800",
    awardBadges: ["MICHELIN", "FIFTY_BEST"],
    michelinStars: 2,
    fiftyBestRank: 8,
    depositAmountCents: 8000,
    averageRating: 4.8,
    reviewCount: 49,
  },
  {
    slug: "septime",
    name: "Septime",
    address: "80 Rue de Charonne, Paris",
    city: "París",
    timezone: "Europe/Paris",
    cuisineTypes: "Francesa",
    averageTicketRange: 3,
    description:
      "Nº 40 del World's 50 Best. Bertrand Grébaut y la bistronomía que cambió París.",
    coverImageUrl:
      "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=800",
    awardBadges: ["MICHELIN", "FIFTY_BEST"],
    michelinStars: 1,
    fiftyBestRank: 40,
    depositAmountCents: 4000,
    averageRating: 4.6,
    reviewCount: 86,
  },
  {
    slug: "les-morainieres",
    name: "Les Morainières",
    address: "Jongieux, Savoie",
    city: "Jongieux",
    timezone: "Europe/Paris",
    cuisineTypes: "Francesa",
    averageTicketRange: 4,
    description:
      "Nueva tres estrellas Michelin Francia 2026. Michaël Arnoult entre lagos y montañas del Jura.",
    coverImageUrl:
      "https://images.unsplash.com/photo-1551218808-94e220e084d2?w=800",
    awardBadges: ["MICHELIN"],
    michelinStars: 3,
    depositAmountCents: 8000,
    averageRating: 4.7,
    reviewCount: 15,
  },
  // —— Italia · Michelin + 50 Best ——
  {
    slug: "piazza-duomo",
    name: "Piazza Duomo",
    address: "Piazza Risorgimento, 4, Alba",
    city: "Alba",
    timezone: "Europe/Rome",
    cuisineTypes: "Italiana",
    averageTicketRange: 4,
    description:
      "Nº 32 del World's 50 Best y tres estrellas Michelin. Enrico Crippa y el alba del tartufo blanco.",
    coverImageUrl:
      "https://images.unsplash.com/photo-1559339352-11d035aa65de?w=800",
    awardBadges: ["MICHELIN", "FIFTY_BEST"],
    michelinStars: 3,
    fiftyBestRank: 32,
    depositAmountCents: 12000,
    averageRating: 4.8,
    reviewCount: 44,
  },
  {
    slug: "le-calandre",
    name: "Le Calandre",
    address: "Via Liguria, 2, Rubano",
    city: "Rubano",
    timezone: "Europe/Rome",
    cuisineTypes: "Italiana",
    averageTicketRange: 4,
    description:
      "Nº 31 del World's 50 Best. Los hermanos Alajmo, tres estrellas y tradición veneciana.",
    coverImageUrl:
      "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=800",
    awardBadges: ["MICHELIN", "FIFTY_BEST"],
    michelinStars: 3,
    fiftyBestRank: 31,
    depositAmountCents: 11000,
    averageRating: 4.7,
    reviewCount: 39,
  },
  {
    slug: "reale",
    name: "Reale",
    address: "Contrada Piana Santa Liberata, Castel di Sangro",
    city: "Castel di Sangro",
    timezone: "Europe/Rome",
    cuisineTypes: "Italiana",
    averageTicketRange: 4,
    description:
      "Nº 18 del World's 50 Best y tres estrellas Michelin. Niko Romito y la cocina abruzzesa depurada.",
    coverImageUrl:
      "https://images.unsplash.com/photo-1552566626-52f8b75c499a?w=800",
    awardBadges: ["MICHELIN", "FIFTY_BEST"],
    michelinStars: 3,
    fiftyBestRank: 18,
    depositAmountCents: 9000,
    averageRating: 4.7,
    reviewCount: 33,
  },
  {
    slug: "lido-84",
    name: "Lido 84",
    address: "Via del Pescatore, 3, Gardone Riviera",
    city: "Gardone Riviera",
    timezone: "Europe/Rome",
    cuisineTypes: "Italiana",
    averageTicketRange: 4,
    description:
      "Nº 16 del World's 50 Best. Riccardo Camanini frente al lago de Garda — pasta, pescado y vistas.",
    coverImageUrl:
      "https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=800",
    awardBadges: ["MICHELIN", "FIFTY_BEST"],
    michelinStars: 2,
    fiftyBestRank: 16,
    depositAmountCents: 7000,
    averageRating: 4.6,
    reviewCount: 27,
  },
  {
    slug: "osteria-francescana",
    name: "Osteria Francescana",
    address: "Via Stella, 22, Modena",
    city: "Modena",
    timezone: "Europe/Rome",
    cuisineTypes: "Italiana",
    averageTicketRange: 4,
    description:
      "Tres estrellas Michelin Italia 2026. Massimo Bottura y la cocina que narra historias.",
    coverImageUrl:
      "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=800",
    awardBadges: ["MICHELIN", "FIFTY_BEST"],
    michelinStars: 3,
    depositAmountCents: 12000,
    averageRating: 4.8,
    reviewCount: 91,
  },
  {
    slug: "uliassi",
    name: "Uliassi",
    address: "Banchina Nord, 15, Senigallia",
    city: "Senigallia",
    timezone: "Europe/Rome",
    cuisineTypes: "Italiana",
    averageTicketRange: 4,
    description:
      "Nº 43 del World's 50 Best y tres estrellas Michelin. Mauro Uliassi y el mar de las Marche.",
    coverImageUrl:
      "https://images.unsplash.com/photo-1544025162-d76694265947?w=800",
    awardBadges: ["MICHELIN", "FIFTY_BEST"],
    michelinStars: 3,
    fiftyBestRank: 43,
    depositAmountCents: 8000,
    averageRating: 4.7,
    reviewCount: 22,
  },
  // —— Resto de Europa · 50 Best + Michelin ——
  {
    slug: "alchemist",
    name: "Alchemist",
    address: "Refshalevej 173C, Copenhagen",
    city: "Copenhague",
    timezone: "Europe/Copenhagen",
    cuisineTypes: "Creativa",
    averageTicketRange: 4,
    description:
      "Nº 5 del World's 50 Best 2025. Rasmus Munk y una experiencia holística de 50+ impresiones.",
    coverImageUrl:
      "https://images.unsplash.com/photo-1550966841-3bcb2a6c9b0e?w=800",
    awardBadges: ["MICHELIN", "FIFTY_BEST"],
    michelinStars: 2,
    fiftyBestRank: 5,
    depositAmountCents: 14000,
    averageRating: 4.8,
    reviewCount: 36,
  },
  {
    slug: "frantzen",
    name: "Frantzén",
    address: "Klara Norra kyrkogata 26, Stockholm",
    city: "Estocolmo",
    timezone: "Europe/Stockholm",
    cuisineTypes: "Nórdica",
    averageTicketRange: 4,
    description:
      "Nº 38 del World's 50 Best y tres estrellas Michelin. Björn Frantzén en un edificio histórico de Estocolmo.",
    coverImageUrl:
      "https://images.unsplash.com/photo-1551218808-94e220e084d2?w=800",
    awardBadges: ["MICHELIN", "FIFTY_BEST"],
    michelinStars: 3,
    fiftyBestRank: 38,
    depositAmountCents: 13000,
    averageRating: 4.8,
    reviewCount: 28,
  },
  {
    slug: "steirereck",
    name: "Steirereck",
    address: "Am Heumarkt 2A, Vienna",
    city: "Viena",
    timezone: "Europe/Vienna",
    cuisineTypes: "Austriaca",
    averageTicketRange: 4,
    description:
      "Nº 33 del World's 50 Best. Heinz Reitbauer junto al Stadtpark — referente de la cocina austriaca moderna.",
    coverImageUrl:
      "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=800",
    awardBadges: ["MICHELIN", "FIFTY_BEST"],
    michelinStars: 2,
    fiftyBestRank: 33,
    depositAmountCents: 9000,
    averageRating: 4.7,
    reviewCount: 34,
  },
  {
    slug: "belcanto",
    name: "Belcanto",
    address: "Largo de São Carlos, 10, Lisbon",
    city: "Lisboa",
    timezone: "Europe/Lisbon",
    cuisineTypes: "Portuguesa",
    averageTicketRange: 4,
    description:
      "Nº 42 del World's 50 Best. José Avillez y la reinterpretación de la cocina lusa en el Chiado.",
    coverImageUrl:
      "https://images.unsplash.com/photo-1552566626-52f8b75c499a?w=800",
    awardBadges: ["MICHELIN", "FIFTY_BEST"],
    michelinStars: 2,
    fiftyBestRank: 42,
    depositAmountCents: 7000,
    averageRating: 4.6,
    reviewCount: 26,
  },
  {
    slug: "ikoyi",
    name: "Ikoyi",
    address: "1 St James's Market, London",
    city: "Londres",
    timezone: "Europe/London",
    cuisineTypes: "Fusión",
    averageTicketRange: 4,
    description:
      "Nº 15 del World's 50 Best 2025 (mayor ascenso). Jeremy Chan — sabores west africanos y británicos.",
    coverImageUrl:
      "https://images.unsplash.com/photo-1559339352-11d035aa65de?w=800",
    awardBadges: ["MICHELIN", "FIFTY_BEST"],
    michelinStars: 2,
    fiftyBestRank: 15,
    depositAmountCents: 8000,
    averageRating: 4.7,
    reviewCount: 42,
  },
  {
    slug: "core-clare-smyth",
    name: "CORE by Clare Smyth",
    address: "92 Kensington Park Rd, London",
    city: "Londres",
    timezone: "Europe/London",
    cuisineTypes: "Británica",
    averageTicketRange: 4,
    description:
      "Tres estrellas Michelin GB & Irlanda 2026. Clare Smyth y la elegancia británica en Notting Hill.",
    coverImageUrl:
      "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=800",
    awardBadges: ["MICHELIN"],
    michelinStars: 3,
    depositAmountCents: 10000,
    averageRating: 4.7,
    reviewCount: 37,
  },
  {
    slug: "restaurant-jan",
    name: "Restaurant Jan",
    address: "Occamstraße 6, Munich",
    city: "Múnich",
    timezone: "Europe/Berlin",
    cuisineTypes: "Alemana",
    averageTicketRange: 4,
    description:
      "Nº 50 del World's 50 Best 2025 (nueva entrada). Jan Hartwig y la cocina bávara refinada.",
    coverImageUrl:
      "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=800",
    awardBadges: ["MICHELIN", "FIFTY_BEST"],
    michelinStars: 2,
    fiftyBestRank: 50,
    depositAmountCents: 6000,
    averageRating: 4.5,
    reviewCount: 19,
  },
];
