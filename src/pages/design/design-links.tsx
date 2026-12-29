import { ServiceList } from "@site/components/service/react";
import services from "../../../contents/services.js";
import { Island } from "../../components/island";
import DesignNavigation from "./navigation";

export const metadata = {
  title: "Links & States | Design Guide | Yi Zou",
  description: "Links & States in the design guide of Yi Zou's academic website.",
};

export default function DesignLinksPage() {
  return (
    <main id="design-content" className="design-page design-doc page-gutter section-rail-l1">
      <Island name="entryPreviews" as="span" props={{}} hidden>{null}</Island>
      <DesignNavigation currentId="links" />
      <div className="design-doc-main">
        <header className="design-hero">
          <p className="design-eyebrow">Guide</p>
          <h1 className="type-title-hero" lang="en">Links &amp; States</h1>
          <p className="design-lede type-body-bio">Shared behavior, distinct responsibilities. The examples are live; use the page header for the theme control.</p>
        </header>
        <section className="design-section" id="links">
          <div className="design-interaction"><h3 className="type-heading-sm text-muted">Text Links</h3><p className="design-interaction-intro">On hover, link text darkens in light mode and brightens in dark mode as the underline shifts down.</p>
            <div className="design-demo-grid"><div className="design-demo"><span className="design-eyebrow">IN PROSE</span><p className="type-body-bio design-prose-link-demo">Read the <a className="inline-link" href="/">academic homepage</a> or explore <a className="inline-link" href="/contextual-recovery.html">a research project about contextual recovery and reflective interaction</a>.</p><small>Hover just one link: its text and underline turn blue as the underline shifts down, even across wrapped lines.</small></div>
              <div className="design-demo"><span className="design-eyebrow">ICON + LABEL</span><p><a className="contact-link profile-contact-compact-link" href="mailto:yzou906@connect.hkust-gz.edu.cn"><svg className="contact-icon" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 7a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v10a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-10" /><path d="M3 7l9 6l9 -6" /></svg><span className="contact-link-label">Email</span></a></p><small>Hover the icon, gap, or label: the icon and label change color together; only the label is underlined. The whole link receives focus.</small></div></div>
            <p className="design-rule"><strong>Shared States</strong> · The 1px underline moves from 0.15em to 0.2em on hover or focus and to 0.175em on press. Text and underline respond together on hover over 140ms; the press offset takes 100ms. Keyboard focus is immediate. Reduced motion keeps the resting offset and applies color changes immediately.</p>
          </div>
          <div className="design-interaction" id="service-annotation">
            <h3 className="type-heading-sm text-muted">Service Annotation</h3>
            <p className="design-interaction-intro">The role and conference share a line above the location. Hover over the conference to extend its 1px underline and reveal the full name. Hover over or tap the date or role to preview the sticker and any accompanying certificate. The logo stays on the left and the certificate on the right. Tap either thumbnail to open the gallery. Select an image there to enlarge it. On mobile, the sticker and certificate share a center line and fit side by side without horizontal scrolling.</p>
            <Island id="design-services" name="services" props={{ items: services, instanceId: "service-event" }}><ServiceList items={services} instanceId="service-event" /></Island>
            <p className="design-rule">Service stickers use a 48 × 48px box. Wide logos such as MMSys use 68 × 48px to balance their visual weight. With a fine hover pointer, a viewport of at least 64em and 32rem for the details, hover or keyboard focus reveals the full name. Keyboard focus is immediate. Escape, scroll or resize dismisses it. On touch or narrow layouts, the link keeps its accessible description via <code>aria-describedby</code>.</p>
          </div>
          <div className="design-interaction"><h3 className="type-heading-sm text-muted">Research Resources</h3><div className="design-demo"><span className="design-eyebrow">BRACKET LINKS</span><div className="publication-bracket-links"><a href="/dodgeui.html">[<span className="bracket-text">Project</span>]</a></div><p className="design-rule">Brackets and an interactive arrow identify resources. The label holds only the resource name; verbs such as Download stay in the surrounding text. This family owns its own underline and focus behavior.</p></div></div>
          <div className="design-interaction"><h3 className="type-heading-sm text-muted">Navigation</h3><div className="design-demo"><span className="design-eyebrow">SITE HEADER LINKS</span><nav className="design-nav-sample type-nav" aria-label="Header link example"><a className="site-header-link" href="/">Home</a><span className="site-header-link" aria-current="page">Design</span></nav><p className="design-rule">Muted without an underline; hover changes to ink over 160ms ease. Keyboard focus gets a 2px blue outline, offset 2px. The current page or location is ink; this current-page example is non-clickable.</p></div></div>
          <div className="design-interaction"><h3 className="type-heading-sm text-muted">Theme Control</h3><p className="design-interaction-intro">Try the single button in the header. It keeps one fixed slot and names the destination theme; these marks are a non-interactive diagram.</p>
            <figure className="design-theme-figure"><figcaption>ONE SLOT · DESTINATION ICON <span>Moon on light / sun on dark</span></figcaption><div className="design-theme-diagram" aria-hidden="true"><span>☾</span><span className="design-theme-arrow">→</span><span>☼</span><span className="design-theme-note">continuous circle ↔ crescent</span></div><div className="design-timings"><div><span>Page Crossfade</span><i className="design-time-page"></i><b>280ms</b></div><div><span>Disc Morph</span><i className="design-time-disc"></i><b>240ms</b></div><div><span>Rays Scale / Fade</span><i className="design-time-rays"></i><b>180 / 120ms</b></div><div><span>Icon Fallback</span><i className="design-time-fallback"></i><b>160ms</b></div></div><p className="design-caption">Durations overlap; these are not sequential steps.</p></figure>
            <p className="design-rule">Hover changes ink only, with no fill. A fine-pointer press scales to 0.97 (160ms in / 100ms out). Supported pointer transitions crossfade the whole page without a wipe; unsupported path interpolation uses icon fade/scale. Keyboard, reduced motion, initial paint, storage updates and unsupported transitions are immediate. A repeated click interrupts motion and applies the latest choice; the slot does not move or duplicate content.</p>
          </div>
        </section>
      </div>
    </main>
  );
}
