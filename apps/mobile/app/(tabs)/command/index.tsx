import { Redirect, type Href } from 'expo-router';

const TODAY = '/today' as unknown as Href;

export default function CommandRoute() {
  return <Redirect href={TODAY} />;
}
