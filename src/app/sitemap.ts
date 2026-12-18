import type { MetadataRoute } from "next";
import { getAllPostsMeta, lastChanged } from "@/lib/mdx";
import { SITE_PAGES, laterDate } from "@/lib/pages";
import { absoluteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const posts = getAllPostsMeta();
  const newestGuide = posts.map(lastChanged).reduce(laterDate, "");

  return [
    ...SITE_PAGES.map(({ path, lastModified, priority, changeFrequency }) => ({
      url: absoluteUrl(path),
      // The guides index changes whenever a guide is added or edited.
      lastModified: path === "/blog" ? laterDate(lastModified, newestGuide) : lastModified,
      changeFrequency,
      priority,
    })),
    ...posts.map((post) => ({
      url: absoluteUrl(`/blog/${post.slug}`),
      lastModified: lastChanged(post),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
  ];
}
