import { NF_GM_E, NF_ORG_E, PACKAGE_E_FIXTURE_ID } from './packageEScenario';
import type { PackageFViewer } from './packageFCommon';

export const PACKAGE_F_SCENARIO_ID = 'package-f-golden-v2';
export const PACKAGE_F_FIXTURE_ID = PACKAGE_E_FIXTURE_ID;

/** The product evidence is observed as Northfield's seeded GM; no alternate actor is invented. */
export const PACKAGE_F_VIEWER: PackageFViewer = {
  organizationId: NF_ORG_E,
  actorPersonId: NF_GM_E,
};
