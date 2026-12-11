import { Prisma } from "./generated/prisma/client.js";
import type { PrismaClient } from "./generated/prisma/client.js";
import { hashPassword } from "./password.js";

const users = [
  {
    id: "00000000-0000-4000-8000-000000000001",
    email: "admin@eventhub.com",
    password: "Admin123",
    role: "ADMIN" as const,
    createdAt: new Date("2026-09-01T10:00:00.000Z")
  },
  {
    id: "00000000-0000-4000-8000-000000000002",
    email: "user@eventhub.com",
    password: "User123",
    role: "USER" as const,
    createdAt: new Date("2026-09-02T10:00:00.000Z")
  },
  {
    id: "00000000-0000-4000-8000-000000000003",
    email: "maya@eventhub.com",
    password: "Maya123",
    role: "USER" as const,
    createdAt: new Date("2026-09-03T10:00:00.000Z")
  },
  {
    id: "00000000-0000-4000-8000-000000000004",
    email: "noah@eventhub.com",
    password: "Noah123",
    role: "USER" as const,
    createdAt: new Date("2026-09-04T10:00:00.000Z")
  }
];

const events = [
  {
    id: "10000000-0000-4000-8000-000000000001",
    code: "EH27-INDIE",
    name: "Northwest Indie Nights",
    venue: "Neptune Theatre, Seattle",
    category: "Concert",
    imageUrl: "https://images.unsplash.com/photo-1501386761578-eac5c94b800a?auto=format&fit=crop&w=1200&q=85",
    startsAt: "2027-01-23T20:00:00.000Z",
    ticketPrice: "48.00",
    capacity: 320
  },
  {
    id: "10000000-0000-4000-8000-000000000002",
    code: "EH27-JAZZ",
    name: "Blue Note Winter Sessions",
    venue: "Blue Note, New York",
    category: "Jazz",
    imageUrl: "https://images.unsplash.com/photo-1511192336575-5a79af67a629?auto=format&fit=crop&w=1200&q=85",
    startsAt: "2027-02-06T19:30:00.000Z",
    ticketPrice: "65.00",
    capacity: 140
  },
  {
    id: "10000000-0000-4000-8000-000000000003",
    code: "EH27-FOOD",
    name: "Austin Makers & Street Food Fair",
    venue: "Fair Market, Austin",
    category: "Food & Drink",
    imageUrl: "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=1200&q=85",
    startsAt: "2027-03-13T16:00:00.000Z",
    ticketPrice: "18.50",
    capacity: 500
  },
  {
    id: "10000000-0000-4000-8000-000000000004",
    code: "EH27-COMEDY",
    name: "Second City: New Voices",
    venue: "The Second City, Chicago",
    category: "Comedy",
    imageUrl: "https://images.unsplash.com/photo-1585699324551-f6c309eedeca?auto=format&fit=crop&w=1200&q=85",
    startsAt: "2027-02-19T20:00:00.000Z",
    ticketPrice: "42.00",
    capacity: 180
  },
  {
    id: "10000000-0000-4000-8000-000000000005",
    code: "EH27-MARATHON",
    name: "Golden Gate Spring Run",
    venue: "Golden Gate Park, San Francisco",
    category: "Sports",
    imageUrl: "https://images.unsplash.com/photo-1452626038306-9aae5e071dd3?auto=format&fit=crop&w=1200&q=85",
    startsAt: "2027-04-18T08:00:00.000Z",
    ticketPrice: "75.00",
    capacity: 1500
  },
  {
    id: "10000000-0000-4000-8000-000000000006",
    code: "EH27-TECH",
    name: "Build Better: Product & Engineering Summit",
    venue: "Hynes Convention Center, Boston",
    category: "Technology",
    imageUrl: "https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1200&q=85",
    startsAt: "2027-06-10T09:00:00.000Z",
    ticketPrice: "189.00",
    capacity: 300
  },
  {
    id: "10000000-0000-4000-8000-000000000007",
    code: "EH27-CLASSICAL",
    name: "Candlelight: The Four Seasons",
    venue: "Carnegie Hall, New York",
    category: "Classical",
    imageUrl: "https://images.unsplash.com/photo-1507838153414-b4b713384a76?auto=format&fit=crop&w=1200&q=85",
    startsAt: "2027-03-27T19:00:00.000Z",
    ticketPrice: "110.00",
    capacity: 220
  },
  {
    id: "10000000-0000-4000-8000-000000000008",
    code: "EH27-THEATRE",
    name: "The Glass Menagerie",
    venue: "Orpheum Theatre, San Francisco",
    category: "Theatre",
    imageUrl: "https://images.unsplash.com/photo-1507676184212-d03ab07a01bf?auto=format&fit=crop&w=1200&q=85",
    startsAt: "2027-04-09T19:30:00.000Z",
    ticketPrice: "85.00",
    capacity: 125
  },
  {
    id: "10000000-0000-4000-8000-000000000009",
    code: "EH27-SOLDOUT",
    name: "New York City FC vs. Portland Timbers",
    venue: "Yankee Stadium, New York",
    category: "Sports",
    imageUrl: "https://images.unsplash.com/photo-1522778119026-d647f0596c20?auto=format&fit=crop&w=1200&q=85",
    startsAt: "2027-01-30T18:00:00.000Z",
    ticketPrice: "95.00",
    capacity: 4
  },
  {
    id: "10000000-0000-4000-8000-000000000010",
    code: "EH27-FAMILY",
    name: "Harbor Lights Family Festival",
    venue: "Boston Common, Boston",
    category: "Family",
    imageUrl: "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=1200&q=85",
    startsAt: "2027-05-22T11:00:00.000Z",
    ticketPrice: "24.00",
    capacity: 600
  },
  {
    id: "10000000-0000-4000-8000-000000000011",
    code: "EH27-WINE",
    name: "Napa Valley Harvest Preview",
    venue: "Oxbow Public Market, Napa",
    category: "Food & Drink",
    imageUrl: "https://images.unsplash.com/photo-1510812431401-41d2bd2722f3?auto=format&fit=crop&w=1200&q=85",
    startsAt: "2027-06-19T17:00:00.000Z",
    ticketPrice: "120.00",
    capacity: 60
  },
  {
    id: "10000000-0000-4000-8000-000000000012",
    code: "EH27-DANCE",
    name: "Summer Sounds Dance Social",
    venue: "Brooklyn Mirage, New York",
    category: "Nightlife",
    imageUrl: "https://images.unsplash.com/photo-1506157786151-b8491531f063?auto=format&fit=crop&w=1200&q=85",
    startsAt: "2027-07-17T21:00:00.000Z",
    ticketPrice: "38.00",
    capacity: 450
  },
  {
    id: "10000000-0000-4000-8000-000000000013",
    code: "EH27-BOOKS",
    name: "Portland Independent Book Fair",
    venue: "Oregon Convention Center, Portland",
    category: "Arts & Culture",
    imageUrl: "https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=1200&q=85",
    startsAt: "2027-09-11T10:00:00.000Z",
    ticketPrice: "15.00",
    capacity: 900
  },
  {
    id: "10000000-0000-4000-8000-000000000014",
    code: "EH27-FILM",
    name: "Rooftop Classics: Moonlight",
    venue: "Rooftop Cinema Club, New York",
    category: "Film",
    imageUrl: "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=1200&q=85",
    startsAt: "2027-10-02T19:45:00.000Z",
    ticketPrice: "22.00",
    capacity: 95
  },
  {
    id: "10000000-0000-4000-8000-000000000015",
    code: "EH27-SOCCER",
    name: "LA Galaxy Season Opener",
    venue: "Dignity Health Sports Park, Carson",
    category: "Sports",
    imageUrl: "https://images.unsplash.com/photo-1508098682722-e99c43a406b2?auto=format&fit=crop&w=1200&q=85",
    startsAt: "2027-02-27T19:00:00.000Z",
    ticketPrice: "72.00",
    capacity: 27000
  },
  {
    id: "10000000-0000-4000-8000-000000000016",
    code: "EH26-ROCK",
    name: "Seattle Sound Sessions",
    venue: "Neptune Theatre, Seattle",
    category: "Concert",
    imageUrl: "https://images.unsplash.com/photo-1501386761578-eac5c94b800a?auto=format&fit=crop&w=1200&q=85",
    startsAt: "2026-09-18T20:00:00.000Z",
    ticketPrice: "39.00",
    capacity: 100
  },
  {
    id: "10000000-0000-4000-8000-000000000017",
    code: "EH26-COMEDY",
    name: "Late Show at The Bell House",
    venue: "The Bell House, Brooklyn",
    category: "Comedy",
    imageUrl: "https://images.unsplash.com/photo-1585699324551-f6c309eedeca?auto=format&fit=crop&w=1200&q=85",
    startsAt: "2026-04-25T20:30:00.000Z",
    ticketPrice: "29.00",
    capacity: 120
  },
  {
    id: "10000000-0000-4000-8000-000000000018",
    code: "EH26-TECH",
    name: "Bay Area Open Source Meetup",
    venue: "The Midway, San Francisco",
    category: "Technology",
    imageUrl: "https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1200&q=85",
    startsAt: "2026-08-08T10:00:00.000Z",
    ticketPrice: "0.00",
    capacity: 200
  }
] as const;

const bookings = [
  {
    id: "20000000-0000-4000-8000-000000000001",
    userEmail: "user@eventhub.com",
    eventCode: "EH27-INDIE",
    ticketCount: 2,
    unitPrice: "48.00",
    status: "CONFIRMED" as const,
    bookedAt: "2026-11-18T16:30:00.000Z"
  },
  {
    id: "20000000-0000-4000-8000-000000000002",
    userEmail: "maya@eventhub.com",
    eventCode: "EH27-INDIE",
    ticketCount: 3,
    unitPrice: "48.00",
    status: "CONFIRMED" as const,
    bookedAt: "2026-11-21T11:15:00.000Z"
  },
  {
    id: "20000000-0000-4000-8000-000000000003",
    userEmail: "user@eventhub.com",
    eventCode: "EH27-JAZZ",
    ticketCount: 2,
    unitPrice: "62.00",
    status: "CONFIRMED" as const,
    bookedAt: "2026-10-15T13:00:00.000Z"
  },
  {
    id: "20000000-0000-4000-8000-000000000004",
    userEmail: "noah@eventhub.com",
    eventCode: "EH27-JAZZ",
    ticketCount: 2,
    unitPrice: "65.00",
    status: "CANCELLED" as const,
    bookedAt: "2026-10-18T09:20:00.000Z"
  },
  {
    id: "20000000-0000-4000-8000-000000000005",
    userEmail: "maya@eventhub.com",
    eventCode: "EH27-FOOD",
    ticketCount: 4,
    unitPrice: "18.50",
    status: "CONFIRMED" as const,
    bookedAt: "2026-11-30T18:10:00.000Z"
  },
  {
    id: "20000000-0000-4000-8000-000000000006",
    userEmail: "user@eventhub.com",
    eventCode: "EH27-COMEDY",
    ticketCount: 2,
    unitPrice: "42.00",
    status: "CONFIRMED" as const,
    bookedAt: "2026-11-12T12:40:00.000Z"
  },
  {
    id: "20000000-0000-4000-8000-000000000007",
    userEmail: "noah@eventhub.com",
    eventCode: "EH27-CLASSICAL",
    ticketCount: 2,
    unitPrice: "110.00",
    status: "CONFIRMED" as const,
    bookedAt: "2026-12-01T14:00:00.000Z"
  },
  {
    id: "20000000-0000-4000-8000-000000000008",
    userEmail: "maya@eventhub.com",
    eventCode: "EH27-THEATRE",
    ticketCount: 2,
    unitPrice: "82.00",
    status: "CANCELLED" as const,
    bookedAt: "2026-10-22T17:30:00.000Z"
  },
  {
    id: "20000000-0000-4000-8000-000000000009",
    userEmail: "user@eventhub.com",
    eventCode: "EH27-SOLDOUT",
    ticketCount: 2,
    unitPrice: "95.00",
    status: "CONFIRMED" as const,
    bookedAt: "2026-11-03T08:30:00.000Z"
  },
  {
    id: "20000000-0000-4000-8000-000000000010",
    userEmail: "maya@eventhub.com",
    eventCode: "EH27-SOLDOUT",
    ticketCount: 2,
    unitPrice: "95.00",
    status: "CONFIRMED" as const,
    bookedAt: "2026-11-03T08:45:00.000Z"
  },
  {
    id: "20000000-0000-4000-8000-000000000011",
    userEmail: "noah@eventhub.com",
    eventCode: "EH27-WINE",
    ticketCount: 2,
    unitPrice: "120.00",
    status: "CONFIRMED" as const,
    bookedAt: "2026-12-02T16:10:00.000Z"
  },
  {
    id: "20000000-0000-4000-8000-000000000012",
    userEmail: "user@eventhub.com",
    eventCode: "EH27-DANCE",
    ticketCount: 2,
    unitPrice: "38.00",
    status: "CONFIRMED" as const,
    bookedAt: "2026-12-05T20:15:00.000Z"
  },
  {
    id: "20000000-0000-4000-8000-000000000013",
    userEmail: "maya@eventhub.com",
    eventCode: "EH27-FILM",
    ticketCount: 2,
    unitPrice: "22.00",
    status: "CONFIRMED" as const,
    bookedAt: "2026-12-07T10:05:00.000Z"
  },
  {
    id: "20000000-0000-4000-8000-000000000014",
    userEmail: "user@eventhub.com",
    eventCode: "EH26-ROCK",
    ticketCount: 2,
    unitPrice: "35.00",
    status: "CONFIRMED" as const,
    bookedAt: "2026-08-12T12:20:00.000Z"
  },
  {
    id: "20000000-0000-4000-8000-000000000015",
    userEmail: "noah@eventhub.com",
    eventCode: "EH26-ROCK",
    ticketCount: 2,
    unitPrice: "39.00",
    status: "CANCELLED" as const,
    bookedAt: "2026-08-15T15:40:00.000Z"
  },
  {
    id: "20000000-0000-4000-8000-000000000016",
    userEmail: "maya@eventhub.com",
    eventCode: "EH26-COMEDY",
    ticketCount: 2,
    unitPrice: "29.00",
    status: "CONFIRMED" as const,
    bookedAt: "2026-04-10T09:10:00.000Z"
  },
  {
    id: "20000000-0000-4000-8000-000000000017",
    userEmail: "user@eventhub.com",
    eventCode: "EH26-TECH",
    ticketCount: 2,
    unitPrice: "0.00",
    status: "CONFIRMED" as const,
    bookedAt: "2026-07-18T13:35:00.000Z"
  }
] as const;

export async function seedDemoData(prisma: PrismaClient): Promise<void> {
  const usersByEmail = new Map<string, { id: string }>();
  const eventsByCode = new Map<string, { id: string }>();
  const now = new Date();

  for (const user of users) {
    const passwordHash = await hashPassword(user.password);
    const savedUser = await prisma.user.upsert({
      where: { email: user.email },
      create: {
        id: user.id,
        email: user.email,
        passwordHash,
        role: user.role,
        createdAt: user.createdAt,
        updatedAt: now
      },
      update: {
        passwordHash,
        role: user.role,
        updatedAt: now
      },
      select: { id: true }
    });
    usersByEmail.set(user.email, savedUser);
  }

  for (const event of events) {
    const confirmedTickets = bookings
      .filter((booking) => booking.eventCode === event.code && booking.status === "CONFIRMED")
      .reduce((total, booking) => total + booking.ticketCount, 0);
    if (confirmedTickets > event.capacity) {
      throw new Error(`Seed bookings exceed the capacity for ${event.code}.`);
    }

    const startsAt = new Date(event.startsAt);
    const eventData = {
      code: event.code,
      name: event.name,
      venue: event.venue,
      category: event.category,
      imageUrl: event.imageUrl,
      startsAt,
      ticketPrice: event.ticketPrice,
      currencyCode: "USD",
      availableSeats: event.capacity - confirmedTickets,
      deletedAt: null,
      updatedAt: now
    };
    const savedEvent = await prisma.event.upsert({
      where: { code: event.code },
      create: {
        id: event.id,
        ...eventData,
        createdAt: new Date("2026-08-01T12:00:00.000Z")
      },
      update: eventData,
      select: { id: true }
    });
    eventsByCode.set(event.code, savedEvent);
  }

  for (const booking of bookings) {
    const user = usersByEmail.get(booking.userEmail);
    const event = eventsByCode.get(booking.eventCode);
    if (!user || !event) {
      throw new Error(`Missing seed relation for booking ${booking.id}.`);
    }

    const bookingData = {
      userId: user.id,
      eventId: event.id,
      ticketCount: booking.ticketCount,
      totalPrice: new Prisma.Decimal(booking.unitPrice)
        .mul(booking.ticketCount)
        .toFixed(2),
      currencyCode: "USD",
      bookedAt: new Date(booking.bookedAt),
      status: booking.status
    };
    await prisma.booking.upsert({
      where: { id: booking.id },
      create: {
        id: booking.id,
        ...bookingData
      },
      update: bookingData
    });
  }
}
