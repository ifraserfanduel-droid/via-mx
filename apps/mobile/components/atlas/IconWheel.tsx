import { wheelCopies, wheelRest, wheelStart } from "@via-mx/shared/domain/wheel";
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { StyleSheet, View, type ScrollView as NativeScrollView } from "react-native";
import { ScrollView } from "react-native-gesture-handler";

/** One row of buttons that scrolls sideways and comes back round to the start. */
export function IconWheel({ children }: { children: ReactNode }) {
  const row = useRef<ComponentRef<typeof NativeScrollView>>(null);
  const [viewport, setViewport] = useState(0);
  const [rowWidth, setRowWidth] = useState(0);
  const copies = viewport > 0 ? wheelCopies(rowWidth, viewport) : 1;
  const start = wheelStart(rowWidth, copies);

  useEffect(() => {
    // Waits for the extra copies to be laid out, or there is nowhere to scroll to yet.
    const frame = requestAnimationFrame(() => row.current?.scrollTo({ x: start, animated: false }));
    return () => cancelAnimationFrame(frame);
  }, [start]);

  function rest(offset: number) {
    if (copies === 1) return;
    const next = wheelRest(offset, rowWidth, copies);
    if (Math.abs(next - offset) >= 1) row.current?.scrollTo({ x: next, animated: false });
  }

  return (
    <ScrollView
      ref={row}
      horizontal
      showsHorizontalScrollIndicator={false}
      onLayout={(event) => setViewport(event.nativeEvent.layout.width)}
      onMomentumScrollEnd={(event) => rest(event.nativeEvent.contentOffset.x)}
    >
      {Array.from({ length: copies }, (_, copy) => {
        // One copy is enough for a screen reader.
        const spoken = copy === (copies - 1) / 2;
        return (
          <View
            key={copy}
            onLayout={copy === 0 ? (event) => setRowWidth(event.nativeEvent.layout.width) : undefined}
            style={[styles.copy, copies === 1 && styles.still]}
            accessibilityElementsHidden={!spoken}
            importantForAccessibility={spoken ? "auto" : "no-hide-descendants"}
          >
            {children}
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  // The end gap matches the one between buttons, so the join does not show.
  copy: { flexDirection: "row", gap: 6, paddingRight: 6, paddingVertical: 2 },
  still: { paddingLeft: 12 },
});
