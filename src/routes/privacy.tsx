import { createFileRoute } from "@tanstack/react-router";
import { SiteShell } from "@/components/site-shell";

export const Route = createFileRoute("/privacy")({ component: PrivacyPage });

const sections = [
  [
    "Visitor statistics",
    "We use Umami to count visits. It sets no cookies. It records which pages are viewed, the site you came from, your browser, operating system, type of device and country, and clicks on the buttons to reserve or buy a comic. We use this to see which books people are interested in, not to find out who you are.",
  ],
  [
    "Accounts",
    "If you create an account, we store your name and email address and use a cookie to keep you signed in.",
  ],
  ["Wishlist", "Your wishlist is stored in your own browser."],
  [
    "Other services",
    "Fonts are loaded from Google Fonts, so Google receives your IP address. Buttons to Vinted, 2dehands, Marktplaats or eBay take you to those sites, which have their own privacy rules.",
  ],
] as const;

function PrivacyPage() {
  return (
    <SiteShell>
      <main className="mx-auto max-w-2xl px-4 py-16 md:px-6">
        <h1 className="font-display text-3xl font-extrabold md:text-4xl">Privacy</h1>
        <div className="mt-8 space-y-6 text-base leading-relaxed text-muted">
          {sections.map(([title, text]) => (
            <section key={title}>
              <h2 className="font-display text-xl font-bold text-teal">{title}</h2>
              <p className="mt-2">{text}</p>
            </section>
          ))}
          <p>
            Questions, or want your account removed? Mail{" "}
            <a href="mailto:emda.sell@gmail.com" className="text-teal hover:text-forest">
              emda.sell@gmail.com
            </a>
            .
          </p>
        </div>
      </main>
    </SiteShell>
  );
}
