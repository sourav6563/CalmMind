import { LinearGradient } from "expo-linear-gradient";
import { BellOff } from "lucide-react-native";
import React from "react";
import { Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/button";

export type PracticeBeginBarProps = {
  onBegin: () => void;
  accessibilityLabel?: string;
};

/**
 * Fixed bottom mist-faded CTA bar shared across Pre-Breathe and Pre-Meditate screens.
 * Includes a quiet reminder to enable Silent or Do Not Disturb above the Begin button.
 */
export function PracticeBeginBar({
  onBegin,
  accessibilityLabel,
}: PracticeBeginBarProps) {
  const insets = useSafeAreaInsets();

  return (
    <View
      pointerEvents="box-none"
      className="absolute inset-x-0 bottom-0"
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 50,
        paddingBottom: Math.max(insets.bottom + 14, 28),
      }}
    >
      {/* Ambient Mist Scrim (Bokashi - soft gradient fade when scrolled) */}
      <LinearGradient
        colors={["transparent", "rgba(247, 245, 238, 0.94)", "#F7F5EE"]}
        style={{
          position: "absolute",
          top: -32,
          left: 0,
          right: 0,
          bottom: 0,
        }}
        pointerEvents="none"
      />
      <View className="px-5 pt-1.5 items-center">
        <View
          accessible
          accessibilityRole="text"
          className="flex-row items-center justify-center gap-1.5 mb-2 max-w-md"
        >
          <BellOff size={12} color="#6B7068" strokeWidth={1.8} />
          <Text
            maxFontSizeMultiplier={1.15}
            className="text-zen-muted text-[11.5px] leading-4 text-center shrink"
          >
            Use Silent or DND for an uninterrupted session
          </Text>
        </View>
        <Button
          variant="sage"
          size="hero"
          accessibilityLabel={accessibilityLabel ?? "Begin session"}
          onPress={onBegin}
          className="shadow-sm"
          style={{ width: "100%", maxWidth: 256, height: 50 }}
        >
          Begin
        </Button>
      </View>
    </View>
  );
}
