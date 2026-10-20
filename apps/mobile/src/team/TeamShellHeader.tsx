import { View } from 'react-native';
import { Txt } from '../design/components/Txt';
import { footballDisplayName } from '../design/footballLanguage';
import { useProductSurface } from '../design/ProductSurfaceProvider';
import { tokens } from '../design/tokens';
import { useProduct } from '../product/ProductProvider';
import { TeamAreaNav, type TeamAreaLabel } from './TeamAreaNav';

export function TeamShellHeader({
  active,
  detail,
}: {
  readonly active: TeamAreaLabel;
  readonly detail?: string;
}) {
  const product = useProduct();
  const surface = useProductSurface();
  const organizationId =
    product.preferences?.organizationId ??
    product.roster?.meta.organizationId ??
    null;
  const clubName = footballDisplayName(
    product.directory?.organizations.find(
      (organization) => organization.organizationId === organizationId,
    )?.name ?? 'Team',
  );
  const clubMark = clubName.split(/\s+/)[0] ?? clubName;

  return (
    <>
      <View
        style={{
          gap: tokens.space.xxs,
          paddingTop: tokens.space.xxs,
          paddingBottom: tokens.space.sm,
          borderBottomWidth: tokens.hairlineWidth,
          borderBottomColor: surface.hairline,
        }}
      >
        <Txt
          variant="overline"
          style={{ color: surface.section, letterSpacing: 0.2 }}
        >
          {clubMark.toUpperCase()} FOOTBALL OPERATIONS
        </Txt>
        <Txt
          variant="display"
          style={{ fontSize: 30, lineHeight: 34, color: surface.text }}
        >
          {active.toUpperCase()}
        </Txt>
        <Txt variant="caption" tone="dim">
          {detail ?? `${product.roster?.rows.length ?? 0} players`}
        </Txt>
      </View>
      <TeamAreaNav active={active} />
    </>
  );
}
