import type { CardCharacteristics as BackendCardCharacteristics } from "@taleweaver/backend/api";

import type { Unbranded } from "@/lib/brand";

/** カードの面の特性。型は backend のものから、ブランドを外したもの。 */
export type CardCharacteristics = Unbranded<BackendCardCharacteristics>;
