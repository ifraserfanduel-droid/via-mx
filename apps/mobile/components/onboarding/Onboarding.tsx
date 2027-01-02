import type { TasteProfile, UserProfile } from "@via-mx/shared/domain/types";
import {
  ACCESS_NEEDS,
  BUDGETS,
  CHILDREN,
  COMPANIONS,
  DIETARY,
  FOOD_AND_DRINK_VIBES,
  GETTING_AROUND,
  INTERESTS,
  PACES,
  splitVibes,
  toggleChip,
} from "@via-mx/shared/profile/model";
import { CHOICE_ICONS, SETUP_STEPS, setupHeading } from "@via-mx/shared/profile/setup";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  BackHandler,
  KeyboardAvoidingView,
  Linking,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated, { FadeInRight, ReduceMotion } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";

import { CitySearchBox } from "@/components/atlas/CitySearchBox";
import { ViaMxLogo } from "@/components/brand/ViaMxLogo";
import { ViaIcon } from "@/components/icons/ViaIcon";
import { RouteProgress } from "@/components/onboarding/RouteProgress";
import { ChoiceChips } from "@/components/profile/ChoiceChips";
import { acceptTerms } from "@/lib/account/terms";
import { webAppOrigin } from "@/lib/env-web";
import { geocodeQuery } from "@/lib/geocode";
import { fullCityName, type CityChoice } from "@/lib/maps/city-choice";
import { readCurrentPlace } from "@/lib/maps/current-place";
import type { CurrentPlace } from "@/lib/maps/local-map";
import { useRevealFocusedField } from "@/lib/use-reveal-focused-field";
import { recordUsage } from "@/lib/usage";
import { useTheme } from "@/providers/ThemeProvider";

export type SetupAnswers = {
  name: string;
  city: string;
  /** Which of the cities with that name, when it was picked from the search. */
  region: string;
  /** Where the first map opens. */
  point: { lat: number; lng: number };
  /** Set when the city came from the phone's location. */
  here: CurrentPlace | null;
  taste: TasteProfile;
};

const ENTER = FadeInRight.duration(260).reduceMotion(ReduceMotion.System);

/** Lets the sign-in screen finish closing before the phone asks about location. */
const ASK_DELAY_MS = 700;
const STEP_EVENTS = ["setup_step_2", "setup_step_3", "setup_step_4"] as const;

/** Fills the whole screen until a new account has a city, so nobody lands on an empty map. */
export function Onboarding({
  profile,
  initialName,
  cityOnly,
  termsAccepted,
  onFinish,
  onSignOut,
}: {
  profile: UserProfile;
  initialName: string;
  /** For someone who has answered the questions before but has no maps. */
  cityOnly: boolean;
  termsAccepted: boolean;
  onFinish: (answers: SetupAnswers) => Promise<void>;
  onSignOut: () => void;
}) {
  const theme = useTheme();
  const steps = cityOnly ? 1 : SETUP_STEPS;
  const [step, setStep] = useState(0);
  const [name, setName] = useState(initialName);
  const [city, setCity] = useState(profile.homeCity ?? "");
  const [choice, setChoice] = useState<CityChoice | null>(null);
  const [here, setHere] = useState<CurrentPlace | null>(null);
  const [point, setPoint] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(true);
  const [taste, setTaste] = useState(profile.tasteProfile);
  const [vibes, setVibes] = useState<string[]>([...profile.tasteProfile.foodVibe, ...profile.tasteProfile.drinkVibe]);
  const [agreed, setAgreed] = useState(termsAccepted);
  const [askTerms] = useState(!termsAccepted);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const { onScroll, reveal, revealAtTop } = useRevealFocusedField(scrollRef);

  const locate = useCallback(async () => {
    setLocating(true);
    setError(null);
    const found = await readCurrentPlace("always");
    setLocating(false);
    if (!found?.city) {
      recordUsage("setup_no_location");
      return;
    }
    setHere(found);
    setCity(found.city);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => void locate(), ASK_DELAY_MS);
    return () => clearTimeout(timer);
  }, [locate]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [step]);

  useEffect(() => {
    const reached = STEP_EVENTS[step - 1];
    if (reached) recordUsage(reached);
  }, [step]);

  useEffect(() => {
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      if (step === 0) return false;
      if (!busy) setStep(step - 1);
      return true;
    });
    return () => listener.remove();
  }, [step, busy]);

  async function finish(at: { lat: number; lng: number }) {
    const split = splitVibes(vibes);
    await onFinish({
      name: name.trim(),
      city: city.trim(),
      region: here ? "" : (choice?.region ?? ""),
      point: at,
      here,
      taste: { ...taste, foodVibe: split.foodVibe, drinkVibe: split.drinkVibe },
    });
  }

  async function next(toEnd = false) {
    setBusy(true);
    setError(null);
    try {
      let at = point;
      if (step === 0) {
        at = here ?? choice ?? (await geocodeQuery(city));
        if (!at) {
          setError("Couldn't find that city. Check the spelling, or add the country.");
          return;
        }
        setPoint({ lat: at.lat, lng: at.lng });
        if (!termsAccepted) await acceptTerms();
      }
      if (at && (toEnd || step === steps - 1)) await finish(at);
      else setStep(step + 1);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  const input = [styles.input, { borderColor: theme.hairline, color: theme.text }];
  const label = [styles.label, { color: theme.text }];
  const { title, intro } = setupHeading(step, name.trim().split(/\s+/)[0] ?? "");
  const last = step === steps - 1;
  const blocked = busy || locating || !city.trim() || !agreed;
  const openPage = (path: string) => void Linking.openURL(`${webAppOrigin()}/${path}`);

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: theme.bg }]}>
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <ScrollView ref={scrollRef} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" onScroll={onScroll} scrollEventThrottle={16}>
          <View style={styles.brand}>
            <ViaMxLogo variant="horizontal" height={32} />
          </View>
          {steps > 1 ? <RouteProgress step={step} steps={steps} /> : null}
          <Animated.View key={step} entering={ENTER} style={styles.panel}>
            <View style={styles.heading}>
              <Text style={[styles.title, { color: theme.text }]} accessibilityRole="header">
                {cityOnly ? "Where to first?" : title}
              </Text>
              <Text style={[styles.body, { color: theme.muted }]}>{cityOnly ? "Your map opens there." : intro}</Text>
            </View>

            {step === 0 ? (
              <>
                {cityOnly ? null : (
                  <View>
                    <Text style={label}>Your name</Text>
                    <TextInput
                      value={name}
                      onChangeText={setName}
                      onFocus={reveal}
                      maxLength={60}
                      autoComplete="name"
                      placeholder="Shown to people on your trips"
                      placeholderTextColor={theme.muted}
                      accessibilityLabel="Your name"
                      style={input}
                    />
                  </View>
                )}
                {locating || here || city ? (
                  <View style={[styles.place, { backgroundColor: theme.map }]} accessibilityLiveRegion="polite">
                    {locating ? <ActivityIndicator color={theme.accent} /> : <ViaIcon name="pin" size={26} />}
                    <Text style={[styles.placeText, { color: theme.text }]}>
                      {locating
                        ? "Finding where you are…"
                        : here
                          ? `You're in ${here.city}`
                          : fullCityName(city, choice?.region ?? "")}
                    </Text>
                    {!locating && !here ? (
                      <Pressable
                        onPress={() => {
                          setCity("");
                          setChoice(null);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel="Change city"
                        hitSlop={12}
                      >
                        <Text style={[styles.linkText, { color: theme.accent }]}>Change</Text>
                      </Pressable>
                    ) : null}
                  </View>
                ) : (
                  <View>
                    <Text style={label}>Your city</Text>
                    <CitySearchBox
                      label="Search for your city"
                      onFocus={reveal}
                      onResults={revealAtTop}
                      onChoose={(picked) => {
                        setError(null);
                        setChoice(picked);
                        setCity(picked.name);
                      }}
                    />
                    <Text style={[styles.hintText, { color: theme.muted }]}>
                      We couldn’t get your location, so search for your city instead.
                    </Text>
                    <Pressable onPress={() => void locate()} accessibilityRole="button" style={styles.link}>
                      <Text style={[styles.linkText, { color: theme.accent }]}>Use my location</Text>
                    </Pressable>
                  </View>
                )}
                {askTerms ? (
                  <View style={styles.terms}>
                    <Pressable
                      onPress={() => setAgreed(!agreed)}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: agreed }}
                      accessibilityLabel="I agree to the Terms of use and have read the Privacy policy"
                      hitSlop={12}
                      style={[styles.box, { borderColor: theme.accent, backgroundColor: agreed ? theme.accent : "transparent" }]}
                    >
                      {agreed ? <Text style={[styles.tick, { color: theme.accentInk }]}>✓</Text> : null}
                    </Pressable>
                    <Text style={[styles.termsText, { color: theme.text }]}>
                      <Text onPress={() => setAgreed(!agreed)}>I agree to the </Text>
                      <Text accessibilityRole="link" onPress={() => openPage("terms")} style={[styles.termsLink, { color: theme.accent }]}>
                        Terms of use
                      </Text>
                      <Text onPress={() => setAgreed(!agreed)}> and have read the </Text>
                      <Text accessibilityRole="link" onPress={() => openPage("privacy")} style={[styles.termsLink, { color: theme.accent }]}>
                        Privacy policy
                      </Text>
                      .
                    </Text>
                  </View>
                ) : null}
                {cityOnly ? null : (
                  <Text style={[styles.hintText, { color: theme.muted }]}>
                    We count the steps you reach to improve Via-MX. You can turn this off in Profile.
                  </Text>
                )}
              </>
            ) : null}

            {step === 1 ? (
              <>
                <ChoiceChips
                  label="Favourite spots"
                  icons={CHOICE_ICONS}
                  options={FOOD_AND_DRINK_VIBES}
                  selected={vibes}
                  onToggle={(option) => setVibes((current) => toggleChip(current, option))}
                />
                <ChoiceChips
                  label="Any food needs?"
                  icons={CHOICE_ICONS}
                  options={DIETARY}
                  selected={taste.dietary}
                  onToggle={(option) => setTaste({ ...taste, dietary: toggleChip(taste.dietary, option, "None") })}
                />
              </>
            ) : null}

            {step === 2 ? (
              <>
                <ChoiceChips
                  label="I'm into"
                  icons={CHOICE_ICONS}
                  options={INTERESTS}
                  selected={taste.interests}
                  onToggle={(option) => setTaste({ ...taste, interests: toggleChip(taste.interests, option) })}
                />
                <ChoiceChips
                  label="Budget"
                  icons={CHOICE_ICONS}
                  options={BUDGETS}
                  selected={taste.budget ? [taste.budget] : []}
                  onToggle={(budget) => setTaste({ ...taste, budget })}
                  single
                />
                <ChoiceChips
                  label="Pace"
                  options={PACES}
                  selected={taste.pace ? [taste.pace] : []}
                  onToggle={(pace) => setTaste({ ...taste, pace })}
                  single
                />
              </>
            ) : null}
            {step === 3 ? (
              <>
                <ChoiceChips
                  label="Usually with"
                  icons={CHOICE_ICONS}
                  options={COMPANIONS}
                  selected={taste.companions}
                  onToggle={(option) => setTaste({ ...taste, companions: toggleChip(taste.companions, option) })}
                />
                <ChoiceChips
                  label="Any children with you?"
                  icons={CHOICE_ICONS}
                  options={CHILDREN}
                  selected={taste.children}
                  onToggle={(option) => setTaste({ ...taste, children: toggleChip(taste.children, option, "No children") })}
                />
                <ChoiceChips
                  label="Getting around"
                  icons={CHOICE_ICONS}
                  options={GETTING_AROUND}
                  selected={taste.gettingAround}
                  onToggle={(option) => setTaste({ ...taste, gettingAround: toggleChip(taste.gettingAround, option) })}
                />
                <ChoiceChips
                  label="Anything to plan around?"
                  icons={CHOICE_ICONS}
                  options={ACCESS_NEEDS}
                  selected={taste.accessNeeds}
                  onToggle={(option) => setTaste({ ...taste, accessNeeds: toggleChip(taste.accessNeeds, option) })}
                />
                <Text style={[styles.hintText, { color: theme.muted }]}>Only your own AI sees this last one, never other people on a trip.</Text>
              </>
            ) : null}
          </Animated.View>
        </ScrollView>

        <View style={styles.footer}>
          {error ? (
            <Text style={[styles.body, { color: theme.rose }]} accessibilityLiveRegion="polite">
              {error}
            </Text>
          ) : null}
          <Pressable
            disabled={blocked}
            onPress={() => void next()}
            accessibilityRole="button"
            style={[styles.primary, { backgroundColor: theme.accent, opacity: blocked ? 0.5 : 1 }]}
          >
            {busy ? (
              <ActivityIndicator color={theme.accentInk} />
            ) : (
              <Text style={[styles.primaryText, { color: theme.accentInk }]}>{last ? "Open my map" : "Next"}</Text>
            )}
          </Pressable>
          {step === 0 ? (
            <Pressable disabled={busy} onPress={onSignOut} accessibilityRole="button" style={styles.link}>
              <Text style={[styles.linkText, styles.centered, { color: theme.muted }]}>Sign out</Text>
            </Pressable>
          ) : (
            <View style={styles.secondary}>
              <Pressable disabled={busy} onPress={() => setStep(step - 1)} accessibilityRole="button" style={styles.link}>
                <Text style={[styles.linkText, { color: theme.muted }]}>Back</Text>
              </Pressable>
              {last ? null : (
                <Pressable disabled={busy} onPress={() => void next(true)} accessibilityRole="button" style={styles.link}>
                  <Text style={[styles.linkText, { color: theme.muted }]}>Skip to my map</Text>
                </Pressable>
              )}
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 16, paddingBottom: 24, gap: 20 },
  brand: { alignItems: "center" },
  panel: { gap: 20 },
  heading: { gap: 8 },
  title: { fontFamily: "Silkscreen_700Bold", fontSize: 24, lineHeight: 32 },
  body: { fontFamily: "System", fontSize: 16, lineHeight: 23 },
  label: { fontFamily: "PixelifySans_600SemiBold", fontSize: 14, marginBottom: 8 },
  input: { borderWidth: 2, borderRadius: 2, minHeight: 48, paddingHorizontal: 12, fontFamily: "System", fontSize: 16 },
  place: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56, borderRadius: 2, paddingHorizontal: 14 },
  placeText: { flex: 1, fontFamily: "PixelifySans_600SemiBold", fontSize: 17 },
  hintText: { marginTop: 6, fontFamily: "System", fontSize: 14, lineHeight: 20 },
  link: { minHeight: 44, justifyContent: "center" },
  linkText: { fontFamily: "PixelifySans_600SemiBold", fontSize: 15 },
  centered: { textAlign: "center" },
  terms: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  box: { width: 26, height: 26, borderWidth: 2, borderRadius: 2, alignItems: "center", justifyContent: "center" },
  tick: { fontSize: 16, lineHeight: 20, fontWeight: "700" },
  termsText: { flex: 1, fontFamily: "System", fontSize: 15, lineHeight: 24 },
  termsLink: { textDecorationLine: "underline" },
  footer: { paddingHorizontal: 24, paddingBottom: 8, gap: 8 },
  primary: { minHeight: 50, borderRadius: 2, alignItems: "center", justifyContent: "center" },
  primaryText: { fontFamily: "PixelifySans_600SemiBold", fontSize: 16 },
  secondary: { flexDirection: "row", justifyContent: "space-between" },
});
