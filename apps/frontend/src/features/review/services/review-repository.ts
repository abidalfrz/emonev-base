import type { ReviewAction, ReviewCommand, ReviewItem } from "../domain/types";

export interface ReviewRepository {
  list(): Promise<ReviewItem[]>;
  get(id: string): Promise<ReviewItem | null>;
  transition(id: string, action: ReviewAction, command: ReviewCommand): Promise<ReviewItem>;
  reset(): Promise<ReviewItem[]>;
}
