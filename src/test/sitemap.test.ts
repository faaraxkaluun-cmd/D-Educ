import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { expect, it } from "vitest";
import { routeTree } from "@/routeTree.gen";
import { sitemapStaticPaths, sitemapXML } from "@/lib/sitemap";

it("only lists public discovery pages, not accounts or classes", () => {
  const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
  const paths = sitemapStaticPaths(router);
  expect(paths).toEqual(["/", "/confidentialite", "/tarifs"]);
  expect(sitemapXML("https://www.djiboutiai.app", paths.map(path => ({ path })))).not.toContain("<lastmod>");
});