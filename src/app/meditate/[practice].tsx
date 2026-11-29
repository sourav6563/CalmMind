import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import {
    Bell,
    BookOpen,
    ChevronDown,
    ChevronUp,
    Headphones,
    Music,
} from "lucide-react-native";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import Animated, {
  FadeIn,
  LinearTransition,
  useReducedMotion,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BotanicalGlyph } from "@/components/icons/botanical-glyphs";
import { BackArrowIcon } from "@/components/icons/ui-icons";
import { Badge, getBadgeFg } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getMeditation, MEDITATIONS } from "@/constants/techniques";
import { useHaptics } from "@/hooks/use-haptics";
import { canNavigate } from "@/utils/navigation-guard";
import { useMeditatePreference, type MeditateAudioStyle as AudioStyle } from "@/utils/practice-preferences";

export type { AudioStyle };

export default function MeditateDetailScreen() {
  const { practice: id } = useLocalSearchParams<{ practice: string }>();
  const insets = useSafeAreaInsets();
  const haptics = useHaptics();

  const meditation = getMeditation(id) ?? MEDITATIONS[2]; // Default to Body Scan
  const iconColor = getBadgeFg(meditation.badgeColor);
  const isSilentMeditation = meditation.id === "silent";

  const durationOptions = useMemo(
    () =>
      meditation.durations && meditation.durations.length > 0
        ? meditation.durations
        : [5, 10, 15, 20],
    [meditation.durations]
  );

  // Remembers the user's last selected duration & audio style for this specific practice.
  // First-time users see the curated default (5m sitting / 10m Yoga Nidra).
  const {
    selectedDuration,
    setDuration: setSelectedDuration,
    audioStyle,
    setAudioStyle,
  } = useMeditatePreference(
    meditation.id,
    meditation.durationDefault ?? durationOptions[0] ?? 5,
    isSilentMeditation ? "silent" : "guided",
    durationOptions
  );

  const [showInstructions, setShowInstructions] = useState<boolean>(false);
  const reduceMotion = useReducedMotion();

  const toggleInstructions = () => {
    haptics.tick();
    setShowInstructions((prev) => !prev);
  };

  const handleStart = () => {
    if (!canNavigate()) return;
    haptics.tick();
    router.push({
      pathname: "/meditate/session/[practice]",
      params: {
        practice: meditation.id,
        duration: String(selectedDuration),
        soundscape: audioStyle === "silent" ? "silent" : "mist",
        guidance:
          isSilentMeditation || audioStyle !== "guided" ? "silent" : "guided",
        endingBell: "1",
      },
    });
  };

  return (
    <View
      className="flex-1 bg-zen-cream"
      style={{ flex: 1, backgroundColor: "#F7F5EE" }}
    >
      {/* ── Top Bar ────────────────────────────────────────── */}
      <View
        className="px-5 pt-3 pb-1 flex-row items-center justify-between"
        style={{ paddingTop: insets.top + 6 }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          hitSlop={8}
          onPress={() => {
            haptics.tick();
            router.back();
          }}
          className="w-11 h-11 rounded-full items-center justify-center -ml-2 active:opacity-60"
        >
          <BackArrowIcon size={18} color="#222522" />
        </Pressable>

        <View className="w-10" />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 4,
          paddingBottom: insets.bottom + 104,
        }}
      >
        <View className="w-full max-w-lg self-center">
        {/* ── 1. Hero Emblem ─────────────────────────────────── */}
        <View className="items-center mt-1 mb-2">
          <Badge color={meditation.badgeColor} size={50}>
            <BotanicalGlyph
              icon={meditation.icon}
              color={iconColor}
              size={25}
            />
          </Badge>
        </View>

        {/* ── Title & Tagline ────────────────────────────────── */}
        <View className="items-center mb-3">
          <Text
            className="text-zen-charcoal text-[22px] leading-[29px] font-semibold text-center tracking-tight"
            style={{ fontFamily: "serif" }}
          >
            {meditation.name}
          </Text>
          <Text className="text-zen-muted text-[12.5px] text-center mt-1 px-4 leading-[18px]">
            {meditation.tagline}
          </Text>
        </View>

        {/* ── 2. Unified Practice Card (Time, Audio, Purpose) ── */}
        <Card className="p-3.5 bg-white/95 border-zen-border mb-3 shadow-xs">
          {/* Time Section */}
          <View className="mb-2 px-0.5">
            <Text className="text-zen-charcoal text-[11px] font-semibold uppercase tracking-wider">
              Time
            </Text>
          </View>

          {/* 4 Duration Pills (number on top, min on bottom — matching pre-breath page) */}
          <View className="flex-row gap-2 mb-2.5">
            {durationOptions.map((duration) => {
              const isSelected = selectedDuration === duration;
              return (
                <Pressable
                  key={duration}
                  accessibilityRole="button"
                  accessibilityLabel={`${duration} minutes`}
                  onPress={() => {
                    haptics.tick();
                    setSelectedDuration(duration);
                  }}
                  className={`flex-1 py-1.5 px-1 min-h-[44px] rounded-xl items-center justify-center border active:scale-95 ${
                    isSelected
                      ? "bg-zen-sage border-zen-sage shadow-2xs"
                      : "bg-zen-cream/40 border-zen-border/60"
                  }`}
                >
                  <Text
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.2}
                    className={`text-[12.5px] font-semibold leading-4 ${
                      isSelected ? "text-white" : "text-zen-charcoal"
                    }`}
                  >
                    {duration}
                  </Text>
                  <Text
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.2}
                    className={`text-[10.5px] font-medium mt-0.5 leading-3 ${
                      isSelected ? "text-white/80" : "text-zen-muted"
                    }`}
                  >
                    min
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Audio Style Section */}
          <View className="pt-2.5 mb-2 px-0.5 border-t border-zen-border/40">
            <View className="mb-2">
              <Text className="text-zen-charcoal text-[11px] font-semibold uppercase tracking-wider">
                Audio
              </Text>
            </View>

            {isSilentMeditation ? (
              /* Silent Meditation: 2-way toggle (Bells vs Ambient) */
              <View className="flex-row gap-2 mb-2">
                {/* Option 1: Bells */}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Tibetan singing bowls only with quiet stillness"
                  onPress={() => {
                    haptics.tick();
                    setAudioStyle("silent");
                  }}
                  className={`flex-1 py-1.5 px-1 min-h-[44px] rounded-xl items-center justify-center border active:scale-95 ${
                    audioStyle === "silent"
                      ? "bg-zen-sage border-zen-sage shadow-2xs"
                      : "bg-zen-cream/40 border-zen-border/60"
                  }`}
                >
                  <Bell
                    size={13}
                    color={audioStyle === "silent" ? "#FFFFFF" : "#6B7068"}
                    strokeWidth={1.8}
                  />
                  <Text
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.15}
                    className={`text-[11.5px] font-semibold mt-0.5 ${
                      audioStyle === "silent" ? "text-white" : "text-zen-charcoal"
                    }`}
                  >
                    Bells
                  </Text>
                </Pressable>

                {/* Option 2: Ambient */}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Ambient soundscape with gentle singing bowls"
                  onPress={() => {
                    haptics.tick();
                    setAudioStyle("ambient");
                  }}
                  className={`flex-1 py-1.5 px-1 min-h-[44px] rounded-xl items-center justify-center border active:scale-95 ${
                    audioStyle === "ambient"
                      ? "bg-zen-sage border-zen-sage shadow-2xs"
                      : "bg-zen-cream/40 border-zen-border/60"
                  }`}
                >
                  <Music
                    size={13}
                    color={audioStyle === "ambient" ? "#FFFFFF" : "#6B7068"}
                    strokeWidth={1.8}
                  />
                  <Text
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.15}
                    className={`text-[11.5px] font-semibold mt-0.5 ${
                      audioStyle === "ambient"
                        ? "text-white"
                        : "text-zen-charcoal"
                    }`}
                  >
                    Ambient
                  </Text>
                </Pressable>
              </View>
            ) : (
              /* Guided Practices: 3-way toggle (Guided vs Ambient vs Bells) */
              <View className="flex-row gap-2 mb-2">
                {/* Option 1: Guided */}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Guided with voice, music, and bells"
                  onPress={() => {
                    haptics.tick();
                    setAudioStyle("guided");
                  }}
                  className={`flex-1 py-1.5 px-1 min-h-[44px] rounded-xl items-center justify-center border active:scale-95 ${
                    audioStyle === "guided"
                      ? "bg-zen-sage border-zen-sage shadow-2xs"
                      : "bg-zen-cream/40 border-zen-border/60"
                  }`}
                >
                  <Headphones
                    size={13}
                    color={audioStyle === "guided" ? "#FFFFFF" : "#6B7068"}
                    strokeWidth={1.8}
                  />
                  <Text
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.15}
                    className={`text-[11.5px] font-semibold mt-0.5 ${
                      audioStyle === "guided" ? "text-white" : "text-zen-charcoal"
                    }`}
                  >
                    Guided
                  </Text>
                </Pressable>

                {/* Option 2: Ambient */}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Ambient sound and gentle bells"
                  onPress={() => {
                    haptics.tick();
                    setAudioStyle("ambient");
                  }}
                  className={`flex-1 py-1.5 px-1 min-h-[44px] rounded-xl items-center justify-center border active:scale-95 ${
                    audioStyle === "ambient"
                      ? "bg-zen-sage border-zen-sage shadow-2xs"
                      : "bg-zen-cream/40 border-zen-border/60"
                  }`}
                >
                  <Music
                    size={13}
                    color={audioStyle === "ambient" ? "#FFFFFF" : "#6B7068"}
                    strokeWidth={1.8}
                  />
                  <Text
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.15}
                    className={`text-[11.5px] font-semibold mt-0.5 ${
                      audioStyle === "ambient"
                        ? "text-white"
                        : "text-zen-charcoal"
                    }`}
                  >
                    Ambient
                  </Text>
                </Pressable>

                {/* Option 3: Bells */}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Quiet stillness with bells only"
                  onPress={() => {
                    haptics.tick();
                    setAudioStyle("silent");
                  }}
                  className={`flex-1 py-1.5 px-1 min-h-[44px] rounded-xl items-center justify-center border active:scale-95 ${
                    audioStyle === "silent"
                      ? "bg-zen-sage border-zen-sage shadow-2xs"
                      : "bg-zen-cream/40 border-zen-border/60"
                  }`}
                >
                  <Bell
                    size={13}
                    color={audioStyle === "silent" ? "#FFFFFF" : "#6B7068"}
                    strokeWidth={1.8}
                  />
                  <Text
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.15}
                    className={`text-[11.5px] font-semibold mt-0.5 ${
                      audioStyle === "silent" ? "text-white" : "text-zen-charcoal"
                    }`}
                  >
                    Bells
                  </Text>
                </Pressable>
              </View>
            )}

            {/* Dynamic One-Line Description */}
            <Text
              maxFontSizeMultiplier={1.2}
              className="text-zen-muted text-[11px] leading-4 px-0.5"
            >
              {audioStyle === "guided"
                ? selectedDuration >= 15
                  ? "A calm voice guides you with quiet stillness pauses."
                  : "A calm voice gently guides your practice."
                : audioStyle === "ambient"
                  ? "Calm ambient sound with gentle bells."
                  : "Quiet stillness with gentle bells."}
            </Text>
          </View>

          {/* Integrated Purpose & Best For callouts */}
          <View className="pt-2 px-0.5 gap-2 border-t border-zen-border/40 mt-1">
            <View className="flex-row items-start gap-2.5">
              <View className="w-1.5 h-1.5 rounded-full bg-zen-sage shrink-0 ml-1 mt-1.5" />
              <Text className="text-zen-charcoal text-xs flex-1 leading-[17px]">
                <Text className="font-semibold text-zen-sage">Benefit: </Text>
                {meditation.benefit}
              </Text>
            </View>

            <View className="flex-row items-start gap-2.5">
              <View className="w-1.5 h-1.5 rounded-full bg-zen-sage shrink-0 ml-1 mt-1.5" />
              <Text className="text-zen-charcoal text-xs flex-1 leading-[17px]">
                <Text className="font-semibold text-zen-sage">Best for: </Text>
                {meditation.bestFor}
              </Text>
            </View>
          </View>
        </Card>

        {/* ── 3. How to Practice (Directly on Screen & Collapsible) ── */}
        <Animated.View
          layout={reduceMotion ? undefined : LinearTransition.duration(220)}
          className="bg-white/90 rounded-3xl border border-zen-border p-3.5 mb-2 shadow-2xs"
        >
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: showInstructions }}
            accessibilityLabel="How to practice"
            onPress={toggleInstructions}
            className="flex-row items-center justify-between active:opacity-75"
          >
            <View className="flex-row items-center gap-2.5">
              <View className="w-6 h-6 rounded-full bg-zen-sage/10 items-center justify-center">
                <BookOpen size={13} color="#4E7158" strokeWidth={1.8} />
              </View>
              <Text className="text-zen-charcoal text-[13px] font-semibold">
                How to practice
              </Text>
              <Text className="text-zen-muted text-[11.5px]">
                ({meditation.howTo.length} steps)
              </Text>
            </View>
            <View className="flex-row items-center gap-1">
              {showInstructions ? (
                <ChevronUp size={15} color="#8B968E" />
              ) : (
                <ChevronDown size={15} color="#8B968E" />
              )}
            </View>
          </Pressable>

          {showInstructions && (
            <Animated.View
              entering={reduceMotion ? undefined : FadeIn.duration(180)}
              className="mt-3 pt-3 border-t border-zen-border/50 gap-2.5"
            >
              {meditation.howTo.map((step, idx) => (
                <View key={idx} className="flex-row items-start">
                  <View className="w-5 h-5 rounded-full bg-zen-sage/12 items-center justify-center mr-2.5 mt-0.5 shrink-0">
                    <Text className="text-zen-sage text-[11px] font-semibold">
                      {idx + 1}
                    </Text>
                  </View>
                  <Text className="text-zen-charcoal text-[12.5px] leading-[18px] flex-1">
                    {step}
                  </Text>
                </View>
              ))}
            </Animated.View>
          )}
        </Animated.View>
        </View>
      </ScrollView>

      {/* ── Bottom Fixed Action Button ──────────────────────── */}
      <View
        pointerEvents="box-none"
        className="absolute inset-x-0 bottom-0"
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 50,
          paddingBottom: Math.max(insets.bottom, 22),
        }}
      >
        {/* Ambient Mist Scrim (Bokashi - soft gradient fade) */}
        <LinearGradient
          colors={["transparent", "rgba(247, 245, 238, 0.92)", "#F7F5EE"]}
          style={{
            position: "absolute",
            top: -28,
            left: 0,
            right: 0,
            bottom: 0,
          }}
          pointerEvents="none"
        />
        <View className="px-6 pt-2 items-center">
          <Button
            variant="sage"
            size="hero"
            onPress={handleStart}
            className="shadow-sm"
            style={{ width: "100%", maxWidth: 256, height: 50 }}
          >
            Begin
          </Button>
        </View>
      </View>
    </View>
  );
}
