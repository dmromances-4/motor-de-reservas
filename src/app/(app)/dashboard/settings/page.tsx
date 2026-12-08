import { redirect } from "next/navigation";

type Props = { searchParams: Promise<{ tab?: string }> };

/** Compatibilidad con los enlaces antiguos (?tab=...). */
const LEGACY_TABS: Record<string, string> = {
  communications: "/dashboard/settings/communications",
  operation: "/dashboard/settings/availability",
  links: "/dashboard/settings/profile#enlaces",
  identity: "/dashboard/settings/profile",
  ambience: "/dashboard/settings/profile#ambiente",
  pricing: "/dashboard/settings/profile#precio",
  awards: "/dashboard/settings/profile#galardones",
  preferences: "/dashboard/settings/profile#preferencias",
  widget: "/dashboard/settings/widget",
};

export default async function SettingsIndexPage({ searchParams }: Props) {
  const { tab } = await searchParams;
  redirect((tab && LEGACY_TABS[tab]) || "/dashboard/settings/profile");
}
