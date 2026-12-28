import { getTranslations } from "next-intl/server";
import { Link } from "@/lib/i18n/navigation";
import { getWeeks } from "@/lib/contentful";
import { getAllPosts } from "@/lib/markdown";
import WeekCard from "./WeekCard";
import BlogPostCard from "./BlogPostCard";

export default async function Library({ locale }: { locale: string }) {
  const t = await getTranslations({ locale });
  const weeks = (await getWeeks(locale)).filter(
    (w) => Number(w.fields.order) > 1,
  );
  const allPosts = getAllPosts(locale);
  const featured = [
    "why-doesnt-sleep-refresh-you",
    "estimating-the-sleep-wake-cycle-through-circadian-rhythm",
    "can-sleep-debt-be-paid-off",
  ];
  const picks = featured
    .map((slug) =>
      allPosts.find((p) => p.slug === slug || p.translation === slug),
    )
    .filter((p) => p !== undefined);
  const posts = [...new Set([...picks, ...allPosts])].slice(0, 3);
  return (
    <div className="ny-width ny-library">
      {weeks.length > 0 && (
        <section>
          <div className="ny-section-head">
            <h2>{t("LAUNCH.weeks")}</h2>
            <Link href="/coaching">{t("LAUNCH.readCourse")} →</Link>
          </div>
          <div className="ny-weeks">
            {weeks.map((week) => (
              <WeekCard
                key={week.sys.id}
                week={week}
                weekLabel={t("WEEK_NUMBER", {
                  order: Number(week.fields.order) - 1,
                })}
              />
            ))}
          </div>
          <p>{t("LAUNCH.readIntro")}</p>
        </section>
      )}
      <section>
        <div className="ny-section-head">
          <h2>{t("LAUNCH.posts")}</h2>
          <Link href="/blog">{t("LAUNCH.readBlog")} →</Link>
        </div>
        <div className="ny-posts">
          {posts.map((post) => (
            <BlogPostCard key={post.slug} post={post} locale={locale} />
          ))}
        </div>
      </section>
    </div>
  );
}
