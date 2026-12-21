import { describeFilters, playbookPrompt, type PreferredAi } from "@via-mx/shared/ai/launch";
import { activeFilterCount, type MapFilters } from "@via-mx/shared/domain/filters";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { AiBrandLogos } from "@/components/icons/AiBrandLogos";
import { useTheme } from "@/providers/ThemeProvider";

export function EmptyFilterAsk({
  mapName,
  filters,
  preferredAi,
  onAskAi,
}: {
  mapName: string;
  filters: MapFilters;
  preferredAi: PreferredAi | null;
  onAskAi: (prompt: string, summary: string) => void;
}) {
  const theme = useTheme();
  if (activeFilterCount(filters) === 0) return null;
  const labels = describeFilters(filters);
  const phrase = labels.length ? labels.join(" + ") : "these filters";
  const prompt = playbookPrompt({
    slug: "fill-filtered-spots",
    mapName,
    filterLabels: labels,
    filters: filters.tags,
    priceLevel: filters.price,
  });

  return (
    <View style={[styles.card, { borderColor: theme.hairline, backgroundColor: theme.bg }]}>
      <Text style={{ color: theme.text, fontFamily: "Silkscreen_700Bold", fontSize: 18, lineHeight: 24 }}>
        No saved spots match {phrase} yet
      </Text>
      <Pressable
        onPress={() => onAskAi(prompt, `Fill ${phrase}`)}
        style={{ marginTop: 12, alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 8 }}
        accessibilityRole="button"
      >
        <AiBrandLogos size={14} color={theme.text} />
        <Text style={{ color: theme.accent, fontFamily: "PixelifySans_600SemiBold", borderBottomWidth: 2, borderBottomColor: theme.accent }}>
          Ask AI to find them
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 2, padding: 16, marginBottom: 12 },
});