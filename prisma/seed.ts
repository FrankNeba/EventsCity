import {
  PrismaClient,
  EventStatus,
  EventFormat,
  EventVisibility,
  PlanInterval,
  RsvpStatus,
  OrganizationRole,
  CampaignType,
  CampaignStatus,
  FieldType,
} from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding EventFlyer PostgreSQL database...");

  const passwordHash = await bcrypt.hash("EventFlyer2026!", 12);

  const demoUser = await prisma.user.upsert({
    where: { email: "demo@eventflyer.io" },
    update: {},
    create: {
      name: "Alex Rivera",
      email: "demo@eventflyer.io",
      passwordHash,
      organization: "Cobalt Creative Studio",
      bio: "Curating high-energy tech summits, design jams, and community experiences.",
      role: "ADMIN",
    },
  });

  const sarahUser = await prisma.user.upsert({
    where: { email: "sarah@cobaltlabs.co" },
    update: {},
    create: {
      name: "Sarah Chen",
      email: "sarah@cobaltlabs.co",
      passwordHash,
      organization: "Aurora Live",
      bio: "Producer of electronic music nights and immersive visual art showcases.",
      role: "USER",
    },
  });

  const cobaltOrg = await prisma.organization.upsert({
    where: { slug: "cobalt-creative" },
    update: { subdomainActive: true },
    create: {
      name: "Cobalt Creative Studio",
      slug: "cobalt-creative",
      description: "Production studio for technology conferences, design sprints, and founder mixers.",
      brandColor: "#0284C7",
      websiteUrl: "https://eventflyer.online",
      subdomainActive: true,
    },
  });

  await prisma.organizationMember.upsert({
    where: {
      organizationId_userId: {
        organizationId: cobaltOrg.id,
        userId: demoUser.id,
      },
    },
    update: { role: OrganizationRole.OWNER },
    create: {
      organizationId: cobaltOrg.id,
      userId: demoUser.id,
      role: OrganizationRole.OWNER,
    },
  });

  await prisma.organizationMember.upsert({
    where: {
      organizationId_userId: {
        organizationId: cobaltOrg.id,
        userId: sarahUser.id,
      },
    },
    update: { role: OrganizationRole.PROMOTER },
    create: {
      organizationId: cobaltOrg.id,
      userId: sarahUser.id,
      role: OrganizationRole.PROMOTER,
    },
  });

  // Deactivate legacy per-event tiers replaced by Unlimited Free + Event Pro + Org Pro
  await prisma.pricingPlan.updateMany({
    where: { code: { in: ["STARTER_1K", "GROWTH_2K"] } },
    data: { isActive: false },
  });

  const plans = [
    {
      code: "FREE_LAUNCH",
      name: "Free Forever",
      description:
        "As generous as Google Forms — unlimited events, unlimited registrations, custom fields, speakers, flyer studio, QR tickets & paid ticketing at 0 XAF upfront.",
      amount: 0,
      currency: "XAF",
      interval: PlanInterval.ONE_TIME,
      features: [
        "Unlimited Events & Unlimited Free Registrations",
        "Custom Registration Form Fields, Speakers & Programme",
        "Clean Ready-Made Flyer Upload & Rich Link Previews",
        "1-Tap Simple Registration, QR Pass & PDF Receipt",
        "Door QR Check-In & Secure Online Event Check-In",
        "Export Registered Attendees (CSV) & I Will Be There Campaign",
        "Paid Multi-Tier Ticketing Unlocked (0 XAF Upfront — Buyer Pays 8% Fee)",
      ],
    },
    {
      code: "EVENT_PRO",
      name: "Event Pro Pass",
      description:
        "One-time upgrade per event for custom attendance certificates, multi-staff check-in, white-label branding, and ambassador tracking.",
      amount: 3000,
      currency: "XAF",
      interval: PlanInterval.ONE_TIME,
      features: [
        "Everything in Free Forever",
        "Custom Certificate Design Upload + Auto-Issued Verified PDF Certificates",
        "Team Invites (Event Admins & Multiple Door Check-In Staff)",
        "Checked-In Attendees CSV Export & Real-Time Analytics + Audit Logs",
        "Ambassador Referral Links & Conversion Tracking",
        "White-Label Event Page & Custom Brand Hex Colors",
      ],
    },
    {
      code: "PRO_PROMOTE",
      name: "City Spotlight Boost",
      description:
        "Fill your room faster with 7-day priority discovery placement, Featured badge, and all Event Pro tools included.",
      amount: 5000,
      currency: "XAF",
      interval: PlanInterval.ONE_TIME,
      features: [
        "Everything in Event Pro Pass",
        "7-Day Category & City Discovery Spotlight",
        "Featured Badge on Discovery Feeds",
        "Priority Placement Above Standard Listings",
      ],
    },
    {
      code: "ORG_PRO_MONTHLY",
      name: "Organization Pro",
      description:
        "For churches, hubs, schools & event brands running regular events — unlocks Event Pro on ALL org events, custom subdomain & lower ticket fees.",
      amount: 10000,
      currency: "XAF",
      interval: PlanInterval.MONTHLY,
      features: [
        "Event Pro Unlocked on EVERY Organization Event",
        "Branded Organization Subdomain (<org>.eventscity.online)",
        "Discounted Paid Ticket Fee (6.5% instead of 8%)",
        "Multiple Organization Admins & Team Roles",
        "Custom Certificates Across All Organization Events",
        "Priority MoMo Payout Processing",
      ],
    },
    {
      code: "FEATURED_BOOST",
      name: "Hero Spotlight Boost",
      description:
        "Maximum visibility across the homepage hero, city discovery feeds, and flagship promotion for 30 days.",
      amount: 15000,
      currency: "XAF",
      interval: PlanInterval.ONE_TIME,
      features: [
        "Everything in City Spotlight Boost",
        "Homepage Hero Feature Slot",
        "30-Day Featured Discovery Placement",
        "Dedicated Organizer Support",
      ],
    },
  ];

  for (const plan of plans) {
    await prisma.pricingPlan.upsert({
      where: { code: plan.code },
      update: {
        name: plan.name,
        description: plan.description,
        amount: plan.amount,
        currency: plan.currency,
        interval: plan.interval,
        features: plan.features,
        isActive: true,
      },
      create: { ...plan, isActive: true },
    });
  }

  const now = new Date();
  const daysFromNow = (days: number, hour = 18) => {
    const d = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
    d.setHours(hour, 0, 0, 0);
    return d;
  };

  const sampleEvents = [
    {
      slug: "cyan-wave-tech-summit-2026",
      title: "Cyan Wave Tech & AI Summit",
      tagline: "Next-gen builders, live demos, and cloud architecture deep dives",
      description:
        "Join 600+ engineers, founders, and product designers for a full-day exploration of applied AI, edge computing, and real-time web systems. Includes lightning talks, hands-on workshops, and rooftop networking.",
      category: "Tech & AI",
      format: EventFormat.HYBRID,
      visibility: EventVisibility.PUBLIC,
      theme: "ocean-pulse",
      layout: "poster",
      flyerBadge: "FEATURED",
      accentColor: "#0EA5E9",
      startDate: daysFromNow(6, 9),
      endDate: daysFromNow(6, 18),
      timezone: "Africa/Douala",
      isOnline: false,
      venueName: "Krystal Palace Convention Hall",
      address: "14 Boulevard de la Liberte",
      city: "Douala",
      country: "Cameroon",
      onlineUrl: "https://live.eventflyer.online/cyan-wave",
      isFree: true,
      ticketPrice: 0,
      currency: "XAF",
      capacity: 600,
      registrationOpen: true,
      approvalRequired: false,
      waitlistEnabled: true,
      organizerName: "Cobalt Creative Studio",
      organizerEmail: "demo@eventflyer.io",
      tags: ["AI", "Next.js", "Founders", "Networking"],
      status: EventStatus.PUBLISHED,
      isFeatured: true,
      viewsCount: 1240,
      sharesCount: 89,
      authorId: demoUser.id,
      organizationId: cobaltOrg.id,
    },
    {
      slug: "aurora-electric-nights-live",
      title: "Aurora Electric Nights",
      tagline: "Immersive synthwave, afro-house & projection-mapped visuals",
      description:
        "Experience an unforgettable open-air audiovisual showcase featuring top DJs, live laser choreography, and interactive light installations.",
      category: "Music & Concerts",
      format: EventFormat.PHYSICAL,
      visibility: EventVisibility.PUBLIC,
      theme: "sky-neon",
      layout: "bold",
      flyerBadge: "LIVE DJ",
      accentColor: "#4F46E5",
      startDate: daysFromNow(3, 21),
      endDate: daysFromNow(4, 3),
      timezone: "Africa/Douala",
      isOnline: false,
      venueName: "Marina Waterfront Pavilion",
      address: "88 Quay Road, Bonanjo",
      city: "Douala",
      country: "Cameroon",
      isFree: true,
      ticketPrice: 0,
      currency: "XAF",
      capacity: 450,
      registrationOpen: true,
      approvalRequired: false,
      waitlistEnabled: true,
      organizerName: "Aurora Live",
      organizerEmail: "sarah@cobaltlabs.co",
      tags: ["Music", "Electronic", "Visuals", "Nightlife"],
      status: EventStatus.PUBLISHED,
      isFeatured: true,
      viewsCount: 980,
      sharesCount: 112,
      authorId: sarahUser.id,
    },
    {
      slug: "arctic-prism-design-sprint",
      title: "Arctic Prism UI/UX Design Sprint",
      tagline: "Ship a complete design system in 4 hours with Figma & Tailwind",
      description:
        "A practical, fast-paced design workshop for product designers and frontend engineers. Learn modern bright solid color theory, responsive grid systems, and micro-interaction craft.",
      category: "Art & Design",
      format: EventFormat.VIRTUAL,
      visibility: EventVisibility.PUBLIC,
      theme: "arctic-prism",
      layout: "minimal",
      flyerBadge: "WORKSHOP",
      accentColor: "#0284C7",
      startDate: daysFromNow(9, 14),
      endDate: daysFromNow(9, 18),
      timezone: "UTC",
      isOnline: true,
      onlineUrl: "https://meet.eventflyer.online/arctic-prism",
      city: "Online",
      country: "Global",
      isFree: true,
      ticketPrice: 0,
      currency: "XAF",
      capacity: 250,
      registrationOpen: true,
      approvalRequired: false,
      waitlistEnabled: true,
      organizerName: "Cobalt Creative Studio",
      organizerEmail: "demo@eventflyer.io",
      tags: ["UI/UX", "Design Systems", "Tailwind", "Remote"],
      status: EventStatus.PUBLISHED,
      isFeatured: true,
      viewsCount: 645,
      sharesCount: 54,
      authorId: demoUser.id,
      organizationId: cobaltOrg.id,
    },
    {
      slug: "cobalt-founders-mixer-yaounde",
      title: "Cobalt Founders & Investors Mixer",
      tagline: "Pitch, connect, and collaborate with regional startup leaders",
      description:
        "An invite-friendly evening gathering for startup founders, angel investors, and ecosystem builders. Features 5-minute rapid demos followed by curated roundtables.",
      category: "Business & Networking",
      format: EventFormat.PHYSICAL,
      visibility: EventVisibility.PUBLIC,
      theme: "cobalt-pop",
      layout: "split",
      flyerBadge: "FREE ENTRY",
      accentColor: "#2563EB",
      startDate: daysFromNow(12, 18),
      endDate: daysFromNow(12, 22),
      timezone: "Africa/Douala",
      isOnline: false,
      venueName: "Hilton Sky Lounge",
      address: "Boulevard du 20 Mai",
      city: "Yaounde",
      country: "Cameroon",
      isFree: true,
      ticketPrice: 0,
      currency: "XAF",
      capacity: 180,
      registrationOpen: true,
      approvalRequired: true,
      waitlistEnabled: true,
      organizerName: "Cobalt Creative Studio",
      organizerEmail: "demo@eventflyer.io",
      tags: ["Startups", "Venture", "Pitch", "Founders"],
      status: EventStatus.PUBLISHED,
      isFeatured: false,
      viewsCount: 412,
      sharesCount: 37,
      authorId: demoUser.id,
      organizationId: cobaltOrg.id,
    },
    {
      slug: "mint-breeze-5k-sunrise-run",
      title: "Mint Breeze 5K Sunrise Run",
      tagline: "Community morning run, hydration bar & live acoustic cooldown",
      description:
        "Lace up for an energizing 5K coastal route suitable for all paces. Every runner gets a digital finisher badge, fresh smoothies, and post-run mobility stretching.",
      category: "Sports & Fitness",
      format: EventFormat.PHYSICAL,
      visibility: EventVisibility.PUBLIC,
      theme: "aurora-mint",
      layout: "poster",
      flyerBadge: "COMMUNITY",
      accentColor: "#10B981",
      startDate: daysFromNow(5, 6),
      endDate: daysFromNow(5, 10),
      timezone: "Africa/Douala",
      isOnline: false,
      venueName: "Atlantic Corniche Promenade",
      address: "Corniche Mile 2",
      city: "Limbe",
      country: "Cameroon",
      isFree: true,
      ticketPrice: 0,
      currency: "XAF",
      capacity: 300,
      registrationOpen: true,
      approvalRequired: false,
      waitlistEnabled: true,
      organizerName: "Aurora Live",
      organizerEmail: "sarah@cobaltlabs.co",
      tags: ["Fitness", "5K Run", "Wellness", "Outdoor"],
      status: EventStatus.PUBLISHED,
      isFeatured: false,
      viewsCount: 530,
      sharesCount: 68,
      authorId: sarahUser.id,
    },
    {
      slug: "electric-cyan-street-food-fest",
      title: "Electric Cyan Street Food & Makers Fest",
      tagline: "35+ artisan kitchens, craft drinks & indie maker pop-ups",
      description:
        "A vibrant weekend market celebrating bold culinary flavors, local ceramicists, vinyl DJs, and family-friendly creative booths.",
      category: "Food & Culture",
      format: EventFormat.PHYSICAL,
      visibility: EventVisibility.PUBLIC,
      theme: "electric-cyan",
      layout: "bold",
      flyerBadge: "WEEKEND",
      accentColor: "#06B6D4",
      startDate: daysFromNow(15, 11),
      endDate: daysFromNow(15, 22),
      timezone: "Africa/Douala",
      isOnline: false,
      venueName: "Akwa Heritage Courtyard",
      address: "Rue Castelnau",
      city: "Douala",
      country: "Cameroon",
      isFree: true,
      ticketPrice: 0,
      currency: "XAF",
      capacity: 800,
      registrationOpen: true,
      approvalRequired: false,
      waitlistEnabled: true,
      organizerName: "Aurora Live",
      organizerEmail: "sarah@cobaltlabs.co",
      tags: ["Food", "Market", "Culture", "Family"],
      status: EventStatus.PUBLISHED,
      isFeatured: false,
      viewsCount: 785,
      sharesCount: 95,
      authorId: sarahUser.id,
    },
  ];

  const createdEvents: Record<string, string> = {};

  for (const ev of sampleEvents) {
    const created = await prisma.eventFlyer.upsert({
      where: { slug: ev.slug },
      update: {
        format: ev.format,
        visibility: ev.visibility,
        organizationId: ev.organizationId ?? null,
      },
      create: ev,
    });
    createdEvents[ev.slug] = created.id;

    await prisma.rsvp.upsert({
      where: {
        eventId_guestEmail: {
          eventId: created.id,
          guestEmail: "guest@eventflyer.io",
        },
      },
      update: {},
      create: {
        eventId: created.id,
        guestName: "Jordan Taylor",
        guestEmail: "guest@eventflyer.io",
        ticketCount: 2,
        status: RsvpStatus.CONFIRMED,
        referenceCode: `EF-${created.id.slice(-6).toUpperCase()}-1001`,
        ticketToken: `TKT-${created.id.slice(-8).toUpperCase()}-JORDAN`,
      },
    });
  }

  // Seed rich content for the flagship Cyan Wave Tech & AI Summit
  const cyanId = createdEvents["cyan-wave-tech-summit-2026"];
  if (cyanId) {
    const existingSpeakers = await prisma.speaker.count({ where: { eventId: cyanId } });
    if (existingSpeakers === 0) {
      await prisma.speaker.createMany({
        data: [
          {
            eventId: cyanId,
            name: "Dr. Mireille Nguema",
            role: "VP of Distributed Systems",
            organization: "CloudScale Africa",
            bio: "Architecting low-latency edge networks and resilient multi-region PostgreSQL platforms.",
            sortOrder: 1,
          },
          {
            eventId: cyanId,
            name: "Samuel Fotso",
            role: "Principal Product Designer",
            organization: "Cobalt Creative Studio",
            bio: "Leading design systems and accessible web interfaces across mobile-first markets.",
            sortOrder: 2,
          },
          {
            eventId: cyanId,
            name: "Amina Diallo",
            role: "Staff AI Engineer",
            organization: "NexaLabs",
            bio: "Building practical inference pipelines and developer tooling for production teams.",
            sortOrder: 3,
          },
        ],
      });
    }

    const existingSessions = await prisma.session.count({ where: { eventId: cyanId } });
    if (existingSessions === 0) {
      await prisma.session.createMany({
        data: [
          {
            eventId: cyanId,
            title: "Registration, Badges & Morning Coffee",
            description: "QR check-in at Main Atrium and networking breakfast.",
            startTime: "09:00",
            endTime: "10:00",
            room: "Main Atrium",
            sortOrder: 1,
          },
          {
            eventId: cyanId,
            title: "Opening Keynote: Building Resilient Cloud Systems",
            description: "Architecture lessons from scaling real-time platforms.",
            startTime: "10:15",
            endTime: "11:15",
            room: "Grand Hall A",
            speakerName: "Dr. Mireille Nguema",
            sortOrder: 2,
          },
          {
            eventId: cyanId,
            title: "Design Systems Without Compromise",
            description: "High-contrast, responsive UI engineering with Tailwind and TypeScript.",
            startTime: "11:30",
            endTime: "12:30",
            room: "Studio B",
            speakerName: "Samuel Fotso",
            sortOrder: 3,
          },
          {
            eventId: cyanId,
            title: "Applied AI Pipelines in Production",
            description: "Evaluation, latency budgets, and safe deployment patterns.",
            startTime: "14:00",
            endTime: "15:15",
            room: "Grand Hall A",
            speakerName: "Amina Diallo",
            sortOrder: 4,
          },
        ],
      });
    }

    const existingSponsors = await prisma.sponsor.count({ where: { eventId: cyanId } });
    if (existingSponsors === 0) {
      await prisma.sponsor.createMany({
        data: [
          {
            eventId: cyanId,
            name: "Cobalt Cloud",
            tier: "Platinum",
            websiteUrl: "https://example.com/cobalt",
            sortOrder: 1,
          },
          {
            eventId: cyanId,
            name: "PayUnit Gateway",
            tier: "Gold",
            websiteUrl: "https://payunit.net",
            sortOrder: 2,
          },
          {
            eventId: cyanId,
            name: "Douala Tech Hub",
            tier: "Community",
            websiteUrl: "https://example.com/hub",
            sortOrder: 3,
          },
        ],
      });
    }

    const existingFields = await prisma.registrationField.count({ where: { eventId: cyanId } });
    if (existingFields === 0) {
      await prisma.registrationField.createMany({
        data: [
          {
            eventId: cyanId,
            label: "Role or Profession",
            fieldKey: "role",
            type: FieldType.DROPDOWN,
            required: true,
            options: ["Software Engineer", "Product Designer", "Founder", "Student", "Other"],
            sortOrder: 1,
          },
          {
            eventId: cyanId,
            label: "Attendance Mode",
            fieldKey: "attendance_mode",
            type: FieldType.DROPDOWN,
            required: true,
            options: ["In-Person (Douala)", "Virtual Livestream"],
            sortOrder: 2,
          },
        ],
      });
    }

    await prisma.campaign.upsert({
      where: { slug: "cyan-wave-i-will-be-there" },
      update: {},
      create: {
        eventId: cyanId,
        slug: "cyan-wave-i-will-be-there",
        title: "Cyan Wave — I Will Be There",
        type: CampaignType.I_WILL_BE_THERE,
        status: CampaignStatus.ACTIVE,
        headline: "I WILL BE THERE",
        subheadline: "Create your personalized attendee badge in seconds",
        accentColor: "#0EA5E9",
        theme: "ocean-pulse",
        viewsCount: 342,
        generationsCount: 128,
        downloadsCount: 114,
      },
    });

    await prisma.ambassador.upsert({
      where: { referralCode: "ALEX2026" },
      update: {},
      create: {
        eventId: cyanId,
        name: "Alex Rivera",
        email: "demo@eventflyer.io",
        referralCode: "ALEX2026",
        clicksCount: 74,
        registrationsCount: 19,
      },
    });
  }

  const auroraId = createdEvents["aurora-electric-nights-live"];
  if (auroraId) {
    await prisma.campaign.upsert({
      where: { slug: "aurora-i-will-be-there" },
      update: {},
      create: {
        eventId: auroraId,
        slug: "aurora-i-will-be-there",
        title: "Aurora Nights — I Will Be There",
        type: CampaignType.I_WILL_BE_THERE,
        status: CampaignStatus.ACTIVE,
        headline: "I WILL BE THERE",
        subheadline: "Add your photo and share your night pass",
        accentColor: "#4F46E5",
        theme: "sky-neon",
        viewsCount: 215,
        generationsCount: 84,
        downloadsCount: 76,
      },
    });
  }

  const mintId = createdEvents["mint-breeze-5k-sunrise-run"];
  if (mintId) {
    await prisma.campaign.upsert({
      where: { slug: "mint-breeze-i-will-be-there" },
      update: {},
      create: {
        eventId: mintId,
        slug: "mint-breeze-i-will-be-there",
        title: "Mint Breeze 5K — I Will Be There",
        type: CampaignType.I_WILL_BE_THERE,
        status: CampaignStatus.ACTIVE,
        headline: "I AM RUNNING 5K",
        subheadline: "Generate your runner card locally in your browser",
        accentColor: "#10B981",
        theme: "aurora-mint",
        viewsCount: 160,
        generationsCount: 61,
        downloadsCount: 58,
      },
    });
  }

  console.log("Seed completed successfully!");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
