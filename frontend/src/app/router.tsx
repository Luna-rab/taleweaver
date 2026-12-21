import type { RouteObject } from "react-router";

import { Layout } from "@/app/layout/layout";
import { BoardPage } from "@/routes/board";
import { BoardsPage } from "@/routes/boards";
import { Home } from "@/routes/home";
import { NotFoundPage } from "@/routes/not-found";

export const routes: RouteObject[] = [
  {
    path: "/",
    element: <Layout />,
    children: [
      {
        index: true,
        element: <Home />,
      },
      {
        path: "boards",
        element: <BoardsPage />,
      },
      {
        // キャンバスのない URL は、BoardPage が最初のキャンバスの URL へ移す
        path: "boards/:id",
        element: <BoardPage />,
      },
      {
        path: "boards/:id/canvases/:canvasId",
        element: <BoardPage />,
      },
      {
        path: "*",
        element: <NotFoundPage />,
      },
    ],
  },
];
