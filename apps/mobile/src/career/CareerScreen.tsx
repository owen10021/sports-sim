import { Redirect, useRouter, type Href } from 'expo-router';
import { View } from 'react-native';
import { Screen } from '../design/components/Screen';
import { tokens } from '../design/tokens';
import { useProduct } from '../product/ProductProvider';
import {
  CareerAuthorityGrid,
  CareerHistoryPanel,
  CareerIdentityCard,
} from './CareerDashboard';
import { buildCareerModel } from './careerModel';

const LAUNCH = '/' as unknown as Href;
const HISTORY = '/league/history' as unknown as Href;
const ORGANIZATION = '/front-office/organization' as unknown as Href;

export function CareerScreen() {
  const product = useProduct();
  const router = useRouter();
  const preferences = product.preferences;
  const directory = product.directory;
  const view = product.view;
  const organizationMap = product.organizationMap();
  const historyIndex = product.historyIndex();

  if (
    product.setup.phase === 'franchise_required' ||
    product.setup.phase === 'career_required'
  )
    return <Redirect href={LAUNCH} />;

  if (
    preferences === null ||
    directory === null ||
    view === null ||
    view.simDate === null ||
    organizationMap === null ||
    historyIndex === null
  )
    return (
      <Screen surface="personnel">
        <View />
      </Screen>
    );

  const model = buildCareerModel({
    preferences,
    directory,
    organizationMap,
    historyIndex,
    view: { simDate: view.simDate },
  });

  return (
    <Screen surface="personnel">
      <View style={{ gap: tokens.space.lg }}>
        <CareerIdentityCard
          gmName={model.gmName}
          clubName={model.clubName}
          roleTitle={model.roleTitle}
          simDate={model.simDate}
        />

        <CareerAuthorityGrid
          rows={model.authority}
          onOpenOrganization={() => router.push(ORGANIZATION)}
        />

        <CareerHistoryPanel
          rows={model.history}
          onOpenHistory={() => router.push(HISTORY)}
        />
      </View>
    </Screen>
  );
}
