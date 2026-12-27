import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import { AuthProvider } from "@/lib/auth/provider";
import { NotFound } from "@/components/not-found";
import appCss from "../styles.css?url";

const APP_NAME = "Contrary Comics";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: APP_NAME },
      {
        name: "description",
        content:
          "Contrary Comics — flip the page, find the unexpected. Unique collector pieces for enthusiasts who crave for Contrary Curiosities. Hand-picked in Antwerpen, Belgium.",
      },
      { name: "theme-color", content: "#1A1A1A" },
      { property: "og:title", content: APP_NAME },
      { property: "og:type", content: "website" },
      { property: "og:image", content: "https://www.contrarycomics.com/og.jpg" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Montserrat:wght@600;700;800&family=Open+Sans:ital,wght@0,400;0,600;0,700;1,400&display=swap",
      },
      { rel: "stylesheet", href: appCss },
    ],
  }),
  notFoundComponent: NotFound,
  component: () => (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
        {/* Visitor statistics (cookieless). Only counts on the live domain. */}
        <script
          defer
          src="https://cloud.umami.is/script.js"
          data-website-id="f9606977-2ee4-46e1-9ad4-e33c1bfa3839"
          data-domains="www.contrarycomics.com"
        />
      </head>
      <body className="antialiased">
        <AuthProvider>
          <Outlet />
        </AuthProvider>
        <Scripts />
      </body>
    </html>
  ),
});
