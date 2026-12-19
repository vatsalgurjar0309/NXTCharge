import { apiRequest } from "./client";
import type { Review } from "../types";

export async function listSpaceReviews(
  spaceId: string,
  chargerId?: string,
): Promise<Review[]> {
  const qs = chargerId ? `?chargerId=${encodeURIComponent(chargerId)}` : "";
  return apiRequest<Review[]>(`/spaces/${encodeURIComponent(spaceId)}/reviews${qs}`);
}

export async function createReview(payload: {
  booking_id: string;
  charger_id: string;
  rating: number;
  comment: string;
  tags?: string[];
}): Promise<Review> {
  return apiRequest<Review>("/reviews", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function replyToReview(id: string, reply: string): Promise<Review> {
  return apiRequest<Review>(`/reviews/${encodeURIComponent(id)}/reply`, {
    method: "POST",
    body: JSON.stringify({ reply }),
  });
}
