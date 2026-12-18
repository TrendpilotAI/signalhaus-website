import type { Metadata } from "next";
import ClosingCard from "@/components/ClosingCard";
import JsonLd from "@/components/JsonLd";
import FeaturedGuide from "@/components/FeaturedGuide";
import GuideRows from "@/components/GuideRows";
import ToolkitCallout from "@/components/ToolkitCallout";
import { breadcrumbJsonLd } from "@/lib/jsonld";
import { GUIDE_SERIES_LABELS, getAllPostsMeta, postsInSeries } from "@/lib/mdx";
import { alternatesFor, shareMetadataFor } from "@/lib/metadata";

const DESCRIPTION =
  "Plain guides for founders on investor due diligence, positioning, priorities, data-driven decisions and choosing an advisor. Each one answers the question in the first couple of sentences.";

export const metadata: Metadata = {
  title: "How-to guides for founders",
  description: DESCRIPTION,
  alternates: alternatesFor("/blog"),
  ...shareMetadataFor({ title: "How-to guides for founders", description: DESCRIPTION, path: "/blog" }),
};

export default function BlogIndexPage() {
  const posts = getAllPostsMeta();
  const [featured, ...rest] = postsInSeries(posts, "how-to");
  const hiring = postsInSeries(posts, "hiring");

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Guides", path: "/blog" },
        ])}
      />

      <section className="page flex flex-col gap-6 pb-12 pt-10 md:pt-16">
        <p className="eyebrow">Guides</p>
        <h1 className="h1 max-w-[18ch]">How-to guides for founders</h1>
        <p className="lead max-w-[60ch]">
          Every heading is a question a founder asked or one I asked them. The answer is in the
          first sentence or two, and the rest is how to do it.
        </p>
      </section>

      <section className="page pb-[calc(var(--spacing-section)/2)]" aria-label="How-to guides">
        {featured ? <FeaturedGuide post={featured} /> : null}
        <GuideRows posts={rest} />
      </section>

      {hiring.length > 0 ? (
        <section className="section" aria-labelledby="hiring-heading">
          <div className="page flex flex-col gap-8">
            <div className="flex max-w-[62ch] flex-col gap-6">
              <h2 id="hiring-heading" className="h2">
                {GUIDE_SERIES_LABELS.hiring}
              </h2>
              <p>
                Guides on choosing outside help. What the options are, how advisors charge, and
                what to ask before you sign.
              </p>
            </div>
            <GuideRows posts={hiring} headingLevel="h3" />
          </div>
        </section>
      ) : null}

      <div className="page">
        <p className="caption">
          New guides also go out on the <a href="/feed.xml">RSS feed</a>.
        </p>
      </div>

      <section className="section" aria-label="The free toolkit">
        <div className="page">
          <ToolkitCallout />
        </div>
      </section>

      <ClosingCard heading="Got a question that isn't here?" />
    </>
  );
}
