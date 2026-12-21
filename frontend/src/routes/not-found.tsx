import { FileQuestionMarkIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { StatusMessage } from "@/components/status-message";
import { Button } from "@/components/ui/button";

/** どのルートにも合わない URL。 */
export function NotFoundPage() {
  return <NotFound what="page" />;
}

/** URL のボードがない。ボードの ID の形が違うときと、ボードが削除されたときに出す。 */
export function BoardNotFoundPage() {
  return <NotFound what="board" />;
}

function NotFound({ what }: { what: "page" | "board" }) {
  const { t } = useTranslation();
  return (
    <StatusMessage
      icon={FileQuestionMarkIcon}
      title={t(`${what}.notFound.title`)}
      description={t(`${what}.notFound.description`)}
    >
      <Button variant="outline" nativeButton={false} render={<Link to="/boards" />}>
        {t("board.backToList")}
      </Button>
    </StatusMessage>
  );
}
