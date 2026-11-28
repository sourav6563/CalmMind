import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';

export async function safeActivateKeepAwake(tag = 'calmmind-session'): Promise<void> {
  try {
    await activateKeepAwakeAsync(tag);
  } catch {
    // Graceful no-op on clients without native keep-awake support
  }
}

export async function safeDeactivateKeepAwake(tag = 'calmmind-session'): Promise<void> {
  try {
    await deactivateKeepAwake(tag);
  } catch {
    // Graceful no-op
  }
}
