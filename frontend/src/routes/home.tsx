import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";

export function Home() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4">
      <h1 className="text-3xl font-bold">Taleweaver</h1>
      <Button>{t("home.start")}</Button>
    </div>
  );
}
