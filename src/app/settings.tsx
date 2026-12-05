import Constants from "expo-constants";
import * as Device from "expo-device";
import { Image } from "expo-image";
import { router } from "expo-router";
import React from "react";
import {
  Alert,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Share,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  BackArrowIcon,
  ChevronRightIcon,
  DocIcon,
  LockIcon,
  MailIcon,
  ShareIcon,
  StarIcon,
} from "@/components/icons/ui-icons";
import { Card } from "@/components/ui/card";

const PACKAGE_NAME = "com.sourav.calmmind";
const PLAY_STORE_URL = `https://play.google.com/store/apps/details?id=${PACKAGE_NAME}`;
const PLAY_STORE_MARKET_URI = `market://details?id=${PACKAGE_NAME}`;
const PRIVACY_URL = "https://calmmind.live/privacy";
const TERMS_URL = "https://calmmind.live/terms";
const FEEDBACK_EMAIL = "support@calmmind.live";

function getAppVersionLabel(): { version: string; buildNumber?: string | number } {
  const version = Constants.expoConfig?.version ?? "1.0.0";
  const buildNumber =
    Platform.OS === "android"
      ? Constants.expoConfig?.android?.versionCode
      : Platform.OS === "ios"
        ? Constants.expoConfig?.ios?.buildNumber
        : undefined;
  return { version, buildNumber };
}

function getReadableDeviceSummary(): { device: string; os: string } {
  const manufacturer = Device.manufacturer?.trim();
  const model = (Device.modelName ?? Device.brand)?.trim();
  const baseDevice =
    manufacturer && model
      ? model.toLowerCase().startsWith(manufacturer.toLowerCase())
        ? model
        : `${manufacturer} ${model}`
      : (model ?? manufacturer ?? "Unknown device");
  const device = Device.isDevice ? baseDevice : `${baseDevice} (Emulator)`;

  const osLabel =
    Platform.OS === "android"
      ? "Android"
      : Platform.OS === "ios"
        ? "iOS"
        : Platform.OS;
  const osVersion = Device.osVersion?.trim();
  const apiLevel =
    Platform.OS === "android"
      ? (Device.platformApiLevel ?? Platform.Version)
      : undefined;

  const os = [
    osLabel,
    osVersion,
    apiLevel !== undefined ? `(API ${apiLevel})` : null,
  ]
    .filter(Boolean)
    .join(" ");

  return { device, os };
}

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const { version: appVersion, buildNumber } = getAppVersionLabel();

  const handleOpenPlayStore = async () => {
    try {
      if (Platform.OS === "android") {
        try {
          await Linking.openURL(PLAY_STORE_MARKET_URI);
          return;
        } catch {
          // Fall back to HTTPS Play Store listing when Play Store app URI is unavailable
        }
      }
      await Linking.openURL(PLAY_STORE_URL);
    } catch {
      Alert.alert(
        "CalmMind on Google Play",
        "Could not open Google Play Store on this device.",
      );
    }
  };

  const handleSendFeedback = async () => {
    const { device, os } = getReadableDeviceSummary();
    const subject = encodeURIComponent(`CalmMind Feedback (v${appVersion})`);
    const body = encodeURIComponent(
      [
        "",
        "",
        "---",
        `App: CalmMind v${appVersion}${buildNumber !== undefined ? ` (${buildNumber})` : ""}`,
        `Device: ${device}`,
        `OS: ${os}`,
      ].join("\n"),
    );
    const mailto = `mailto:${FEEDBACK_EMAIL}?subject=${subject}&body=${body}`;
    try {
      await Linking.openURL(mailto);
    } catch {
      Alert.alert(
        "Send Feedback",
        `Please email us directly at ${FEEDBACK_EMAIL}`,
      );
    }
  };

  const handleShareApp = async () => {
    try {
      await Share.share({
        title: "CalmMind",
        message:
          "CalmMind — A simple, peaceful breathing and meditation app.\n" +
          PLAY_STORE_URL,
      });
    } catch {
      // User dismissed share sheet
    }
  };

  const handleOpenPrivacy = () => {
    Linking.openURL(PRIVACY_URL).catch(() => {
      Alert.alert(
        "Privacy Policy",
        "CalmMind is private, ad-free, and collects zero personal data. Visit calmmind.live/privacy for details.",
      );
    });
  };

  const handleOpenTerms = () => {
    Linking.openURL(TERMS_URL).catch(() => {
      Alert.alert(
        "Terms & Disclaimer",
        "CalmMind is intended for relaxation and wellness. Visit calmmind.live/terms for details.",
      );
    });
  };

  return (
    <View
      className="flex-1 bg-zen-cream"
      style={{ flex: 1, backgroundColor: "#F7F5EE" }}
    >
      {/* ── Top Bar ─────────────────────────────────────────── */}
      <View
        className="border-b border-[#DFDACE]/40"
        style={{
          paddingTop: insets.top + 8,
          borderBottomWidth: 1,
          borderBottomColor: "rgba(223, 218, 206, 0.4)",
        }}
      >
        <View
          className="px-5 pb-3 flex-row items-center justify-between w-full max-w-lg self-center"
          style={{ paddingHorizontal: 20 }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            hitSlop={10}
            onPress={() => {
              if (router.canGoBack()) {
                router.back();
              } else {
                router.replace("/(tabs)");
              }
            }}
            className="w-11 h-11 rounded-full items-center justify-center -ml-2 active:opacity-60"
          >
            <BackArrowIcon size={20} color="#222522" />
          </Pressable>

          <Text
            className="text-zen-charcoal text-xl font-semibold"
            style={{
              fontFamily: "serif",
              fontSize: 20,
              fontWeight: "600",
              color: "#222522",
              letterSpacing: 0.2,
            }}
          >
            Settings
          </Text>

          {/* Balance spacer */}
          <View className="w-11" />
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 20,
          paddingBottom: Math.max(insets.bottom + 24, 40),
        }}
      >
        <View className="w-full max-w-lg self-center">
        {/* Unified Clean Settings Card */}
        <Card
          className="overflow-hidden p-0 bg-white border border-[#E9E5DC]"
          style={{ borderRadius: 20 }}
        >
          {/* Row 1: Send Feedback (Direct Email) */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Send feedback by email"
            onPress={handleSendFeedback}
            className="flex-row items-center justify-between p-4 active:bg-zen-cream/40"
            style={{
              paddingVertical: 14,
              paddingHorizontal: 16,
              borderBottomWidth: 1,
              borderBottomColor: "#F2EFE8",
            }}
          >
            <View
              className="flex-row items-center flex-1 pr-3"
              style={{ flex: 1, paddingRight: 12 }}
            >
              <View
                className="w-9 h-9 rounded-full items-center justify-center mr-3.5"
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  backgroundColor: "#F2EFE7",
                  alignItems: "center",
                  justifyContent: "center",
                  marginRight: 14,
                }}
              >
                <MailIcon size={18} color="#4E7158" />
              </View>
              <View className="flex-1" style={{ flex: 1 }}>
                <Text
                  className="text-zen-charcoal text-base font-medium"
                  style={{
                    fontSize: 15,
                    fontWeight: "600",
                    color: "#222522",
                  }}
                >
                  Send feedback
                </Text>
                <Text
                  style={{
                    fontSize: 12,
                    color: "#8C9289",
                    marginTop: 1,
                  }}
                >
                  Email support
                </Text>
              </View>
            </View>

            <ChevronRightIcon size={16} color="#A6ABA2" />
          </Pressable>

          {/* Row 2: Rate on Play Store (Google Play) */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Rate on Google Play"
            onPress={handleOpenPlayStore}
            className="flex-row items-center justify-between p-4 active:bg-zen-cream/40"
            style={{
              paddingVertical: 13,
              paddingHorizontal: 16,
              borderBottomWidth: 1,
              borderBottomColor: "#F2EFE8",
            }}
          >
            <View
              className="flex-row items-center flex-1 pr-3"
              style={{ flex: 1, paddingRight: 12 }}
            >
              <View
                className="w-9 h-9 rounded-full items-center justify-center mr-3.5"
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  backgroundColor: "#F2EFE7",
                  alignItems: "center",
                  justifyContent: "center",
                  marginRight: 14,
                }}
              >
                <StarIcon size={18} color="#4E7158" />
              </View>
              <View className="flex-1" style={{ flex: 1 }}>
                <Text
                  className="text-zen-charcoal text-base font-medium"
                  style={{
                    fontSize: 15,
                    fontWeight: "600",
                    color: "#222522",
                  }}
                >
                  Rate on Play Store
                </Text>
                <Text
                  style={{
                    fontSize: 12,
                    color: "#8C9289",
                    marginTop: 1,
                  }}
                >
                  Leave a review
                </Text>
              </View>
            </View>

            <ChevronRightIcon size={16} color="#A6ABA2" />
          </Pressable>

          {/* Row 3: Share App */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Share app"
            onPress={handleShareApp}
            className="flex-row items-center justify-between p-4 active:bg-zen-cream/40"
            style={{
              paddingVertical: 13,
              paddingHorizontal: 16,
              borderBottomWidth: 1,
              borderBottomColor: "#F2EFE8",
            }}
          >
            <View
              className="flex-row items-center flex-1 pr-3"
              style={{ flex: 1, paddingRight: 12 }}
            >
              <View
                className="w-9 h-9 rounded-full items-center justify-center mr-3.5"
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  backgroundColor: "#F2EFE7",
                  alignItems: "center",
                  justifyContent: "center",
                  marginRight: 14,
                }}
              >
                <ShareIcon size={17} color="#4E7158" />
              </View>
              <View className="flex-1" style={{ flex: 1 }}>
                <Text
                  className="text-zen-charcoal text-base font-medium"
                  style={{
                    fontSize: 15,
                    fontWeight: "600",
                    color: "#222522",
                  }}
                >
                  Share app
                </Text>
                <Text
                  style={{
                    fontSize: 12,
                    color: "#8C9289",
                    marginTop: 1,
                  }}
                >
                  Share with friends
                </Text>
              </View>
            </View>

            <ChevronRightIcon size={16} color="#A6ABA2" />
          </Pressable>

          {/* Row 4: Privacy Policy */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Privacy Policy"
            onPress={handleOpenPrivacy}
            className="flex-row items-center justify-between p-4 active:bg-zen-cream/40"
            style={{
              paddingVertical: 13,
              paddingHorizontal: 16,
              borderBottomWidth: 1,
              borderBottomColor: "#F2EFE8",
            }}
          >
            <View
              className="flex-row items-center flex-1 pr-3"
              style={{ flex: 1, paddingRight: 12 }}
            >
              <View
                className="w-9 h-9 rounded-full items-center justify-center mr-3.5"
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  backgroundColor: "#F2EFE7",
                  alignItems: "center",
                  justifyContent: "center",
                  marginRight: 14,
                }}
              >
                <LockIcon size={18} color="#4E7158" />
              </View>
              <View className="flex-1" style={{ flex: 1 }}>
                <Text
                  className="text-zen-charcoal text-base font-medium"
                  style={{
                    fontSize: 15,
                    fontWeight: "600",
                    color: "#222522",
                  }}
                >
                  Privacy Policy
                </Text>
                <Text
                  style={{
                    fontSize: 12,
                    color: "#8C9289",
                    marginTop: 1,
                  }}
                >
                  No data collected
                </Text>
              </View>
            </View>

            <ChevronRightIcon size={16} color="#A6ABA2" />
          </Pressable>

          {/* Row 5: Terms of Service */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Terms of Service"
            onPress={handleOpenTerms}
            className="flex-row items-center justify-between p-4 active:bg-zen-cream/40"
            style={{
              paddingVertical: 13,
              paddingHorizontal: 16,
            }}
          >
            <View
              className="flex-row items-center flex-1 pr-3"
              style={{ flex: 1, paddingRight: 12 }}
            >
              <View
                className="w-9 h-9 rounded-full items-center justify-center mr-3.5"
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  backgroundColor: "#F2EFE7",
                  alignItems: "center",
                  justifyContent: "center",
                  marginRight: 14,
                }}
              >
                <DocIcon size={18} color="#4E7158" />
              </View>
              <View className="flex-1" style={{ flex: 1 }}>
                <Text
                  className="text-zen-charcoal text-base font-medium"
                  style={{
                    fontSize: 15,
                    fontWeight: "600",
                    color: "#222522",
                  }}
                >
                  Terms of Service
                </Text>
                <Text
                  style={{
                    fontSize: 12,
                    color: "#8C9289",
                    marginTop: 1,
                  }}
                >
                  Terms of use
                </Text>
              </View>
            </View>

            <ChevronRightIcon size={16} color="#A6ABA2" />
          </Pressable>
        </Card>

        {/* ── Footer ───────────────────────────────────────── */}
        <View className="items-center mt-8 mb-4">
          <Image
            source={require("@/assets/images/brand-mark.png")}
            style={{ width: 36, height: 36, marginBottom: 8 }}
            contentFit="contain"
            accessibilityIgnoresInvertColors
          />

          <Text
            style={{
              fontFamily: "serif",
              fontSize: 14,
              fontWeight: "600",
              color: "#3D423B",
            }}
          >
            CalmMind
          </Text>

          <Text
            style={{
              fontSize: 12,
              color: "#888E84",
              marginTop: 3,
            }}
          >
            Version {appVersion}
          </Text>
        </View>
        </View>
      </ScrollView>
    </View>
  );
}
