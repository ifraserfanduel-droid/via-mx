import { useCallback, useEffect, useRef, type RefObject } from "react";
import { Keyboard, TextInput, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";

/** Space kept above the field for its label. */
const ABOVE = 48;
const BELOW = 16;
/** Lets the layout shrink above the keyboard before measuring. */
const SETTLE_MS = 120;

type Measurable = { measureInWindow: (done: (x: number, y: number, width: number, height: number) => void) => void };
type Scrollable = Measurable & { scrollTo: (to: { y: number; animated: boolean }) => void };

/** Scrolls the field being typed in into the part of the scroll view the keyboard leaves free. */
export function useRevealFocusedField(scrollRef: RefObject<unknown>) {
  const offset = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const scrollToField = useCallback((toTop: boolean) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const scroll = scrollRef.current as Scrollable | null;
      const field = TextInput.State.currentlyFocusedInput() as Measurable | null;
      if (!scroll || !field) return;
      scroll.measureInWindow((_x, top, _width, height) => {
        field.measureInWindow((_fx, fieldTop, _fw, fieldHeight) => {
          const tooHigh = fieldTop < top + ABOVE;
          const tooLow = fieldTop + fieldHeight > top + height - BELOW;
          if (toTop || tooHigh || tooLow) {
            scroll.scrollTo({ y: Math.max(0, offset.current + fieldTop - top - ABOVE), animated: true });
          }
        });
      });
    }, SETTLE_MS);
  }, [scrollRef]);
  const reveal = useCallback(() => scrollToField(false), [scrollToField]);
  /** Moves the field to the top, leaving room for the choices listed under it. */
  const revealAtTop = useCallback(() => scrollToField(true), [scrollToField]);

  useEffect(() => {
    const shown = Keyboard.addListener("keyboardDidShow", reveal);
    return () => {
      shown.remove();
      clearTimeout(timer.current);
    };
  }, [reveal]);

  const onScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    offset.current = event.nativeEvent.contentOffset.y;
  }, []);

  return { onScroll, reveal, revealAtTop };
}
