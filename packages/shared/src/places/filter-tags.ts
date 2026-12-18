export interface FilterTag {
  id: string;
  label: string;
  group: TagGroup;
}

export type TagGroup =
  | "Dietary"
  | "Food & Drink"
  | "Vibe & Occasion"
  | "Setting & Practical"
  | "Meal Time"
  | "Cuisine"
  | "Place Type";

export const TAG_GROUPS = [
  "Dietary",
  "Food & Drink",
  "Vibe & Occasion",
  "Setting & Practical",
  "Meal Time",
  "Cuisine",
  "Place Type",
] as const satisfies readonly TagGroup[];

export const FILTER_TAGS: FilterTag[] = [
  { id: "vegan", label: "Vegan", group: "Dietary" },
  { id: "vegetarian", label: "Vegetarian", group: "Dietary" },
  { id: "gluten-free", label: "Gluten-free", group: "Dietary" },
  { id: "halal", label: "Halal", group: "Dietary" },
  { id: "pescatarian", label: "Pescatarian", group: "Dietary" },
  { id: "dairy-free", label: "Dairy-free", group: "Dietary" },
  { id: "great-cocktails", label: "Great cocktails", group: "Food & Drink" },
  { id: "wine-bar", label: "Wine bar", group: "Food & Drink" },
  { id: "natural-wine", label: "Natural wine", group: "Food & Drink" },
  { id: "craft-beer", label: "Craft beer", group: "Food & Drink" },
  { id: "steak", label: "Steak", group: "Food & Drink" },
  { id: "seafood", label: "Seafood", group: "Food & Drink" },
  { id: "specialty-coffee", label: "Specialty coffee", group: "Food & Drink" },
  { id: "brunch", label: "Brunch", group: "Food & Drink" },
  { id: "tasting-menu", label: "Tasting menu", group: "Food & Drink" },
  { id: "small-plates", label: "Small plates", group: "Food & Drink" },
  { id: "late-night-food", label: "Late-night food", group: "Food & Drink" },
  { id: "bakery", label: "Bakery", group: "Food & Drink" },
  { id: "date-night", label: "Date night", group: "Vibe & Occasion" },
  { id: "lively", label: "Lively", group: "Vibe & Occasion" },
  { id: "quiet-intimate", label: "Quiet & intimate", group: "Vibe & Occasion" },
  { id: "hidden-gem", label: "Hidden gem", group: "Vibe & Occasion" },
  { id: "group-friendly", label: "Group-friendly", group: "Vibe & Occasion" },
  { id: "solo-friendly", label: "Solo-friendly", group: "Vibe & Occasion" },
  { id: "local-favourite", label: "Local favourite", group: "Vibe & Occasion" },
  { id: "iconic", label: "Iconic", group: "Vibe & Occasion" },
  { id: "outdoor-seating", label: "Outdoor seating", group: "Setting & Practical" },
  { id: "rooftop", label: "Rooftop", group: "Setting & Practical" },
  { id: "dog-friendly", label: "Dog-friendly", group: "Setting & Practical" },
  { id: "walk-in-friendly", label: "Walk-in friendly", group: "Setting & Practical" },
  { id: "booking-needed", label: "Booking needed", group: "Setting & Practical" },
  { id: "kid-friendly", label: "Kid-friendly", group: "Setting & Practical" },
  { id: "good-for-work", label: "Good for work", group: "Setting & Practical" },
  { id: "breakfast", label: "Breakfast", group: "Meal Time" },
  { id: "lunch", label: "Lunch", group: "Meal Time" },
  { id: "dinner", label: "Dinner", group: "Meal Time" },
  { id: "drinks", label: "Drinks", group: "Meal Time" },
  { id: "late-night", label: "Late night", group: "Meal Time" },
  { id: "mexican", label: "Mexican", group: "Cuisine" },
  { id: "italian", label: "Italian", group: "Cuisine" },
  { id: "japanese", label: "Japanese", group: "Cuisine" },
  { id: "indian", label: "Indian", group: "Cuisine" },
  { id: "thai", label: "Thai", group: "Cuisine" },
  { id: "spanish", label: "Spanish", group: "Cuisine" },
  { id: "french", label: "French", group: "Cuisine" },
  { id: "greek", label: "Greek", group: "Cuisine" },
  { id: "korean", label: "Korean", group: "Cuisine" },
  { id: "chinese", label: "Chinese", group: "Cuisine" },
  { id: "vietnamese", label: "Vietnamese", group: "Cuisine" },
  { id: "middle-eastern", label: "Middle Eastern", group: "Cuisine" },
  { id: "turkish", label: "Turkish", group: "Cuisine" },
  { id: "scottish", label: "Scottish", group: "Cuisine" },
  { id: "british", label: "British", group: "Cuisine" },
  { id: "american", label: "American", group: "Cuisine" },
  { id: "peruvian", label: "Peruvian", group: "Cuisine" },
  { id: "portuguese", label: "Portuguese", group: "Cuisine" },
  { id: "restaurant", label: "Restaurant", group: "Place Type" },
  { id: "bar", label: "Bar", group: "Place Type" },
  { id: "cafe", label: "Cafe", group: "Place Type" },
  { id: "pub", label: "Pub", group: "Place Type" },
];

export const QUICK_FILTER_TAGS = [
  { id: "great-cocktails", label: "Cocktails" },
  { id: "wine-bar", label: "Wine Bar" },
  { id: "vegan", label: "Vegan" },
  { id: "steak", label: "Steak" },
  { id: "outdoor-seating", label: "Outdoor" },
] as const;