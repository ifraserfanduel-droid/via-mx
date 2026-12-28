import { ExpoSpeechRecognitionModule as Speech, useSpeechRecognitionEvent } from "expo-speech-recognition";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Linking } from "react-native";

import { addSpoken, asSearch, dictationProblem } from "@/lib/dictation/spoken-text";

/** Speech events reach every field on screen, so only the field that started listening uses them. */
let activeField: symbol | null = null;
/** False until the current session starts, so the end of an earlier one is ignored. */
let started = false;

/**
 * Turns speech into text with the phone's own recogniser. Via-MX never receives the recording.
 * `search` stops at the first pause; otherwise it listens until the person taps stop.
 */
export function useDictation(value: string, onChange: (text: string) => void, search: boolean) {
  const [field] = useState(() => Symbol("dictation"));
  const [listening, setListening] = useState(false);
  const keptRef = useRef("");
  const shownRef = useRef("");

  const release = useCallback(() => {
    if (activeField === field) activeField = null;
    setListening(false);
  }, [field]);

  useSpeechRecognitionEvent("start", () => {
    if (activeField === field) started = true;
    else setListening(false);
  });
  useSpeechRecognitionEvent("result", (event) => {
    if (activeField !== field) return;
    const heard = event.results[0]?.transcript ?? "";
    const text = addSpoken(keptRef.current, search ? asSearch(heard) : heard);
    if (event.isFinal) keptRef.current = text;
    shownRef.current = text;
    onChange(text);
  });
  useSpeechRecognitionEvent("end", () => {
    if (activeField === field && started) release();
  });
  useSpeechRecognitionEvent("error", (event) => {
    if (activeField !== field || event.error === "aborted") return;
    release();
    const problem = dictationProblem(event.error);
    if (problem) Alert.alert("Dictation stopped", problem);
  });

  // The text was sent or cleared, so words still on their way must not fill the field again.
  useEffect(() => {
    if (activeField !== field || value || !shownRef.current) return;
    activeField = null;
    Speech.abort();
    const timer = setTimeout(() => setListening(false), 0);
    return () => clearTimeout(timer);
  }, [field, value]);

  useEffect(
    () => () => {
      if (activeField !== field) return;
      activeField = null;
      Speech.abort();
    },
    [field],
  );

  const toggle = useCallback(async () => {
    if (listening) {
      // The last words can still arrive after this, so the field stays active until the phone is done.
      Speech.stop();
      setListening(false);
      return;
    }
    if (!Speech.isRecognitionAvailable()) {
      Alert.alert("Dictation isn't available", "Turn on speech recognition in your phone's settings, or type instead.");
      return;
    }
    const permission = await Speech.requestPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Microphone is off", "Allow the microphone and speech recognition for Via-MX in your phone's settings.", [
        { text: "Not now", style: "cancel" },
        { text: "Open settings", onPress: () => void Linking.openSettings() },
      ]);
      return;
    }
    if (activeField) Speech.abort();
    activeField = field;
    started = false;
    keptRef.current = search ? "" : value;
    shownRef.current = "";
    setListening(true);
    Speech.start({
      lang: Intl.DateTimeFormat().resolvedOptions().locale,
      interimResults: true,
      continuous: !search,
      addsPunctuation: !search,
    });
  }, [field, listening, search, value]);

  return { listening, toggle };
}
