import type { RouteObject } from "react-router";

import { Layout } from "@/app/layout/layout";
import { BoardPage } from "@/routes/board";
import { Home } from "@/routes/home";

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
        path: "board",
        element: <BoardPage />,
      },
    ],
  },
];
