import type { CardEditionId as BackendCardEditionId } from "@taleweaver/backend/api";

import { createBrand } from "@/lib/brand";

/** カードのエディション（セット・番号・レアリティごとの刷り）の id。backend が振る。型は backend のもの。 */
export type CardEditionId = BackendCardEditionId;

export const CardEditionId = createBrand<CardEditionId>();
