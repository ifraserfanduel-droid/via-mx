import type { PlaceRecord } from "../domain/types";
import { FILTER_TAGS } from "./taxonomy";

const FOOD_TAGS = new Set(
  FILTER_TAGS.filter((tag) => ["Food & Drink", "Dietary", "Cuisine", "Meal Time"].includes(tag.group)).map((tag) => tag.id),
).add("restaurant");

export const servesFood = (place: Pick<PlaceRecord, "tags">) => place.tags.some((tag) => FOOD_TAGS.has(tag));
