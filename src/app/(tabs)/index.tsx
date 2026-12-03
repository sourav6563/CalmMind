import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LayoutChangeEvent, Platform, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RecentPracticeCard } from '@/components/home/recent-practice-card';
import { BreathTabIcon, ChevronRightIcon, MeditateTabIcon, SettingsIcon } from '@/components/icons/ui-icons';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { MEDITATIONS, TECHNIQUES } from '@/constants/techniques';
import { useHaptics } from '@/hooks/use-haptics';
import { canNavigate } from '@/utils/navigation-guard';
import { useRecentSession } from '@/utils/recent-sessions';

const LAKE_IMAGE = require('@/assets/images/draft-home-slate-mist.webp');

const BASE_BANNER_HEIGHT = 460;
const BASE_HERO_OVERLAP = 32;
const MIN_ONE_FRAME_VIEWPORT_H = 440;

function computeHomeMetrics(
  reduction: number,
  windowWidth: number,
  insetTop: number,
  insetBottom: number,
  greetingHeight: number
) {
  if (reduction <= 0) {
    return {
      isAdjusted: false,
      bannerHeight: BASE_BANNER_HEIGHT,
      bottomFadeHeight: 110,
      settingsTop: insetTop + 12,
      greetingTop: insetTop + 38,
      greetingPadH: 24,
      greetingTitleSize: 35,
      greetingTitleLine: 46,
      greetingSubSize: 14,
      greetingSubLine: 20,
      heroOverlap: BASE_HERO_OVERLAP,
      practicesGapTop: 24,
      practicesLabelMb: 12,
      dualCardMinH: 168,
      dualCardPadV: 16,
      dualCardPadH: 14,
      dualBadgeSize: 44,
      dualBadgeMb: 8,
      dualIconSize: 24,
      dualDescMb: 10,
      dualDescSize: 11.5,
      dualDescLine: 15,
      scrollPadBottom: insetBottom + 40,
      maxReduction: 0,
    };
  }

  // Compact spacing and cards smoothly first; keep card-to-banner overlap gentle so artwork never gets buried
  const p1 = Math.min(1, reduction / 140);
  const heroOverlap = Math.max(24, Math.round(BASE_HERO_OVERLAP - 8 * p1));
  const overlapDelta = BASE_HERO_OVERLAP - heroOverlap; // smaller overlap slightly increases vertical stack
  const expectedSpacingAndCardSavings = Math.round(44 * p1);

  const minBannerHeight = Math.min(310, Math.max(216, Math.round(windowWidth * 0.62)));
  const maxBannerDrop = Math.max(0, BASE_BANNER_HEIGHT - minBannerHeight);
  const desiredBannerDrop = Math.max(0, reduction - expectedSpacingAndCardSavings + overlapDelta);
  const bannerDrop = Math.min(maxBannerDrop, desiredBannerDrop);
  const bannerHeight = BASE_BANNER_HEIGHT - bannerDrop;
  const bannerScale = bannerHeight / BASE_BANNER_HEIGHT;
  const maxReduction = Math.max(0, 44 + maxBannerDrop - 8);

  const settingsOffset = Math.max(8, Math.round(12 - (1 - bannerScale) * 10));
  const greetingOffset = Math.max(24, Math.round(38 - bannerDrop * 0.08));
  // Ensure greeting always clears top fade cleanly without crowding into top-right settings button
  const clearsSettingsVertically = greetingOffset >= settingsOffset + 38;
  const greetingPadH = !clearsSettingsVertically && windowWidth < 375 ? 52 : 24;
  const greetingTitleSize = Math.max(27, Math.round(35 - (1 - bannerScale) * 16));
  const greetingTitleLine = Math.round(greetingTitleSize * 1.28);

  // Keep greeting clear of card overlap even on compact viewports
  const safeMinBannerHeight = Math.max(
    bannerHeight,
    insetTop + greetingOffset + greetingHeight + heroOverlap + 18
  );

  return {
    isAdjusted: true,
    bannerHeight: safeMinBannerHeight,
    bottomFadeHeight: Math.max(82, Math.round(safeMinBannerHeight * 0.25)),
    settingsTop: insetTop + settingsOffset,
    greetingTop: insetTop + greetingOffset,
    greetingPadH,
    greetingTitleSize,
    greetingTitleLine,
    greetingSubSize: bannerScale < 0.85 ? 12.5 : bannerScale < 0.94 ? 13 : 14,
    greetingSubLine: bannerScale < 0.85 ? 17 : bannerScale < 0.94 ? 18.5 : 20,
    heroOverlap,
    practicesGapTop: Math.round(24 - 12 * p1),
    practicesLabelMb: Math.round(12 - 6 * p1),
    dualCardMinH: Math.round(168 - 28 * p1),
    dualCardPadV: Math.round(16 - 5 * p1),
    dualCardPadH: p1 > 0.45 ? 11 : 14,
    dualBadgeSize: Math.round(44 - 8 * p1),
    dualBadgeMb: Math.round(8 - 3 * p1),
    dualIconSize: Math.round(24 - 5 * p1),
    dualDescMb: Math.round(10 - 5 * p1),
    dualDescSize: p1 > 0.45 ? 11 : 11.5,
    dualDescLine: p1 > 0.45 ? 14 : 15,
    scrollPadBottom: 12,
    maxReduction,
  };
}

function getGreeting(): { title: string; subtitle: string } {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) {
    return {
      title: 'Good morning',
      subtitle: 'Begin your day with a calm, steady breath.',
    };
  }
  if (hour >= 12 && hour < 17) {
    return {
      title: 'Good afternoon',
      subtitle: 'Pause your day. Settle where you are.',
    };
  }
  if (hour >= 17 && hour < 21) {
    return {
      title: 'Good evening',
      subtitle: 'Release the day in quiet rhythm.',
    };
  }
  return {
    title: 'Quiet night',
    subtitle: 'Slow your breathing and settle into rest.',
  };
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const haptics = useHaptics();
  const { recent, isNewUser, refresh } = useRecentSession();
  const greeting = useMemo(() => getGreeting(), []);

  // Pre-seed compact estimate only on unambiguously small portrait screens to avoid initial mount jump
  const estimatedTabBarH = 58 + Math.max(insets.bottom, Platform.OS === 'ios' ? 16 : 8);
  const estimatedViewportH = windowHeight - estimatedTabBarH;
  const initialReduction =
    windowHeight >= windowWidth && estimatedViewportH >= MIN_ONE_FRAME_VIEWPORT_H && estimatedViewportH < 700
      ? Math.min(280, Math.max(0, Math.round(755 - estimatedViewportH)))
      : 0;

  // Keep baseline layout completely untouched when it already fits; only adjust if portrait viewport overflows
  const [reduction, setReduction] = useState(initialReduction);
  const [greetingHeight, setGreetingHeight] = useState(70);
  const viewportHeightRef = useRef<number | null>(null);
  const cardsEndYRef = useRef<number | null>(null);

  const m = useMemo(
    () => computeHomeMetrics(reduction, windowWidth, insets.top, insets.bottom, greetingHeight),
    [reduction, windowWidth, insets.top, insets.bottom, greetingHeight]
  );

  const reconcileLayout = useCallback(() => {
    const vpH = viewportHeightRef.current;
    const cardsEndY = cardsEndYRef.current;
    if (vpH === null || cardsEndY === null) return;

    // Landscape or very short split-screen windows stay cleanly scrollable instead of over-compressing
    if (vpH < MIN_ONE_FRAME_VIEWPORT_H) {
      setReduction(0);
      return;
    }

    setReduction((prev) => {
      if (prev === 0) {
        // Trigger adjustment only if cards actually exceed usable viewport height
        if (cardsEndY + 4 <= vpH + 2) return 0;
        return Math.min(320, Math.round(cardsEndY + 10 - vpH));
      }
      const residual = cardsEndY + 10 - vpH;
      if (Math.abs(residual) <= 2) return prev;
      const currentMax = computeHomeMetrics(
        prev,
        windowWidth,
        insets.top,
        insets.bottom,
        greetingHeight
      ).maxReduction;
      const cap = Math.max(prev, currentMax);
      const next = Math.max(0, Math.min(cap, Math.round(prev + residual)));
      return Math.abs(next - prev) <= 1 ? prev : next;
    });
  }, [windowWidth, insets.top, insets.bottom, greetingHeight]);

  const mountedDimensionsRef = useRef(false);
  useEffect(() => {
    if (!mountedDimensionsRef.current) {
      mountedDimensionsRef.current = true;
      return;
    }
    setReduction(initialReduction);
  }, [initialReduction]);

  const handleViewportLayout = useCallback(
    (e: LayoutChangeEvent) => {
      viewportHeightRef.current = Math.floor(e.nativeEvent.layout.height);
      reconcileLayout();
    },
    [reconcileLayout]
  );

  const handleGreetingLayout = useCallback((e: LayoutChangeEvent) => {
    const h = Math.ceil(e.nativeEvent.layout.height);
    if (h > 0) {
      setGreetingHeight((prev) => (Math.abs(prev - h) <= 2 ? prev : h));
    }
  }, []);

  const handlePracticesLayout = useCallback(
    (e: LayoutChangeEvent) => {
      cardsEndYRef.current = Math.ceil(e.nativeEvent.layout.y + e.nativeEvent.layout.height);
      reconcileLayout();
    },
    [reconcileLayout]
  );

  // Dynamic practice counts matching catalog tabs (excluding legacy compatibility aliases)
  const breatheCount = TECHNIQUES.filter((t) => t.id !== 'coherent').length;
  const meditateCount = MEDITATIONS.filter((m) => m.id !== 'focused-attention').length;

  // Keep recent session always in sync when returning to Home
  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh])
  );

  const handleStartSession = (url: string) => {
    if (!canNavigate()) return;
    router.push(url as any);
  };

  return (
    <View
      onLayout={handleViewportLayout}
      className="flex-1 bg-zen-cream"
      style={{ flex: 1, backgroundColor: '#F7F5EE' }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        bounces={!m.isAdjusted}
        overScrollMode={m.isAdjusted ? 'never' : 'auto'}
        contentContainerStyle={{
          paddingBottom: m.scrollPadBottom,
        }}>
        {/* ── 1. Top Landscape Artwork Banner ───────────────────────── */}
        <View
          className="w-full relative overflow-hidden"
          style={{ width: '100%', height: m.bannerHeight, position: 'relative' }}>
          <Image
            source={LAKE_IMAGE}
            style={{ width: '100%', height: '100%' }}
            contentFit="cover"
            contentPosition={m.bannerHeight < 360 ? { top: '52%', left: '50%' } : 'center'}
            priority="high"
          />

          {/* Full-banner Ambient Zen Mist Veil (Airy pastel watercolor wash matching Breathe & Meditate flow) */}
          <View
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: 'rgba(247, 245, 238, 0.28)',
            }}
            pointerEvents="none"
          />

          {/* Soft Top Morning Mist Scrim (Protects greeting legibility while keeping sky clouds airy) */}
          <LinearGradient
            colors={['rgba(247, 245, 238, 0.40)', 'rgba(247, 245, 238, 0.12)', 'transparent']}
            style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 115 }}
            pointerEvents="none"
          />

          {/* Soft Bottom Horizon Blend into Zen Cream (Smoothly reveals boat & reflections above card) */}
          <LinearGradient
            colors={['transparent', 'rgba(247, 245, 238, 0.50)', '#F7F5EE']}
            style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: m.bottomFadeHeight }}
            pointerEvents="none"
          />

          {/* ── Top Right Settings Button ──────────────────────── */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open settings"
            hitSlop={8}
            onPress={() => {
              if (!canNavigate()) return;
              haptics.tick();
              router.push('/settings');
            }}
            className="active:opacity-70"
            style={{
              position: 'absolute',
              top: m.settingsTop,
              right: 20,
              width: 40,
              height: 40,
              borderRadius: 20,
              backgroundColor: 'rgba(247, 245, 238, 0.72)',
              borderWidth: 1,
              borderColor: 'rgba(80, 88, 78, 0.16)',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 10,
            }}>
            <SettingsIcon size={20} color="#4E5C50" />
          </Pressable>

          {/* Centered Time-Aware Greeting over serene landscape (Refined Editorial Serif) */}
          <View
            onLayout={handleGreetingLayout}
            className="absolute inset-x-0 items-center justify-center"
            style={{
              position: 'absolute',
              top: m.greetingTop,
              left: 0,
              right: 0,
              paddingHorizontal: m.greetingPadH,
              alignItems: 'center',
            }}>
            <Text
              className="text-center"
              maxFontSizeMultiplier={1.15}
              adjustsFontSizeToFit
              minimumFontScale={0.82}
              numberOfLines={1}
              style={{
                fontFamily: 'serif',
                fontSize: m.greetingTitleSize,
                lineHeight: m.greetingTitleLine,
                fontWeight: '400',
                color: '#2C3E32',
                letterSpacing: -0.2,
                paddingBottom: 2,
              }}>
              {greeting.title}
            </Text>
            <Text
              className="text-center px-4"
              maxFontSizeMultiplier={1.2}
              style={{
                color: '#50584E',
                fontSize: m.greetingSubSize,
                fontWeight: '400',
                marginTop: 4,
                letterSpacing: 0.1,
                lineHeight: m.greetingSubLine,
              }}>
              {greeting.subtitle}
            </Text>
          </View>
        </View>

        {/* ── 2. Hero: Recent / Daily Starter Practice Card ───────── */}
        <View className="px-5" style={{ marginTop: -m.heroOverlap, zIndex: 10 }}>
          <RecentPracticeCard
            recent={recent}
            isNewUser={isNewUser}
            onPressSession={handleStartSession}
          />
        </View>

        {/* ── 3. Dual Practice Exploration Cards (Side-by-Side) ───── */}
        <View onLayout={handlePracticesLayout} className="px-5" style={{ marginTop: m.practicesGapTop }}>
          <Text
            className="text-zen-charcoal text-xl font-semibold px-0.5"
            style={{
              fontFamily: 'serif',
              fontSize: 19,
              fontWeight: '600',
              color: '#222522',
              marginBottom: m.practicesLabelMb,
            }}>
            Practices
          </Text>

          <View className="flex-row gap-3">
            {/* 1. Breathe Card */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Breathe. Rhythms to calm your nervous system. ${breatheCount} practices available.`}
              onPress={() => {
                haptics.tick();
                router.navigate('/(tabs)/breathe');
              }}
              className="flex-1 active:scale-[0.985]">
              <Card
                className="items-center justify-between"
                style={{
                  minHeight: m.dualCardMinH,
                  paddingVertical: m.dualCardPadV,
                  paddingHorizontal: m.dualCardPadH,
                  borderRadius: 20,
                  backgroundColor: '#FFFFFF',
                  borderWidth: 1,
                  borderColor: '#EAE6DB',
                  shadowColor: '#32281E',
                  shadowOffset: { width: 0, height: 3 },
                  shadowOpacity: 0.04,
                  shadowRadius: 8,
                  elevation: 1,
                }}>
                <Badge color="sage" size={m.dualBadgeSize} style={{ marginBottom: m.dualBadgeMb }}>
                  <BreathTabIcon size={m.dualIconSize} color="#4E7158" />
                </Badge>
                <Text
                  className="text-zen-charcoal text-base font-semibold"
                  maxFontSizeMultiplier={1.2}
                  numberOfLines={1}
                  style={{ fontFamily: 'serif', fontSize: 17, fontWeight: '600', color: '#222522' }}>
                  Breathe
                </Text>
                <Text
                  className="text-zen-muted text-xs text-center mt-0.5 leading-4"
                  maxFontSizeMultiplier={1.2}
                  style={{
                    color: '#6B7068',
                    fontSize: m.dualDescSize,
                    lineHeight: m.dualDescLine,
                    marginBottom: m.dualDescMb,
                  }}
                  numberOfLines={m.isAdjusted ? 2 : undefined}>
                  Rhythms to calm your nervous system
                </Text>

                {/* Footer Count & Chevron */}
                <View
                  className="flex-row items-center justify-between w-full pt-2 border-t border-zen-border/60"
                  style={{ borderTopWidth: 1, borderTopColor: '#EAE6DB', width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Text
                    maxFontSizeMultiplier={1.2}
                    numberOfLines={1}
                    className="text-[11px] font-semibold text-zen-dim"
                    style={{ color: '#4E7158', fontSize: 11, fontWeight: '600' }}>
                    {breatheCount} practices
                  </Text>
                  <ChevronRightIcon size={13} color="#9BA098" />
                </View>
              </Card>
            </Pressable>

            {/* 2. Meditate Card */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Meditate. Practices for inner peace and presence. ${meditateCount} practices available.`}
              onPress={() => {
                haptics.tick();
                router.navigate('/(tabs)/meditate');
              }}
              className="flex-1 active:scale-[0.985]">
              <Card
                className="items-center justify-between"
                style={{
                  minHeight: m.dualCardMinH,
                  paddingVertical: m.dualCardPadV,
                  paddingHorizontal: m.dualCardPadH,
                  borderRadius: 20,
                  backgroundColor: '#FFFFFF',
                  borderWidth: 1,
                  borderColor: '#EAE6DB',
                  shadowColor: '#32281E',
                  shadowOffset: { width: 0, height: 3 },
                  shadowOpacity: 0.04,
                  shadowRadius: 8,
                  elevation: 1,
                }}>
                <Badge color="peach" size={m.dualBadgeSize} style={{ marginBottom: m.dualBadgeMb }}>
                  <MeditateTabIcon size={m.dualIconSize} color="#B36D48" />
                </Badge>
                <Text
                  className="text-zen-charcoal text-base font-semibold"
                  maxFontSizeMultiplier={1.2}
                  numberOfLines={1}
                  style={{ fontFamily: 'serif', fontSize: 17, fontWeight: '600', color: '#222522' }}>
                  Meditate
                </Text>
                <Text
                  className="text-zen-muted text-xs text-center mt-0.5 leading-4"
                  maxFontSizeMultiplier={1.2}
                  style={{
                    color: '#6B7068',
                    fontSize: m.dualDescSize,
                    lineHeight: m.dualDescLine,
                    marginBottom: m.dualDescMb,
                  }}
                  numberOfLines={m.isAdjusted ? 2 : undefined}>
                  Practices for inner peace & presence
                </Text>

                {/* Footer Count & Chevron */}
                <View
                  className="flex-row items-center justify-between w-full pt-2 border-t border-zen-border/60"
                  style={{ borderTopWidth: 1, borderTopColor: '#EAE6DB', width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Text
                    maxFontSizeMultiplier={1.2}
                    numberOfLines={1}
                    className="text-[11px] font-semibold text-zen-dim"
                    style={{ color: '#B36D48', fontSize: 11, fontWeight: '600' }}>
                    {meditateCount} practices
                  </Text>
                  <ChevronRightIcon size={13} color="#9BA098" />
                </View>
              </Card>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
