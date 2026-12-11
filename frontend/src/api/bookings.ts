export type BookingSummary = {
  id: string;
  ticketCount: number;
  totalPrice: string;
  currencyCode: string;
  bookedAt: string;
  status: "CONFIRMED" | "CANCELLED";
  event: {
    id: string;
    code: string;
    name: string;
    venue: string;
    category: string;
    startsAt: string;
    ticketPrice: string;
    currencyCode: string;
    availableSeats: number;
  };
};
