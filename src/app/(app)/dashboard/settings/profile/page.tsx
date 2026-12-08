import { prisma } from "@/lib/prisma";
import { getSettingsContext } from "@/lib/settings-context";
import { profileGaps } from "@/domain/venue/profile";
import { ProfileForm } from "@/components/settings/profile-form";

export default async function ProfileSettingsPage() {
  const ctx = await getSettingsContext();
  if (!ctx) return null;
  const v = await prisma.venue.findUniqueOrThrow({ where: { id: ctx.venue.id } });
  return (
    <ProfileForm
      venueId={v.id}
      slug={v.slug}
      readOnly={!ctx.access.canEdit}
      gaps={profileGaps(v)}
      profile={{
        name: v.name,
        phone: v.phone ?? "",
        address: v.address ?? "",
        postalCode: v.postalCode ?? "",
        city: v.city ?? "",
        neighborhood: v.neighborhood ?? "",
        description: v.description ?? "",
        coverImageUrl: v.coverImageUrl ?? "",
        galleryUrls: v.galleryUrls,
        menuUrl: v.menuUrl ?? "",
        websiteUrl: v.websiteUrl ?? "",
        facebookUrl: v.facebookUrl ?? "",
        instagramUrl: v.instagramUrl ?? "",
        tiktokUrl: v.tiktokUrl ?? "",
        tripAdvisorUrl: v.tripAdvisorUrl ?? "",
        theForkUrl: v.theForkUrl ?? "",
        isListedOnMarketplace: v.isListedOnMarketplace,
        agentChatEnabled: v.agentChatEnabled,
        agentTableOptimizationEnabled: v.agentTableOptimizationEnabled,
        establishmentTypes: v.establishmentTypes,
        cuisineTypes: v.cuisineTypes,
        signatureDishes: v.signatureDishes.join(", "),
        averageTicketRange: v.averageTicketRange ?? "",
        hasDailyMenu: v.hasDailyMenu,
        dailyMenuDescription: v.dailyMenuDescription ?? "",
        idealFor: v.idealFor,
        venueFeatures: v.venueFeatures,
        awardBadges: v.awardBadges,
        michelinStars: v.michelinStars ? String(v.michelinStars) : "",
        fiftyBestRank: v.fiftyBestRank ? String(v.fiftyBestRank) : "",
        preferenceTags: v.preferenceTags,
        dressCode: v.dressCode ?? "",
      }}
    />
  );
}
