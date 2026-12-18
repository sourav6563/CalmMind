import { BookOpen, ChevronDown, ChevronUp } from "lucide-react-native";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { useHaptics } from "@/hooks/use-haptics";

export type HowToPracticeCardProps = {
  steps: string[];
  handHint?: string;
};

/**
 * Clean, simple collapsible "How to practice" card.
 * Toggles open and closed instantaneously with zero layout animation glitches.
 */
export function HowToPracticeCard({ steps, handHint }: HowToPracticeCardProps) {
  const haptics = useHaptics();
  const [isExpanded, setIsExpanded] = useState(false);

  const handleToggle = () => {
    haptics.tick();
    setIsExpanded((prev) => !prev);
  };

  return (
    <View className="bg-white/95 rounded-3xl border border-zen-border mb-2 shadow-xs overflow-hidden">
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: isExpanded }}
        accessibilityLabel={`How to practice, ${steps.length} ${steps.length === 1 ? "step" : "steps"}`}
        onPress={handleToggle}
        className="flex-row items-center justify-between px-4 py-2.5 min-h-[48px] active:bg-zen-cream/60"
      >
        <View className="flex-row items-center flex-1 gap-2.5 pr-2">
          <View className="w-7 h-7 rounded-full bg-zen-sage/10 items-center justify-center shrink-0">
            <BookOpen size={14} color="#4E7158" strokeWidth={1.8} />
          </View>
          <Text
            maxFontSizeMultiplier={1.2}
            className="text-zen-charcoal text-[13px] font-semibold flex-1"
          >
            How to practice{" "}
            <Text className="text-zen-muted text-[11.5px] font-normal">
              ({steps.length} {steps.length === 1 ? "step" : "steps"})
            </Text>
          </Text>
        </View>
        <View className="w-6 items-end justify-center shrink-0">
          {isExpanded ? (
            <ChevronUp size={16} color="#8B968E" />
          ) : (
            <ChevronDown size={16} color="#8B968E" />
          )}
        </View>
      </Pressable>

      {isExpanded && (
        <View className="px-4 pb-4 pt-3 border-t border-zen-border/50 gap-3">
          {steps.map((step, idx) => (
            <View key={idx} className="flex-row items-start gap-2.5">
              <View className="w-7 items-center shrink-0">
                <Text
                  maxFontSizeMultiplier={1.25}
                  className="text-zen-sage text-[12.5px] leading-[20px] font-semibold text-center"
                  style={{ fontVariant: ["tabular-nums"] }}
                >
                  {idx + 1}.
                </Text>
              </View>
              <Text
                maxFontSizeMultiplier={1.25}
                className="text-zen-charcoal text-[12.5px] leading-[20px] flex-1"
              >
                {step}
              </Text>
            </View>
          ))}

          {handHint && (
            <View className="flex-row items-start gap-2.5 pt-2.5 border-t border-zen-border/40">
              <View className="w-7 h-[18px] items-center justify-center shrink-0">
                <View className="w-1.5 h-1.5 rounded-full bg-zen-sage" />
              </View>
              <Text
                maxFontSizeMultiplier={1.25}
                className="text-zen-muted text-xs leading-[18px] flex-1"
              >
                <Text className="font-semibold text-zen-charcoal">
                  Hand position:{" "}
                </Text>
                {handHint}
              </Text>
            </View>
          )}
        </View>
      )}
    </View>
  );
}
