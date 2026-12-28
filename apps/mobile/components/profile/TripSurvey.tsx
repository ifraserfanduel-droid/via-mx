import type { AtlasSnapshot, UserProfile } from "@via-mx/shared/domain/types";
import {
  BUDGETS,
  DIETARY,
  PACES,
  TRAVEL_PARTIES,
  TRIP_VIBES,
  emptyTaste,
  joinList,
  toggleChip,
} from "@via-mx/shared/profile/model";
import { TRIP_TYPE_CARDS } from "@via-mx/shared/trips/route";
import type { TripType } from "@via-mx/shared/domain/types";
import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { AppModal } from "@/components/ui/AppModal";
import { ModalScreen } from "@/components/ui/ModalScreen";

import { ChoiceChips } from "@/components/profile/ChoiceChips";
import { freshDraft, RouteEditor, type RouteDraft } from "@/components/profile/RouteEditor";
import type { PlanTripInput } from "@/lib/profile/plan-trip";
import { planTripForUser } from "@/lib/profile/plan-trip";
import { CloseHitTarget } from "@/components/ui/CloseHitTarget";
import { DictationInput } from "@/components/ui/DictationInput";
import { useTheme } from "@/providers/ThemeProvider";

export function TripSurvey({
  visible,
  userId,
  profile,
  onClose,
  onCreated,
}: {
  visible: boolean;
  userId: string;
  profile: UserProfile;
  onClose: () => void;
  onCreated: (snapshot: AtlasSnapshot) => void;
}) {
  const theme = useTheme();
  const taste = profile.tasteProfile ?? emptyTaste();
  const [step, setStep] = useState<1 | 2>(1);
  const [draft, setDraft] = useState<RouteDraft>(freshDraft());
  const [vibes, setVibes] = useState<string[]>([]);
  const [party, setParty] = useState("");
  const [mustDos, setMustDos] = useState("");
  const [tweak, setTweak] = useState(false);
  const [dietary, setDietary] = useState(taste.dietary);
  const [budget, setBudget] = useState(taste.budget);
  const [pace, setPace] = useState(taste.pace);
  const [extraNotes, setExtraNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const chosen = TRIP_TYPE_CARDS.find((card) => card.id === draft.tripType);

  function chooseType(tripType: TripType) {
    setDraft((current) => ({
      ...current,
      tripType,
      stops: tripType === "multi-stop" && current.stops.length < 2 ? [...current.stops, freshDraft().stops[0]] : current.stops,
    }));
    setStep(2);
  }

  async function create() {
    setPending(true);
    setError(null);
    try {
      const snapshot = await planTripForUser(
        userId,
        profile,
        payload(draft, { vibes, party, mustDos, dietary, budget, pace, extraNotes, taste, tweak }),
      );
      onCreated(snapshot);
      onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not create trip.");
    } finally {
      setPending(false);
    }
  }

  const named = draft.stops.some((stop) => stop.name.trim());

  return (
    <AppModal visible={visible} animationType="slide" presentationStyle="pageSheet" onClose={onClose}>
      <ModalScreen style={{ backgroundColor: theme.bg }}>
        <View style={[styles.header, { borderBottomColor: theme.hairline }]}>
          <Text style={[styles.title, { color: theme.text, fontFamily: "Silkscreen_700Bold" }]}>Plan a trip</Text>
          <CloseHitTarget onPress={onClose} textStyle={{ color: theme.muted, fontFamily: "PixelifySans_600SemiBold", fontSize: 16 }} />
        </View>
        {step === 1 ? (
          <ScrollView contentContainerStyle={styles.scroll}>
            <Text style={{ color: theme.muted, marginBottom: 12 }}>What kind of trip is this?</Text>
            <View style={styles.grid}>
              {TRIP_TYPE_CARDS.map((card) => (
                <Pressable
                  key={card.id}
                  onPress={() => chooseType(card.id)}
                  style={[styles.typeCard, { backgroundColor: theme.map, borderColor: theme.hairline }]}
                >
                  <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold" }}>{card.label}</Text>
                  <Text style={{ color: theme.muted, fontSize: 12, marginTop: 4 }}>{card.hint}</Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>
        ) : (
          <ScrollView contentContainerStyle={styles.scroll}>
            <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold", marginBottom: 8 }}>{chosen?.label}</Text>
            <Pressable onPress={() => setStep(1)} style={{ marginBottom: 12 }}>
              <Text style={{ color: theme.accent }}>Change type</Text>
            </Pressable>
            <RouteEditor draft={draft} onChange={setDraft} />
            <View style={[styles.tasteBox, { backgroundColor: theme.map }]}>
              <Text style={{ fontFamily: "PixelifySans_600SemiBold", color: theme.text }}>Using your taste profile</Text>
              <Text style={{ color: theme.muted, marginTop: 4 }}>
                {joinList(taste.dietary, "No dietary note")} · {joinList([...taste.foodVibe, ...taste.drinkVibe], "Any vibe")} ·{" "}
                {taste.budget || "Any budget"}
              </Text>
              <Pressable onPress={() => setTweak((value) => !value)} style={{ marginTop: 8 }}>
                <Text style={{ color: theme.accent }}>{tweak ? "Use my usual taste" : "Tweak for this trip"}</Text>
              </Pressable>
            </View>
            {tweak ? (
              <>
                <ChoiceChips
                  label="Dietary for this trip"
                  options={DIETARY}
                  selected={dietary}
                  onToggle={(option) => setDietary((current) => toggleChip(current, option, "None"))}
                />
                <ChoiceChips label="Budget" options={BUDGETS} selected={budget ? [budget] : []} onToggle={setBudget} single />
                <ChoiceChips label="Pace" options={PACES} selected={pace ? [pace] : []} onToggle={setPace} single />
                <DictationInput
                  value={extraNotes}
                  onChangeText={setExtraNotes}
                  placeholder="Extra notes"
                  placeholderTextColor={theme.muted}
                  multiline
                  style={[styles.input, { borderColor: theme.hairline, color: theme.text }]}
                />
              </>
            ) : null}
            <ChoiceChips label="Trip vibe" options={TRIP_VIBES} selected={vibes} onToggle={(option) => setVibes((current) => toggleChip(current, option))} />
            <ChoiceChips label="Who is going" options={TRAVEL_PARTIES} selected={party ? [party] : []} onToggle={setParty} single />
            <DictationInput
              value={mustDos}
              onChangeText={setMustDos}
              placeholder="Must-dos and special requests"
              placeholderTextColor={theme.muted}
              multiline
              style={[styles.input, { borderColor: theme.hairline, color: theme.text }]}
            />
            {error ? <Text style={{ color: theme.rose }}>{error}</Text> : null}
            <Pressable
              disabled={pending || !named}
              onPress={() => void create()}
              style={[styles.create, { backgroundColor: theme.accent, opacity: pending || !named ? 0.5 : 1 }]}
            >
              {pending ? <ActivityIndicator color={theme.accentInk} /> : <Text style={{ color: theme.accentInk, fontFamily: "PixelifySans_600SemiBold" }}>Create trip</Text>}
            </Pressable>
          </ScrollView>
        )}
      </ModalScreen>
    </AppModal>
  );
}

function payload(
  draft: RouteDraft,
  prefs: {
    vibes: string[];
    party: string;
    mustDos: string;
    dietary: string[];
    budget: string;
    pace: string;
    extraNotes: string;
    taste: UserProfile["tasteProfile"];
    tweak: boolean;
  },
): PlanTripInput {
  return {
    tripType: draft.tripType,
    arrival: { place: draft.arrivalPlace, date: draft.arrivalDate || undefined },
    departure: { place: draft.departurePlace, date: draft.departureDate || undefined },
    stops: draft.stops.map((stop) => ({
      id: stop.id,
      name: stop.name,
      startDate: stop.startDate || undefined,
      endDate: stop.endDate || undefined,
      stayName: stop.stayName,
    })),
    tripVibe: prefs.vibes,
    travelParty: prefs.party,
    mustDos: prefs.mustDos,
    budget: prefs.tweak ? prefs.budget : prefs.taste.budget,
    pace: prefs.tweak ? prefs.pace : prefs.taste.pace,
    dietaryOverride: prefs.tweak ? prefs.dietary : prefs.taste.dietary,
    extraNotes: prefs.extraNotes,
  };
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  title: { fontSize: 22 },
  scroll: { padding: 16, paddingBottom: 40 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  typeCard: { width: "48%", borderWidth: 2, borderRadius: 2, padding: 12 },
  tasteBox: { borderRadius: 2, padding: 12, marginVertical: 12 },
  input: { borderWidth: 2, borderRadius: 2, padding: 12, minHeight: 72, textAlignVertical: "top", marginBottom: 12, fontFamily: "System" },
  create: { borderRadius: 2, paddingVertical: 14, alignItems: "center", marginTop: 8 },
});