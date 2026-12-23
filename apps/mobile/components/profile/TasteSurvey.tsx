import type { UserProfile } from "@via-mx/shared/domain/types";
import type { IconMode } from "@via-mx/shared/icons/mode";
import {
  BUDGETS,
  COMPANIONS,
  DIETARY,
  FOOD_AND_DRINK_VIBES,
  INTERESTS,
  PACES,
  PRIVATE_FIELDS,
  emptyTaste,
  splitVibes,
  toggleChip,
} from "@via-mx/shared/profile/model";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { AppModal } from "@/components/ui/AppModal";
import { ModalScreen } from "@/components/ui/ModalScreen";

import { ChoiceChips } from "@/components/profile/ChoiceChips";
import { DeleteAccountButton } from "@/components/profile/DeleteAccountButton";
import { LegalLinks } from "@/components/LegalLinks";
import { saveIconMode, saveTasteProfile } from "@/lib/profile/profile-store";
import { IconTile } from "@/components/icons/ViaIcon";
import { IconModeProvider } from "@/components/icons/paint";
import { CloseHitTarget } from "@/components/ui/CloseHitTarget";
import { appVersionLabel } from "@/lib/app-version";
import { useAuth } from "@/providers/AuthProvider";
import { useTheme, useUiTheme } from "@/providers/ThemeProvider";
import { PALETTES } from "@via-mx/shared/theme";
import { UI_THEME_CHOICES, UI_THEME_LABELS } from "@via-mx/shared/theme/mode";

const STEPS = 4;

export function TasteSurvey({
  visible,
  userId,
  initialCity,
  profile,
  mode = "onboarding",
  onClose,
  onSaved,
  onSignOut,
}: {
  visible: boolean;
  userId: string;
  initialCity: string;
  profile: UserProfile;
  mode?: "onboarding" | "edit";
  onClose: () => void;
  onSaved: (profile: UserProfile) => void;
  onSignOut?: () => void;
}) {
  const { user } = useAuth();
  const theme = useTheme();
  const taste = profile.tasteProfile ?? emptyTaste();
  const editing = mode === "edit";
  const [step, setStep] = useState(1);
  const [city, setCity] = useState(profile.homeCity || initialCity);
  const [dietary, setDietary] = useState(taste.dietary);
  const [vibes, setVibes] = useState([...taste.foodVibe, ...taste.drinkVibe]);
  const [interests, setInterests] = useState(taste.interests ?? []);
  const [mustHaves, setMustHaves] = useState(taste.mustHaves ?? "");
  const [budget, setBudget] = useState(taste.budget);
  const [pace, setPace] = useState(taste.pace);
  const [companions, setCompanions] = useState(taste.companions);
  const [dealbreakers, setDealbreakers] = useState(taste.dealbreakers);
  const [notes, setNotes] = useState(taste.notes);
  const [privateFields, setPrivateFields] = useState(taste.privateFields ?? []);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [iconMode, setIconMode] = useState<IconMode>(profile.iconMode ?? "mono");
  const { choice: uiTheme, setChoice: setUiTheme } = useUiTheme();

  async function pickIconMode(next: IconMode) {
    setIconMode(next);
    if (editing) {
      try {
        const saved = await saveIconMode(userId, next);
        onSaved(saved);
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : "Could not save icon style.");
      }
    }
  }

  async function finish() {
    setPending(true);
    try {
      const split = splitVibes(vibes);
      const saved = await saveTasteProfile(userId, {
        homeCity: city,
        taste: {
          dietary,
          foodVibe: split.foodVibe,
          drinkVibe: split.drinkVibe,
          budget,
          pace,
          companions,
          interests,
          mustHaves,
          dealbreakers,
          notes,
          privateFields,
        },
      });
      setError(null);
      onSaved(saved);
      if (editing) onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save profile.");
    } finally {
      setPending(false);
    }
  }

  return (
    <AppModal visible={visible} animationType="slide" presentationStyle="pageSheet" onClose={onClose}>
      <ModalScreen style={{ backgroundColor: theme.bg }}>
        <View style={[styles.header, { borderBottomColor: theme.hairline, paddingHorizontal: 12, paddingVertical: 8 }]}>
          <Text style={[styles.title, { color: theme.text, fontFamily: "Silkscreen_700Bold" }]}>
            {editing ? "Profile" : "Taste profile"}
          </Text>
          <CloseHitTarget onPress={onClose} textStyle={{ color: theme.muted, fontFamily: "PixelifySans_600SemiBold", fontSize: 16 }} />
        </View>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
          {!editing ? (
            <Text style={{ color: theme.muted, marginBottom: 12 }}>
              Step {step} of {STEPS}
            </Text>
          ) : null}
          {(editing || step === 1) && (
            <View style={styles.field}>
              <Text style={[styles.label, { color: theme.text }]}>Home city</Text>
              <TextInput
                value={city}
                onChangeText={setCity}
                placeholder="Edinburgh"
                placeholderTextColor={theme.muted}
                style={[styles.input, { borderColor: theme.hairline, color: theme.text }]}
              />
            </View>
          )}
          {(editing || step === 2) && (
            <>
              <ChoiceChips
                label="Dietary requirements"
                options={DIETARY}
                selected={dietary}
                onToggle={(option) => setDietary((current) => toggleChip(current, option, "None"))}
              />
              <ChoiceChips
                label="Food and drink"
                options={FOOD_AND_DRINK_VIBES}
                selected={vibes}
                onToggle={(option) => setVibes((current) => toggleChip(current, option))}
              />
            </>
          )}
          {(editing || step === 3) && (
            <>
              <ChoiceChips
                label="Trip style"
                options={INTERESTS}
                selected={interests}
                onToggle={(option) => setInterests((current) => toggleChip(current, option))}
              />
              <View style={styles.field}>
                <Text style={[styles.label, { color: theme.text }]}>Must-haves</Text>
                <TextInput
                  value={mustHaves}
                  onChangeText={setMustHaves}
                  multiline
                  style={[styles.input, styles.tall, { borderColor: theme.hairline, color: theme.text }]}
                />
              </View>
            </>
          )}
          {(editing || step === 4) && (
            <>
              <ChoiceChips label="Budget" options={BUDGETS} selected={budget ? [budget] : []} onToggle={setBudget} single />
              <ChoiceChips label="Travel pace" options={PACES} selected={pace ? [pace] : []} onToggle={setPace} single />
              <ChoiceChips
                label="Usual company"
                options={COMPANIONS}
                selected={companions}
                onToggle={(option) => setCompanions((current) => toggleChip(current, option))}
              />
              <ChoiceChips
                label="Hide from trip members"
                options={PRIVATE_FIELDS.map((id) => id)}
                selected={privateFields}
                onToggle={(id) =>
                  setPrivateFields((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]))
                }
              />
            </>
          )}
          {editing ? (
            <View style={styles.field}>
              <Text style={[styles.label, { color: theme.lilac, textTransform: "uppercase", fontSize: 12 }]}>Theme</Text>
              <View style={styles.themeGrid}>
                {UI_THEME_CHOICES.map((option) => {
                  const selected = uiTheme === option;
                  const swatch = option === "auto" ? [PALETTES["lcd-sage"], PALETTES["lcd-backlit"]] : [PALETTES[option]];
                  return (
                    <Pressable
                      key={option}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      onPress={() => setUiTheme(option)}
                      style={[
                        styles.themeCard,
                        {
                          borderColor: selected ? theme.accent : theme.hairline,
                          backgroundColor: selected ? theme.surface : theme.bg,
                        },
                      ]}
                    >
                      <Text style={{ fontFamily: "PixelifySans_600SemiBold", color: theme.text }}>{UI_THEME_LABELS[option]}</Text>
                      <View style={[styles.themeSwatch, { borderColor: theme.hairline }]}>
                        {swatch.map((colors) => (
                          <View key={colors.bg} style={styles.themeSwatchHalf}>
                            <View style={[styles.themeChip, { backgroundColor: colors.bg }]} />
                            <View style={[styles.themeChip, { backgroundColor: colors.surface }]} />
                            <View style={[styles.themeChip, { backgroundColor: colors.text }]} />
                            <View style={[styles.themeChip, { backgroundColor: colors.accent }]} />
                          </View>
                        ))}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}
          {editing ? (
            <View style={styles.field}>
              <Text style={[styles.label, { color: theme.lilac, textTransform: "uppercase", fontSize: 12 }]}>Icon style</Text>
              <View style={styles.iconRow}>
                {(["coloured", "mono"] as const).map((option) => {
                  const selected = iconMode === option;
                  return (
                    <Pressable
                      key={option}
                      onPress={() => void pickIconMode(option)}
                      style={[
                        styles.iconCard,
                        {
                          borderColor: selected ? theme.accent : theme.hairline,
                          backgroundColor: selected ? `${theme.accent}18` : theme.bg,
                        },
                      ]}
                    >
                      <Text style={{ fontFamily: "PixelifySans_600SemiBold", color: theme.text }}>
                        {option === "coloured" ? "Coloured" : "Monochrome"}
                      </Text>
                      <View style={[styles.iconSamples, option === "mono" ? { opacity: 0.85 } : null]}>
                        <IconModeProvider mode={option}>
                          {(["tacos", "cocktail-bar", "coffee"] as const).map((name) => (
                            <IconTile key={name} name={name} size={20} />
                          ))}
                        </IconModeProvider>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}
          {error ? <Text style={{ color: theme.rose, marginTop: 8 }}>{error}</Text> : null}
          <View style={styles.actions}>
            {!editing && step > 1 ? (
              <Pressable onPress={() => setStep((value) => value - 1)} style={[styles.btn, { borderColor: theme.hairline }]}>
                <Text style={{ color: theme.text }}>Back</Text>
              </Pressable>
            ) : null}
            {!editing && step < STEPS ? (
              <Pressable
                disabled={step === 1 && city.trim().length === 0}
                onPress={() => setStep((value) => value + 1)}
                style={[styles.btn, { backgroundColor: theme.accent }]}
              >
                <Text style={{ color: theme.accentInk }}>Next</Text>
              </Pressable>
            ) : (
              <Pressable
                disabled={pending || city.trim().length === 0}
                onPress={() => void finish()}
                style={[styles.btn, { backgroundColor: theme.accent, opacity: pending ? 0.5 : 1 }]}
              >
                <Text style={{ color: theme.accentInk }}>{pending ? "Saving" : editing ? "Save profile" : "Save taste profile"}</Text>
              </Pressable>
            )}
            {!editing ? (
              <Pressable onPress={onClose}>
                <Text style={{ color: theme.muted, textAlign: "center", marginTop: 8 }}>Skip for now</Text>
              </Pressable>
            ) : null}
            {editing && user?.email ? (
              <Text style={{ color: theme.muted, textAlign: "center", fontSize: 12, marginTop: 12 }}>Signed in as {user.email}</Text>
            ) : null}
            {editing && onSignOut ? (
              <Pressable onPress={onSignOut} style={{ marginTop: 12 }}>
                <Text style={{ color: theme.muted, textAlign: "center", fontFamily: "PixelifySans_600SemiBold" }}>Sign out</Text>
              </Pressable>
            ) : null}
            {editing ? <DeleteAccountButton /> : null}
            {editing ? <LegalLinks /> : null}
            {editing ? (
              <Text style={{ color: theme.muted, textAlign: "center", fontSize: 12, marginTop: 12 }}>{appVersionLabel()}</Text>
            ) : null}
          </View>
        </ScrollView>
      </ModalScreen>
    </AppModal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    padding: 16,
    borderBottomWidth: 1,
    alignItems: "center",
  },
  title: { fontSize: 22 },
  scroll: { padding: 16, paddingBottom: 40 },
  field: { marginBottom: 12 },
  label: { fontFamily: "PixelifySans_600SemiBold", marginBottom: 6 },
  input: {
    borderWidth: 2,
    borderRadius: 2,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: "PixelifySans_400Regular",
    fontSize: 16,
  },
  tall: { minHeight: 80, textAlignVertical: "top" },
  actions: { marginTop: 16, gap: 8 },
  btn: { borderRadius: 2, paddingVertical: 12, alignItems: "center", borderWidth: 2, borderColor: "transparent" },
  themeGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  themeCard: { width: "48%", borderWidth: 2, padding: 12, gap: 8 },
  themeSwatch: { flexDirection: "row", height: 24, borderWidth: 2 },
  themeSwatchHalf: { flex: 1, flexDirection: "row" },
  themeChip: { flex: 1 },
  iconRow: { flexDirection: "row", gap: 8 },
  iconCard: { flex: 1, borderWidth: 2, borderRadius: 2, padding: 12, gap: 8 },
  iconSamples: { flexDirection: "row", justifyContent: "center", gap: 6 },
});