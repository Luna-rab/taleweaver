import { z } from "zod";

import type { CardSet } from "../../../domain/aggregates/card-set/entities/card-set.js";
import { CalendarDate } from "../../../domain/value-objects/calendar-date.js";
import { CardSetId } from "../../../domain/value-objects/card-set-id.js";
import { CardSetLanguage } from "../../../domain/value-objects/card-set-language.js";
import { CardSetName } from "../../../domain/value-objects/card-set-name.js";
import { CardSetPrefix } from "../../../domain/value-objects/card-set-prefix.js";
import { CardSetSourceId } from "../../../domain/value-objects/card-set-source-id.js";

const cardSetIdSchema = z.uuid().transform(CardSetId);

/** セットの id の列だけを選んだ行。 */
export const cardSetIdRowSchema = z.object({ id: cardSetIdSchema });

/** card_sets の行。 */
export const cardSetRowSchema = z.object({
  id: cardSetIdSchema,
  version: z.number().int().positive(),
  sourceId: z.string().transform(CardSetSourceId),
  prefix: z.string().transform(CardSetPrefix),
  name: z.string().transform(CardSetName),
  language: z.string().transform(CardSetLanguage),
  releaseDate: z.string().transform(CalendarDate).nullable(),
  sourceUpdatedAt: z.date(),
}) satisfies z.ZodType<CardSet, unknown>;
