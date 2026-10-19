import type { Href } from 'expo-router';
import { WelcomeFlow } from '../src/onboarding/WelcomeFlow';

// The Expo dev server writes the typed-route declarations into a git-ignored file, and its
// contents differ from machine to machine. The app's home is the Command tab (/command),
// declared once here as a plain Href so the type check does not depend on that file.
const HOME = '/command' as unknown as Href;

/** The launch gate: sting, first-launch onboarding, then the Command Center. */
export default function Index() {
  return <WelcomeFlow home={HOME} />;
}
