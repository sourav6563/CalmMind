import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState, LayoutChangeEvent, Platform, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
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

const MIN_PORTRAIT_ONE_FRAME_H = 480;

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function lerpInt(start: number, end: number, t: number): number {
  return Math.round(start + (end - start) * clamp(t, 0, 1));
}

function computeHomeMetrics(
  usableH: number,
  windowWidth: number,
  windowHeight: number,
  insetTop: number,
  greetingHeight: number,
  measuredCardsH: number | null
) {
  const isLandscapeOrSplit = usableH < MIN_PORTRAIT_ONE_FRAME_H || windowWidth > windowHeight;
  const isTabletWidth = windowWidth >= 600;

  if (isLandscapeOrSplit) {
    const bannerHeight = clamp(Math.round(usableH * 0.46), 210, 320);
    return {
      shouldLockBounce: false,
      bannerHeight,
      topFadeHeight: Math.max(120, insetTop + 106),
      bottomFadeHeight: Math.max(82, Math.round(bannerHeight * 0.25)),
      settingsTop: insetTop + 10,
      greetingTop: insetTop + 36,
      greetingPadH: windowWidth < 460 ? 52 : 24,
      greetingTitleSize: 31,
      greetingTitleLine: 40,
      greetingSubSize: 13.5,
      greetingSubLine: 19,
      heroOverlap: 26,
      recentPadV: 13,
      practicesGapTop: 16,
      practicesLabelMb: 10,
      dualCardMinH: 148,
      dualCardPadV: 13,
      dualCardPadH: 14,
      dualBadgeSize: 40,
      dualBadgeMb: 7,
      dualIconSize: 21,
      dualDescMb: 8,
      dualDescSize: 11.5,
      dualDescLine: 15,
      scrollPadBottom: 28,
    };
  }

  // Smooth continuous scale across all portrait phone heights (520dp compact -> 860dp+ large)
  const t = clamp((usableH - 520) / (860 - 520), 0, 1);

  const heroOverlap = lerpInt(24, 32, t);
  const recentPadV = lerpInt(12, 14, t);
  const practicesGapTop = lerpInt(14, 22, t);
  const practicesLabelMb = lerpInt(8, 11, t);
  const dualCardMinH = lerpInt(140, 156, t);
  const dualCardPadV = lerpInt(12, 14, t);
  const dualCardPadH = windowWidth < 360 ? 11 : 14;
  const dualBadgeSize = lerpInt(38, 42, t);
  const dualBadgeMb = lerpInt(6, 7, t);
  const dualIconSize = lerpInt(20, 22, t);
  const dualDescMb = lerpInt(7, 10, t);
  const dualDescSize = t < 0.35 ? 11 : 11.5;
  const dualDescLine = t < 0.35 ? 14.5 : 15.5;
  const bottomBreathing = lerpInt(24, 42, t);

  const estimatedCardsBlockH =
    recentPadV * 2 + 56 + practicesGapTop + (24 + practicesLabelMb) + dualCardMinH;
  const effectiveCardsBlockH = measuredCardsH ?? estimatedCardsBlockH;
  const netBelowBannerH = Math.max(180, effectiveCardsBlockH - heroOverlap);

  const settingsOffset = lerpInt(8, 12, t);
  const greetingOffset = lerpInt(38, 60, t);
  const clearsSettingsVertically = greetingOffset >= settingsOffset + 40;
  const greetingPadH = !clearsSettingsVertically && windowWidth < 375 ? 52 : 24;
  const greetingTitleSize = lerpInt(29, 36, t);
  const greetingTitleLine = Math.round(greetingTitleSize * 1.28);
  const greetingSubSize = t < 0.3 ? 12.5 : t < 0.65 ? 13.5 : 14;
  const greetingSubLine = t < 0.3 ? 17.5 : t < 0.65 ? 19 : 20;

  const minBannerHeight = Math.max(
    212,
    insetTop + greetingOffset + greetingHeight + heroOverlap + 16
  );
  const maxBannerHeight = isTabletWidth
    ? Math.min(480, Math.round(usableH * 0.50))
    : Math.min(510, Math.round(usableH * 0.58));

  const targetBannerH = usableH - netBelowBannerH - bottomBreathing;
  const bannerHeight = clamp(Math.round(targetBannerH), minBannerHeight, Math.max(minBannerHeight, maxBannerHeight));
  const fitsInViewport = bannerHeight + netBelowBannerH + bottomBreathing <= usableH + 2;

  return {
    shouldLockBounce: fitsInViewport,
    bannerHeight,
    topFadeHeight: Math.max(120, Math.round(insetTop + greetingOffset + greetingHeight + 12)),
    bottomFadeHeight: clamp(Math.round(bannerHeight * 0.25), 82, 126),
    settingsTop: insetTop + settingsOffset,
    greetingTop: insetTop + greetingOffset,
    greetingPadH,
    greetingTitleSize,
    greetingTitleLine,
    greetingSubSize,
    greetingSubLine,
    heroOverlap,
    recentPadV,
    practicesGapTop,
    practicesLabelMb,
    dualCardMinH,
    dualCardPadV,
    dualCardPadH,
    dualBadgeSize,
    dualBadgeMb,
    dualIconSize,
    dualDescMb,
    dualDescSize,
    dualDescLine,
    scrollPadBottom: bottomBreathing,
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
  const { recent, savedTiming, isNewUser, loading, refresh } = useRecentSession();
  const [greeting, setGreeting] = useState(() => getGreeting());
  const syncGreeting = useCallback(() => {
    const next = getGreeting();
    setGreeting((prev) => (prev.title === next.title ? prev : next));
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        syncGreeting();
      }
    });
    return () => {
      sub.remove();
    };
  }, [syncGreeting]);

  const tabBarPadBottom =
    Platform.OS === 'ios'
      ? Math.max(insets.bottom, 16)
      : insets.bottom > 0
        ? insets.bottom + 6
        : 10;
  const estimatedUsableH = Math.max(320, windowHeight - (54 + tabBarPadBottom));

  const [measuredViewportH, setMeasuredViewportH] = useState<number | null>(null);
  const [measuredCardsH, setMeasuredCardsH] = useState<number | null>(null);
  const [greetingHeight, setGreetingHeight] = useState(70);

  const usableH = measuredViewportH ?? estimatedUsableH;

  const m = useMemo(
    () =>
      computeHomeMetrics(
        usableH,
        windowWidth,
        windowHeight,
        insets.top,
        greetingHeight,
        measuredCardsH
      ),
    [usableH, windowWidth, windowHeight, insets.top, greetingHeight, measuredCardsH]
  );

  const handleViewportLayout = useCallback((e: LayoutChangeEvent) => {
    const h = Math.floor(e.nativeEvent.layout.height);
    if (h > 0) {
      setMeasuredViewportH((prev) => {
        const baseline = prev ?? estimatedUsableH;
        return Math.abs(baseline - h) <= 4 ? prev : h;
      });
    }
  }, [estimatedUsableH]);

  const handleGreetingLayout = useCallback((e: LayoutChangeEvent) => {
    const h = Math.ceil(e.nativeEvent.layout.height);
    if (h > 0) {
      setGreetingHeight((prev) => (Math.abs(prev - h) <= 2 ? prev : h));
    }
  }, []);

  const handleCardsSectionLayout = useCallback((e: LayoutChangeEvent) => {
    const h = Math.ceil(e.nativeEvent.layout.height);
    if (h > 0) {
      setMeasuredCardsH((prev) => (prev !== null && Math.abs(prev - h) <= 3 ? prev : h));
    }
  }, []);

  // Dynamic practice counts matching catalog tabs (excluding legacy compatibility aliases)
  const breatheCount = TECHNIQUES.filter((t) => t.id !== 'coherent').length;
  const meditateCount = MEDITATIONS.filter((m) => m.id !== 'focused-attention').length;

  // Keep recent session & time-of-day greeting synced only while Home tab is focused
  useFocusEffect(
    useCallback(() => {
      void refresh();
      syncGreeting();
      const timer = setInterval(syncGreeting, 60_000);
      return () => {
        clearInterval(timer);
      };
    }, [refresh, syncGreeting])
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
        bounces={!m.shouldLockBounce}
        overScrollMode={m.shouldLockBounce ? 'never' : 'auto'}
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
            colors={['rgba(247, 245, 238, 0.36)', 'rgba(247, 245, 238, 0.14)', 'transparent']}
            style={{ position: 'absolute', top: 0, left: 0, right: 0, height: m.topFadeHeight }}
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

        {/* ── 2–3. Recent Practice & Dual Exploration Cards ─────────── */}
        <View
          onLayout={handleCardsSectionLayout}
          className="px-5 w-full self-center"
          style={{ marginTop: -m.heroOverlap, zIndex: 10, maxWidth: 560 }}>
          <RecentPracticeCard
            recent={recent}
            savedTiming={savedTiming}
            isNewUser={isNewUser}
            loading={loading}
            onPressSession={handleStartSession}
            cardPadV={m.recentPadV}
          />

          {/* ── 3. Dual Practice Exploration Cards (Side-by-Side) ───── */}
          <View style={{ marginTop: m.practicesGapTop }}>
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
                <View className="items-center w-full">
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
                    numberOfLines={2}>
                    Rhythms to calm your nervous system
                  </Text>
                </View>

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
                <View className="items-center w-full">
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
                    numberOfLines={2}>
                    Practices for inner peace & presence
                  </Text>
                </View>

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
        </View>
      </ScrollView>
    </View>
  );
}
