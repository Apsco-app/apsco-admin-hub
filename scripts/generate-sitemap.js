import { SitemapStream, streamToPromise } from "sitemap";
import { createWriteStream, existsSync, mkdirSync } from "fs";

const links = [
  { url: "/", changefreq: "daily", priority: 1.0 },
  { url: "/parents", changefreq: "daily", priority: 0.9 },
  { url: "/parents/discover", changefreq: "weekly", priority: 0.7 },
  { url: "/privacy", changefreq: "yearly", priority: 0.5 },
  { url: "/terms", changefreq: "yearly", priority: 0.5 },
  { url: "/about", changefreq: "monthly", priority: 0.8 },
  { url: "/contact", changefreq: "monthly", priority: 0.6 },
];

// Ensure public/ exists
if (!existsSync("public")) {
  mkdirSync("public");
}

async function generateSitemap() {
  const sitemap = new SitemapStream({
    hostname: "https://apsco.tech",
  });

  const writeStream = createWriteStream("public/sitemap.xml");
  sitemap.pipe(writeStream);

  links.forEach(link => sitemap.write(link));
  sitemap.end();

  await streamToPromise(sitemap);
  console.log("✅ Sitemap generated at public/sitemap.xml");
}

generateSitemap();
